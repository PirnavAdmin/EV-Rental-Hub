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
        var settings=await ReferralRules.GetSettingsAsync(db);
        var week=ReferralRules.GetCurrentWeekIst();
        var invitedIds=await db.LoyaltyAccounts.AsNoTracking().Where(x=>x.Sponsor==customer.Id).Select(x=>x.Id).ToListAsync();
        var weeklyQualified=0;
        if(invitedIds.Count>0 && settings.Enabled)
        {
            var refBookings=await db.Bookings.AsNoTracking()
                .Where(b=>invitedIds.Contains(b.CustomerId) && b.Status=="Completed" && b.PaymentStatus=="Paid" && (b.Amount-b.DriverCharge)>0)
                .ToListAsync();
            weeklyQualified=refBookings
                .GroupBy(b=>b.CustomerId)
                .Select(g=>g.OrderBy(b=>b.Start).ThenBy(b=>b.Id).First())
                .Count(b=>ReferralRules.IsBookingInWeek(b,week) && (b.Amount-b.DriverCharge)>=settings.MinEligibleBookingAmount && ReferralRules.IsPlanEligible(b.Plan,settings));
        }
        var weeklyPct=ReferralRules.ComputeWeeklyDiscountPct(weeklyQualified,settings);
        var bookings=await (from r in db.Bookings.AsNoTracking() join b in db.Bikes on r.BikeId equals b.Id
            where r.CustomerId==customer.Id && r.Status!="Cancelled"
            orderby r.Start,r.Id select new {r.Id,r.Amount,r.DriverCharge,r.Status,r.PaymentStatus,r.Start,r.End,r.Plan,r.BikeName,b.Category,r.CreatedAt}).ToListAsync();
        var choices=new List<Credit>();
        var firstBookingId=bookings.FirstOrDefault()?.Id;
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
            // Rupee reward balance redemption (strictly capped at ₹500 per booking and never exceeding eligible rental amount)
            var walletOverview=await ReferralRules.SyncAndBuildRewardOverviewAsync(db,customer,wallet,settings);
            var maxRewardCredit=ReferralRules.ComputeMaxBookingDiscount(walletOverview.AvailableRewards,basis,settings.MaxReferralDiscountPerBooking);
            if(maxRewardCredit>0)
            {
                choices.Add(new(r.Id,r.BikeName,$"Rewards · Wallet discount (max ₹{ReferralRules.HardMaxReferralDiscount:0})",maxRewardCredit));
            }
            if(weeklyPct>0 && ReferralRules.IsCampaignActive(settings,week.ServerUtc) && basis>=settings.MinEligibleBookingAmount && ReferralRules.IsPlanEligible(r.Plan,settings))
            {
                var isWeekly=string.Equals(r.Plan,"Weekly",StringComparison.OrdinalIgnoreCase);
                if(isWeekly || string.Equals(settings.NonWeeklyMode,"NextBooking",StringComparison.OrdinalIgnoreCase))
                {
                    var amount=ReferralRules.ComputeDiscountAmount(basis,weeklyPct);
                    if(amount>0)
                        choices.Add(new(r.Id,r.BikeName,$"Referral · {weeklyQualified} {(weeklyQualified==1?"friend":"friends")} ({weeklyPct}%)",amount));
                }
            }
            // Welcome benefit for referred new customer on their first eligible booking (flat OR percent, never both automatically)
            if(wallet.Sponsor!=null && r.Id==firstBookingId && ReferralRules.IsCampaignActive(settings,week.ServerUtc) && basis>=settings.MinEligibleBookingAmount)
            {
                var welcome=ReferralRules.ComputeWelcomeDiscount(basis,settings);
                if(welcome>0)
                {
                    var modeLabel=string.Equals(settings.WelcomeMode,"Percent",StringComparison.OrdinalIgnoreCase)
                        ? $"Welcome · {settings.WelcomePercent}% off"
                        : $"Welcome · ₹{settings.WelcomeFlatAmount:0} off";
                    choices.Add(new(r.Id,r.BikeName,modeLabel,welcome));
                }
            }
            foreach(var offer in offers){
                var code=offer.Code.ToUpperInvariant();
                if(code=="RIDER2026" || (code=="RIDEFIRST" && r.Id!=firstBookingId) ||
                    (code=="DELIVERMORE" && (r.Plan!="Monthly" || current!="Delivery Max")) ||
                    (code=="WEEKEND15" && (r.Plan!="Daily" || !DateTime.TryParse(r.CreatedAt,out var date) ||
                        date.DayOfWeek is not (DayOfWeek.Saturday or DayOfWeek.Sunday))))continue;
                Add("Coupon · "+code,offer.Discount);
            }
        }
        return choices;
    }
}
