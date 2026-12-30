using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json.Serialization;

namespace EVRentalHub.Api.Models;

public class AdminUser
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Role { get; set; } = "Operations admin";

    [Required, MaxLength(255)]
    [JsonIgnore]
    public string PasswordHash { get; set; } = string.Empty;
}

public class Hub
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(250)]
    public string Address { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string Area { get; set; } = string.Empty;

    public double Lat { get; set; }
    public double Lng { get; set; }
    public int ChargingPoints { get; set; }
    public int TotalPoints { get; set; }
    public int BatteryStock { get; set; }
    public int SwapAvailable { get; set; }

    [MaxLength(60)]
    public string Hours { get; set; } = string.Empty;

    [MaxLength(30)]
    public string Contact { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Manager { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Open"; // Open | Busy | Closed
}

public class Bike
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Brand { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Model { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Category { get; set; } = "Standard"; // Standard | Premium | Cargo | Commuter

    [Required, MaxLength(30)]
    public string RegNo { get; set; } = string.Empty;

    public int Battery { get; set; }
    public int Range { get; set; }
    public int Health { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Hourly { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Daily { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Weekly { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Monthly { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Deposit { get; set; }

    [Required, MaxLength(80)]
    public string Area { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string HubId { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Available"; // Available | Rented | Reserved | Maintenance

    public int Odo { get; set; }

    [MaxLength(30)]
    public string ChargingTime { get; set; } = "3.5 hrs";

    public int TopSpeed { get; set; }

    [MaxLength(40)]
    public string Load { get; set; } = "150 kg";

    public double Rating { get; set; }
    public int Reviews { get; set; }

    [MaxLength(200)]
    public string Image { get; set; } = "/images/bike-amber.jpg";

    [MaxLength(50)]
    public string Color { get; set; } = string.Empty;

    public int Year { get; set; }

    public List<string> Features { get; set; } = new();

    public double Lat { get; set; }
    public double Lng { get; set; }
}

public class Customer
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Area { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Joined { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string KycStatus { get; set; } = "Pending"; // Verified | Pending | Rejected

    [Required, MaxLength(30)]
    public string Membership { get; set; } = "None"; // None | Ride+ | Commute Pro | Delivery Max

    public int Trips { get; set; }

    [Column(TypeName = "decimal(12,2)")]
    public decimal Spend { get; set; }

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Active"; // Active | Blocked

    [MaxLength(20)]
    public string? BikeId { get; set; }

    [MaxLength(255)]
    [JsonIgnore]
    public string? PasswordHash { get; set; }

    public List<CustomerDocument> Documents { get; set; } = new();
}

public class CustomerDocument
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(20)]
    public string CustomerId { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Type { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Pending";
}

public class Rider
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Zone { get; set; } = string.Empty;

    public double Rating { get; set; }

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Online"; // Online | On task | Offline

    public int TasksDone { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal EarningsToday { get; set; }

    public int DeliveriesToday { get; set; }

    [MaxLength(100)]
    public string Vehicle { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Joined { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string EmploymentType { get; set; } = "Full-time"; // Full-time | Part-time

    [Column(TypeName = "decimal(10,2)")]
    public decimal DailyCharge { get; set; } = 500;

    [MaxLength(150)]
    public string? Email { get; set; }

    [MaxLength(255)]
    [JsonIgnore]
    public string? PasswordHash { get; set; }

    public bool IsAvailable { get; set; } = true;

    [MaxLength(40)]
    public string? LicenseNumber { get; set; }
}

public class Booking
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string CustomerId { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string CustomerName { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string BikeId { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string BikeName { get; set; } = string.Empty;

    [MaxLength(200)]
    public string BikeImage { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Start { get; set; } = string.Empty;

    [MaxLength(20)]
    public string End { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Plan { get; set; } = "Daily"; // Hourly | Daily | Weekly | Monthly

    [Column(TypeName = "decimal(12,2)")]
    public decimal Amount { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Deposit { get; set; }

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Active"; // Active | Upcoming | Completed | Cancelled

    [Required, MaxLength(20)]
    public string PaymentStatus { get; set; } = "Paid"; // Paid | Pending | Refunded

    [Required, MaxLength(30)]
    public string Fulfilment { get; set; } = "Hub pickup"; // Hub pickup | Doorstep delivery

    [MaxLength(250)]
    public string Address { get; set; } = string.Empty;

    [MaxLength(20)]
    public string HubId { get; set; } = string.Empty;

    [MaxLength(10)]
    public string Otp { get; set; } = string.Empty;

    [MaxLength(20)]
    public string CreatedAt { get; set; } = string.Empty;

    public bool WithDriver { get; set; }

    [MaxLength(20)]
    public string? DriverId { get; set; }

    [MaxLength(100)]
    public string? DriverName { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal DriverCharge { get; set; }

    [MaxLength(40)]
    public string? PaymentMethod { get; set; }

    [MaxLength(250)]
    public string? PickupLocation { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal? CancellationCharge { get; set; }
}

public class Payment
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Customer { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string BookingId { get; set; } = string.Empty;

    [Column(TypeName = "decimal(12,2)")]
    public decimal Amount { get; set; }

    [Required, MaxLength(30)]
    public string Method { get; set; } = "UPI"; // UPI | Card | Net banking | Wallet

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Paid"; // Paid | Pending | Refunded | Failed

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Type { get; set; } = "Rental"; // Rental | Deposit | Membership | Late fee | Refund
}

public class DeliveryTask
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Type { get; set; } = "Delivery"; // Pickup | Delivery | Return | Swap

    [Required, MaxLength(100)]
    public string Customer { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(250)]
    public string Address { get; set; } = string.Empty;

    [MaxLength(100)]
    public string BikeName { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string RiderId { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Pending"; // Pending | Accepted | In progress | Completed

    [MaxLength(60)]
    public string Time { get; set; } = string.Empty;

    [Column(TypeName = "decimal(10,2)")]
    public decimal Amount { get; set; }

    [MaxLength(10)]
    public string Otp { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Notes { get; set; }

    [MaxLength(20)]
    public string? BookingId { get; set; }

    [MaxLength(30)]
    public string? UpdatedAt { get; set; }
}

public class Repair
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string BikeId { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string BikeName { get; set; } = string.Empty;

    [Required, MaxLength(300)]
    public string Issue { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Severity { get; set; } = "Low"; // Low | Medium | High

    [MaxLength(100)]
    public string Assigned { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Status { get; set; } = "Reported"; // Reported | In repair | Quality check | Resolved

    [Column(TypeName = "decimal(10,2)")]
    public decimal Cost { get; set; }

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;
}

public class Complaint
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Customer { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Subject { get; set; } = string.Empty;

    [MaxLength(60)]
    public string Category { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Priority { get; set; } = "Medium"; // Low | Medium | High

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Open"; // Open | In review | Resolved

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string Description { get; set; } = string.Empty;

    [MaxLength(100)]
    public string? BikeName { get; set; }
}

public class Inspection
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string BikeId { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string BikeName { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Inspector { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;

    public int Score { get; set; }

    [MaxLength(500)]
    public string Notes { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Status { get; set; } = "Passed"; // Passed | Needs attention | Failed
}

public class Part
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Category { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string Sku { get; set; } = string.Empty;

    public int Stock { get; set; }
    public int Reorder { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Price { get; set; }

    [MaxLength(120)]
    public string Supplier { get; set; } = string.Empty;
}

public class SupportRequest
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Customer { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string Type { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Detail { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Pending"; // Pending | Approved | Declined

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;
}

public class Notice
{
    [Key, MaxLength(30)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Body { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Type { get; set; } = "System"; // Rental | Payment | System | Offer

    [MaxLength(40)]
    public string Time { get; set; } = "Just now";

    public bool Read { get; set; }

    [Required, MaxLength(20)]
    public string Audience { get; set; } = "all"; // all | customer | delivery | admin

    public DateTime CreatedUtc { get; set; } = DateTime.UtcNow;
}

public class NoticeReadReceipt
{
    [Key]
    public int Id { get; set; }

    [Required, MaxLength(30)]
    public string NoticeId { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string UserId { get; set; } = string.Empty;

    public DateTime ReadUtc { get; set; } = DateTime.UtcNow;
}

public class Attendance
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Rider { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;

    [MaxLength(20)]
    public string CheckIn { get; set; } = string.Empty;

    [MaxLength(20)]
    public string CheckOut { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Present"; // Present | Late | Leave

    public double Hours { get; set; }
}

public class WorkReport
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(100)]
    public string Rider { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Date { get; set; } = string.Empty;

    public int Deliveries { get; set; }
    public int Pickups { get; set; }
    public int Distance { get; set; }

    [Column(TypeName = "decimal(10,2)")]
    public decimal Earnings { get; set; }

    public double Rating { get; set; }
}

public class Offer
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Title { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string Code { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Detail { get; set; } = string.Empty;

    [MaxLength(40)]
    public string Discount { get; set; } = string.Empty;

    public bool Active { get; set; } = true;

    [MaxLength(20)]
    public string Color { get; set; } = "yellow";
}

public class MembershipPlan
{
    [Key, MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Name { get; set; } = string.Empty;

    [Column(TypeName = "decimal(10,2)")]
    public decimal Price { get; set; }

    [MaxLength(20)]
    public string Period { get; set; } = "month";

    [MaxLength(100)]
    public string Discount { get; set; } = string.Empty;

    public List<string> Perks { get; set; } = new();

    public bool Popular { get; set; }
}

public class PlatformSettings
{
    [Key]
    [DatabaseGenerated(DatabaseGeneratedOption.None)]
    public int Id { get; set; } = 1;

    [Required, MaxLength(120)]
    public string Company { get; set; } = "EV Rental Hub";

    [Required, MaxLength(120)]
    public string City { get; set; } = "Hyderabad, Telangana";

    [MaxLength(30)]
    public string SupportPhone { get; set; } = "+91 40 4850 1100";

    [MaxLength(120)]
    public string SupportEmail { get; set; } = "support@evrentalhub.in";

    [Column(TypeName = "decimal(10,2)")]
    public decimal DeliveryFee { get; set; } = 149;

    [Column(TypeName = "decimal(10,2)")]
    public decimal SecurityDeposit { get; set; } = 1500;

    [Column(TypeName = "decimal(10,2)")]
    public decimal LateFee { get; set; } = 200;

    public bool AutoApproveKyc { get; set; }
    public bool MaintenanceMode { get; set; }
}
