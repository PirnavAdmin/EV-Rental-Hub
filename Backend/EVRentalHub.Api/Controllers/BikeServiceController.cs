using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using EVRentalHub.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;

public record ServiceVisit(
    [Required] string BookingId, [Required] string TechnicianId, [Required] string Issue,
    [Required, MaxLength(1200)] string Description, [Required, MaxLength(350)] string Address,
    [MaxLength(120)] string Landmark, [RegularExpression(@"^[1-9]\d{5}$")] string Pin,
    [Range(-90,90)] double? Lat, [Range(-180,180)] double? Lng, string? Scheduled);

public record ServiceInput(ServiceVisit Visit, string[] Images, int ExpectedCharge);
public record ServiceChange(int Revision, string Action, string? TechnicianId = null,
    [Range(0,1000000)] decimal Parts = 0, [MaxLength(500)] string? Note = null, int Stars = 0);
public record ServiceEvent(string Label, DateTime Time);
public record ServiceRental(string Id, string Name, string Phone, string Bike, string RegNo, DateTime Start, DateTime End, int Remaining);
public class ServiceDetail
{
    public required ServiceVisit Visit { get; set; }
    public required ServiceRental Rental { get; set; }
    public required string Technician { get; set; }
    public required string Contact { get; set; }
    public DateTime ServiceTime { get; set; }
    public int Labour { get; set; }
    public decimal Parts { get; set; }
    public string? Note { get; set; }
    public bool Approved { get; set; } = true;
    public int Stage { get; set; }
    public int Stars { get; set; }
    public int Photos { get; set; }
    public bool Paid { get; set; }
    public List<ServiceEvent> Events { get; set; } = [];
}

