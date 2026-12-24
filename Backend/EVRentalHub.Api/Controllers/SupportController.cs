using EVRentalHub.Api.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using System.Text.Json;

namespace EVRentalHub.Api.Controllers;

public record HelpInput(string Kind, string Language,[Required,MaxLength(150)] string Subject,
    [Required,MaxLength(1000)] string Body,string[]? Images);
public record HelpUpdate(string Action,[MaxLength(1000)] string? Body=null,int Stars=0);
public record AgentState(bool Online);

[ApiController, Route("api/customer/help"), Authorize(Roles="admin,customer")]
[ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
public class SupportController(AppDbContext db) : ControllerBase
{
    string Owner => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();
    bool Admin => User.IsInRole("admin");
    IQueryable<HelpThread> Visible() => Admin ? db.HelpThreads : db.HelpThreads.Where(t=>t.Owner==Owner);
    Task<bool> Online()
    {
        var now=DateTime.UtcNow;
        return db.HelpAgents.AnyAsync(a=>a.UntilUtc>now);
    }
    void Post(HelpThread thread,string sender,string body)
    {
        thread.Updated=DateTime.UtcNow;
        db.HelpPosts.Add(new(){Thread=thread.Id,Body=body.Trim(),Sender=sender,Sent=thread.Updated});
    }

    [HttpPost("presence"),Authorize(Roles="admin")]
    public async Task<object> Presence(AgentState state)
    {
        var agent=await db.HelpAgents.FindAsync(Owner);
        if(agent==null)db.HelpAgents.Add(agent=new(){Id=Owner});
        agent.UntilUtc=state.Online?DateTime.UtcNow.AddSeconds(35):DateTime.UnixEpoch;
        await db.SaveChangesAsync();
        return new {state.Online};
    }

    [HttpGet]
    public async Task<object> List([FromQuery]string? selected)
    {
        var admin=Admin;
        var threads=await (from t in Visible().AsNoTracking()
            join c in db.Customers on t.Owner equals c.Id
            join issue in db.Complaints on t.Id equals issue.Id into issues
            from issue in issues.DefaultIfEmpty()
            orderby t.Updated descending
            select new {t.Id,t.Kind,t.Subject,t.Language,status=issue==null?t.Status:issue.Status,t.Rating,t.Updated,t.Photos,
                customer=admin?c.Name:null,phone=admin && (t.Kind=="callback" || t.Kind=="incident")?c.Phone:null})
            .ToListAsync();
        var id=threads.FirstOrDefault(t=>t.Id==selected)?.Id;
        var posts=id==null?new List<HelpPost>():await db.HelpPosts.AsNoTracking()
            .Where(p=>p.Thread==id).OrderBy(p=>p.Id).ToListAsync();
        var contact=await db.Settings.Select(s=>new{s.SupportPhone,s.SupportEmail}).FirstOrDefaultAsync();
        return new {online=await Online(),threads,posts,contact};
    }

    [HttpGet("{id}/photos")]
    public async Task<object> Photos(string id)
    {
        var images=await Visible().Where(t=>t.Id==id).Select(t=>t.Evidence).SingleOrDefaultAsync();
        return JsonSerializer.Deserialize<string[]>(images??throw new KeyNotFoundException())!;
    }

    [HttpPost,Authorize(Roles="customer"),RequestSizeLimit(4500000)]
    public async Task<object> Create(HelpInput input)
    {
        if(input.Kind is not ("ticket" or "complaint" or "callback" or "chat") ||
           input.Language is not ("en" or "te" or "hi")) throw new ArgumentException("Invalid support request.");
        if(input.Kind=="chat" && !await Online())throw new ArgumentException("Chat is offline. Open a ticket instead.");
        var images=input.Images??[];
        if(images.Length>3 || !images.All(BikeServiceController.ValidPhoto))throw new ArgumentException("Use up to three JPG or PNG files, 1 MB each.");
        var c=await db.Customers.SingleOrDefaultAsync(c=>c.Id==Owner && c.Status=="Active")??throw new KeyNotFoundException();
        if(input.Kind=="callback" && string.IsNullOrWhiteSpace(c.Phone))throw new ArgumentException("Add a registered phone first.");
        var t=new HelpThread{Id="SUP-"+Guid.NewGuid().ToString("N")[..16],Owner=Owner,
            Subject=input.Subject.Trim(),Kind=input.Kind,Language=input.Language,Photos=images.Length,
            Evidence=images.Length==0?null:JsonSerializer.Serialize(images)};
        db.HelpThreads.Add(t);
        Post(t,"customer",input.Body);
        if(input.Kind=="complaint")db.Complaints.Add(new(){Id=t.Id,Customer=c.Name,Subject=t.Subject,
            Category="Customer support",Description=input.Body,Date=DateTime.UtcNow.AddMinutes(330).ToString("yyyy-MM-dd")});
        await db.SaveChangesAsync();
        return new {t.Id};
    }

    [HttpPost("{id}")]
    public async Task<object> Update(string id,HelpUpdate update)
    {
        var t=await Visible().SingleOrDefaultAsync(t=>t.Id==id)??throw new KeyNotFoundException();
        var complaint=t.Kind=="complaint"?await db.Complaints.FindAsync(id):null;
        if(complaint!=null)t.Status=complaint.Status;
        var closed=t.Status=="Resolved";
        switch(update.Action)
        {
            case "reply" when !closed && !string.IsNullOrWhiteSpace(update.Body):
                Post(t,Admin?"agent":"customer",update.Body);
                break;
            case "review" when Admin && t.Status=="Open":
            case "resolve" when Admin && !closed:
            case "reopen" when !Admin && closed:
                t.Status=update.Action=="resolve"?"Resolved":update.Action=="review"?"In review":"Open";
                Post(t,"status",t.Status);
                if(complaint!=null)complaint.Status=t.Status;
                break;
            case "rate" when !Admin && closed && t.Rating==null && update.Stars is >=1 and <=5:
                t.Rating=update.Stars;
                break;
            default: throw new ArgumentException("This action is unavailable. Refresh and try again.");
        }
        await db.SaveChangesAsync();
        return new {t.Id};
    }
}
