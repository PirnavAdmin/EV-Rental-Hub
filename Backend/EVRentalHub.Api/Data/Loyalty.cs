using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EVRentalHub.Api.Data;

[Index(nameof(Code),IsUnique=true)]
public class LoyaltyAccount
{
    [MaxLength(20)] public string Id {get;set;}="";
    [MaxLength(16)] public string Code {get;set;}="EV"+Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(6));
    [MaxLength(20)] public string? Sponsor {get;set;}
    public DateTime? Linked {get;set;}
    [MaxLength(60)] public string? Plan {get;set;}
    public DateTime? UntilUtc {get;set;}
    [ConcurrencyCheck] public int Revision {get;set;}
}

[Index(nameof(Owner))]
[Index(nameof(Reference),IsUnique=true)]
public class LoyaltyEntry
{
    [MaxLength(24)] public string Id {get;set;}="LR-"+Guid.NewGuid().ToString("N")[..20];
    [MaxLength(20)] public string Owner {get;set;}="";
    [MaxLength(60)] public string Benefit {get;set;}="";
    [MaxLength(60)] public string Previous {get;set;}="";
    [MaxLength(100)] public string? Reference {get;set;}
    [ConcurrencyCheck,MaxLength(20)] public string Status {get;set;}="Pending";
    public decimal Fee {get;set;}
    public int Points {get;set;}
    public DateTime Created {get;set;}=DateTime.UtcNow;
    public DateTime? Processed {get;set;}
}

