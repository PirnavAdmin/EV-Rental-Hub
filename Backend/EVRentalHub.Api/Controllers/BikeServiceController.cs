using Microsoft.AspNetCore.DataProtection;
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
    [Range(-90,90)] double? Lat, [Range(-180,180)] double? Lng, string? Scheduled, bool Doorstep=false);

public record ServiceInput(ServiceVisit Visit, string[] Images, int ExpectedCharge);
public record ServiceChange(int Revision, string Action, string? TechnicianId = null,
    [Range(0,1000000)] decimal Parts = 0, [MaxLength(500)] string? Note = null, int Stars = 0,
    [Range(0,1000000)] decimal Earnings=0, RepairItem[]? Items=null,string[]? Images=null,[MaxLength(6)] string? Code=null,
    [Range(-90,90)] double? Lat=null,[Range(-180,180)] double? Lng=null, string? Eta=null);
public record RepairItem([Required,MaxLength(80)] string Name,[Range(0.01,1000000)] decimal Amount);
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
    public RepairItem[] Items {get;set;}=[];
    public bool Rejected {get;set;}
    public bool Reassign {get;set;}
    public string? Review {get;set;}
    public string? Inspection {get;set;}
    public string? Repair {get;set;}
    public DateTime? Before {get;set;}
    public DateTime? After {get;set;}
    public DateTime? CodeSent {get;set;}
    public DateTime? Closed {get;set;}
    public DateTime? Located {get;set;}
    public double? Latitude {get;set;}
    public double? Longitude {get;set;}
    public DateTime? Eta {get;set;}
    public int Stage { get; set; }
    public int Stars { get; set; }
    public int Photos { get; set; }
    public decimal? Earnings {get;set;}
    public bool Paid { get; set; }
    public List<ServiceEvent> Events { get; set; } = [];
}

