using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;
namespace EVRentalHub.Api.Services;

public static class LoyaltyPricing
{
    public static string Current(Customer customer,LoyaltyAccount? wallet)
        => wallet?.Plan==customer.Membership && wallet?.UntilUtc<=DateTime.UtcNow?"None":customer.Membership;

    public record Credit(string Booking,string Bike,string Label,decimal Amount);
    public static async Task<List<Credit>> Credits(AppDbContext db,Customer customer,LoyaltyAccount wallet)
    {
        var plans=await db.MembershipPlans.AsNoTracking().ToListAsync();
        var current=Current(customer,wallet);
        var plan=plans.FirstOrDefault(x=>x.Name==current);
        var activated=await db.LoyaltyEntries.Where(e=>e.Owner==customer.Id && e.Benefit==current && e.Points==0 &&
            e.Status=="Activated").OrderByDescending(x=>x.Processed).Select(x=>x.Processed).FirstOrDefaultAsync();
        var offers=await db.Offers.AsNoTracking().Where(o=>o.Active).ToListAsync();
        var bookings=await (from r in db.Bookings.AsNoTracking() join b in db.Bikes on r.BikeId equals b.Id
            where r.CustomerId==customer.Id && r.Status!="Cancelled"
            orderby r.Start,r.Id select new {r.Id,r.Amount,r.DriverCharge,r.Status,r.PaymentStatus,r.Start,r.Plan,r.BikeName,b.Category,r.CreatedAt}).ToListAsync();
        var choices=new List<Credit>();
        foreach(var r in bookings.Where(r=>r.Status=="Completed" && r.PaymentStatus=="Paid"))
        {
            var basis=r.Amount-r.DriverCharge;
            if(basis<=0) continue;
            void Add(string label,string discount)
            {
                var match=Regex.Match(discount,@"^\s*(?:₹|INR\s*)?(\d+(?:\.\d+)?)\s*(%?)",RegexOptions.IgnoreCase);
                if(!match.Success||!decimal.TryParse(match.Groups[1].Value,System.Globalization.NumberStyles.Number,
                    System.Globalization.CultureInfo.InvariantCulture,out var number) || number<=0 || number>1000000)return;
                var amount=match.Groups[2].Value=="%"?basis*Math.Min(100m,number)/100m:number;
                choices.Add(new(r.Id,r.BikeName,label,decimal.Round(Math.Min(amount,basis),2)));
            }
            if(plan!=null && (activated==null || DateTime.TryParse(r.Start,out var start) && start>=activated.Value.AddMinutes(330))
                && (!plan.Discount.Contains("cargo",StringComparison.OrdinalIgnoreCase)||r.Category=="Cargo"))
                Add("Member · "+current,plan.Discount);
            foreach(var offer in offers){
                var code=offer.Code.ToUpperInvariant();
                if(code=="RIDER2026" || (code=="RIDEFIRST" && r.Id!=bookings[0].Id) ||
                    (code=="DELIVERMORE" && (r.Plan!="Monthly" || current!="Delivery Max")) ||
                    (code=="WEEKEND15" && (r.Plan!="Daily" || !DateTime.TryParse(r.CreatedAt,out var date) ||
                        date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday))))continue;
                Add("Coupon · "+code,offer.Discount);
            }
        }
        return choices;
    }
}
