using System.Collections.Concurrent;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;

public record RewardAction(
    string Action,
    [MaxLength(60)] string Value = "",
    [MaxLength(100)] string Reference = "",
    int Revision = 0,
    decimal Amount = 0);

public record ValidateReferralRequest([Required, MaxLength(24)] string Code);

public record ReferralEstimateRequest(
    string? BikeId = null,
    string Plan = "Weekly",
    decimal? EligibleAmount = null,
    int? QualifiedReferrals = null);

public record ReferralSettingsUpdateDto(
    bool Enabled,
    [Range(0, 20)] int PctPerFriend,
    [Range(0, 50)] int MaxWeeklyDiscountPct,
    [Range(0, 5000)] int PointsPerReferral,
    [Range(0, 10000)] decimal WelcomeFlatAmount,
    [Range(0, 100)] int WelcomePercent,
    [Required] string WelcomeMode,
    [Range(0, 20000)] decimal WelcomeMaxDiscount,
    [Range(0, 5000)] int MilestoneBonusPoints,
    [Required] string ResetDay,
    [Required] string TimeZone,
    bool AllowStacking,
    [Required] string NonWeeklyMode,
    [Range(0, 5000)] int NonWeeklyPointsRate,
    [Range(1, 365)] int RewardExpiryDays,
    [Range(0, 100000)] decimal MinEligibleBookingAmount,
    [Required, MaxLength(200)] string EligiblePlans,
    bool ReverseOnCancelOrRefund,
    bool Milestone1Enabled,
    bool Milestone3Enabled,
    bool Milestone5Enabled,
    bool Milestone10Enabled,
    bool PrioritySwapEnabled,
    bool FreeSwapEnabled,
    DateTime? CampaignStartUtc,
    DateTime? CampaignEndUtc,
    [Range(0, 500)] decimal MaxReferralDiscountPerBooking = 500m,
    [Range(0, 5000)] decimal ProfileRewardAmount = 20m,
    [Range(0, 5000)] decimal KycRewardAmount = 30m,
    [Range(0, 5000)] decimal FirstRentalRewardAmount = 50m,
    [Range(0, 5000)] decimal ReferralRewardAmount = 100m,
    [Range(0, 5000)] decimal Milestone5RewardAmount = 100m,
    [Range(0, 5000)] decimal Milestone10RewardAmount = 200m);

