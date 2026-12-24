using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;
public record RewardAction(string Action,[MaxLength(60)]string Value="",[MaxLength(100)]string Reference="",int Revision=0,decimal Amount=0);

[ApiController,Authorize,ResponseCache(NoStore=true,Location=ResponseCacheLocation.None)]
public class LoyaltyController(AppDbContext db):ControllerBase
{
    const string RouteCustomer="api/customer/loyalty", RouteAdmin="api/admin/loyalty";
    const int Ride=120, Referral=250, Swap=250;
    string Owner=>User.FindFirstValue(ClaimTypes.NameIdentifier)??throw new UnauthorizedAccessException();
    static void Need(bool ok,string error){if(!ok)throw new ArgumentException(error);}
    async Task<LoyaltyAccount> Account(string id)
    {
        var wallet=await db.LoyaltyAccounts.FindAsync(id);
        if(wallet!=null)return wallet;
        wallet=new(){Id=id};
        db.LoyaltyAccounts.Add(wallet);
        await Save();
        return wallet;
    }
    async Task Save(){
        try { await db.SaveChangesAsync(); }
        catch(DbUpdateConcurrencyException){throw new ArgumentException("Rewards changed. Refresh to continue.");}
        catch(DbUpdateException e) when(e.InnerException is MySqlConnector.MySqlException {Number:1062})
        {throw new ArgumentException("Already recorded. Refresh to check the reference.");}
    }
    record Invite(string Id,DateTime? Linked,bool Qualified);
    record Balance(int Trips,int Earned,int Available,List<Invite> Invites);
    async Task<Balance> Points(LoyaltyAccount wallet)
    {
        var paid=db.Bookings.Where(b=>b.Status=="Completed" && b.PaymentStatus=="Paid" && b.Amount>0);
        var trips=await paid.CountAsync(b=>b.CustomerId==wallet.Id);
        var invites=await db.LoyaltyAccounts.Where(w=>w.Sponsor==wallet.Id)
            .OrderByDescending(w=>w.Linked).Select(w=>new Invite(w.Code,w.Linked,paid.Any(b=>b.CustomerId==w.Id))).ToListAsync();
        var earned=trips*Ride+(invites.Count(i=>i.Qualified)+(wallet.Sponsor!=null&&trips>0?1:0))*Referral;
        var spent=await db.LoyaltyEntries.Where(e=>e.Owner==wallet.Id&&e.Status!="Declined").SumAsync(e=>e.Points);
        return new(trips,earned,earned-spent,invites.Select(i=>i with{Id=i.Id[^4..]}).ToList());
    }
    [HttpGet(RouteCustomer+"/term"),Authorize(Roles="customer")]
    public async Task<object> Term()
    {
        var customer=await db.Customers.AsNoTracking().SingleAsync(x=>x.Id==Owner);
        var wallet=await db.LoyaltyAccounts.AsNoTracking().SingleOrDefaultAsync(x=>x.Id==Owner);
        return new{plan=LoyaltyPricing.Current(customer,wallet),until=wallet?.Plan==customer.Membership?wallet.UntilUtc:null};
    }
    [HttpGet(RouteCustomer),Authorize(Roles="customer")]
    public async Task<object> Dashboard()
    {
        var c=await db.Customers.SingleAsync(x=>x.Id==Owner && x.Status=="Active");
        var w=await Account(c.Id);
        var plan=LoyaltyPricing.Current(c,w);
        var history=await db.LoyaltyEntries.Where(e=>e.Owner==c.Id).OrderByDescending(e=>e.Created)
            .Select(e=>new{e.Id,e.Benefit,e.Previous,e.Fee,e.Points,e.Status,e.Created,e.Processed}).ToListAsync();
        var credits=await LoyaltyPricing.Credits(db,c,w);
        return new{w.Code,w.Revision,linked=w.Sponsor!=null,canRefer=w.Sponsor==null&&!await db.Bookings.AnyAsync(b=>b.CustomerId==c.Id),
            balance=await Points(w),ride=Ride,referral=Referral,swap=Swap,plan,until=w.Plan==c.Membership?w.UntilUtc:null,
            history,credits=credits.Where(x=>!history.Any(e=>e.Previous==x.Booking && e.Status!="Declined")),
            plans=await db.MembershipPlans.OrderBy(p=>p.Price).ToListAsync(),
            offers=await db.Offers.Where(o=>o.Active&&o.Code!="RIDER2026").Select(o=>new{o.Title,o.Discount,o.Code}).ToListAsync()};
    }
    [HttpPost(RouteCustomer),Authorize(Roles="customer")]
    public async Task<object> RequestBenefit(RewardAction input)
    {
        var c=await db.Customers.SingleAsync(x=>x.Id==Owner&&x.Status=="Active");
        var w=await Account(c.Id);
        Need(w.Revision==input.Revision,"Refresh your wallet.");
        var entries=db.LoyaltyEntries.Where(e=>e.Owner==c.Id&&e.Status=="Pending");
        var e=new LoyaltyEntry{Owner=c.Id};
        switch(input.Action)
        {
            case "refer":
                Need(w.Sponsor==null&&!await db.Bookings.AnyAsync(b=>b.CustomerId==c.Id),"Apply a friend’s code before your first booking.");
                var sponsor=await db.LoyaltyAccounts.SingleOrDefaultAsync(x=>x.Code==input.Value.Trim().ToUpperInvariant());
                Need(sponsor!=null&&sponsor.Id!=c.Id&&sponsor.Sponsor!=c.Id,"Choose a valid friend's referral code.");
                w.Sponsor=sponsor!.Id; w.Linked=DateTime.UtcNow;
                break;
            case "swap":
                Need((await Points(w)).Available>=Swap,"Not enough points.");
                e.Benefit="Free battery swap";e.Points=Swap;
                db.LoyaltyEntries.Add(e);break;
            case "plan":
                Need(!await entries.AnyAsync(x=>x.Points==0&&!x.Benefit.Contains("·")),"A plan request is pending.");
                var plan=await db.MembershipPlans.SingleOrDefaultAsync(p=>p.Name==input.Value);
                Need(!input.Value.Contains("·"),"Unsupported plan name.");
                Need(plan!=null || input.Value=="None"&&c.Membership!="None","Unknown membership.");
                Need((plan?.Price??0)==input.Amount,"Refresh to see the current fee.");
                e.Previous=c.Membership;e.Benefit=input.Value;e.Fee=plan?.Price??0;
                db.LoyaltyEntries.Add(e);break;
            case "credit":
                Need(!await db.LoyaltyEntries.AnyAsync(x=>x.Owner==c.Id&&x.Previous==input.Reference&&x.Status!="Declined"),"Credit already requested.");
                var item=(await LoyaltyPricing.Credits(db,c,w)).SingleOrDefault(x=>x.Booking==input.Reference&&x.Label==input.Value);
                Need(item!=null&&item.Amount==input.Amount,"This offer has changed.");
                e.Benefit=item!.Label;e.Previous=item.Booking;e.Fee=item.Amount;
                db.LoyaltyEntries.Add(e);break;
            default:throw new ArgumentException("Unknown action.");
        }
        w.Revision++;await Save();
        return new {w.Revision};
    }
    [HttpGet(RouteAdmin),Authorize(Roles="admin")]
    public async Task<object> Queue()=>await (from e in db.LoyaltyEntries join c in db.Customers on e.Owner equals c.Id
        orderby e.Created descending select new{c.Name,entry=e}).ToListAsync();

