using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.Api.DTOs;

public class DeliveryRegisterRequest
{
    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required, EmailAddress, MaxLength(150)]
    public string Email { get; set; } = string.Empty;

    [Required, RegularExpression(@"^[0-9]{10,15}$", ErrorMessage = "Phone must be 10 to 15 digits.")]
    public string Phone { get; set; } = string.Empty;

    [Required, MinLength(6), MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [MaxLength(100)]
    public string Zone { get; set; } = "Central";

    [MaxLength(60)]
    public string Vehicle { get; set; } = "EV Scooter";

    [RegularExpression(@"^(Full-time|Part-time)$", ErrorMessage = "EmploymentType must be 'Full-time' or 'Part-time'.")]
    public string EmploymentType { get; set; } = "Full-time";

    [Range(0, 100000)]
    public decimal DailyCharge { get; set; } = 500;

    [MaxLength(40)]
    public string? LicenseNumber { get; set; }
}

public class DeliveryLoginRequest
{
    [Required, MaxLength(150)]
    public string EmailOrPhone { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}

public class DeliveryProfileDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string Phone { get; set; } = string.Empty;
    public string Zone { get; set; } = string.Empty;
    public string Vehicle { get; set; } = string.Empty;
    public string EmploymentType { get; set; } = string.Empty;
    public decimal DailyCharge { get; set; }
    public string? LicenseNumber { get; set; }
    public string Status { get; set; } = string.Empty;
    public bool IsAvailable { get; set; }
    public double Rating { get; set; }
    public int TasksDone { get; set; }
    public int DeliveriesToday { get; set; }
    public decimal EarningsToday { get; set; }
    public string Joined { get; set; } = string.Empty;
}

public class DeliveryAuthResponse
{
    public string Token { get; set; } = string.Empty;
    public string Role { get; set; } = "delivery";
    public DeliveryProfileDto Driver { get; set; } = new();
}

public class DeliveryProfileUpdateRequest
{
    [Required, MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [EmailAddress, MaxLength(150)]
    public string? Email { get; set; }

    [Required, MaxLength(100)]
    public string Zone { get; set; } = string.Empty;

    [Required, MaxLength(60)]
    public string Vehicle { get; set; } = string.Empty;

    [RegularExpression(@"^(Full-time|Part-time)$", ErrorMessage = "EmploymentType must be 'Full-time' or 'Part-time'.")]
    public string EmploymentType { get; set; } = "Full-time";

    [MaxLength(40)]
    public string? LicenseNumber { get; set; }
}

public class DeliveryAvailabilityRequest
{
    public bool IsAvailable { get; set; }

    [MaxLength(30)]
    public string? AvailabilityStatus { get; set; } // Available | Unavailable
}

public class DeliveryAvailabilityResponse
{
    public string RiderId { get; set; } = string.Empty;
    public bool IsAvailable { get; set; }
    public string AvailabilityStatus { get; set; } = string.Empty;
    public string RiderStatus { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
}

public class DeliveryBookingDetailDto
{
    public string BookingId { get; set; } = string.Empty;
    public string CustomerId { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerPhone { get; set; } = string.Empty;
    public string BikeId { get; set; } = string.Empty;
    public string BikeName { get; set; } = string.Empty;
    public string BikeImage { get; set; } = string.Empty;
    public string Start { get; set; } = string.Empty;
    public string End { get; set; } = string.Empty;
    public string Plan { get; set; } = string.Empty;
    public string Fulfilment { get; set; } = string.Empty;
    public string? Address { get; set; }
    public string? HubId { get; set; }
    public string BookingStatus { get; set; } = string.Empty;
    public string PaymentStatus { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal Deposit { get; set; }
    public bool WithDriver { get; set; }
    public decimal DriverCharge { get; set; }
    public string Otp { get; set; } = string.Empty;
}

public class DeliveryTaskDto
{
    public string TaskId { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string? BookingId { get; set; }
    public string Customer { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Address { get; set; } = string.Empty;
    public string BikeName { get; set; } = string.Empty;
    public string RiderId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Time { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string Otp { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public string? UpdatedAt { get; set; }
    public DeliveryBookingDetailDto? Booking { get; set; }
}

public class DeliveryDecisionRequest
{
    [MaxLength(300)]
    public string? Notes { get; set; }
}

public class DeliveryStatusUpdateRequest
{
    [Required, MaxLength(30)]
    public string Status { get; set; } = string.Empty; // Assigned | Accepted | Picked Up | In Transit | Delivered | Cancelled

    [MaxLength(300)]
    public string? Notes { get; set; }

    [MaxLength(10)]
    public string? Otp { get; set; }
}

public class DeliveryDashboardDto
{
    public DeliveryProfileDto Profile { get; set; } = new();
    public int AssignedCount { get; set; }
    public int ActiveCount { get; set; }
    public int CompletedCount { get; set; }
    public int CancelledCount { get; set; }
    public List<DeliveryTaskDto> ActiveRequests { get; set; } = new();
}
