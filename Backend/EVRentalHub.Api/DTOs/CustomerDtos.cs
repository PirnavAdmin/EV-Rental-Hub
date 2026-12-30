using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.Api.DTOs;

// 1 & 2. Customer Registration & Login
public record CustomerRegisterRequest(
    [Required, MinLength(2), MaxLength(100)] string Name,
    [Required, EmailAddress, MaxLength(150)] string Email,
    [Required, RegularExpression(@"^(\+91)?[6-9]\d{9}$", ErrorMessage = "Enter a valid 10-digit Indian mobile number.")] string Phone,
    [Required, MinLength(6), MaxLength(100)] string Password,
    [MaxLength(80)] string? Area,
    [MaxLength(16)] string? ReferralCode = null);

public record CustomerLoginRequest(
    [Required, EmailAddress] string Email,
    [Required, MinLength(6)] string Password);

public record CustomerAuthResponse(
    bool Success,
    string Message,
    string? Token,
    CustomerProfileDto? Customer);

// 3. Customer Profile
public record CustomerProfileDto(
    string Id,
    string Name,
    string Phone,
    string Email,
    string Area,
    string Joined,
    string KycStatus,
    string Membership,
    int Trips,
    decimal Spend,
    string Status);

public record UpdateCustomerProfileRequest(
    [Required, MinLength(2), MaxLength(100)] string Name,
    [Required, RegularExpression(@"^(\+91)?[6-9]\d{9}$", ErrorMessage = "Enter a valid 10-digit Indian mobile number.")] string Phone,
    [Required, MaxLength(80)] string Area);

// 4. Browse Electric Bikes
public record CustomerBikeFilterQuery(
    string? Search,
    string? Location,
    string? Category,
    decimal? MinDailyPrice,
    decimal? MaxDailyPrice,
    bool AvailableOnly = false);

public record BikeAvailabilityDto(
    string BikeId,
    string BikeName,
    string Status,
    bool IsAvailable,
    int Battery,
    int Range,
    string Area,
    string HubId);

// 5 & 6. Bike & Driver Booking
public record CustomerDriverDto(
    string Id,
    string Name,
    string Phone,
    string Zone,
    double Rating,
    string Status,
    string EmploymentType,
    decimal DailyCharge,
    string Vehicle,
    bool IsAvailable);

public record CustomerBookingEstimateRequest(
    [Required] string BikeId,
    [Required] string PickupDate,
    [Required] string ReturnDate,
    string Fulfilment = "Hub pickup",
    bool WithDriver = false,
    string? DriverId = null,
    string? PromoCode = null,
    string Plan = "Daily", int? Minutes = null);

public record CustomerBookingEstimateResponse(
    string BikeId,
    string BikeName,
    int Days,
    decimal BikeRentalAmount,
    decimal GstAmount,
    decimal DeliveryFee,
    decimal DriverCharge,
    decimal DiscountAmount,
    decimal TotalRentalAmount,
    decimal DepositAmount,
    decimal TotalPayable,
    string? AppliedPromoCode);

public record CreateCustomerBookingRequest(
    [Required] string BikeId,
    [Required] string PickupDate,
    [Required] string ReturnDate,
    [MaxLength(250)] string? PickupLocation,
    [MaxLength(20)] string? HubId,
    string Fulfilment = "Hub pickup",
    bool WithDriver = false,
    string? DriverId = null,
    string? DriverEmploymentType = null,
    string PaymentMethod = "UPI",
    string? PromoCode = null);

public record CustomerBookingDto(
    string Id,
    string CustomerId,
    string CustomerName,
    string BikeId,
    string BikeName,
    string BikeImage,
    string Start,
    string End,
    string Plan,
    decimal Amount,
    decimal Deposit,
    string Status,
    string PaymentStatus,
    string Fulfilment,
    string Address,
    string HubId,
    string Otp,
    string CreatedAt,
    bool WithDriver,
    string? DriverId,
    string? DriverName,
    decimal DriverCharge);

// 7. Payment Management
public record CreateCustomerPaymentRequest(
    [Required] string BookingId,
    [Required] string Method,
    string Type = "Rental",
    string Status = "Paid");

public record UpdateCustomerPaymentStatusRequest(
    [Required] string Status);

public record CustomerPaymentDto(
    string Id,
    string Customer,
    string BookingId,
    decimal Amount,
    string Method,
    string Status,
    string Date,
    string Type);

// 8. Customer Dashboard
public record CustomerDashboardDto(
    CustomerProfileDto Profile,
    IReadOnlyList<CustomerBookingDto> CurrentBookings,
    IReadOnlyList<CustomerBookingDto> UpcomingBookings,
    IReadOnlyList<CustomerBookingDto> CompletedBookings,
    IReadOnlyList<CustomerBookingDto> CancelledBookings,
    IReadOnlyList<CustomerPaymentDto> Payments,
    IReadOnlyList<CustomerBookingDto> BookingHistory);