    [HttpPost(RouteAdmin+"/{id}"),Authorize(Roles="admin")]
    public async Task<object> Process(string id,RewardAction input)
    {
        var e=await db.LoyaltyEntries.FindAsync(id)??throw new KeyNotFoundException();
        Need(e.Status=="Pending" && input.Action is "fulfil" or "decline","Request already handled.");
        var c=await db.Customers.SingleAsync(c=>c.Id==e.Owner);
        var w=await Account(c.Id);
        if(input.Action=="decline") e.Status="Declined";
        else{
            Need(c.Status=="Active","Account is not active.");
            if(e.Fee>0||e.Points>0){
                Need(!string.IsNullOrWhiteSpace(input.Reference),"Enter the verified external reference.");
                e.Reference=input.Reference.Trim();
            }
            if(e.Points>0){
                Need((await Points(w)).Available>=0,"Points are no longer available.");
                e.Status="Redeemed";
            }
            else if(e.Benefit.Contains("·")){
                Need((await LoyaltyPricing.Credits(db,c,w)).Any(x=>x.Booking==e.Previous&&x.Label==e.Benefit&&x.Amount==e.Fee),"Credit no longer eligible.");
                e.Status="Credited";
            }
            else{
                Need(c.Membership==e.Previous,"Plan changed. Decline and request again.");
                var plan=await db.MembershipPlans.SingleOrDefaultAsync(p=>p.Name==e.Benefit);
                Need(e.Benefit=="None"||plan!=null&&plan.Price==e.Fee,"Plan or fee changed.");
                var now=DateTime.UtcNow;
                var start=w.Plan==e.Benefit&&w.UntilUtc>now?w.UntilUtc.Value:now;
                w.UntilUtc=plan?.Period.Trim().ToLowerInvariant() switch{
                    null=>null,"month" or "monthly"=>start.AddMonths(1),"year" or "yearly"=>start.AddYears(1),
                    "week" or "weekly"=>start.AddDays(7),_=>throw new ArgumentException("Unsupported plan period.")};
                c.Membership=e.Benefit;w.Plan=e.Benefit;
                e.Status=plan==null?"Cancelled":start>now?"Renewed":"Activated";
            }
        }
        e.Processed=DateTime.UtcNow;w.Revision++;
        await Save();return new{e.Status};
    }
}
