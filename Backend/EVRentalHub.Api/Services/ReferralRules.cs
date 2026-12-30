using System.Globalization;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Services;

public static class ReferralRules
{
    public static readonly TimeSpan IstOffset = TimeSpan.FromMinutes(330);

    public record WeekWindow(DateTime StartUtc, DateTime EndUtc, string WeekKey, DateTime ServerUtc);

    public record MilestoneView(
        int Target,
        string Title,
        string Reward,
        int BonusPoints,
        bool Enabled,
        bool Unlocked,
        bool Claimed,
        int Remaining);

    public record ReferralItemView(
        string Id,
        string MaskedName,
        DateTime? LinkedUtc,
        string RegistrationStatus,
        string BookingStatus,
        string QualificationStatus,
        string LifecycleStage,
        bool Qualified,
        int DiscountPctEarned,
        int PointsEarned,
        DateTime? CreditedUtc,
        string? WeekKey);

    public static WeekWindow GetCurrentWeekIst(DateTime? nowUtc = null)
    {
        var serverUtc = nowUtc ?? DateTime.UtcNow;
        var istNow = serverUtc.Add(IstOffset);
        var diff = ((int)istNow.DayOfWeek - (int)DayOfWeek.Monday + 7) % 7;
        var istMonday = istNow.Date.AddDays(-diff);
        var startUtc = DateTime.SpecifyKind(istMonday.Subtract(IstOffset), DateTimeKind.Utc);
        var endUtc = startUtc.AddDays(7);
        var weekKey = istMonday.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        return new WeekWindow(startUtc, endUtc, weekKey, serverUtc);
    }

    public static bool IsCampaignActive(ReferralCampaignSettings s, DateTime nowUtc)
    {
        if (!s.Enabled) return false;
        if (s.CampaignStartUtc.HasValue && nowUtc < s.CampaignStartUtc.Value) return false;
        if (s.CampaignEndUtc.HasValue && nowUtc > s.CampaignEndUtc.Value) return false;
        return true;
    }

    public static async Task<ReferralCampaignSettings> GetSettingsAsync(AppDbContext db)
    {
        var existing = await db.ReferralCampaignSettings.FindAsync(1);
        if (existing is not null) return existing;
        var created = new ReferralCampaignSettings { Id = 1, UpdatedUtc = DateTime.UtcNow };
        db.ReferralCampaignSettings.Add(created);
        try
        {
            await db.SaveChangesAsync();
            return created;
        }
        catch (DbUpdateException)
        {
            db.Entry(created).State = EntityState.Detached;
            return await db.ReferralCampaignSettings.AsNoTracking().FirstAsync(x => x.Id == 1);
        }
    }

