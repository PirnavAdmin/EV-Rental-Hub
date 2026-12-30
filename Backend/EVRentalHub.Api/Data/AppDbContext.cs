using System.Text.Json;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace EVRentalHub.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<TechnicianPortrait> TechnicianPortraits => Set<TechnicianPortrait>();
    public DbSet<LoyaltyAccount> LoyaltyAccounts => Set<LoyaltyAccount>();
    public DbSet<LoyaltyEntry> LoyaltyEntries => Set<LoyaltyEntry>();
    public DbSet<ReferralCampaignSettings> ReferralCampaignSettings => Set<ReferralCampaignSettings>();
    public DbSet<ReferralLedgerEntry> ReferralLedger => Set<ReferralLedgerEntry>();
    public DbSet<ReferralMilestoneRecord> ReferralMilestones => Set<ReferralMilestoneRecord>();
    public DbSet<ReferralAuditLog> ReferralAuditLogs => Set<ReferralAuditLog>();
    public DbSet<TrustedContact> TrustedContacts => Set<TrustedContact>();
    public DbSet<HelpThread> HelpThreads => Set<HelpThread>();
    public DbSet<HelpPost> HelpPosts => Set<HelpPost>();
    public DbSet<HelpAgent> HelpAgents => Set<HelpAgent>();
    public DbSet<RepairShift> RepairShifts => Set<RepairShift>();
    public DbSet<RepairCode> RepairCodes => Set<RepairCode>();
    public DbSet<ServiceTechnician> ServiceTechnicians => Set<ServiceTechnician>();
    public DbSet<ServiceTicket> ServiceTickets => Set<ServiceTicket>();
    public DbSet<ServiceEvidence> ServiceImages => Set<ServiceEvidence>();
    public DbSet<AdminUser> Admins => Set<AdminUser>();
    public DbSet<Hub> Hubs => Set<Hub>();
    public DbSet<RentalCase> RentalCases => Set<RentalCase>();
    public DbSet<ContactProof> ContactProofs => Set<ContactProof>();
    public DbSet<Bike> Bikes => Set<Bike>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<CustomerDocument> CustomerDocuments => Set<CustomerDocument>();
    public DbSet<Rider> Riders => Set<Rider>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<DeliveryTask> Tasks => Set<DeliveryTask>();
    public DbSet<Repair> Repairs => Set<Repair>();
    public DbSet<Complaint> Complaints => Set<Complaint>();
    public DbSet<Inspection> Inspections => Set<Inspection>();
    public DbSet<Part> Parts => Set<Part>();
    public DbSet<SupportRequest> Requests => Set<SupportRequest>();
    public DbSet<Notice> Notifications => Set<Notice>();
    public DbSet<NoticeReadReceipt> NoticeReadReceipts => Set<NoticeReadReceipt>();
    public DbSet<Attendance> Attendance => Set<Attendance>();
    public DbSet<WorkReport> Reports => Set<WorkReport>();
    public DbSet<Offer> Offers => Set<Offer>();
    public DbSet<MembershipPlan> MembershipPlans => Set<MembershipPlan>();
    public DbSet<PlatformSettings> Settings => Set<PlatformSettings>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        var stringListConverter = new ValueConverter<List<string>, string>(
            v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
            v => string.IsNullOrWhiteSpace(v)
                ? new List<string>()
                : JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>());

        var stringListComparer = new ValueComparer<List<string>>(
            (c1, c2) => (c1 ?? new List<string>()).SequenceEqual(c2 ?? new List<string>()),
            c => c.Aggregate(0, (a, v) => HashCode.Combine(a, v.GetHashCode())),
            c => c.ToList());

        modelBuilder.Entity<Bike>(entity =>
        {
            entity.Property(b => b.Features)
                .HasConversion(stringListConverter, stringListComparer);

            entity.HasIndex(b => b.RegNo).IsUnique();
            entity.HasIndex(b => b.Status);
            entity.HasIndex(b => b.HubId);
        });

        modelBuilder.Entity<MembershipPlan>(entity =>
        {
            entity.Property(m => m.Perks)
                .HasConversion(stringListConverter, stringListComparer);
        });

        modelBuilder.Entity<Customer>(entity =>
        {
            entity.HasIndex(c => c.Phone).IsUnique();
            entity.HasIndex(c => c.KycStatus);
            entity.HasMany(c => c.Documents)
                .WithOne()
                .HasForeignKey(d => d.CustomerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AdminUser>()
            .HasIndex(a => a.Phone)
            .IsUnique();

        modelBuilder.Entity<Rider>()
            .HasIndex(r => r.Phone)
            .IsUnique();

        modelBuilder.Entity<Offer>()
            .HasIndex(o => o.Code)
            .IsUnique();

        modelBuilder.Entity<Part>()
            .HasIndex(p => p.Sku)
            .IsUnique();

        modelBuilder.Entity<Booking>()
            .HasIndex(b => b.Status);

        modelBuilder.Entity<Payment>()
            .HasIndex(p => p.BookingId);

        modelBuilder.Entity<PlatformSettings>()
            .Property(s => s.Id)
            .ValueGeneratedNever();

        modelBuilder.Entity<ReferralCampaignSettings>()
            .Property(s => s.Id)
            .ValueGeneratedNever();

        modelBuilder.Entity<ReferralMilestoneRecord>()
            .HasIndex(m => new { m.CustomerId, m.WeekKey, m.TargetCount })
            .IsUnique();

        modelBuilder.Entity<NoticeReadReceipt>()
            .HasIndex(r => new { r.NoticeId, r.UserId })
            .IsUnique();
    }
}
