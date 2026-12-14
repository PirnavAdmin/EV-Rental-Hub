using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Models;

namespace EVRentalHub.Api.Services;

public interface ICustomerAuthService
{
    Task<CustomerAuthResponse> RegisterAsync(CustomerRegisterRequest request);
    Task<CustomerAuthResponse> LoginAsync(CustomerLoginRequest request);
}

public interface ICustomerProfileService
{
    Task<CustomerProfileDto> GetProfileAsync(string customerId);
    Task<CustomerProfileDto> UpdateProfileAsync(string customerId, UpdateCustomerProfileRequest request);
}

public interface ICustomerBikeService
{
    Task<List<Bike>> BrowseBikesAsync(CustomerBikeFilterQuery query);
    Task<Bike> GetBikeByIdAsync(string bikeId);
    Task<BikeAvailabilityDto> CheckAvailabilityAsync(string bikeId);
}

public interface ICustomerDriverService
{
    Task<List<CustomerDriverDto>> GetDriversAsync(string? employmentType = null, bool availableOnly = true);
    Task<CustomerDriverDto> GetDriverByIdAsync(string driverId);
}

public interface ICustomerBookingService
{
    Task<CustomerBookingEstimateResponse> EstimateAsync(CustomerBookingEstimateRequest request);
    Task<CustomerBookingDto> CreateBookingAsync(string customerId, CreateCustomerBookingRequest request);
    Task<List<CustomerBookingDto>> GetMyBookingsAsync(string customerId);
    Task<CustomerBookingDto> GetBookingByIdAsync(string customerId, string bookingId);
    Task<List<CustomerBookingDto>> GetBookingHistoryAsync(string customerId);
    Task<CustomerBookingDto> CancelBookingAsync(string customerId, string bookingId);
}

public interface ICustomerPaymentService
{
    Task<List<CustomerPaymentDto>> GetMyPaymentsAsync(string customerId);
    Task<CustomerPaymentDto> GetPaymentByIdAsync(string customerId, string paymentId);
    Task<CustomerPaymentDto> CreatePaymentAsync(string customerId, CreateCustomerPaymentRequest request);
    Task<CustomerPaymentDto> UpdatePaymentStatusAsync(string customerId, string paymentId, string status);
}

public interface ICustomerDashboardService
{
    Task<CustomerDashboardDto> GetDashboardAsync(string customerId);
}
