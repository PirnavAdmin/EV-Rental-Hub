using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.API.Models;

public static class DomainConstants
{
    public const string AdminRole = "Admin";

    public static readonly string[] BikeStatuses = ["Available", "Rented", "Reserved", "Maintenance"];
    public static readonly string[] BikeCategories = ["Standard", "Premium", "Cargo", "Commuter"];
    public static readonly string[] RiderStatuses = ["Online", "On task", "Offline"];
    public static readonly string[] EmploymentTypes = ["Full-time", "Part-time"];
    public static readonly string[] CustomerStatuses = ["Active", "Blocked"];
    public static readonly string[] BookingPlans = ["Hourly", "Daily", "Weekly", "Monthly"];
    public static readonly string[] BookingStatuses = ["Active", "Upcoming", "Completed", "Cancelled"];
    public static readonly string[] ApprovalStatuses = ["Pending", "Approved", "Rejected"];
    public static readonly string[] AssignmentStatuses = ["Unassigned", "Assigned", "Accepted", "In progress", "Completed", "Cancelled"];
    public static readonly string[] TaskStatuses = ["Pending", "Accepted", "In progress", "Completed", "Cancelled"];
    public static readonly string[] TaskTypes = ["Pickup", "Delivery", "Return", "Swap"];
}

public class Bike
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(80)]
    public string Brand { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Model { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Category { get; set; } = "Standard";

    [Required, MaxLength(40)]
    public string RegNo { get; set; } = string.Empty;

    [Range(0, 100)]
    public int Battery { get; set; } = 100;

    [Range(1, 500)]
    public int Range { get; set; } = 100;

    [Range(0, 100)]
    public int Health { get; set; } = 100;

    public int Hourly { get; set; }
    public int Daily { get; set; }
    public int Weekly { get; set; }
    public int Monthly { get; set; }
    public int Deposit { get; set; } = 1500;

    [MaxLength(80)]
    public string Area { get; set; } = "Madhapur";

    [MaxLength(20)]
    public string HubId { get; set; } = "HUB-01";

    [Required, MaxLength(30)]
    public string Status { get; set; } = "Available";

    public int Odo { get; set; }

    [MaxLength(40)]
    public string ChargingTime { get; set; } = "3.5 hrs";

    public int TopSpeed { get; set; } = 55;

    [MaxLength(40)]
    public string Load { get; set; } = "150 kg";

    public double Rating { get; set; } = 4.5;
    public int Reviews { get; set; }

    [MaxLength(250)]
    public string Image { get; set; } = "/images/bike-amber.jpg";

    [MaxLength(60)]
    public string Color { get; set; } = "White";

    public int Year { get; set; } = 2025;
    public List<string> Features { get; set; } = [];
    public double Lat { get; set; } = 17.4483;
    public double Lng { get; set; } = 78.3915;
}

public class CustomerDocument
{
    public string Type { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending";
}

public class Customer
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Area { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Joined { get; set; } = string.Empty;

    [MaxLength(20)]
    public string KycStatus { get; set; } = "Pending";

    [MaxLength(30)]
    public string Membership { get; set; } = "None";

    public int Trips { get; set; }
    public int Spend { get; set; }

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Active";

    [MaxLength(20)]
    public string? BikeId { get; set; }

    public List<CustomerDocument> Documents { get; set; } = [];
}

public class Rider
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(80)]
    public string Zone { get; set; } = string.Empty;

    public double Rating { get; set; } = 4.5;

    [Required, MaxLength(20)]
    public string Status { get; set; } = "Online";

    public int TasksDone { get; set; }
    public int EarningsToday { get; set; }
    public int DeliveriesToday { get; set; }

    [MaxLength(120)]
    public string Vehicle { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Joined { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string EmploymentType { get; set; } = "Full-time";

    public bool IsAvailable { get; set; } = true;

    [MaxLength(40)]
    public string LicenseNumber { get; set; } = string.Empty;
}

public class Booking
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string CustomerId { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string CustomerName { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string BikeId { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string BikeName { get; set; } = string.Empty;

    [MaxLength(250)]
    public string BikeImage { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Start { get; set; } = string.Empty;

    [MaxLength(20)]
    public string End { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Plan { get; set; } = "Daily";

    public int Amount { get; set; }
    public int Deposit { get; set; }

    [MaxLength(20)]
    public string Status { get; set; } = "Active";

    [MaxLength(20)]
    public string PaymentStatus { get; set; } = "Paid";

    [MaxLength(30)]
    public string Fulfilment { get; set; } = "Hub pickup";

    [MaxLength(300)]
    public string Address { get; set; } = string.Empty;

    [MaxLength(20)]
    public string HubId { get; set; } = string.Empty;

    [MaxLength(10)]
    public string Otp { get; set; } = string.Empty;

    [MaxLength(20)]
    public string CreatedAt { get; set; } = string.Empty;

    [MaxLength(20)]
    public string ApprovalStatus { get; set; } = "Pending";

    [MaxLength(300)]
    public string? RejectionReason { get; set; }

    [MaxLength(20)]
    public string? AssignedDriverId { get; set; }

    [MaxLength(30)]
    public string AssignmentStatus { get; set; } = "Unassigned";
}

public class DeliveryTask
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? BookingId { get; set; }

    [Required, MaxLength(20)]
    public string Type { get; set; } = "Delivery";

    [Required, MaxLength(120)]
    public string Customer { get; set; } = string.Empty;

    [MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [MaxLength(300)]
    public string Address { get; set; } = string.Empty;

    [MaxLength(120)]
    public string BikeName { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string RiderId { get; set; } = string.Empty;

    [Required, MaxLength(30)]
    public string Status { get; set; } = "Pending";

    [MaxLength(60)]
    public string Time { get; set; } = string.Empty;

    public int Amount { get; set; }

    [MaxLength(10)]
    public string Otp { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? Notes { get; set; }
}

public class AdminUser
{
    [Key]
    [MaxLength(20)]
    public string Id { get; set; } = string.Empty;

    [Required, MaxLength(120)]
    public string Name { get; set; } = string.Empty;

    [Required, MaxLength(20)]
    public string Phone { get; set; } = string.Empty;

    [Required, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required, MaxLength(40)]
    public string Role { get; set; } = DomainConstants.AdminRole;

    [MaxLength(60)]
    public string Title { get; set; } = "Operations admin";

    [Required]
    public string PasswordHash { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}