public class ReferralCampaignSettings
{
    [Key, DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id {get;set;}=1;
    public bool Enabled {get;set;}=true;
    public int PctPerFriend {get;set;}=1;
    public int MaxWeeklyDiscountPct {get;set;}=10;
    public int PointsPerReferral {get;set;}=250;
    public decimal WelcomeFlatAmount {get;set;}=100m;
    public int WelcomePercent {get;set;}=20;
    [MaxLength(20)] public string WelcomeMode {get;set;}="Flat"; // Flat | Percent
    public decimal WelcomeMaxDiscount {get;set;}=500m;
    public int MilestoneBonusPoints {get;set;}=250;
    [MaxLength(20)] public string ResetDay {get;set;}="Monday";
    [MaxLength(40)] public string TimeZone {get;set;}="Asia/Kolkata";
    public bool AllowStacking {get;set;}=false;
    [MaxLength(24)] public string NonWeeklyMode {get;set;}="NextBooking"; // NextBooking | Points
    public int NonWeeklyPointsRate {get;set;}=100;
    public int RewardExpiryDays {get;set;}=30;
    public decimal MinEligibleBookingAmount {get;set;}=0m;
    [MaxLength(200)] public string EligiblePlans {get;set;}="Daily,Weekly,Monthly,Long-term,Flexible,Delivery";
    public bool ReverseOnCancelOrRefund {get;set;}=true;
    public bool Milestone1Enabled {get;set;}=true;
    public bool Milestone3Enabled {get;set;}=true;
    public bool Milestone5Enabled {get;set;}=true;
    public bool Milestone10Enabled {get;set;}=true;
    public bool PrioritySwapEnabled {get;set;}=true;
    public bool FreeSwapEnabled {get;set;}=true;
    public DateTime? CampaignStartUtc {get;set;}
    public DateTime? CampaignEndUtc {get;set;}
    public decimal MaxReferralDiscountPerBooking {get;set;}=500m;
    public decimal ProfileRewardAmount {get;set;}=20m;
    public decimal KycRewardAmount {get;set;}=30m;
    public decimal FirstRentalRewardAmount {get;set;}=50m;
    public decimal ReferralRewardAmount {get;set;}=100m;
    public decimal Milestone5RewardAmount {get;set;}=100m;
    public decimal Milestone10RewardAmount {get;set;}=200m;
    public DateTime UpdatedUtc {get;set;}=DateTime.UtcNow;
    [MaxLength(40)] public string? UpdatedBy {get;set;}
}

[Index(nameof(CustomerId))]
[Index(nameof(ReferralId))]
[Index(nameof(WeekKey))]
[Index(nameof(IdempotencyKey),IsUnique=true)]
public class ReferralLedgerEntry
{
    [Key, MaxLength(36)] public string Id {get;set;}="RL-"+Guid.NewGuid().ToString("N")[..24];
    [MaxLength(120)] public string IdempotencyKey {get;set;}="";
    [MaxLength(20)] public string CustomerId {get;set;}="";
    [MaxLength(20)] public string? ReferralId {get;set;}
    [MaxLength(30)] public string? BookingId {get;set;}
    [MaxLength(16)] public string WeekKey {get;set;}="";
    [MaxLength(40)] public string RewardType {get;set;}=""; // ReferralPoints | WeeklyDiscount | MilestoneBonus | WelcomeBonus | Reversal
    public int PointsDelta {get;set;}
    public decimal DiscountValue {get;set;}
    public int DiscountPct {get;set;}
    [MaxLength(24)] public string Status {get;set;}="Credited"; // Pending | Credited | Reversed | Expired
    [MaxLength(200)] public string? Notes {get;set;}
    [MaxLength(36)] public string? ReversalRef {get;set;}
    public DateTime CreatedUtc {get;set;}=DateTime.UtcNow;
    public DateTime? ExpiresUtc {get;set;}
}

[Index(nameof(CustomerId))]
public class ReferralMilestoneRecord
{
    [Key, MaxLength(36)] public string Id {get;set;}="RM-"+Guid.NewGuid().ToString("N")[..24];
    [MaxLength(20)] public string CustomerId {get;set;}="";
    [MaxLength(16)] public string WeekKey {get;set;}="";
    public int TargetCount {get;set;}
    [MaxLength(120)] public string RewardLabel {get;set;}="";
    public int BonusPoints {get;set;}
    [MaxLength(24)] public string Status {get;set;}="Unlocked"; // Unlocked | Claimed | Reversed
    public DateTime UnlockedUtc {get;set;}=DateTime.UtcNow;
}

[Index(nameof(CreatedUtc))]
public class ReferralAuditLog
{
    [Key, MaxLength(36)] public string Id {get;set;}="RA-"+Guid.NewGuid().ToString("N")[..24];
    [MaxLength(40)] public string ActorId {get;set;}="";
    [MaxLength(60)] public string Action {get;set;}=""; // SettingsUpdated | SuspiciousFlag | ManualAdjustment | RewardReversed
    [MaxLength(60)] public string? TargetId {get;set;}
    [MaxLength(500)] public string Details {get;set;}="";
    public DateTime CreatedUtc {get;set;}=DateTime.UtcNow;
}

public static class LoyaltySchema
{
    public static async Task EnsureAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS LoyaltyAccounts (
          Id varchar(20) PRIMARY KEY, Code varchar(16) NOT NULL UNIQUE, Sponsor varchar(20) NULL,
          Linked datetime(6) NULL, Plan varchar(60) NULL, UntilUtc datetime(6) NULL, Revision int NOT NULL, INDEX(Sponsor)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS LoyaltyEntries (
          Id varchar(24) PRIMARY KEY, Owner varchar(20) NOT NULL, Benefit varchar(60) NOT NULL,
          Previous varchar(60) NOT NULL, Reference varchar(100) NULL UNIQUE, Status varchar(20) NOT NULL,
          Fee decimal(12,2) NOT NULL, Points int NOT NULL, Created datetime(6) NOT NULL,
          Processed datetime(6) NULL, INDEX(Owner)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS ReferralCampaignSettings (
          Id int PRIMARY KEY, Enabled tinyint(1) NOT NULL DEFAULT 1, PctPerFriend int NOT NULL DEFAULT 1,
          MaxWeeklyDiscountPct int NOT NULL DEFAULT 10, PointsPerReferral int NOT NULL DEFAULT 250,
          WelcomeFlatAmount decimal(12,2) NOT NULL DEFAULT 100.00, WelcomePercent int NOT NULL DEFAULT 20,
          WelcomeMode varchar(20) NOT NULL DEFAULT 'Flat', WelcomeMaxDiscount decimal(12,2) NOT NULL DEFAULT 500.00,
          MilestoneBonusPoints int NOT NULL DEFAULT 250, ResetDay varchar(20) NOT NULL DEFAULT 'Monday',
          TimeZone varchar(40) NOT NULL DEFAULT 'Asia/Kolkata', AllowStacking tinyint(1) NOT NULL DEFAULT 0,
          NonWeeklyMode varchar(24) NOT NULL DEFAULT 'NextBooking', NonWeeklyPointsRate int NOT NULL DEFAULT 100,
          RewardExpiryDays int NOT NULL DEFAULT 30, MinEligibleBookingAmount decimal(12,2) NOT NULL DEFAULT 0.00,
          EligiblePlans varchar(200) NOT NULL DEFAULT 'Daily,Weekly,Monthly,Long-term,Flexible,Delivery',
          ReverseOnCancelOrRefund tinyint(1) NOT NULL DEFAULT 1,
          Milestone1Enabled tinyint(1) NOT NULL DEFAULT 1, Milestone3Enabled tinyint(1) NOT NULL DEFAULT 1,
          Milestone5Enabled tinyint(1) NOT NULL DEFAULT 1, Milestone10Enabled tinyint(1) NOT NULL DEFAULT 1,
          PrioritySwapEnabled tinyint(1) NOT NULL DEFAULT 1, FreeSwapEnabled tinyint(1) NOT NULL DEFAULT 1,
          CampaignStartUtc datetime(6) NULL, CampaignEndUtc datetime(6) NULL,
          UpdatedUtc datetime(6) NOT NULL, UpdatedBy varchar(40) NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS ReferralLedger (
          Id varchar(36) PRIMARY KEY, IdempotencyKey varchar(120) NOT NULL UNIQUE,
          CustomerId varchar(20) NOT NULL, ReferralId varchar(20) NULL, BookingId varchar(30) NULL,
          WeekKey varchar(16) NOT NULL, RewardType varchar(40) NOT NULL,
          PointsDelta int NOT NULL DEFAULT 0, DiscountValue decimal(12,2) NOT NULL DEFAULT 0.00,
          DiscountPct int NOT NULL DEFAULT 0, Status varchar(24) NOT NULL,
          Notes varchar(200) NULL, ReversalRef varchar(36) NULL,
          CreatedUtc datetime(6) NOT NULL, ExpiresUtc datetime(6) NULL,
          INDEX(CustomerId), INDEX(ReferralId), INDEX(WeekKey)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS ReferralMilestones (
          Id varchar(36) PRIMARY KEY, CustomerId varchar(20) NOT NULL, WeekKey varchar(16) NOT NULL,
          TargetCount int NOT NULL, RewardLabel varchar(120) NOT NULL, BonusPoints int NOT NULL DEFAULT 0,
          Status varchar(24) NOT NULL, UnlockedUtc datetime(6) NOT NULL,
          UNIQUE KEY UX_RefMilestone_Cycle (CustomerId, WeekKey, TargetCount), INDEX(CustomerId)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS ReferralAuditLogs (
          Id varchar(36) PRIMARY KEY, ActorId varchar(40) NOT NULL, Action varchar(60) NOT NULL,
          TargetId varchar(60) NULL, Details varchar(500) NOT NULL, CreatedUtc datetime(6) NOT NULL,
          INDEX(CreatedUtc)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);

        // Additive column migrations for existing MySQL databases
        var extraCols = new (string Name, string Definition)[]
        {
            ("MaxReferralDiscountPerBooking", "decimal(12,2) NOT NULL DEFAULT 500.00"),
            ("ProfileRewardAmount", "decimal(12,2) NOT NULL DEFAULT 20.00"),
            ("KycRewardAmount", "decimal(12,2) NOT NULL DEFAULT 30.00"),
            ("FirstRentalRewardAmount", "decimal(12,2) NOT NULL DEFAULT 50.00"),
            ("ReferralRewardAmount", "decimal(12,2) NOT NULL DEFAULT 100.00"),
            ("Milestone5RewardAmount", "decimal(12,2) NOT NULL DEFAULT 100.00"),
            ("Milestone10RewardAmount", "decimal(12,2) NOT NULL DEFAULT 200.00"),
        };
        foreach (var (col, def) in extraCols)
        {
            var count = await db.Database.SqlQueryRaw<int>(
                "SELECT COUNT(*) AS Value FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ReferralCampaignSettings' AND COLUMN_NAME = {0}",
                col).FirstOrDefaultAsync();
            if (count == 0)
            {
                await db.Database.ExecuteSqlRawAsync($"ALTER TABLE ReferralCampaignSettings ADD COLUMN {col} {def}");
            }
        }
    }
}