[ApiController, Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public partial class BikeServiceController(AppDbContext db, IDataProtectionProvider protector, IWebHostEnvironment env, IConfiguration config) : ControllerBase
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
        var profile = admin ? null : await db.Customers.AsNoTracking().Where(c => c.Id == owner)
            .Select(c => new { c.Name, c.Area }).SingleOrDefaultAsync();
        var shifts=await db.RepairShifts.AsNoTracking().ToDictionaryAsync(s=>s.Id);
        var worker=admin?null:await Worker();
        foreach(var t in techs)
        {
            if(!shifts.TryGetValue(t.Id,out var shift)) continue;
            t.Account=admin?shift.Account:null;
            t.Opens=shift.Opens;
            t.Closes=shift.Closes;
            t.OutsideHours=!OnDuty(shift,Now);
            t.Busy=shift.Job!=null;
        }
        var portraits = await (from photo in db.TechnicianPortraits.AsNoTracking()
                               join tech in db.ServiceTechnicians on photo.Id equals tech.Id
                               where admin || tech.Active
                               select photo).ToDictionaryAsync(p => p.Id, p => p.DataUrl);
        foreach (var tech in techs) tech.Photo = portraits.GetValueOrDefault(tech.Id);
        var query = db.ServiceTickets.AsNoTracking();
        var rows = await query.Where(x => admin || x.Owner == owner).OrderByDescending(x => x.Created).ToListAsync();
        object TicketView(ServiceTicket x,bool internalView)
        {
            var detail=Read(x);
            if(!internalView)detail.Earnings=null;
            return new { x.Id,x.Revision,detail };
        }
        var jobs=worker==null ? new List<ServiceTicket>() :
            (await query.Where(x=>x.Owner!=owner).OrderByDescending(x=>x.Created).ToListAsync())
            .Where(x=>Read(x).Visit.TechnicianId==worker.Id).ToList();
        var reviews=(await query.Where(x=>x.Stars!=null).Select(x=>new { x.RatedTechnician,x.Stars,x.Payload }).ToListAsync())
            .ToLookup(x=>x.RatedTechnician,x=>new {x.Stars,comment=JsonSerializer.Deserialize<ServiceDetail>(x.Payload)!.Review});
        var scores = await query.Where(x => x.RatedTechnician != null && x.Stars != null)
            .GroupBy(x => x.RatedTechnician)
            .Select(g => new { Id = g.Key!, Average = g.Average(x => (double)x.Stars!.Value) })
            .ToDictionaryAsync(x => x.Id, x => Math.Round(x.Average,1));
        return new {
            profile, workerId=worker?.Id,
            jobs=jobs.Select(x=>TicketView(x,true)),
            supportPhone=await db.Settings.Select(s=>s.SupportPhone).FirstOrDefaultAsync(),
            supportWhatsApp=config["ServiceSupport:WhatsApp"],
            technicians = techs.Select(t => new { info = t, reviews=reviews[t.Id], rating = scores.TryGetValue(t.Id, out var r) ? (double?)r : null }),
            tickets = rows.Select(x=>TicketView(x,admin)),
            rentals = admin ? new List<ServiceRental>() : await Rentals(), issues = Issues, stages = Stages,
            daily = 500, today = Now.ToString("yyyy-MM-dd")
        };
    }

    [HttpPost(Admin + "/technicians"), Authorize(Roles="admin")]
    public async Task<object> SaveTechnician(ServiceTechnician input)
    {
        Check(input.Lat.HasValue == input.Lng.HasValue, "Provide both service coordinates or neither.");
        input.Area = string.Join(", ", input.Area.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries)
            .Distinct(StringComparer.OrdinalIgnoreCase));
        Check(input.Area.Length is > 0 and <= 120, "Enter service areas separated by commas (up to 120 characters).");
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
        await SaveShift(input);
        if (input.Photo != null)
        {
            var portrait = await db.TechnicianPortraits.FindAsync(input.Id);
            if (input.Photo == "")
            {
                if (portrait != null) db.TechnicianPortraits.Remove(portrait);
            }
            else
            {
                Check(input.Photo.Length <= 90000 && ValidPhoto(input.Photo), "Provide a small JPG or PNG profile photo.");
                if (portrait == null) db.TechnicianPortraits.Add(new() { Id = input.Id, DataUrl = input.Photo });
                else portrait.DataUrl = input.Photo;
            }
        }
        await Save();
        return new { input.Id };
    }

    async Task<ServiceTechnician> Eligible(string id, string pin,DateTime? visit=null,string? job=null)
    {
        var tech = await db.ServiceTechnicians.FindAsync(id) ?? throw new KeyNotFoundException();
        var shift=await db.RepairShifts.FindAsync(id);
        Check(shift?.Job==null || shift.Job==job,"Technician is busy.");
        if(shift?.Job==null) Check(tech.Available && OnDuty(shift,visit??Now),"Technician offline or outside working hours.");
        Check(tech.Active && tech.Pins.Split(',',StringSplitOptions.TrimEntries).Contains(pin),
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

    internal static bool ValidPhoto(string image)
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
        var (rental,when,labour) = await QuoteFor(v.BookingId,v.Scheduled);
        var tech=await Eligible(v.TechnicianId,v.Pin,when);
        Check((await db.RepairShifts.FindAsync(tech.Id))?.Account!=Owner,"Choose another technician.");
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

    async Task<object> UpdateTicket(string id, ServiceChange change, bool admin,bool worker=false)
    {
        var row = await db.ServiceTickets.FindAsync(id) ?? throw new KeyNotFoundException();
        if (!admin && !worker && row.Owner != Owner) throw new KeyNotFoundException();
        Check(row.Revision == change.Revision, "Request changed. Refresh first.");
        var d = Read(row);
        var now = Now;
        var shift=await db.RepairShifts.FindAsync(d.Visit.TechnicianId);
        if(worker && (row.Owner==Owner || (await Worker())?.Id!=d.Visit.TechnicianId)) throw new KeyNotFoundException();
        var staff=worker||admin;
        string label;
        if(worker) Check(!d.Reassign,"This job is pending reassignment.");
        switch(change.Action)
        {
            case "cancel" when !worker && d.Stage < 5:
                d.Stage=7;
                d.Reassign=false; d.Items=[]; d.Note=null;
                d.Parts=0;
                d.Labour=0;
                d.Approved=true;
                label=Stages[7]+" "+change.Note;
                break;
            case "assign" when admin && d.Stage < 5:
                var tech = await Eligible(change.TechnicianId ?? "",d.Visit.Pin,d.ServiceTime>now?d.ServiceTime:now);
                Check((await db.RepairShifts.FindAsync(tech.Id))?.Account!=row.Owner,"Choose another technician.");
                Check(tech.Id!=d.Visit.TechnicianId,"Choose another technician.");
                d.Reassign=false;
                d.Inspection=null;
                d.Items=[]; d.Note=null; d.Parts=0; d.Approved=true; d.Rejected=false;
                d.Visit=d.Visit with { TechnicianId=tech.Id };
                d.Technician=tech.Name;
                d.Contact=tech.Phone;
                d.Stage=1;
                label=Stages[1]+" - "+tech.Name;
                break;
            case "reassign" when !admin && d.Stage<5 && !d.Reassign:
                d.Reassign=true;
                label=(worker?"Technician declined":"Another technician requested")+" "+change.Note;
                break;
            case "location" when worker && d.Stage is 2 or 3 && !d.Reassign:
                Check(change.Lat.HasValue && change.Lng.HasValue,"Location required.");
                d.Latitude=change.Lat; d.Longitude=change.Lng; d.Located=now;
                if(change.Eta!=null)d.Eta=string.IsNullOrEmpty(change.Eta)?null:Parse(change.Eta);
                else if(d.Eta<=now)d.Eta=null;
                Check(d.Eta==null || (d.Eta>now && d.Eta<=now.AddHours(24)),"Enter a future ETA within 24 hours.");
                label="Technician shared position";
                break;
            case "stopSharing" when worker && d.Stage is 2 or 3:
                d.Latitude=d.Longitude=null; d.Located=d.Eta=null;
                label="Technician stopped sharing location";
                break;
            case "inspect" when staff && d.Stage==4 && d.Inspection==null:
                Check(!string.IsNullOrWhiteSpace(change.Note),"Enter inspection details.");
                d.Inspection=change.Note;
                label="Bike inspected";
                break;
            case "before" when staff && d.Stage==4 && d.Before==null:
            case "after" when staff && d.Stage==5 && d.After==null && d.CodeSent==null:
                Check(change.Images is {Length:>=1 and <=3} && change.Images.All(ValidPhoto),"Select 1–3 JPG or PNG files under 1 MB each.");
                var before=change.Action=="before";
                db.ServiceImages.Add(new(){Id=row.Id+(before?"B":"A"),Images=JsonSerializer.Serialize(change.Images)});
                if(before)d.Before=now; else d.After=now;
                label=before?"Before repair photos":"After repair photos";
                break;
            case "parts" when staff && d.Stage < 5 && !d.Reassign:
                Check(change.Items is {Length:<=20} && change.Items.All(p=>p!=null && decimal.Round(p.Amount,2)==p.Amount),"Provide itemized costs.");
                d.Items=change.Items!;
                d.Parts=d.Items.Sum(p=>p.Amount);
                Check(d.Parts<=1000000,"Invalid quote total.");
                d.Note=string.Join(", ",d.Items.Select(i=>i.Name));
                d.Approved=false;
                d.Rejected=false;
                label="Updated quote awaiting customer approval · INR "+(d.Parts+d.Labour);
                break;
            case "reject" when !staff && !d.Approved && !d.Rejected && d.Stage<5:
                d.Rejected=true;
                label="Quote rejected by customer";
                break;
            case "approve" when !staff && !d.Approved && !d.Rejected && d.Stage < 5:
                d.Approved=true;
                label="Quote approved by customer";
                break;
            case "finish" when staff && d.Stage==5:
                Check(worker || shift?.Account==null,"The assigned technician must request the code.");
                if(d.CodeSent==null){
                    Check(!string.IsNullOrWhiteSpace(change.Note),"Describe the completed repair.");
                    d.Repair=change.Note;
                    d.Events.Add(new("Repair completed",now));
                }
                await SendCode(row,d);
                label="Awaiting customer OTP verification";
                break;
            case "verify" when staff && d.Stage==5 && d.CodeSent!=null:
                Check(worker || shift?.Account==null,"The assigned technician must verify this code.");
                await VerifyCode(row,change.Code);
                d.Stage=6;
                d.Closed=now;
                d.Events.Add(new("OTP verified",now));
                label="Service closed";
                break;
            case "advance" when staff && d.Stage is >=1 and <5 && !d.Reassign:
                await Eligible(d.Visit.TechnicianId,d.Visit.Pin,now,id);
                if(d.Stage==1){
                    if(shift==null) db.RepairShifts.Add(shift=new(){Id=d.Visit.TechnicianId});
                    shift.Job=id;
                }
                if (d.Stage == 4)
                {
                    Check(d.Visit.Scheduled == null || now >= Parse(d.Visit.Scheduled), "The scheduled service time has not arrived.");
                    Check(d.Inspection!=null,"Record an inspection first.");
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
            case "earnings" when admin && d.Stage==6 && d.Earnings==null:
                Check(change.Earnings>0 && decimal.Round(change.Earnings,2)==change.Earnings,"Enter verified technician earnings.");
                d.Earnings=change.Earnings;
                label="Technician earnings recorded";
                break;
            case "paid" when admin && d.Stage == 6 && !d.Paid && d.Labour+d.Parts>0:
                Check(!string.IsNullOrWhiteSpace(change.Note), "Provide the verified external payment reference.");
                Check(change.Note!.Length <= 100, "Use a shorter payment reference.");
                row.PaymentReference=change.Note.Trim();
                d.Paid=true;
                label="Payment recorded by administrator";
                break;
            case "rate" when !staff && d.Stage == 6 && d.Stars == 0 && change.Stars is >= 1 and <= 5:
                d.Review=change.Note;
                row.Stars=d.Stars=change.Stars;
                row.RatedTechnician=d.Visit.TechnicianId;
                label="Technician rated";
                break;
            default: throw new ArgumentException("Action unavailable for this service status.");
        }
        if(d.Stage>=6 || d.Reassign || change.Action=="assign"){
            if(shift?.Job==id) shift.Job=null;
        }
        if(d.Stage is not (2 or 3) || d.Reassign){
            d.Latitude=d.Longitude=null; d.Located=d.Eta=null;
        }
        if(change.Action=="location" && d.Events.LastOrDefault()?.Label==label)
            d.Events[^1]=new(label,now);
        else d.Events.Add(new(label,now));
        if (d.Stage >= 6) row.OpenBooking=null;
        row.Revision++;
        row.Payload=JsonSerializer.Serialize(d);
        await Save();
        return new { row.Id };
    }

    async Task Save()
    {
        try { await db.SaveChangesAsync(); }
        catch(DbUpdateConcurrencyException) { throw new ArgumentException("Service changed. Refresh and retry."); }
        catch(DbUpdateException ex) when (ex.InnerException is MySqlConnector.MySqlException { Number:1062 })
        { throw new ArgumentException("This rental already has an open request or the technician phone is already registered."); }
    }
}