    public static string MaskName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name)) return "Rider";
        var parts = name.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var first = parts[0];
        var maskedFirst = first.Length <= 1 ? first : first[0] + new string('*', Math.Min(3, first.Length - 1));
        return parts.Length > 1 ? $"{maskedFirst} {parts[^1][0]}." : maskedFirst;
    }

    public static int ComputeWeeklyDiscountPct(int qualifiedThisWeek, ReferralCampaignSettings settings)
    {
        if (!settings.Enabled || qualifiedThisWeek <= 0 || settings.PctPerFriend <= 0) return 0;
        return Math.Min(qualifiedThisWeek * settings.PctPerFriend, Math.Max(0, settings.MaxWeeklyDiscountPct));
    }

    public static decimal ComputeDiscountAmount(decimal eligibleBasis, int discountPct)
    {
        if (eligibleBasis <= 0 || discountPct <= 0) return 0m;
        return decimal.Round(eligibleBasis * Math.Min(100, discountPct) / 100m, 2, MidpointRounding.AwayFromZero);
    }

    public static decimal ComputeWelcomeDiscount(decimal eligibleBasis, ReferralCampaignSettings settings)
    {
        if (eligibleBasis <= 0) return 0m;
        if (settings.WelcomeMode.Equals("Percent", StringComparison.OrdinalIgnoreCase))
        {
            var raw = eligibleBasis * Math.Clamp(settings.WelcomePercent, 0, 100) / 100m;
            return decimal.Round(Math.Min(Math.Min(raw, settings.WelcomeMaxDiscount), eligibleBasis), 2, MidpointRounding.AwayFromZero);
        }
        return decimal.Round(Math.Min(Math.Max(0m, settings.WelcomeFlatAmount), eligibleBasis), 2, MidpointRounding.AwayFromZero);
    }

    public static bool IsPlanEligible(string? plan, ReferralCampaignSettings settings)
    {
        if (string.IsNullOrWhiteSpace(plan)) return false;
        var allowed = settings.EligiblePlans
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return allowed.Length == 0 || allowed.Any(p => string.Equals(p, plan, StringComparison.OrdinalIgnoreCase));
    }

    public static DateTime? ParseBookingDateUtc(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        if (!DateTime.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var parsed))
            return null;
        return parsed;
    }

    public static bool IsBookingInWeek(Booking b, WeekWindow week)
    {
        var dt = ParseBookingDateUtc(b.End) ?? ParseBookingDateUtc(b.Start) ?? ParseBookingDateUtc(b.CreatedAt);
        if (!dt.HasValue) return false;
        return dt.Value >= week.StartUtc && dt.Value < week.EndUtc;
    }

    public static List<MilestoneView> BuildMilestones(
        int weeklyQualified,
        ReferralCampaignSettings settings,
        HashSet<int> claimedTargets)
    {
        var defs = new (int Target, string Title, string Reward, int Bonus, bool Enabled)[]
        {
            (1, "First Spark", $"{settings.PctPerFriend}% weekly discount", 0, settings.Milestone1Enabled),
            (3, "Rider Trio", $"{Math.Min(3 * settings.PctPerFriend, settings.MaxWeeklyDiscountPct)}% discount" + (settings.PrioritySwapEnabled ? " + priority battery swap" : ""), 0, settings.Milestone3Enabled),
            (5, "Fleet Champion", $"{Math.Min(5 * settings.PctPerFriend, settings.MaxWeeklyDiscountPct)}% discount" + (settings.FreeSwapEnabled ? " + free battery swap" : "") + $" + {settings.MilestoneBonusPoints} bonus pts", settings.MilestoneBonusPoints, settings.Milestone5Enabled),
            (10, "EV Ambassador", $"Max {settings.MaxWeeklyDiscountPct}% weekly discount", 0, settings.Milestone10Enabled),
        };

        return defs.Select(d => new MilestoneView(
            d.Target,
            d.Title,
            d.Reward,
            d.Bonus,
            d.Enabled,
            d.Enabled && weeklyQualified >= d.Target,
            claimedTargets.Contains(d.Target),
            Math.Max(0, d.Target - weeklyQualified))).ToList();
    }

    public static async Task TryNotifyAsync(
        AppDbContext db,
        string noticeKey,
        string title,
        string body,
        string type = "Offer",
        string audience = "customer")
    {
        var safeId = noticeKey.Length <= 30 ? noticeKey : noticeKey[..30];
        if (await db.Notifications.AnyAsync(n => n.Id == safeId)) return;
        db.Notifications.Add(new Notice
        {
            Id = safeId,
            Title = title.Length <= 150 ? title : title[..150],
            Body = body.Length <= 500 ? body : body[..500],
            Type = type,
            Time = "Just now",
            Read = false,
            Audience = audience,
            CreatedUtc = DateTime.UtcNow,
        });
    }

    public static async Task<int> SyncLedgerForCustomerAsync(
        AppDbContext db,
        LoyaltyAccount sponsorWallet,
        ReferralCampaignSettings settings,
        WeekWindow week)
    {
        var invited = await db.LoyaltyAccounts.AsNoTracking()
            .Where(w => w.Sponsor == sponsorWallet.Id)
            .ToListAsync();

        if (invited.Count == 0) return 0;

        var invitedIds = invited.Select(x => x.Id).ToList();
        var bookings = await db.Bookings.AsNoTracking()
            .Where(b => invitedIds.Contains(b.CustomerId))
            .OrderBy(b => b.Start).ThenBy(b => b.Id)
            .ToListAsync();

        var existingLedger = await db.ReferralLedger
            .Where(x => x.CustomerId == sponsorWallet.Id)
            .ToListAsync();
        var ledgerByKey = existingLedger.ToDictionary(x => x.IdempotencyKey);

        var existingMilestones = await db.ReferralMilestones
            .Where(x => x.CustomerId == sponsorWallet.Id && x.WeekKey == week.WeekKey)
            .ToListAsync();
        var milestoneTargets = existingMilestones.Select(x => x.TargetCount).ToHashSet();

        var campaignActive = IsCampaignActive(settings, week.ServerUtc);
        var changed = false;
        var weeklyQualified = 0;

        // Flag suspicious invite spikes (>= 10 signups in 24h)
        var recentBurst = invited.Count(x => x.Linked.HasValue && x.Linked.Value >= week.ServerUtc.AddHours(-24));
        if (recentBurst >= 10)
        {
            var flagKey = $"FLAG-{sponsorWallet.Id}-{week.WeekKey}";
            if (!await db.ReferralAuditLogs.AnyAsync(a => a.Action == "SuspiciousFlag" && a.TargetId == flagKey))
            {
                db.ReferralAuditLogs.Add(new ReferralAuditLog
                {
                    ActorId = "system",
                    Action = "SuspiciousFlag",
                    TargetId = flagKey,
                    Details = $"Customer {sponsorWallet.Id} recorded {recentBurst} referral links in 24 hours.",
                    CreatedUtc = week.ServerUtc,
                });
                changed = true;
            }
        }

        foreach (var refAccount in invited)
        {
            var theirBookings = bookings.Where(b => b.CustomerId == refAccount.Id).ToList();
            var firstQualifying = theirBookings.FirstOrDefault(b =>
                b.Status == "Completed" &&
                b.PaymentStatus == "Paid" &&
                (b.Amount - b.DriverCharge) >= settings.MinEligibleBookingAmount &&
                (b.Amount - b.DriverCharge) > 0 &&
                IsPlanEligible(b.Plan, settings));

            var refKey = $"REF-{sponsorWallet.Id}-{refAccount.Id}";
            if (firstQualifying is not null)
            {
                var inCurrentWeek = IsBookingInWeek(firstQualifying, week);
                if (inCurrentWeek) weeklyQualified++;

                if (!ledgerByKey.ContainsKey(refKey) && campaignActive)
                {
                    var expiresUtc = settings.RewardExpiryDays > 0
                        ? week.ServerUtc.AddDays(settings.RewardExpiryDays)
                        : (DateTime?)null;
                    var entry = new ReferralLedgerEntry
                    {
                        IdempotencyKey = refKey,
                        CustomerId = sponsorWallet.Id,
                        ReferralId = refAccount.Id,
                        BookingId = firstQualifying.Id,
                        WeekKey = inCurrentWeek ? week.WeekKey : (ParseBookingDateUtc(firstQualifying.End)?.ToString("yyyy-MM-dd") ?? week.WeekKey),
                        RewardType = "ReferralPoints",
                        PointsDelta = settings.PointsPerReferral,
                        DiscountPct = settings.PctPerFriend,
                        DiscountValue = 0m,
                        Status = "Credited",
                        Notes = $"Qualified referral from {firstQualifying.Id}",
                        CreatedUtc = week.ServerUtc,
                        ExpiresUtc = expiresUtc,
                    };
                    db.ReferralLedger.Add(entry);
                    ledgerByKey[refKey] = entry;
                    changed = true;

                    await TryNotifyAsync(
                        db,
                        $"NR-{refAccount.Id}-{sponsorWallet.Id}",
                        "Referral reward unlocked!",
                        $"You earned an additional {settings.PctPerFriend}% weekly rental discount and {settings.PointsPerReferral} loyalty points.");
                }
                else if (ledgerByKey.TryGetValue(refKey, out var existingEntry) && existingEntry.Status == "Reversed")
                {
                    // Customer completed a new qualifying booking after an earlier reversal
                    existingEntry.Status = "Credited";
                    existingEntry.BookingId = firstQualifying.Id;
                    existingEntry.Notes = $"Re-qualified via booking {firstQualifying.Id}";
                    changed = true;
                }
            }
            else if (settings.ReverseOnCancelOrRefund && ledgerByKey.TryGetValue(refKey, out var credited) && credited.Status == "Credited")
            {
                var revKey = $"REV-{credited.Id}";
                if (!ledgerByKey.ContainsKey(revKey))
                {
                    credited.Status = "Reversed";
                    credited.ReversalRef = revKey;
                    var rev = new ReferralLedgerEntry
                    {
                        IdempotencyKey = revKey,
                        CustomerId = sponsorWallet.Id,
                        ReferralId = refAccount.Id,
                        BookingId = credited.BookingId,
                        WeekKey = credited.WeekKey,
                        RewardType = "Reversal",
                        PointsDelta = -credited.PointsDelta,
                        DiscountPct = -credited.DiscountPct,
                        DiscountValue = -credited.DiscountValue,
                        Status = "Reversed",
                        Notes = "Qualifying booking cancelled or refunded.",
                        CreatedUtc = week.ServerUtc,
                    };
                    db.ReferralLedger.Add(rev);
                    ledgerByKey[revKey] = rev;
                    changed = true;

                    await TryNotifyAsync(
                        db,
                        $"NX-{refAccount.Id}-{credited.BookingId}",
                        "Referral reward reversed",
                        "A referred friend's booking was cancelled or refunded, so the associated reward has been reversed.",
                        type: "System");
                }
            }
        }

        // Milestone awards (once per customer per week cycle)
        if (campaignActive && weeklyQualified > 0)
        {
            var milestones = BuildMilestones(weeklyQualified, settings, milestoneTargets);
            foreach (var m in milestones.Where(x => x.Enabled && x.Unlocked && !x.Claimed))
            {
                var mRecord = new ReferralMilestoneRecord
                {
                    CustomerId = sponsorWallet.Id,
                    WeekKey = week.WeekKey,
                    TargetCount = m.Target,
                    RewardLabel = m.Reward,
                    BonusPoints = m.BonusPoints,
                    Status = "Claimed",
                    UnlockedUtc = week.ServerUtc,
                };
                db.ReferralMilestones.Add(mRecord);
                milestoneTargets.Add(m.Target);
                changed = true;

                if (m.BonusPoints > 0)
                {
                    var bonusKey = $"MS-{sponsorWallet.Id}-{week.WeekKey}-{m.Target}";
                    if (!ledgerByKey.ContainsKey(bonusKey))
                    {
                        db.ReferralLedger.Add(new ReferralLedgerEntry
                        {
                            IdempotencyKey = bonusKey,
                            CustomerId = sponsorWallet.Id,
                            WeekKey = week.WeekKey,
                            RewardType = "MilestoneBonus",
                            PointsDelta = m.BonusPoints,
                            DiscountPct = 0,
                            DiscountValue = 0m,
                            Status = "Credited",
                            Notes = $"Milestone {m.Target} qualified referrals in week {week.WeekKey}",
                            CreatedUtc = week.ServerUtc,
                        });
                    }
                }

                await TryNotifyAsync(
                    db,
                    $"NM-{sponsorWallet.Id}-{week.WeekKey}-{m.Target}",
                    "Milestone achieved!",
                    $"You have successfully qualified {m.Target} referral{(m.Target == 1 ? "" : "s")} this week. Check your Rewards dashboard for your unlocked benefits.");
            }
        }

        if (changed)
        {
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { /* Concurrent sync already persisted idempotent record */ }
        }

        return weeklyQualified;
    }

    public const decimal HardMaxReferralDiscount = 500m;

    public record RewardTaskView(
        string Id,
        string Title,
        string Description,
        decimal RewardAmount,
        string Frequency,
        int Current,
        int Target,
        string Status, // Not Started | In Progress | Completed | Reward Credited
        string ActionLabel,
        string ActionRoute);

    public record RewardHistoryItem(
        string Id,
        DateTime DateUtc,
        string Activity,
        decimal Amount,
        string Direction, // Earned | Redeemed | Reversed
        string Status);

    public record RewardOverview(
        decimal AvailableRewards,
        decimal TotalEarned,
        decimal RewardsUsed,
        int FriendsInvited,
        int SuccessfulReferrals,
        int PendingReferrals,
        decimal MaxDiscountPerBooking,
        List<RewardTaskView> Tasks,
        List<RewardHistoryItem> History);

    public static decimal ComputeMaxBookingDiscount(decimal availableBalance, decimal eligibleRentalAmount, decimal configuredCap)
    {
        var cap = Math.Min(HardMaxReferralDiscount, Math.Max(0m, configuredCap <= 0m ? HardMaxReferralDiscount : configuredCap));
        if (availableBalance <= 0m || eligibleRentalAmount <= 0m || cap <= 0m) return 0m;
        return decimal.Round(Math.Min(Math.Min(availableBalance, cap), eligibleRentalAmount), 2, MidpointRounding.AwayFromZero);
    }

    public static async Task<RewardOverview> SyncAndBuildRewardOverviewAsync(
        AppDbContext db,
        Customer customer,
        LoyaltyAccount wallet,
        ReferralCampaignSettings settings)
    {
        var now = DateTime.UtcNow;
        var week = GetCurrentWeekIst(now);
        var myCompletedPaid = await db.Bookings.AsNoTracking()
            .Where(b => b.CustomerId == customer.Id && b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0)
            .CountAsync();
        var invited = await db.LoyaltyAccounts.AsNoTracking().Where(w => w.Sponsor == customer.Id).ToListAsync();
        var invitedIds = invited.Select(w => w.Id).ToList();
        var qualifiedRefIds = invitedIds.Count == 0
            ? new List<string>()
            : await db.Bookings.AsNoTracking()
                .Where(b => invitedIds.Contains(b.CustomerId) && b.Status == "Completed" && b.PaymentStatus == "Paid" && (b.Amount - b.DriverCharge) > 0)
                .Select(b => b.CustomerId).Distinct().ToListAsync();

        var existing = await db.ReferralLedger.Where(l => l.CustomerId == customer.Id).ToListAsync();
        var byKey = existing.ToDictionary(x => x.IdempotencyKey);
        var dirty = false;

        async Task CreditOnce(string key, string type, decimal amount, string notes, string? referralId = null)
        {
            if (amount <= 0m || byKey.ContainsKey(key)) return;
            var row = new ReferralLedgerEntry
            {
                IdempotencyKey = key,
                CustomerId = customer.Id,
                ReferralId = referralId,
                WeekKey = week.WeekKey,
                RewardType = type,
                PointsDelta = 0,
                DiscountValue = amount,
                DiscountPct = 0,
                Status = "Credited",
                Notes = notes,
                CreatedUtc = now,
            };
            db.ReferralLedger.Add(row);
            byKey[key] = row;
            dirty = true;
            await TryNotifyAsync(db, $"RW-{type}-{customer.Id}-{(referralId ?? "1")}", notes, $"You earned ₹{amount:0} in referral rewards.");
        }

        var profileComplete = !string.IsNullOrWhiteSpace(customer.Name) &&
                              !string.IsNullOrWhiteSpace(customer.Phone) &&
                              !string.IsNullOrWhiteSpace(customer.Email) &&
                              !string.IsNullOrWhiteSpace(customer.Area);
        var kycVerified = string.Equals(customer.KycStatus, "Verified", StringComparison.OrdinalIgnoreCase);

        if (settings.Enabled)
        {
            if (profileComplete)
                await CreditOnce($"TASK-PROFILE-{customer.Id}", "TaskProfile", settings.ProfileRewardAmount, "Profile completed");
            if (kycVerified)
                await CreditOnce($"TASK-KYC-{customer.Id}", "TaskKyc", settings.KycRewardAmount, "KYC verified");
            if (myCompletedPaid >= 1)
                await CreditOnce($"TASK-FIRST-{customer.Id}", "TaskFirstRental", settings.FirstRentalRewardAmount, "First rental completed");
            if (myCompletedPaid >= 5)
                await CreditOnce($"TASK-5-{customer.Id}", "TaskMilestone5", settings.Milestone5RewardAmount, "5 rental bookings completed");
            if (myCompletedPaid >= 10)
                await CreditOnce($"TASK-10-{customer.Id}", "TaskMilestone10", settings.Milestone10RewardAmount, "10 rental bookings completed");

            foreach (var refId in qualifiedRefIds)
            {
                await CreditOnce($"TASK-REF-{customer.Id}-{refId}", "TaskReferral", settings.ReferralRewardAmount, "Successful referral", refId);
            }
        }

        if (dirty)
        {
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { /* Idempotent unique constraint prevents duplicates */ }
        }

        var walletRows = byKey.Values
            .Where(l => l.DiscountValue != 0m && l.RewardType is "TaskProfile" or "TaskKyc" or "TaskFirstRental" or "TaskMilestone5" or "TaskMilestone10" or "TaskReferral" or "RewardRedeemed" or "Reversal")
            .OrderByDescending(l => l.CreatedUtc)
            .ToList();

        var totalEarned = walletRows.Where(r => r.Status == "Credited" && r.DiscountValue > 0m && r.RewardType != "RewardRedeemed").Sum(r => r.DiscountValue);
        var redeemedFromLedger = walletRows.Where(r => r.RewardType == "RewardRedeemed" && r.Status == "Credited").Sum(r => Math.Abs(r.DiscountValue));
        var reversedRupees = walletRows.Where(r => r.RewardType == "Reversal" && r.DiscountValue < 0m).Sum(r => Math.Abs(r.DiscountValue));
        var rewardsUsed = redeemedFromLedger;
        var availableRewards = Math.Max(0m, totalEarned - rewardsUsed - reversedRupees);
        var maxCap = Math.Min(HardMaxReferralDiscount, settings.MaxReferralDiscountPerBooking > 0m ? settings.MaxReferralDiscountPerBooking : HardMaxReferralDiscount);

        string TaskStatus(string key, bool completed, int current) =>
            byKey.TryGetValue(key, out var e) && e.Status == "Credited" ? "Reward Credited"
            : completed ? "Completed"
            : current > 0 ? "In Progress"
            : "Not Started";

        var tasks = new List<RewardTaskView>
        {
            new("profile", "Complete your profile", "Add your name, phone, email and area.", settings.ProfileRewardAmount, "One time",
                profileComplete ? 1 : 0, 1, TaskStatus($"TASK-PROFILE-{customer.Id}", profileComplete, 0), "Complete Profile", "/customer/profile"),
            new("kyc", "Complete KYC verification", "Verify your driving licence and ID.", settings.KycRewardAmount, "One time",
                kycVerified ? 1 : 0, 1, TaskStatus($"TASK-KYC-{customer.Id}", kycVerified, customer.KycStatus == "Pending" ? 1 : 0), "Verify KYC", "/customer/kyc"),
            new("first-rental", "Complete your first rental", "Finish your first paid EV booking.", settings.FirstRentalRewardAmount, "One time",
                Math.Min(1, myCompletedPaid), 1, TaskStatus($"TASK-FIRST-{customer.Id}", myCompletedPaid >= 1, 0), "Book a Bike", "/customer/browse"),
            new("referral", "Refer a friend successfully", "Earn for every friend's first completed ride.", settings.ReferralRewardAmount, "Per eligible referral",
                qualifiedRefIds.Count, Math.Max(1, invited.Count),
                qualifiedRefIds.Count > 0 ? "Reward Credited" : invited.Count > 0 ? "In Progress" : "Not Started",
                "Invite Friends", "#invite"),
            new("milestone-5", "Complete 5 rental bookings", "One-time milestone bonus for regular riders.", settings.Milestone5RewardAmount, "One-time milestone",
                Math.Min(5, myCompletedPaid), 5, TaskStatus($"TASK-5-{customer.Id}", myCompletedPaid >= 5, myCompletedPaid), "View Progress", "/customer/bookings"),
            new("milestone-10", "Complete 10 rental bookings", "One-time milestone bonus for top riders.", settings.Milestone10RewardAmount, "One-time milestone",
                Math.Min(10, myCompletedPaid), 10, TaskStatus($"TASK-10-{customer.Id}", myCompletedPaid >= 10, myCompletedPaid), "View Progress", "/customer/bookings"),
        };

        var history = walletRows.Select(r => new RewardHistoryItem(
            Id: r.Id,
            DateUtc: r.CreatedUtc,
            Activity: string.IsNullOrWhiteSpace(r.Notes) ? r.RewardType : r.Notes!,
            Amount: Math.Abs(r.DiscountValue),
            Direction: r.RewardType == "RewardRedeemed" ? "Redeemed" : r.RewardType == "Reversal" ? "Reversed" : "Earned",
            Status: r.Status)).ToList();

        return new RewardOverview(
            AvailableRewards: availableRewards,
            TotalEarned: totalEarned,
            RewardsUsed: rewardsUsed,
            FriendsInvited: invited.Count,
            SuccessfulReferrals: qualifiedRefIds.Count,
            PendingReferrals: Math.Max(0, invited.Count - qualifiedRefIds.Count),
            MaxDiscountPerBooking: maxCap,
            Tasks: tasks,
            History: history);
    }
}