[ApiController, Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class BikeServiceController(AppDbContext db) : ControllerBase
{
    const string Customer = "api/customer/service";
    const string Admin = "api/admin/service";
    string Owner => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();
    static DateTime Now => DateTime.UtcNow.AddMinutes(330);
    static readonly string[] Issues = ["Battery not charging","Battery completely discharged","Bike not starting",
        "Tyre puncture","Brake problem","Motor problem","Electrical issue","Charger problem","Accidental damage",
        "General maintenance","Other issues"];
    static readonly string[] Stages = ["Service requested","Technician assigned","Request accepted",
        "Technician on the way","Technician arrived","Repair in progress","Service completed","Cancelled"];
    static void Check(bool valid, string message)
    {
        if (!valid) throw new ArgumentException(message);
    }
    static ServiceDetail Read(ServiceTicket row) => JsonSerializer.Deserialize<ServiceDetail>(row.Payload)!;
    static DateTime Parse(string value) => DateTime.TryParseExact(value,
        ["yyyy-MM-dd", "yyyy-MM-ddTHH:mm", "yyyy-MM-ddTHH:mm:ss", "yyyy-MM-dd HH:mm:ss"],
        CultureInfo.InvariantCulture, DateTimeStyles.None, out var time) ? time : DateTime.MinValue;

    async Task<List<ServiceRental>> Rentals()
    {
        var owner = Owner;
        var rows = await (from b in db.Bookings.AsNoTracking()
                          join c in db.Customers on b.CustomerId equals c.Id
                          join bike in db.Bikes on b.BikeId equals bike.Id
                          where b.CustomerId == owner && b.Status == "Active"
                          select new { b.Id, b.Start, b.End, c.Name, c.Phone, Bike = bike.Name, bike.RegNo }).ToListAsync();
        var now = Now;
        var list = new List<ServiceRental>();
        foreach (var b in rows)
        {
            var start = Parse(b.Start);
            var end = Parse(b.End);
            if (b.End.Length == 10 && end != DateTime.MinValue) end = end.AddDays(1);
            if (start == DateTime.MinValue || now < start || now >= end) continue;
            list.Add(new(b.Id,b.Name,b.Phone,b.Bike,b.RegNo,start,end,Math.Max(0,(int)Math.Ceiling((start.AddDays(30)-now).TotalDays))));
        }
        return list;
    }

    async Task<int> Charge(ServiceRental rental, DateTime when)
    {
        Check(when >= rental.Start && when < rental.End, "Choose a time within the active rental.");
        if (when < rental.Start.AddDays(30)) return 0;
        var owner = await db.Bookings.Where(b => b.Id == rental.Id).Select(b => b.CustomerId).SingleAsync();
        var completed = await db.ServiceTickets.AsNoTracking().Where(x => x.Owner == owner && x.OpenBooking == null).ToListAsync();
        return completed.Select(Read).Any(d => d.Stage == 6 && d.Rental.Id == rental.Id &&
            d.ServiceTime.Date == when.Date && d.Labour > 0) ? 0 : 500;
    }

    [HttpGet(Customer), Authorize(Roles="customer")]
    public Task<object> CustomerView() => ViewDataFor(false);
    [HttpGet(Admin), Authorize(Roles="admin")]
    public Task<object> AdminView() => ViewDataFor(true);

    async Task<object> ViewDataFor(bool admin)
    {
        var techs = await db.ServiceTechnicians.AsNoTracking().Where(t => admin || t.Active).OrderBy(t => t.Name).ToListAsync();
        var owner = Owner;
        var query = db.ServiceTickets.AsNoTracking();
        var rows = await query.Where(x => admin || x.Owner == owner).OrderByDescending(x => x.Created).ToListAsync();
        var scores = await query.Where(x => x.RatedTechnician != null && x.Stars != null)
            .GroupBy(x => x.RatedTechnician)
            .Select(g => new { Id = g.Key!, Average = g.Average(x => (double)x.Stars!.Value) })
            .ToDictionaryAsync(x => x.Id, x => Math.Round(x.Average,1));
        return new {
            technicians = techs.Select(t => new { info = t, rating = scores.TryGetValue(t.Id, out var r) ? (double?)r : null }),
            tickets = rows.Select(x => new { x.Id, x.Revision, detail = Read(x) }),
            rentals = admin ? new List<ServiceRental>() : await Rentals(), issues = Issues, stages = Stages,
            daily = 500, today = Now.ToString("yyyy-MM-dd")
        };
    }

    [HttpPost(Admin + "/technicians"), Authorize(Roles="admin")]
    public async Task<object> SaveTechnician(ServiceTechnician input)
    {
        Check(input.Lat.HasValue == input.Lng.HasValue, "Provide both service coordinates or neither.");
        if (input.Id == "")
        {
            input.Id = "TECH-" + Guid.NewGuid().ToString("N")[..12];
            input.Revision = 1;
            db.ServiceTechnicians.Add(input);
        }
        else
        {
            var row = await db.ServiceTechnicians.FindAsync(input.Id) ?? throw new KeyNotFoundException();
            Check(row.Revision == input.Revision, "Technician changed. Refresh first.");
            input.Revision++;
            db.Entry(row).CurrentValues.SetValues(input);
        }
        await Save();
        return new { input.Id };
    }

    async Task<ServiceTechnician> Eligible(string id, string pin)
    {
        var tech = await db.ServiceTechnicians.FindAsync(id) ?? throw new KeyNotFoundException();
        Check(tech.Active && tech.Available && tech.Pins.Split(',',StringSplitOptions.TrimEntries).Contains(pin),
            "Select an available technician covering this PIN.");
        return tech;
    }

    async Task<(ServiceRental rental, DateTime when, int labour)> QuoteFor(string booking, string? scheduled)
    {
        var rental = (await Rentals()).SingleOrDefault(b => b.Id == booking) ?? throw new ArgumentException("Active rental required.");
        var now = Now;
        var when = scheduled == null ? now : Parse(scheduled);
        Check(when >= now, "Select a future service time in India.");
        return (rental,when,await Charge(rental,when));
    }

    [HttpGet(Customer + "/quote"), Authorize(Roles="customer")]
    public async Task<object> Quote(string booking, string? scheduled)
    {
        var (_,when,labour) = await QuoteFor(booking,scheduled);
        return new { when, labour, parts = 0 };
    }

    static bool ValidPhoto(string image)
    {
        if (image == null || image.Length > 1400000) return false;
        var prefix = image.StartsWith("data:image/jpeg;base64,") ? "data:image/jpeg;base64," : "data:image/png;base64,";
        if (!image.StartsWith(prefix)) return false;
        byte[] bytes;
        try { bytes = Convert.FromBase64String(image[prefix.Length..]); }
        catch (FormatException) { return false; }
        return bytes.Length is > 16 and <= 1048576 && (prefix.Contains("jpeg")
            ? bytes.AsSpan().StartsWith(new byte[]{255,216,255})
            : bytes.AsSpan().StartsWith(new byte[]{137,80,78,71,13,10,26,10}));
    }

    [HttpPost(Customer), Authorize(Roles="customer"), RequestSizeLimit(4500000)]
    public async Task<object> Create(ServiceInput input)
    {
        var v = input.Visit;
        Check(Issues.Contains(v.Issue) && v.Lat.HasValue == v.Lng.HasValue, "Invalid issue or location.");
        Check(input.Images.Length <= 3 && input.Images.All(ValidPhoto), "Use up to three JPG or PNG images of 1 MB each.");
        var tech = await Eligible(v.TechnicianId,v.Pin);
        var (rental,when,labour) = await QuoteFor(v.BookingId,v.Scheduled);
        Check(input.ExpectedCharge == labour, "Charge changed. Refresh the estimate.");
        var d = new ServiceDetail { Visit=v, Rental=rental, Technician=tech.Name, Contact=tech.Phone,
            Labour=labour, ServiceTime=when, Photos=input.Images.Length, Stage=1,
            Events=[new(Stages[0],Now), new(Stages[1] + " - " + tech.Name,Now)] };
        var row = new ServiceTicket { Id="SR-"+Guid.NewGuid().ToString("N"), Owner=Owner,
            OpenBooking=rental.Id, Created=Now, Payload=JsonSerializer.Serialize(d), Revision=1 };
        db.ServiceTickets.Add(row);
        if (d.Photos > 0) db.ServiceImages.Add(new() { Id=row.Id, Images=JsonSerializer.Serialize(input.Images) });
        await Save();
        return new { row.Id };
    }

    [HttpGet(Admin + "/{id}/images"), Authorize(Roles="admin")]
    public async Task<string[]> Images(string id) =>
        JsonSerializer.Deserialize<string[]>((await db.ServiceImages.FindAsync(id) ?? throw new KeyNotFoundException()).Images)!;

    [HttpPost(Customer + "/{id}"), Authorize(Roles="customer")]
    public Task<object> CustomerAction(string id, ServiceChange change) => UpdateTicket(id,change,false);
    [HttpPost(Admin + "/{id}"), Authorize(Roles="admin")]
    public Task<object> AdminAction(string id, ServiceChange change) => UpdateTicket(id,change,true);

    async Task<object> UpdateTicket(string id, ServiceChange change, bool admin)
    {
        var row = await db.ServiceTickets.FindAsync(id) ?? throw new KeyNotFoundException();
        if (!admin && row.Owner != Owner) throw new KeyNotFoundException();
        Check(row.Revision == change.Revision, "Request changed. Refresh first.");
        var d = Read(row);
        var now = Now;
        string label;
        switch(change.Action)
        {
            case "cancel" when d.Stage < 5:
                d.Stage=7;
                d.Parts=0;
                d.Labour=0;
                d.Approved=true;
                label=Stages[7];
                break;
            case "assign" when admin && d.Stage < 5:
                var tech = await Eligible(change.TechnicianId ?? "",d.Visit.Pin);
                d.Visit=d.Visit with { TechnicianId=tech.Id };
                d.Technician=tech.Name;
                d.Contact=tech.Phone;
                d.Stage=1;
                label=Stages[1]+" - "+tech.Name;
                break;
            case "parts" when admin && d.Stage < 5:
                Check(change.Parts == 0 || !string.IsNullOrWhiteSpace(change.Note), "List the parts being quoted.");
                d.Parts=decimal.Round(change.Parts,2);
                d.Note=change.Note;
                d.Approved=false;
                label="Updated quote awaiting customer approval";
                break;
            case "approve" when !admin && !d.Approved && d.Stage < 5:
                d.Approved=true;
                label="Quote approved by customer";
                break;
            case "advance" when admin && d.Stage < 6:
                if (d.Stage < 5) await Eligible(d.Visit.TechnicianId,d.Visit.Pin);
                if (d.Stage == 4)
                {
                    Check(d.Visit.Scheduled == null || now >= Parse(d.Visit.Scheduled), "The scheduled service time has not arrived.");
                    Check(d.Approved, "Customer approval required before repair.");
                    Check(await db.Bookings.AnyAsync(b => b.Id == row.OpenBooking && b.CustomerId == row.Owner && b.Status == "Active"),
                        "Rental is no longer active.");
                    var charge=await Charge(d.Rental,now);
                    d.ServiceTime=now;
                    if (charge != d.Labour)
                    {
                        d.Labour=charge;
                        d.Approved=false;
                        label="Service day changed. Customer approval required";
                        break;
                    }
                }
                label=Stages[++d.Stage];
                break;
            case "paid" when admin && d.Stage == 6 && !d.Paid && d.Labour+d.Parts>0:
                Check(!string.IsNullOrWhiteSpace(change.Note), "Provide the verified external payment reference.");
                Check(change.Note!.Length <= 100, "Use a shorter payment reference.");
                row.PaymentReference=change.Note.Trim();
                d.Paid=true;
                label="Payment recorded by administrator";
                break;
            case "rate" when !admin && d.Stage == 6 && d.Stars == 0 && change.Stars is >= 1 and <= 5:
                row.Stars=d.Stars=change.Stars;
                row.RatedTechnician=d.Visit.TechnicianId;
                label="Technician rated";
                break;
            default: throw new ArgumentException("Action unavailable for this service status.");
        }
        d.Events.Add(new(label,now));
        if (d.Stage >= 6) row.OpenBooking=null;
        row.Revision++;
        row.Payload=JsonSerializer.Serialize(d);
        await Save();
        return new { row.Id };
    }

    async Task Save()
    {
        try { await db.SaveChangesAsync(); }
        catch(DbUpdateException ex) when (ex.InnerException is MySqlConnector.MySqlException { Number:1062 })
        { throw new ArgumentException("This rental already has an open request or the technician phone is already registered."); }
    }
}
