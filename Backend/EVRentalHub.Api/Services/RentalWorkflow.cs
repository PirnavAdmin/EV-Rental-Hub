using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.DTOs;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
namespace EVRentalHub.Api.Services;

public record AgreementInput(string Version, bool Accepted);
public record RentalAcceptance(string Version, string CustomerId, string BikeId, DateTime RecordedUtc);
public record DraftInput(int Revision, int Step, Dictionary<string, string> Fields);
public record Declaration(int Revision, string Version, bool Rental, bool Damage, bool Accurate, bool Privacy, bool Consent, decimal Estimate);
public record ReviewInput(int Revision, string Decision, string Comment, string[] Checked, DateOnly? ValidUntil);
public record ChallengeInput(string Destination, string? Code);
public record CheckoutProof(string OrderId, string PaymentId, string Signature);
public record Attachment(string Key, string Mime, long Size, DateTime Uploaded);
public record DecisionLog(string Reviewer, string From, string To, string Comment, DateTime Time, string[] Versions);
public class RentalData
{
    public Dictionary<string, string> Fields { get; set; } = new();
    public Dictionary<string, Attachment> Files { get; set; } = new();
    public List<DecisionLog> History { get; set; } = new();
    public int Step { get; set; }
    public RentalAcceptance? Agreement { get; set; }
    public Declaration? Consent { get; set; }
    public DateOnly? ValidUntil { get; set; }
    public CustomerBookingEstimateResponse? Price { get; set; }
    public string Get(string key) => Fields.GetValueOrDefault(key, "").Trim();
}
public partial class RentalWorkflow(AppDbContext db, IConfiguration config, IDataProtectionProvider protection,
    IRentalProviders providers, ICustomerBookingService pricing)
{
    static DateTime Now => DateTime.UtcNow;
    static DateTime India => Now.AddMinutes(330);
    static DateOnly Today => DateOnly.FromDateTime(India);
    static void Require(bool condition, string reason)
    {
        if (!condition) throw new ArgumentException(reason);
    }
    string Setting(string key) => !string.IsNullOrWhiteSpace(config["Rental:" + key]) ? config["Rental:" + key]! :
        throw new ArgumentException("Rental service unavailable. Missing configuration for " + key + ".");
    IDataProtector Cipher(string purpose) => protection.CreateProtector("EVRental.v1." + purpose);
    RentalData Read(RentalCase row) => JsonSerializer.Deserialize<RentalData>(Cipher(row.Id).Unprotect(row.Payload))!;
    async Task Save(RentalCase row, RentalData data)
    {
        row.Payload = Cipher(row.Id).Protect(JsonSerializer.Serialize(data));
        row.Updated = Now;
        row.Revision++;
        await db.SaveChangesAsync();
    }
    public void Reviewer(string id) => Require(Setting("Reviewers").Split(',', StringSplitOptions.TrimEntries).Contains(id), "Verification permission required.");
    public async Task<RentalCase> Load(string owner, string id, bool admin = false)
    {
        if (admin) Reviewer(owner);
        return await db.RentalCases.Include(x => x.Customer).Include(x => x.Bike)
            .SingleOrDefaultAsync(x => x.Id == id && (admin ? x.State != "Draft" : x.CustomerId == owner))
            ?? throw new KeyNotFoundException("Application unavailable.");
    }
    static bool Editable(RentalCase r) => r.State is "Draft" or "Rejected" or "Resubmission Required";
    static void Edit(RentalCase r, int version) =>
        Require(Editable(r) && r.Revision == version && r.Updated > Now.AddDays(-30), "Refresh the application before editing.");
    public async Task<object> List(string owner, bool admin = false)
    {
        if (admin) Reviewer(owner);
        return await db.RentalCases.Where(x => admin ? x.State != "Draft" : x.CustomerId == owner)
            .OrderByDescending(x => x.Updated).Select(x => new { x.Id, x.BikeId, x.CustomerId, x.State, x.Submitted, x.Start, x.End, x.Paise, x.Bike.Name, customer = x.Customer.Name }).ToListAsync();
    }
    public async Task<object> Create(string owner, string bikeId, AgreementInput agreement)
    {
        Require(agreement.Accepted && agreement.Version == "1.0", "Accept rental agreement version 1.0 to continue.");
        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT Id FROM Customers WHERE Id={owner} FOR UPDATE");
        var c = await db.Customers.SingleAsync(x => x.Id == owner);
        var b = await db.Bikes.SingleAsync(x => x.Id == bikeId);
        Require(c.Status == "Active" && b.Status == "Available", "Account or bike unavailable.");
        var existing = await db.RentalCases.Include(x => x.Bike).Include(x => x.Customer)
            .FirstOrDefaultAsync(x => x.CustomerId == owner && x.BikeId == bikeId && x.State != "Confirmed" && x.State != "Cancelled" && x.State != "Expired");
        var acceptance = new RentalAcceptance(agreement.Version, c.Id, b.Id, Now);
        if (existing != null)
        {
            var saved = Read(existing);
            if (Editable(existing) && saved.Agreement?.Version != acceptance.Version)
            {
                saved.Agreement = acceptance;
                await Save(existing, saved);
            }
            await transaction.CommitAsync();
            return await View(existing);
        }
        var row = new RentalCase { CustomerId = owner, BikeId = b.Id, Bike = b, Customer = c };
        var data = new RentalData { Agreement = acceptance };
        var previous = await db.RentalCases.Where(x => x.CustomerId == owner && x.State == "Confirmed")
            .OrderByDescending(x => x.Updated).FirstOrDefaultAsync();
        if (c.KycStatus == "Verified" && previous != null && Read(previous) is var old && old.ValidUntil >= Today && config.GetValue<bool>("Rental:Reuse"))
        {
            data.Fields = old.Fields;
            RemoveRetiredFields(data.Fields);
            foreach (var k in new[] { "pickup", "return", "delivery", "plan", "address" }) data.Fields.Remove(k);
            data.Files = old.Files;
            if (old.Get("phone") == c.Phone.Replace("+91", "") && old.Get("email") == c.Email && previous.BikeId == b.Id)
                data.ValidUntil = old.ValidUntil;
        }
        data.Fields.TryAdd("name", c.Name);
        data.Fields["phone"] = c.Phone.Replace("+91", "");
        data.Fields["email"] = c.Email;
        db.RentalCases.Add(row);
        await Save(row, data);
        await transaction.CommitAsync();
        return await View(row);
    }
    static void ValidateIdFields(Dictionary<string, string> fields)
    {
        var digits = fields.GetValueOrDefault("aadhaarLast4", "");
        var pan = fields.GetValueOrDefault("pan", "");
        Require(digits == "" || Regex.IsMatch(digits, @"\A[0-9]{4}\z"), "Enter only the last four Aadhaar digits.");
        Require(pan == "" || Regex.IsMatch(pan, @"\A[A-Z]{5}[0-9]{4}[A-Z]\z"), "Check the PAN card number.");
    }

    static void RemoveRetiredFields(Dictionary<string, string> fields)
    {
        foreach (var key in new[] { "permanentArea", "currentArea", "permanentLandmark", "currentLandmark", "contactAddress", "driver", "coupon" })
            fields.Remove(key);
    }

    public async Task<object> Update(RentalCase row, DraftInput input)
    {
        Edit(row, input.Revision);
        RemoveRetiredFields(input.Fields);
        var d = Read(row);
        Require(!input.Fields.Any(x => x.Value != null && Regex.IsMatch(x.Value, @"(?<!\d)\d{4}[ -]?\d{4}[ -]?\d{4}(?!\d)") && x.Key != "licence"), "Do not enter identity numbers.");
        Require(!input.Fields.Keys.Any(k=>k.Contains("otp",StringComparison.OrdinalIgnoreCase)||(k != "aadhaarLast4" && k.Contains("aadhaar",StringComparison.OrdinalIgnoreCase))), "Do not enter codes or identity numbers in a draft.");
        Require(input.Step is >= 0 and <= 5 && input.Fields.Count <= 55 && input.Fields.All(x => x.Key.Length <= 32 && x.Value is { Length: <= 250 }), "Invalid draft.");
        ValidateIdFields(input.Fields);
        foreach (var k in new[] { "name", "dob", "aadhaarLast4", "pan", "idType", "licence", "expiry", "phone", "email" })
            if (d.Get(k) != input.Fields.GetValueOrDefault(k, "").Trim()) d.ValidUntil = null;
        if (d.Get("idType") != input.Fields.GetValueOrDefault("idType", ""))
        {
            d.Files.Remove("identity"); d.Files.Remove("reverse");
        }
        foreach (var k in new[] { "phone", "email" })
        {
            if (d.Get(k) == input.Fields.GetValueOrDefault(k, "").Trim()) continue;
            var proof = await db.ContactProofs.FindAsync(row.CustomerId + ":" + k);
            if (proof != null) { proof.Verified = null; proof.Challenge = ""; proof.Revision++; }
        }
        if (input.Fields.GetValueOrDefault("delivery") != "yes") input.Fields.Remove("address");
        d.Fields = input.Fields;
        row.Submitted=null; row.Start=null; row.End=null; row.Paise=0; row.DriverId=null;
        d.Step = input.Step;
        d.Price = null;
        d.Consent = null;
        row.State = "Draft";
        await Save(row, d);
        return await View(row);
    }
    public async Task Delete(RentalCase row)
    {
        Require(row.State is "Draft" or "Rejected" or "Resubmission Required" or "Pending" or "Approved", "Cannot cancel this application.");
        if (row.State == "Draft") db.Remove(row);
        else { row.State = "Cancelled"; row.Revision++; }
        await db.SaveChangesAsync();
    }
    int Minimum(RentalCase r) => int.TryParse(config["Rental:Vehicles:" + r.Bike.Id + ":MinimumAge"], out var n) && n > 0 ? n : 0;
    bool? Licence(RentalCase r) => config.GetValue<bool?>("Rental:Vehicles:" + r.Bike.Id + ":Licence");
    string[] Required(RentalCase r, RentalData d)
    {
        List<string> keys = ["identity", "photo"];
        if (d.Get("idType") == "Masked Aadhaar") keys.Add("reverse");
        if (Licence(r) == true) keys.AddRange(["licenceFront", "licenceBack"]);
        foreach (var k in new[] { "selfie", "addressProof" }) if (config.GetValue<bool>("Rental:" + k)) keys.Add(k);
        return keys.ToArray();
    }
    string[] Ids => (config["Rental:IdentityTypes"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Where(x => x is "Passport" or "Voter ID" || (x=="Masked Aadhaar" && File.Exists(config["Rental:MaskValidator"]))).ToArray();
    public async Task<object> View(RentalCase row, bool admin = false)
    {
        var d = Read(row);
        var reason = "Complete verification and obtain approval.";
        var eligible = false;
        if (row.State is "Approved" or "Payment Pending")
        {
            try { await Eligible(row, d); eligible = true; reason = ""; }
            catch (ArgumentException ex) { reason = ex.Message; }
        }
        var fields = new Dictionary<string, string>(d.Fields);
        if ((admin || !Editable(row)) && fields.TryGetValue("pan", out var pan) && pan.Length == 10)
            fields["pan"] = "••••••" + pan[^4..];
        if ((admin || !Editable(row)) && fields.TryGetValue("licence", out var number)) fields["licence"] = "••••" + number[^Math.Min(4, number.Length)..];
        return new
        {
            row.Id,
            row.Revision,
            row.State,
            row.Submitted,
            row.BikeId,
            row.CustomerId,
            row.Paise,
            row.PaymentId,
            fields,
            d.Step,
            d.Price,
            d.ValidUntil,
            eligible,
            reason,
            minimum = Minimum(row),
            licence = Licence(row),
            ids = Ids,
            required = Required(row, d),
            files = d.Files.ToDictionary(x => x.Key, x => new { x.Value.Mime, x.Value.Size, x.Value.Uploaded }),
            phoneVerified = await Verified(row.CustomerId, "phone", d.Get("phone")),
            emailVerified = await Verified(row.CustomerId, "email", d.Get("email")),
            history = admin ? d.History : null,
            comment = d.History.LastOrDefault()?.Comment,
            version = config["Rental:PolicyVersion"],
            terms = config["Rental:TermsUrl"],
            privacy = config["Rental:PrivacyUrl"],
            damage = config["Rental:DamageUrl"]
        };
    }
    static bool Mobile(string s) => Regex.IsMatch(s, @"\A[6-9][0-9]{9}\z");
    static bool Email(string s) => s.Length <= 150 && new EmailAddressAttribute().IsValid(s) && !s.Any(char.IsWhiteSpace);
    async Task Validate(RentalCase r, RentalData d)
    {
        string F(string k) => d.Get(k);
        Require(r.Customer.Status == "Active" && F("name").Length is >= 2 and <= 100 && Minimum(r) > 0 && Licence(r) != null &&
            DateOnly.TryParseExact(F("dob"), "yyyy-MM-dd", out var dob) && dob.AddYears(Minimum(r)) <= Today, "Check identity and vehicle age requirements.");
        Require(Mobile(F("phone")) && Email(F("email")) && await Verified(r.CustomerId, "phone", F("phone")) && await Verified(r.CustomerId, "email", F("email")), "Verify phone and email again.");
        foreach (var prefix in new[] { "permanent", "current" })
        {
            foreach (var k in new[] { "House", "Street", "City", "District", "State" }) Require(F(prefix + k) != "", "Complete both addresses.");
            Require(Regex.IsMatch(F(prefix + "Pin"), @"^[1-9][0-9]{5}$"), "Check PIN codes.");
        }
        Require(Mobile(F("contactPhone")) && F("contactPhone") != F("phone") && F("contact").Length >= 2 && new[]{"Father","Mother","Guardian","Spouse","Brother","Sister","Relative","Friend","Other trusted contact"}.Contains(F("relationship")), "Provide a distinct emergency contact.");
        foreach (var k in new[] { "alternate", "contactAlt" }) Require(F(k) == "" || Mobile(F(k)), "Check alternate mobile.");
        ValidateIdFields(d.Fields);
        Require(Ids.Contains(F("idType")) && Required(r, d).All(k => d.Files.ContainsKey(k) && File.Exists(FilePath(d.Files[k].Key))), "Upload all required documents.");
        if (Licence(r) == true) Require(Regex.IsMatch(F("licence"), @"^[A-Za-z]{2}[A-Za-z0-9 -]{6,20}$") &&
            DateOnly.TryParseExact(F("expiry"), "yyyy-MM-dd", out var exp) && exp >= DateOnly.FromDateTime(r.End!.Value), "Licence must cover the entire rental.");
        Require(d.Consent is { Rental: true, Damage: true, Accurate: true, Privacy: true, Consent: true } accepted && accepted.Version == Setting("PolicyVersion"), "Accept the current rental policies.");
        foreach (var k in new[] { "TermsUrl", "PrivacyUrl", "DamageUrl" }) Require(Uri.TryCreate(Setting(k), UriKind.Absolute, out var url) && url.Scheme == "https", "Policy links unavailable.");
    }
    public async Task<CustomerBookingEstimateResponse> Quote(RentalCase r, RentalData d)
    {
        var b = r.Bike;
        string F(string k) => d.Get(k);
        DateTime Parse(string k) => DateTime.TryParseExact(F(k), "yyyy-MM-dd'T'HH:mm", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var t) ? t : throw new ArgumentException("Choose valid dates.");
        var start = Parse("pickup"); var end = Parse("return");
        Require(start > India && end > start && end <= start.AddYears(1), "Choose a future rental period up to one year.");
        Require(b.Status == "Available" && await db.Hubs.AnyAsync(x => x.Id == b.HubId && x.Status != "Closed"), "Bike or hub unavailable.");
        var driver = F("driver");
        if (driver != "") Require(await db.Riders.AnyAsync(x => x.Id == driver && x.Status == "Online"), "Driver unavailable.");
        Require(!await db.RentalCases.AnyAsync(x => x.Id != r.Id && (x.BikeId == b.Id || driver != "" && x.DriverId == driver) &&
            (x.State == "Creating" || x.State == "Payment Pending" || x.State == "Processing" || x.State == "Reconciliation") && x.Start < end && x.End > start), "This slot is reserved.");
        var bookings = await db.Bookings.Where(x => (x.BikeId == b.Id || driver != "" && x.DriverId == driver) && (x.Status == "Active" || x.Status == "Upcoming")).ToListAsync();
        Require(!bookings.Any(x => !DateTime.TryParse(x.Start, out var a) || !DateTime.TryParse(x.End, out var z) || a < end && (z <= a ? a.AddDays(1) : z) > start), "This slot is booked.");
        var delivery = F("delivery") == "yes";
        Require(!delivery || F("address").Length >= 8, "Add delivery address.");
        r.Start = start; r.End = end; r.DriverId = driver == "" ? null : driver;
        var q = await pricing.EstimateAsync(new(b.Id, start.ToString("yyyy-MM-dd"), end.ToString("yyyy-MM-dd"), delivery ? "Doorstep delivery" : "Hub pickup", driver != "", r.DriverId, F("coupon"), F("plan"), (int)(end - start).TotalMinutes));
        Require(q.BikeRentalAmount > 0 && q.TotalPayable > 0 && (F("coupon") == "" || q.AppliedPromoCode != null), "Unavailable rate or invalid coupon.");
        return q;
    }
    public Task<CustomerBookingEstimateResponse> Estimate(RentalCase row, DraftInput input)
    {
        Edit(row, input.Revision);
        RemoveRetiredFields(input.Fields);
        Require(input.Fields.Count <= 55 && input.Fields.Values.All(x => x is { Length: <= 250 }), "Invalid rental details.");
        return Quote(row, new RentalData { Fields = input.Fields });
    }
    public async Task<object> Submit(RentalCase row, Declaration input)
    {
        Edit(row, input.Revision);
        var d = Read(row);
        RemoveRetiredFields(d.Fields);
        d.Consent = input;
        d.Price = await Quote(row, d);
        Require(d.Price.TotalPayable == input.Estimate, "Price changed. Review the new quote.");
        await Validate(row, d);
        row.Paise = checked((long)(100 * d.Price.TotalPayable));
        row.Submitted = Now;
        row.State = row.Customer.KycStatus == "Verified" && d.ValidUntil >= DateOnly.FromDateTime(row.End!.Value) && config.GetValue<bool>("Rental:Reuse") ? "Approved" : "Pending";
        if (row.State == "Pending") row.Customer.KycStatus = "Pending";
        await Save(row, d);
        return await View(row);
    }
    public async Task<object> Review(RentalCase row, string actor, ReviewInput input)
    {
        var d = Read(row);
        Require(row.Revision == input.Revision && row.State is "Pending" or "Under Review" &&
            input.Decision is "Approved" or "Rejected" or "Resubmission Required" or "Under Review", "Refresh the verification queue.");
        if (input.Decision == "Approved")
        {
            await Validate(row, d);
            Require(input.ValidUntil >= DateOnly.FromDateTime(row.End!.Value) && Required(row, d).Append("eligibility").All(input.Checked.Contains), "Verify every document and eligibility through the return date.");
            d.ValidUntil = input.ValidUntil;
            row.Customer.KycStatus = "Verified";
        }
        else if (input.Decision != "Under Review")
        {
            Require(!string.IsNullOrWhiteSpace(input.Comment) && input.Comment.Length <= 500, "Explain which documents need correction.");
            row.Customer.KycStatus = "Rejected";
            d.ValidUntil = null;
        }
        d.History.Add(new(actor, row.State, input.Decision, input.Comment, Now, d.Files.Values.Select(f => f.Key).ToArray()));
        row.State = input.Decision;
        await Save(row, d);
        return await View(row, true);
    }
    async Task Eligible(RentalCase r, RentalData d)
    {
        Require(r.State is "Approved" or "Payment Pending" && r.Customer.KycStatus == "Verified" && r.End.HasValue && d.ValidUntil >= DateOnly.FromDateTime(r.End.Value), "Current KYC approval required.");
        var quote = await Quote(r, d);
        await Validate(r, d);
        Require(quote == d.Price && r.Paise == quote.TotalPayable * 100, "Price changed. Cancel and review a new quote.");
        Require(providers.PaymentsEnabled, "Secure checkout has not been configured.");
        foreach (var key in new[] { "KeyId", "KeySecret", "WebhookSecret" }) Setting(key);
    }
}
