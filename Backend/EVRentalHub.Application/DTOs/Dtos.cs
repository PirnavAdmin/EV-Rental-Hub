using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.API.Models;

// 1. Admin Authentication DTOs
public record AdminRegisterRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, RegularExpression(@"^\d{10}$", ErrorMessage = "Phone must be a 10-digit mobile number.")] string Phone,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, MinLength(6), MaxLength(100)] string Password,
    [MaxLength(60)] string? Title);

public record AdminLoginRequest(
    [Required] string Identifier,
    [Required, MinLength(6)] string Password);

public record AdminProfileDto(
    string Id,
    string Name,
    string Phone,
    string Email,
    string Role,
    string Title,
    DateTime CreatedAtUtc);

public record AdminAuthResponse(
    bool Success,
    string Message,
    string? Token,
    DateTime? ExpiresAtUtc,
    AdminProfileDto? Admin);

// 2. Dashboard DTOs
public record AdminDashboardDto(
    int TotalBikes,
    int AvailableBikes,
    int RentedBikes,
    int ReservedBikes,
    int MaintenanceBikes,
    int TotalDrivers,
    int AvailableDrivers,
    int FullTimeDrivers,
    int PartTimeDrivers,
    int TotalCustomers,
    int ActiveCustomers,
    int TotalBookings,
    int PendingApprovalBookings,
    int ActiveBookings);

// 3. Bike Management DTOs
public record CreateBikeRequest(
    [Required, MaxLength(120)] string Name,
    [Required, MaxLength(80)] string Brand,
    [MaxLength(80)] string? Model,
    [Required] string Category,
    [Required, MaxLength(40)] string RegNo,
    [Range(0, 100)] int Battery,
    [Range(1, 500)] int Range,
    [Range(0, 100)] int Health,
    [Range(1, 100000)] int Daily,
    [Range(0, 100000)] int Deposit,
    [MaxLength(80)] string? Area,
    [MaxLength(20)] string? HubId,
    string? Status,
    [MaxLength(40)] string? ChargingTime,
    int TopSpeed = 55,
    [MaxLength(40)] string? Load = null,
    [MaxLength(250)] string? Image = null,
    [MaxLength(60)] string? Color = null,
    int Year = 2025,
    List<string>? Features = null,
    double Lat = 17.4483,
    double Lng = 78.3915);

public record UpdateBikeRequest(
    [Required, MaxLength(120)] string Name,
    [Required, MaxLength(80)] string Brand,
    [MaxLength(80)] string? Model,
    [Required] string Category,
    [Required, MaxLength(40)] string RegNo,
    [Range(0, 100)] int Battery,
    [Range(1, 500)] int Range,
    [Range(0, 100)] int Health,
    [Range(1, 100000)] int Daily,
    [Range(0, 100000)] int Deposit,
    [MaxLength(80)] string Area,
    [MaxLength(20)] string HubId,
    [Required] string Status,
    [MaxLength(40)] string ChargingTime,
    int TopSpeed,
    [MaxLength(40)] string Load,
    [MaxLength(250)] string Image,
    [MaxLength(60)] string Color,
    int Year,
    List<string>? Features,
    double Lat,
    double Lng);

public record UpdateBikeStatusRequest([Required] string Status);

// 4. Driver Management DTOs
public record CreateDriverRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, RegularExpression(@"^\d{10}$", ErrorMessage = "Phone must be a 10-digit mobile number.")] string Phone,
    [Required, MaxLength(80)] string Zone,
    [Required] string EmploymentType,
    [MaxLength(120)] string? Vehicle,
    [MaxLength(40)] string? LicenseNumber,
    bool IsAvailable = true,
    string Status = "Online");

public record UpdateDriverRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, RegularExpression(@"^\d{10}$", ErrorMessage = "Phone must be a 10-digit mobile number.")] string Phone,
    [Required, MaxLength(80)] string Zone,
    [Required] string EmploymentType,
    [MaxLength(120)] string Vehicle,
    [MaxLength(40)] string LicenseNumber,
    bool IsAvailable,
    [Required] string Status);

public record UpdateDriverEmploymentTypeRequest([Required] string EmploymentType);
public record UpdateDriverAvailabilityRequest(bool IsAvailable, string? Status = null);

// 5. Customer Management DTOs
public record UpdateCustomerRequest(
    [Required, MinLength(2), MaxLength(120)] string Name,
    [Required, RegularExpression(@"^\d{10}$", ErrorMessage = "Phone must be a 10-digit mobile number.")] string Phone,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, MaxLength(80)] string Area,
    [MaxLength(20)] string? KycStatus,
    [MaxLength(30)] string? Membership,
    [Required] string Status);

public record UpdateCustomerStatusRequest([Required] string Status);

// 6. Booking Management DTOs
public record BookingDecisionRequest(
    bool Approve,
    [MaxLength(300)] string? Reason = null);

public record CancelBookingRequest([MaxLength(300)] string? Reason = null);

// 7. Driver Assignment DTOs
public record AssignDriverRequest(
    [Required] string BookingId,
    [Required] string DriverId,
    [MaxLength(20)] string TaskType = "Delivery",
    [MaxLength(300)] string? Notes = null);

public record DriverAvailabilityResponse(
    string DriverId,
    string DriverName,
    string EmploymentType,
    string Status,
    bool IsAvailable,
    int ActiveTaskCount,
    bool CanBeAssigned);

public record UpdateDriverAssignmentStatusRequest(
    [Required] string Status,
    [MaxLength(300)] string? Notes = null);