[ApiController, Authorize, ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class LoyaltyController(AppDbContext db) : ControllerBase
{
    const string RouteCustomer = "api/customer/loyalty";
    const string RouteAdmin = "api/admin/loyalty";
    const string RouteCustomerReferrals = "api/customer/referrals";
    const string RouteAdminReferrals = "api/admin/referrals";
    const int Ride = 120, DefaultSwap = 250;

    private static readonly ConcurrentDictionary<string, Queue<DateTime>> ValidateHits = new();

    string Owner => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();
    static void Need(bool ok, string error) { if (!ok) throw new ArgumentException(error); }

    async Task<LoyaltyAccount> Account(string id)
    {
        var wallet = await db.LoyaltyAccounts.FindAsync(id);
        if (wallet != null) return wallet;
        wallet = new() { Id = id };
        db.LoyaltyAccounts.Add(wallet);
        await Save();
        return wallet;
    }

    async Task Save()
    {
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { throw new ArgumentException("Rewards changed. Refresh to continue."); }
        catch (DbUpdateException e) when (e.InnerException is MySqlConnector.MySqlException { Number: 1062 })
        { throw new ArgumentException("Already recorded. Refresh to check the reference."); }
    }

    record Invite(string Id, DateTime? Linked, bool Qualified, string MaskedName, string LifecycleStage);
    record Balance(int Trips, int Earned, int Available, List<Invite> Invites);

    async Task<Balance> Points(LoyaltyAccount wallet, ReferralCampaignSettings settings)
    {
        var paid = db.Bookings.Where(b => b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0);
        var trips = await paid.CountAsync(b => b.CustomerId == wallet.Id);
        var invitedWallets = await db.LoyaltyAccounts.AsNoTracking()
            .Where(w => w.Sponsor == wallet.Id)
            .OrderByDescending(w => w.Linked)
            .ToListAsync();
        var invitedIds = invitedWallets.Select(w => w.Id).ToList();
        var names = await db.Customers.AsNoTracking()
            .Where(c => invitedIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, c => c.Name);
        var bookings = await db.Bookings.AsNoTracking()
            .Where(b => invitedIds.Contains(b.CustomerId))
            .ToListAsync();

        var invites = invitedWallets.Select(w =>
        {
            var myBookings = bookings.Where(b => b.CustomerId == w.Id).ToList();
            var isQualified = myBookings.Any(b => b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0);
            var hasBooking = myBookings.Any(b => b.Status != "Cancelled");
            var stage = isQualified ? "Reward Credited" : hasBooking ? "Booked" : "Registered";
            var masked = ReferralRules.MaskName(names.GetValueOrDefault(w.Id));
            return new Invite(w.Code[^4..], w.Linked, isQualified, masked, stage);
        }).ToList();

        var milestoneBonus = await db.ReferralMilestones.AsNoTracking()
            .Where(m => m.CustomerId == wallet.Id && m.Status == "Claimed")
            .SumAsync(m => m.BonusPoints);
        var earned = trips * Ride + (invites.Count(i => i.Qualified) + (wallet.Sponsor != null && trips > 0 ? 1 : 0)) * settings.PointsPerReferral + milestoneBonus;
        var spent = await db.LoyaltyEntries.Where(e => e.Owner == wallet.Id && e.Status != "Declined").SumAsync(e => e.Points);
        return new(trips, earned, earned - spent, invites);
    }

    async Task<object> BuildReferralSummaryAsync(Customer c, LoyaltyAccount w, ReferralCampaignSettings settings)
    {
        var week = ReferralRules.GetCurrentWeekIst();
        var weeklyQualified = await ReferralRules.SyncLedgerForCustomerAsync(db, w, settings, week);
        var weeklyDiscountPct = ReferralRules.ComputeWeeklyDiscountPct(weeklyQualified, settings);
        var campaignActive = ReferralRules.IsCampaignActive(settings, week.ServerUtc);

        var invited = await db.LoyaltyAccounts.AsNoTracking().Where(x => x.Sponsor == w.Id).ToListAsync();
        var invitedIds = invited.Select(x => x.Id).ToList();
        var allRefBookings = invitedIds.Count == 0
            ? new List<Booking>()
            : await db.Bookings.AsNoTracking().Where(b => invitedIds.Contains(b.CustomerId)).ToListAsync();
        var qualifiedTotal = allRefBookings
            .Where(b => b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0)
            .Select(b => b.CustomerId).Distinct().Count();
        var pendingTotal = Math.Max(0, invited.Count - qualifiedTotal);

        var creditedSavings = await db.LoyaltyEntries.AsNoTracking()
            .Where(e => e.Owner == c.Id && e.Benefit.StartsWith("Referral ·") && e.Status == "Credited")
            .SumAsync(e => e.Fee);
        var totalSavingsFromLedger = await db.ReferralLedger.AsNoTracking()
            .Where(e => e.CustomerId == c.Id && e.RewardType == "WeeklyDiscount" && e.Status == "Credited")
            .SumAsync(e => e.DiscountValue);
        var totalPointsFromReferrals = await db.ReferralLedger.AsNoTracking()
            .Where(e => e.CustomerId == c.Id && (e.RewardType == "ReferralPoints" || e.RewardType == "MilestoneBonus" || e.RewardType == "Reversal"))
            .SumAsync(e => e.PointsDelta);

        var claimedTargets = (await db.ReferralMilestones.AsNoTracking()
            .Where(m => m.CustomerId == c.Id && m.WeekKey == week.WeekKey)
            .Select(m => m.TargetCount).ToListAsync()).ToHashSet();
        var milestones = ReferralRules.BuildMilestones(weeklyQualified, settings, claimedTargets);
        var nextMilestone = milestones.FirstOrDefault(m => m.Enabled && !m.Unlocked);

        return new
        {
            code = w.Code,
            referralPath = $"#/register?ref={w.Code}",
            campaignActive,
            totalReferrals = invited.Count,
            qualifiedReferrals = qualifiedTotal,
            pendingReferrals = pendingTotal,
            weeklyQualifiedReferrals = weeklyQualified,
            weeklyDiscountPct,
            maxWeeklyDiscountPct = settings.MaxWeeklyDiscountPct,
            pctPerFriend = settings.PctPerFriend,
            pointsPerReferral = settings.PointsPerReferral,
            remainingToMax = Math.Max(0, (int)Math.Ceiling(settings.MaxWeeklyDiscountPct / (double)Math.Max(1, settings.PctPerFriend)) - weeklyQualified),
            totalReferralSavings = creditedSavings + totalSavingsFromLedger,
            lifetimeReferralPoints = Math.Max(0, totalPointsFromReferrals),
            weekKey = week.WeekKey,
            weekStartUtc = week.StartUtc,
            weekEndUtc = week.EndUtc,
            serverTimeUtc = week.ServerUtc,
            milestones,
            nextMilestone,
            settings = new
            {
                settings.Enabled,
                settings.WelcomeMode,
                settings.WelcomeFlatAmount,
                settings.WelcomePercent,
                settings.WelcomeMaxDiscount,
                settings.AllowStacking,
                settings.NonWeeklyMode,
                settings.NonWeeklyPointsRate,
                settings.RewardExpiryDays,
                settings.MinEligibleBookingAmount,
                settings.EligiblePlans,
                settings.ResetDay,
                settings.TimeZone,
                settings.CampaignStartUtc,
                settings.CampaignEndUtc,
                settings.PrioritySwapEnabled,
                settings.FreeSwapEnabled,
            }
        };
    }

    // ==================== EXISTING CUSTOMER LOYALTY ENDPOINTS ====================

    [HttpGet(RouteCustomer + "/term"), Authorize(Roles = "customer")]
    public async Task<object> Term()
    {
        var customer = await db.Customers.AsNoTracking().SingleAsync(x => x.Id == Owner);
        var wallet = await db.LoyaltyAccounts.AsNoTracking().SingleOrDefaultAsync(x => x.Id == Owner);
        return new { plan = LoyaltyPricing.Current(customer, wallet), until = wallet?.Plan == customer.Membership ? wallet.UntilUtc : null };
    }

    [HttpGet(RouteCustomer), Authorize(Roles = "customer")]
    public async Task<object> Dashboard()
    {
        var c = await db.Customers.SingleAsync(x => x.Id == Owner && x.Status == "Active");
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        var referral = await BuildReferralSummaryAsync(c, w, settings);
        var plan = LoyaltyPricing.Current(c, w);
        var history = await db.LoyaltyEntries.Where(e => e.Owner == c.Id).OrderByDescending(e => e.Created)
            .Select(e => new { e.Id, e.Benefit, e.Previous, e.Fee, e.Points, e.Status, e.Created, e.Processed }).ToListAsync();
        var credits = await LoyaltyPricing.Credits(db, c, w);
        var bikes = await db.Bikes.AsNoTracking()
            .Where(b => b.Status != "Maintenance")
            .OrderBy(b => b.Daily)
            .Select(b => new { b.Id, b.Name, b.Category, b.Hourly, b.Daily, b.Weekly, b.Monthly, b.Deposit })
            .ToListAsync();
        var balance = await Points(w, settings);
        var rewardOverview = await ReferralRules.SyncAndBuildRewardOverviewAsync(db, c, w, settings);

        return new
        {
            w.Code,
            w.Revision,
            linked = w.Sponsor != null,
            canRefer = w.Sponsor == null && !await db.Bookings.AnyAsync(b => b.CustomerId == c.Id),
            balance,
            ride = Ride,
            referral = settings.PointsPerReferral,
            swap = DefaultSwap,
            plan,
            until = w.Plan == c.Membership ? w.UntilUtc : null,
            history,
            credits = credits.Where(x => !history.Any(e => e.Previous == x.Booking && e.Status != "Declined")),
            plans = await db.MembershipPlans.OrderBy(p => p.Price).ToListAsync(),
            offers = await db.Offers.Where(o => o.Active && o.Code != "RIDER2026").Select(o => new { o.Title, o.Discount, o.Code, o.Detail, o.Color }).ToListAsync(),
            referralSummary = referral,
            rewardOverview,
            calculatorBikes = bikes,
        };
    }

    [HttpPost(RouteCustomer), Authorize(Roles = "customer")]
    public async Task<object> RequestBenefit(RewardAction input)
    {
        var c = await db.Customers.SingleAsync(x => x.Id == Owner && x.Status == "Active");
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        Need(w.Revision == input.Revision, "Refresh your wallet.");
        var entries = db.LoyaltyEntries.Where(e => e.Owner == c.Id && e.Status == "Pending");
        var e = new LoyaltyEntry { Owner = c.Id };
        switch (input.Action)
        {
            case "refer":
                Need(ReferralRules.IsCampaignActive(settings, DateTime.UtcNow), "The referral program is currently inactive.");
                Need(w.Sponsor == null && !await db.Bookings.AnyAsync(b => b.CustomerId == c.Id), "Apply a friend’s code before your first booking.");
                var sponsor = await db.LoyaltyAccounts.SingleOrDefaultAsync(x => x.Code == input.Value.Trim().ToUpperInvariant());
                Need(sponsor != null && sponsor.Id != c.Id && sponsor.Sponsor != c.Id, "Choose a valid friend's referral code.");
                var sponsorCust = await db.Customers.AsNoTracking().FirstOrDefaultAsync(x => x.Id == sponsor!.Id);
                Need(sponsorCust != null && sponsorCust.Status == "Active", "This referral code is no longer active.");
                w.Sponsor = sponsor!.Id;
                w.Linked = DateTime.UtcNow;
                await ReferralRules.TryNotifyAsync(
                    db,
                    $"NJ-{c.Id}-{sponsor.Id}",
                    "Your friend has joined!",
                    "Someone registered using your referral code. Their first eligible completed ride will unlock your reward.");
                break;
            case "swap":
                Need((await Points(w, settings)).Available >= DefaultSwap, "Not enough points.");
                e.Benefit = "Free battery swap"; e.Points = DefaultSwap;
                db.LoyaltyEntries.Add(e); break;
            case "plan":
                Need(!await entries.AnyAsync(x => x.Points == 0 && !x.Benefit.Contains("·")), "A plan request is pending.");
                var plan = await db.MembershipPlans.SingleOrDefaultAsync(p => p.Name == input.Value);
                Need(!input.Value.Contains("·"), "Unsupported plan name.");
                Need(plan != null || input.Value == "None" && c.Membership != "None", "Unknown membership.");
                Need((plan?.Price ?? 0) == input.Amount, "Refresh to see the current fee.");
                e.Previous = c.Membership; e.Benefit = input.Value; e.Fee = plan?.Price ?? 0;
                db.LoyaltyEntries.Add(e); break;
            case "credit":
                Need(!await db.LoyaltyEntries.AnyAsync(x => x.Owner == c.Id && x.Previous == input.Reference && x.Status != "Declined"), "Credit already requested.");
                var item = (await LoyaltyPricing.Credits(db, c, w)).SingleOrDefault(x => x.Booking == input.Reference && x.Label == input.Value);
                Need(item != null && item.Amount == input.Amount, "This offer has changed.");
                e.Benefit = item!.Label; e.Previous = item.Booking; e.Fee = item.Amount;
                db.LoyaltyEntries.Add(e); break;
            default: throw new ArgumentException("Unknown action.");
        }
        w.Revision++;
        await Save();
        return new { w.Revision };
    }

    // ==================== NEW CUSTOMER REFERRAL ENDPOINTS ====================

    [HttpGet(RouteCustomerReferrals), Authorize(Roles = "customer")]
    public async Task<object> GetReferralSummary()
    {
        var c = await db.Customers.SingleAsync(x => x.Id == Owner && x.Status == "Active");
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        return await BuildReferralSummaryAsync(c, w, settings);
    }

    [HttpGet("api/customer/rewards/discount-preview"), Authorize(Roles = "customer")]
    public async Task<object> GetDiscountPreview([FromQuery] decimal amount)
    {
        var c = await db.Customers.AsNoTracking().SingleAsync(x => x.Id == Owner && x.Status == "Active");
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        var overview = await ReferralRules.SyncAndBuildRewardOverviewAsync(db, c, w, settings);
        var eligible = Math.Max(0m, amount);
        var applied = ReferralRules.ComputeMaxBookingDiscount(overview.AvailableRewards, eligible, settings.MaxReferralDiscountPerBooking);
        return new
        {
            originalRentalAmount = eligible,
            availableReferralBalance = overview.AvailableRewards,
            maxDiscountPerBooking = overview.MaxDiscountPerBooking,
            appliedReferralDiscount = applied,
            finalPayableAmount = Math.Max(0m, eligible - applied),
            remainingRewardBalance = Math.Max(0m, overview.AvailableRewards - applied),
        };
    }

    [HttpGet(RouteCustomerReferrals + "/history"), Authorize(Roles = "customer")]
    public async Task<object> GetReferralHistory(
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);
        var c = await db.Customers.AsNoTracking().SingleAsync(x => x.Id == Owner);
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        var week = ReferralRules.GetCurrentWeekIst();
        await ReferralRules.SyncLedgerForCustomerAsync(db, w, settings, week);

        var invited = await db.LoyaltyAccounts.AsNoTracking()
            .Where(x => x.Sponsor == w.Id)
            .OrderByDescending(x => x.Linked)
            .ToListAsync();
        var ids = invited.Select(x => x.Id).ToList();
        var names = await db.Customers.AsNoTracking().Where(x => ids.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => x.Name);
        var bookings = await db.Bookings.AsNoTracking().Where(b => ids.Contains(b.CustomerId)).ToListAsync();
        var ledger = await db.ReferralLedger.AsNoTracking().Where(l => l.CustomerId == w.Id && l.ReferralId != null).ToListAsync();

        var items = invited.Select(inv =>
        {
            var refBookings = bookings.Where(b => b.CustomerId == inv.Id).OrderBy(b => b.Start).ToList();
            var qualifying = refBookings.FirstOrDefault(b => b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0);
            var activeOrUpcoming = refBookings.Any(b => b.Status is "Active" or "Upcoming");
            var cancelledOnly = refBookings.Count > 0 && refBookings.All(b => b.Status == "Cancelled");
            var refLedger = ledger.Where(l => l.ReferralId == inv.Id && l.RewardType == "ReferralPoints").OrderByDescending(l => l.CreatedUtc).FirstOrDefault();

            var stage = refLedger?.Status == "Reversed" ? "Reversed"
                : qualifying != null ? "Reward Credited"
                : cancelledOnly ? "Cancelled"
                : activeOrUpcoming ? "Booked"
                : "Registered";

            var bookingStatus = qualifying != null ? "Completed"
                : cancelledOnly ? "Cancelled"
                : activeOrUpcoming ? "Booked"
                : "Not booked";

            var qualStatus = refLedger?.Status == "Reversed" ? "Reversed"
                : qualifying != null ? "Qualified"
                : cancelledOnly ? "Cancelled"
                : "Pending";

            return new ReferralRules.ReferralItemView(
                Id: inv.Code[^4..],
                MaskedName: ReferralRules.MaskName(names.GetValueOrDefault(inv.Id)),
                LinkedUtc: inv.Linked,
                RegistrationStatus: "Registered",
                BookingStatus: bookingStatus,
                QualificationStatus: qualStatus,
                LifecycleStage: stage,
                Qualified: qualifying != null && refLedger?.Status != "Reversed",
                DiscountPctEarned: refLedger?.Status == "Credited" ? refLedger.DiscountPct : 0,
                PointsEarned: refLedger?.Status == "Credited" ? refLedger.PointsDelta : 0,
                CreditedUtc: refLedger?.Status == "Credited" ? refLedger.CreatedUtc : null,
                WeekKey: refLedger?.WeekKey);
        }).AsEnumerable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            items = items.Where(i => i.MaskedName.ToLowerInvariant().Contains(s) || i.Id.ToLowerInvariant().Contains(s) || i.LifecycleStage.ToLowerInvariant().Contains(s));
        }
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var st = status.Trim().ToLowerInvariant();
            items = items.Where(i => i.QualificationStatus.ToLowerInvariant() == st || i.LifecycleStage.ToLowerInvariant() == st);
        }
        if (DateTime.TryParse(from, out var fromDt))
            items = items.Where(i => i.LinkedUtc.HasValue && i.LinkedUtc.Value >= fromDt.ToUniversalTime());
        if (DateTime.TryParse(to, out var toDt))
            items = items.Where(i => i.LinkedUtc.HasValue && i.LinkedUtc.Value <= toDt.ToUniversalTime().AddDays(1));

        var list = items.ToList();
        var total = list.Count;
        var paged = list.Skip((page - 1) * pageSize).Take(pageSize).ToList();
        return new { total, page, pageSize, totalPages = Math.Max(1, (int)Math.Ceiling(total / (double)pageSize)), items = paged };
    }

    [AllowAnonymous]
    [HttpPost(RouteCustomerReferrals + "/validate")]
    public async Task<IActionResult> ValidateCode([FromBody] ValidateReferralRequest req)
    {
        // Lightweight per-IP sliding window rate limit: 20 requests / minute
        var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var now = DateTime.UtcNow;
        var queue = ValidateHits.GetOrAdd(ip, _ => new Queue<DateTime>());
        lock (queue)
        {
            while (queue.Count > 0 && queue.Peek() < now.AddMinutes(-1)) queue.Dequeue();
            if (queue.Count >= 20)
                return StatusCode(StatusCodes.Status429TooManyRequests, new { valid = false, message = "Too many validation attempts. Please wait a minute." });
            queue.Enqueue(now);
        }

        var code = req.Code.Trim().ToUpperInvariant();
        var settings = await ReferralRules.GetSettingsAsync(db);
        if (!ReferralRules.IsCampaignActive(settings, now))
            return Ok(new { valid = false, code, message = "The referral campaign is currently inactive." });

        var sponsor = await db.LoyaltyAccounts.AsNoTracking().FirstOrDefaultAsync(x => x.Code == code);
        if (sponsor is null)
            return Ok(new { valid = false, code, message = "Referral code not found." });

        var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrEmpty(currentUserId) && sponsor.Id == currentUserId)
            return Ok(new { valid = false, code, message = "You cannot use your own referral code." });

        var cust = await db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.Id == sponsor.Id);
        if (cust is null || cust.Status != "Active")
            return Ok(new { valid = false, code, message = "This referral code is no longer active." });

        var welcomeLabel = string.Equals(settings.WelcomeMode, "Percent", StringComparison.OrdinalIgnoreCase)
            ? $"{settings.WelcomePercent}% off your first eligible ride (up to ₹{settings.WelcomeMaxDiscount:0})"
            : $"₹{settings.WelcomeFlatAmount:0} off your first eligible ride";

        return Ok(new
        {
            valid = true,
            code,
            referrerName = ReferralRules.MaskName(cust.Name),
            welcomeBenefit = welcomeLabel,
            bonusPoints = settings.PointsPerReferral,
            message = $"Referred by {ReferralRules.MaskName(cust.Name)} · Unlock {welcomeLabel} + {settings.PointsPerReferral} points after your first paid ride.",
        });
    }

    [HttpGet(RouteCustomerReferrals + "/milestones"), Authorize(Roles = "customer")]
    public async Task<object> GetMilestones()
    {
        var c = await db.Customers.AsNoTracking().SingleAsync(x => x.Id == Owner);
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        var week = ReferralRules.GetCurrentWeekIst();
        var weeklyQualified = await ReferralRules.SyncLedgerForCustomerAsync(db, w, settings, week);
        var claimed = (await db.ReferralMilestones.AsNoTracking()
            .Where(m => m.CustomerId == c.Id && m.WeekKey == week.WeekKey)
            .Select(m => m.TargetCount).ToListAsync()).ToHashSet();
        return new
        {
            weekKey = week.WeekKey,
            weeklyQualified,
            weekEndUtc = week.EndUtc,
            serverTimeUtc = week.ServerUtc,
            milestones = ReferralRules.BuildMilestones(weeklyQualified, settings, claimed),
        };
    }

    [HttpPost(RouteCustomerReferrals + "/estimate"), Authorize(Roles = "customer")]
    public async Task<object> Estimate([FromBody] ReferralEstimateRequest req)
    {
        var settings = await ReferralRules.GetSettingsAsync(db);
        decimal eligibleAmount = req.EligibleAmount ?? 0m;
        string bikeName = "Custom amount";
        if (!string.IsNullOrWhiteSpace(req.BikeId))
        {
            var bike = await db.Bikes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == req.BikeId);
            if (bike is not null)
            {
                bikeName = bike.Name;
                eligibleAmount = req.Plan.Trim().ToLowerInvariant() switch
                {
                    "daily" => bike.Daily,
                    "monthly" => bike.Monthly,
                    "hourly" => bike.Hourly,
                    _ => bike.Weekly,
                };
            }
        }
        eligibleAmount = Math.Max(0m, eligibleAmount);
        var count = Math.Clamp(req.QualifiedReferrals ?? 0, 0, 100);
        var pct = ReferralRules.ComputeWeeklyDiscountPct(count, settings);
        var savings = ReferralRules.ComputeDiscountAmount(eligibleAmount, pct);
        return new
        {
            isEstimate = true,
            bikeName,
            plan = req.Plan,
            originalAmount = eligibleAmount,
            qualifiedReferrals = count,
            discountPct = pct,
            maxWeeklyDiscountPct = settings.MaxWeeklyDiscountPct,
            estimatedSavings = savings,
            discountedAmount = Math.Max(0m, eligibleAmount - savings),
            loyaltyPointsEarned = count * settings.PointsPerReferral + (settings.Milestone5Enabled && count >= 5 ? settings.MilestoneBonusPoints : 0),
        };
    }

    // ==================== EXISTING & NEW ADMIN ENDPOINTS ====================

    [HttpGet(RouteAdmin), Authorize(Roles = "admin")]
    public async Task<object> Queue() => await (from e in db.LoyaltyEntries join c in db.Customers on e.Owner equals c.Id
        orderby e.Created descending select new { c.Name, entry = e }).ToListAsync();

    [HttpPost(RouteAdmin + "/{id}"), Authorize(Roles = "admin")]
    public async Task<object> Process(string id, RewardAction input)
    {
        var e = await db.LoyaltyEntries.FindAsync(id) ?? throw new KeyNotFoundException();
        Need(e.Status == "Pending" && input.Action is "fulfil" or "decline", "Request already handled.");
        var c = await db.Customers.SingleAsync(c => c.Id == e.Owner);
        var w = await Account(c.Id);
        var settings = await ReferralRules.GetSettingsAsync(db);
        if (input.Action == "decline") e.Status = "Declined";
        else
        {
            Need(c.Status == "Active", "Account is not active.");
            if (e.Fee > 0 || e.Points > 0)
            {
                Need(!string.IsNullOrWhiteSpace(input.Reference), "Enter the verified external reference.");
                e.Reference = input.Reference.Trim();
            }
            if (e.Points > 0)
            {
                Need((await Points(w, settings)).Available >= 0, "Points are no longer available.");
                e.Status = "Redeemed";
            }
            else if (e.Benefit.Contains("·"))
            {
                Need((await LoyaltyPricing.Credits(db, c, w)).Any(x => x.Booking == e.Previous && x.Label == e.Benefit && x.Amount == e.Fee), "Credit no longer eligible.");
                if (e.Benefit.StartsWith("Rewards ·", StringComparison.OrdinalIgnoreCase))
                {
                    var overview = await ReferralRules.SyncAndBuildRewardOverviewAsync(db, c, w, settings);
                    Need(e.Fee <= ReferralRules.HardMaxReferralDiscount, $"Referral discount cannot exceed ₹{ReferralRules.HardMaxReferralDiscount:0} per booking.");
                    Need(e.Fee <= overview.AvailableRewards, "Insufficient available referral reward balance.");
                    db.ReferralLedger.Add(new ReferralLedgerEntry
                    {
                        IdempotencyKey = $"REDEEM-{e.Id}",
                        CustomerId = c.Id,
                        BookingId = e.Previous,
                        WeekKey = ReferralRules.GetCurrentWeekIst().WeekKey,
                        RewardType = "RewardRedeemed",
                        PointsDelta = 0,
                        DiscountValue = -e.Fee,
                        DiscountPct = 0,
                        Status = "Credited",
                        Notes = $"Reward redeemed for booking {e.Previous}",
                        CreatedUtc = DateTime.UtcNow,
                    });
                }
                e.Status = "Credited";
            }
            else
            {
                Need(c.Membership == e.Previous, "Plan changed. Decline and request again.");
                var plan = await db.MembershipPlans.SingleOrDefaultAsync(p => p.Name == e.Benefit);
                Need(e.Benefit == "None" || plan != null && plan.Price == e.Fee, "Plan or fee changed.");
                var now = DateTime.UtcNow;
                var start = w.Plan == e.Benefit && w.UntilUtc > now ? w.UntilUtc.Value : now;
                w.UntilUtc = plan?.Period.Trim().ToLowerInvariant() switch
                {
                    null => null,
                    "month" or "monthly" => start.AddMonths(1),
                    "year" or "yearly" => start.AddYears(1),
                    "week" or "weekly" => start.AddDays(7),
                    _ => throw new ArgumentException("Unsupported plan period.")
                };
                c.Membership = e.Benefit; w.Plan = e.Benefit;
                e.Status = plan == null ? "Cancelled" : start > now ? "Renewed" : "Activated";
            }
        }
        e.Processed = DateTime.UtcNow; w.Revision++;
        await Save();
        return new { e.Status };
    }

    [HttpGet(RouteAdminReferrals), Authorize(Roles = "admin")]
    public async Task<object> AdminReferrals([FromQuery] int page = 1, [FromQuery] int pageSize = 20, [FromQuery] string? status = null)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var query = db.ReferralLedger.AsNoTracking().OrderByDescending(x => x.CreatedUtc).AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(x => x.Status.ToLower() == status.Trim().ToLower());

        var total = await query.CountAsync();
        var items = await query.Skip((page - 1) * pageSize).Take(pageSize).ToListAsync();
        var flags = await db.ReferralAuditLogs.AsNoTracking()
            .Where(a => a.Action == "SuspiciousFlag")
            .OrderByDescending(a => a.CreatedUtc)
            .Take(20)
            .ToListAsync();
        return new { total, page, pageSize, items, flags };
    }

    [HttpGet(RouteAdminReferrals + "/analytics"), Authorize(Roles = "admin")]
    public async Task<object> AdminReferralAnalytics()
    {
        var accounts = await db.LoyaltyAccounts.AsNoTracking().Where(a => a.Sponsor != null).ToListAsync();
        var referredIds = accounts.Select(a => a.Id).ToHashSet();
        var customers = await db.Customers.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name);
        var bookings = await db.Bookings.AsNoTracking().Where(b => referredIds.Contains(b.CustomerId)).ToListAsync();
        var ledger = await db.ReferralLedger.AsNoTracking().ToListAsync();
        var credits = await db.LoyaltyEntries.AsNoTracking().Where(e => e.Benefit.StartsWith("Referral ·") && e.Status == "Credited").ToListAsync();

        var totalRegistered = accounts.Count;
        var qualifiedIds = bookings.Where(b => b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0)
            .Select(b => b.CustomerId).Distinct().ToHashSet();
        var rejectedCount = bookings.Where(b => b.Status == "Cancelled").Select(b => b.CustomerId).Distinct().Count(id => !qualifiedIds.Contains(id));
        var pendingCount = Math.Max(0, totalRegistered - qualifiedIds.Count - rejectedCount);
        var revenueFromReferred = bookings.Where(b => b.Status == "Completed" && b.PaymentStatus == "Paid").Sum(b => b.Amount - b.DriverCharge);
        var totalDiscountsIssued = credits.Sum(c => c.Fee) + ledger.Where(l => l.RewardType == "WeeklyDiscount" && l.Status == "Credited").Sum(l => l.DiscountValue);
        var totalPointsCredited = ledger.Where(l => l.Status == "Credited" && l.PointsDelta > 0).Sum(l => l.PointsDelta);
        var reversalsCount = ledger.Count(l => l.RewardType == "Reversal");

        var topReferrers = accounts
            .GroupBy(a => a.Sponsor!)
            .Select(g => new
            {
                customerId = g.Key,
                name = customers.GetValueOrDefault(g.Key, g.Key),
                totalInvited = g.Count(),
                qualified = g.Count(x => qualifiedIds.Contains(x.Id)),
            })
            .OrderByDescending(x => x.qualified).ThenByDescending(x => x.totalInvited)
            .Take(8)
            .ToList();

        var weeklyTrend = accounts
            .Where(a => a.Linked.HasValue)
            .GroupBy(a => ReferralRules.GetCurrentWeekIst(a.Linked!.Value).WeekKey)
            .OrderBy(g => g.Key)
            .TakeLast(8)
            .Select(g => new
            {
                week = g.Key,
                registered = g.Count(),
                qualified = g.Count(x => qualifiedIds.Contains(x.Id)),
            })
            .ToList();

        return new
        {
            totalInvitations = totalRegistered,
            totalRegistered,
            qualifiedReferrals = qualifiedIds.Count,
            pendingReferrals = pendingCount,
            rejectedReferrals = rejectedCount,
            conversionRate = totalRegistered == 0 ? 0 : Math.Round(qualifiedIds.Count * 100.0 / totalRegistered, 1),
            revenueFromReferred,
            totalDiscountsIssued,
            totalPointsCredited,
            reversalsCount,
            topReferrers,
            weeklyTrend,
        };
    }

    [HttpGet(RouteAdminReferrals + "/settings"), Authorize(Roles = "admin")]
    public async Task<object> GetReferralSettings()
    {
        var settings = await ReferralRules.GetSettingsAsync(db);
        var audit = await db.ReferralAuditLogs.AsNoTracking().OrderByDescending(a => a.CreatedUtc).Take(25).ToListAsync();
        return new { settings, audit };
    }

    [HttpPut(RouteAdminReferrals + "/settings"), Authorize(Roles = "admin")]
    public async Task<object> UpdateReferralSettings([FromBody] ReferralSettingsUpdateDto dto)
    {
        var s = await ReferralRules.GetSettingsAsync(db);
        var mode = dto.WelcomeMode.Trim();
        Need(mode is "Flat" or "Percent", "WelcomeMode must be Flat or Percent.");
        var nonWeekly = dto.NonWeeklyMode.Trim();
        Need(nonWeekly is "NextBooking" or "Points", "NonWeeklyMode must be NextBooking or Points.");
        Need(!dto.CampaignStartUtc.HasValue || !dto.CampaignEndUtc.HasValue || dto.CampaignEndUtc >= dto.CampaignStartUtc, "Campaign end must be after start.");

        s.Enabled = dto.Enabled;
        s.PctPerFriend = dto.PctPerFriend;
        s.MaxWeeklyDiscountPct = dto.MaxWeeklyDiscountPct;
        s.PointsPerReferral = dto.PointsPerReferral;
        s.WelcomeFlatAmount = dto.WelcomeFlatAmount;
        s.WelcomePercent = dto.WelcomePercent;
        s.WelcomeMode = mode;
        s.WelcomeMaxDiscount = dto.WelcomeMaxDiscount;
        s.MilestoneBonusPoints = dto.MilestoneBonusPoints;
        s.ResetDay = dto.ResetDay.Trim();
        s.TimeZone = dto.TimeZone.Trim();
        s.AllowStacking = dto.AllowStacking;
        s.NonWeeklyMode = nonWeekly;
        s.NonWeeklyPointsRate = dto.NonWeeklyPointsRate;
        s.RewardExpiryDays = dto.RewardExpiryDays;
        s.MinEligibleBookingAmount = dto.MinEligibleBookingAmount;
        s.EligiblePlans = dto.EligiblePlans.Trim();
        s.ReverseOnCancelOrRefund = dto.ReverseOnCancelOrRefund;
        s.Milestone1Enabled = dto.Milestone1Enabled;
        s.Milestone3Enabled = dto.Milestone3Enabled;
        s.Milestone5Enabled = dto.Milestone5Enabled;
        s.Milestone10Enabled = dto.Milestone10Enabled;
        s.PrioritySwapEnabled = dto.PrioritySwapEnabled;
        s.FreeSwapEnabled = dto.FreeSwapEnabled;
        s.CampaignStartUtc = dto.CampaignStartUtc;
        s.CampaignEndUtc = dto.CampaignEndUtc;
        s.MaxReferralDiscountPerBooking = Math.Min(ReferralRules.HardMaxReferralDiscount, Math.Max(0m, dto.MaxReferralDiscountPerBooking));
        s.ProfileRewardAmount = Math.Max(0m, dto.ProfileRewardAmount);
        s.KycRewardAmount = Math.Max(0m, dto.KycRewardAmount);
        s.FirstRentalRewardAmount = Math.Max(0m, dto.FirstRentalRewardAmount);
        s.ReferralRewardAmount = Math.Max(0m, dto.ReferralRewardAmount);
        s.Milestone5RewardAmount = Math.Max(0m, dto.Milestone5RewardAmount);
        s.Milestone10RewardAmount = Math.Max(0m, dto.Milestone10RewardAmount);
        s.UpdatedUtc = DateTime.UtcNow;
        s.UpdatedBy = Owner;

        db.ReferralAuditLogs.Add(new ReferralAuditLog
        {
            ActorId = Owner,
            Action = "SettingsUpdated",
            TargetId = "ReferralCampaignSettings",
            Details = $"Enabled={s.Enabled}, {s.PctPerFriend}%/friend, Max={s.MaxWeeklyDiscountPct}%, Points={s.PointsPerReferral}, Welcome={s.WelcomeMode}",
            CreatedUtc = DateTime.UtcNow,
        });

        await Save();
        return new { settings = s };
    }
}
