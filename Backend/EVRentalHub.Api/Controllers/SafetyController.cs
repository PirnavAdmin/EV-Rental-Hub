using EVRentalHub.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;

namespace EVRentalHub.Api.Controllers;

public record ContactInput([Required,MaxLength(60)] string Name,
    [Required,RegularExpression(@"^\+[1-9][0-9]{7,14}$")] string Phone);
public record IncidentInput(string Category,[MaxLength(20)] string? Booking,
    [Required,MaxLength(700)] string Description,[MaxLength(150)] string? Place,
    DateTimeOffset? Occurred,string[]? Photos,string Language="en");

[ApiController,Route("api/customer/safety"),Authorize(Roles="customer")]
[ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
public class SafetyController(AppDbContext db):ControllerBase
{
    string Owner=>User.FindFirstValue(ClaimTypes.NameIdentifier)??throw new UnauthorizedAccessException();
    static readonly string[] Categories=["Accident","Stolen bike","Missing bike","Lost keys","Lost charger",
        "Emergency bike replacement","Insurance claim request","Helmet replacement"];
    [HttpGet]
    public async Task<object> Dashboard()
    {
        var contacts=await db.TrustedContacts.Where(x=>x.Owner==Owner).OrderBy(x=>x.Name)
            .Select(x=>new{x.Id,x.Name,x.Phone}).ToListAsync();
        var rides=await db.Bookings.Where(b=>b.CustomerId==Owner && (b.Status=="Active"||b.Status=="Completed"))
            .OrderByDescending(b=>b.Status=="Active").ThenByDescending(b=>b.Start)
            .Select(b=>new{b.Id,b.BikeName,b.Status}).ToListAsync();
        return new {contacts,rides,categories=Categories,support=await db.Settings.Select(s=>s.SupportPhone).FirstOrDefaultAsync()};
    }
    [HttpPost("contacts")]
    public async Task<object> Add(ContactInput input)
    {
        if(await db.TrustedContacts.AnyAsync(c=>c.Owner==Owner&&c.Phone==input.Phone))
            throw new ArgumentException("This contact number is already saved.");
        var contact=new TrustedContact{Owner=Owner,Name=input.Name.Trim(),Phone=input.Phone};
        db.TrustedContacts.Add(contact);
        await db.SaveChangesAsync();
        return new{contact.Id};
    }
    [HttpPost("contacts/{id}/remove")]
    public async Task<object> Remove(string id)
    {
        var contact=await db.TrustedContacts.SingleOrDefaultAsync(c=>c.Id==id&&c.Owner==Owner)??throw new KeyNotFoundException();
        db.TrustedContacts.Remove(contact);
        await db.SaveChangesAsync();
        return new{contact.Id};
    }
    [HttpPost("incidents"),RequestSizeLimit(4500000)]
    public async Task<object> Report(IncidentInput input)
    {
        if(!Categories.Contains(input.Category)||input.Language is not ("en" or "hi" or "te"))
            throw new ArgumentException("Choose an incident type.");
        var photos=input.Photos??[];
        if(photos.Length>3||!photos.All(BikeServiceController.ValidPhoto))throw new ArgumentException("Choose up to three JPEG or PNG images of 1 MB each.");
        if(input.Occurred>DateTimeOffset.UtcNow)throw new ArgumentException("The incident time cannot be in the future.");
        if(!await db.Customers.AnyAsync(c=>c.Id==Owner&&c.Status=="Active"))return Forbid();
        var ride=string.IsNullOrEmpty(input.Booking)?null:await db.Bookings.SingleOrDefaultAsync(b=>
            b.Id==input.Booking&&b.CustomerId==Owner&&(b.Status=="Active"||b.Status=="Completed"))??throw new KeyNotFoundException();
        if(input.Category is "Emergency bike replacement" or "Helmet replacement" && ride?.Status!="Active")
            throw new ArgumentException("Select an active rental for replacement.");
        if(input.Category=="Insurance claim request"&&ride==null)throw new ArgumentException("Choose the affected rental.");
        var now=DateTime.UtcNow;
        var thread=new HelpThread{Id="SOS-"+Guid.NewGuid().ToString("N")[..16],Owner=Owner,Kind="incident",
            Subject=input.Category+(ride==null?"":" · "+ride.Id),Updated=now,Language=input.Language,
            Photos=photos.Length,Evidence=photos.Length==0?null:JsonSerializer.Serialize(photos)};
        db.HelpThreads.Add(thread);
        var details=new List<string>();
        if(ride!=null)details.Add(ride.BikeName+" · "+ride.Id);
        if(input.Occurred!=null)details.Add(input.Occurred.Value.ToOffset(TimeSpan.FromMinutes(330)).ToString("dd MMM yyyy HH:mm")+" IST");
        if(!string.IsNullOrWhiteSpace(input.Place))details.Add(input.Place.Trim());
        if(details.Count>0)db.HelpPosts.Add(new(){Thread=thread.Id,Sender="customer",Body=string.Join("\n",details),Sent=now});
        db.HelpPosts.Add(new(){Thread=thread.Id,Sender="customer",Body=input.Description.Trim(),Sent=now});
        await db.SaveChangesAsync();
        return new{thread.Id};
    }
}
