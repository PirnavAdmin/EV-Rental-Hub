using System.ComponentModel.DataAnnotations;
using EVRentalHub.Api.Models;

namespace EVRentalHub.Api.DTOs;

public record LoginRequest(
    [Required] string Role,
    [Required] string Phone,
    string? Password,
    string? Name
);

public record RegisterRequest(
    [Required] string Name,
    [Required] string Phone,
    [Required, EmailAddress] string Email,
    [Required] string Area
);

public record SessionDto(
    string Role,
    string UserId,
    string Name,
    string Phone,
    string? Email
);

public record AuthResponse(
    bool Ok,
    string? Error,
    string? Token,
    SessionDto? Session
);

public record AdminUserDto(
    string Id,
    string Name,
    string Phone,
    string Email,
    string Role
);

public record AdminBookingDto(
    string Id,
    string CustomerId,
    string CustomerName,
    string CustomerPhone,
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
    string PaymentMethod,
    string Fulfilment,
    string Address,
    string HubId,
    string PickupLocation,
    string CreatedAt,
    bool WithDriver,
    string? DriverId,
    string? DriverName,
    decimal DriverCharge,
    string? DriverEmploymentType,
    decimal? CancellationCharge
);

public record BootstrapResponse(
    int Version,
    List<Bike> Bikes,
    List<Hub> Hubs,
    List<Customer> Customers,
    List<Rider> Riders,
    List<AdminBookingDto> Bookings,
    List<Payment> Payments,
    List<DeliveryTask> Tasks,
    List<Repair> Repairs,
    List<Complaint> Complaints,
    List<Inspection> Inspections,
    List<Part> Parts,
    List<SupportRequest> Requests,
    List<Notice> Notifications,
    List<Attendance> Attendance,
    List<WorkReport> Reports,
    List<Offer> Offers,
    List<MembershipPlan> MembershipPlans,
    List<AdminUserDto> Admins,
    PlatformSettings Settings
);

public record BikeSaveDto(
    string? Id,
    [Required] string Name,
    [Required] string Brand,
    string? Model,
    string Category,
    [Required] string RegNo,
    int Battery,
    int Range,
    int Health,
    decimal Hourly,
    decimal Daily,
    decimal Weekly,
    decimal Monthly,
    decimal Deposit,
    string Area,
    [Required] string HubId,
    string Status,
    int Odo,
    string? ChargingTime,
    int TopSpeed,
    string? Load,
    double Rating,
    int Reviews,
    string? Image,
    string? Color,
    int Year,
    List<string>? Features,
    double Lat,
    double Lng
);

public record BikeStatusDto([Required] string Status);

public record HubUpdateDto(
    string? Name,
    string? Address,
    string? Area,
    string? Hours,
    string? Contact,
    string? Manager,
    string? Status,
    int? ChargingPoints,
    int? TotalPoints,
    int? BatteryStock,
    int? SwapAvailable
);

public record SwapTaskCreateDto(
    [Required] string BikeId,
    string? Customer,
    string? Phone,
    string? Address,
    string? RiderId,
    string? Notes
);

public record InspectionCreateDto(
    [Required] string BikeId,
    [Range(0, 100)] int Score,
    string Notes,
    string? Status,
    string? Inspector
);

public record RepairCreateDto(
    [Required] string BikeId,
    [Required, MinLength(4)] string Issue,
    [Required] string Severity,
    decimal Cost,
    string? Assigned
);

public record RepairStatusDto([Required] string Status);

public record PartCreateDto(
    [Required] string Name,
    [Required] string Category,
    [Required] string Sku,
    int Stock,
    int Reorder,
    decimal Price,
    string? Supplier
);

public record PartStockAdjustDto(int Delta);

public record CustomerCreateDto(
    [Required] string Name,
    [Required] string Phone,
    [Required, EmailAddress] string Email,
    string? Area
);

public record CustomerPatchDto(
    string? Name,
    string? Email,
    string? Area,
    string? Status,
    string? Membership
);

public record KycDecisionDto(bool Approve);

public record RiderCreateDto(
    [Required] string Name,
    [Required] string Phone,
    [Required] string Zone,
    string? Vehicle
);

public record RiderStatusDto([Required] string Status);
public record TaskStatusDto([Required] string Status);

public record AttendanceCreateDto(
    [Required] string Rider,
    string? Date,
    string? CheckIn,
    string? CheckOut,
    string? Status,
    double Hours
);

public record MembershipAssignDto(
    [Required] string CustomerId,
    [Required] string Plan
);

public record OfferCreateDto(
    [Required] string Title,
    [Required] string Code,
    string Detail,
    string Discount,
    bool Active,
    string Color
);

public record ComplaintStatusDto([Required] string Status);
public record RequestStatusDto([Required] string Status);

public record NotificationCreateDto(
    [Required] string Title,
    [Required] string Body,
    [Required] string Audience,
    string? Type
);

public record SettingsUpdateDto(
    [Required] string Company,
    [Required] string City,
    [Required] string SupportPhone,
    [Required, EmailAddress] string SupportEmail,
    decimal DeliveryFee,
    decimal SecurityDeposit,
    decimal LateFee,
    bool AutoApproveKyc,
    bool MaintenanceMode
);

internal static class AdminBookingMapper
{
    public static AdminBookingDto ToAdminDto(
        Booking b,
        IReadOnlyDictionary<string, string> customerPhones,
        IReadOnlyDictionary<string, string> bookingPaymentMethods,
        IReadOnlyDictionary<string, string> driverTypes)
    {
        var phone = customerPhones.GetValueOrDefault(b.CustomerId, string.Empty);
        var method = !string.IsNullOrWhiteSpace(b.PaymentMethod)
            ? b.PaymentMethod!
            : bookingPaymentMethods.GetValueOrDefault(b.Id, string.Empty);
        var pickup = !string.IsNullOrWhiteSpace(b.PickupLocation)
            ? b.PickupLocation!
            : b.Address;
        var empType = !string.IsNullOrWhiteSpace(b.DriverId)
            ? driverTypes.GetValueOrDefault(b.DriverId!, string.Empty)
            : null;

        return new AdminBookingDto(
            Id: b.Id,
            CustomerId: b.CustomerId,
            CustomerName: b.CustomerName,
            CustomerPhone: phone,
            BikeId: b.BikeId,
            BikeName: b.BikeName,
            BikeImage: b.BikeImage,
            Start: b.Start,
            End: b.End,
            Plan: b.Plan,
            Amount: b.Amount,
            Deposit: b.Deposit,
            Status: b.Status,
            PaymentStatus: b.PaymentStatus,
            PaymentMethod: method,
            Fulfilment: b.Fulfilment,
            Address: b.Address,
            HubId: b.HubId,
            PickupLocation: pickup,
            CreatedAt: b.CreatedAt,
            WithDriver: b.WithDriver,
            DriverId: b.DriverId,
            DriverName: b.DriverName,
            DriverCharge: b.DriverCharge,
            DriverEmploymentType: string.IsNullOrWhiteSpace(empType) ? null : empType,
            CancellationCharge: b.CancellationCharge
        );
    }
}
