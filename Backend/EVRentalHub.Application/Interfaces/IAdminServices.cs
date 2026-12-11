using EVRentalHub.API.Models;

namespace EVRentalHub.API.Services;

public interface IDashboardService
{
    Task<AdminDashboardDto> GetOverviewAsync();
}

public interface IBikeService
{
    Task<List<Bike>> GetAllAsync(string? status = null, string? category = null, string? search = null);
    Task<Bike> GetByIdAsync(string id);
    Task<Bike> CreateAsync(CreateBikeRequest request);
    Task<Bike> UpdateAsync(string id, UpdateBikeRequest request);
    Task DeleteAsync(string id);
    Task<Bike> UpdateStatusAsync(string id, string status);
}

public interface IDriverService
{
    Task<List<Rider>> GetAllAsync(string? employmentType = null, bool? isAvailable = null, string? status = null, string? search = null);
    Task<Rider> GetByIdAsync(string id);
    Task<Rider> CreateAsync(CreateDriverRequest request);
    Task<Rider> UpdateAsync(string id, UpdateDriverRequest request);
    Task DeleteAsync(string id);
    Task<Rider> UpdateEmploymentTypeAsync(string id, string employmentType);
    Task<Rider> UpdateAvailabilityAsync(string id, UpdateDriverAvailabilityRequest request);
}

public interface ICustomerService
{
    Task<List<Customer>> GetAllAsync(string? status = null, string? kycStatus = null, string? search = null);
    Task<Customer> GetByIdAsync(string id);
    Task<Customer> UpdateAsync(string id, UpdateCustomerRequest request);
    Task<Customer> UpdateStatusAsync(string id, string status);
}

public interface IBookingService
{
    Task<List<Booking>> GetAllAsync(string? status = null, string? approvalStatus = null, string? search = null);
    Task<Booking> GetByIdAsync(string id);
    Task<Booking> DecideAsync(string id, BookingDecisionRequest request);
    Task<Booking> CancelAsync(string id, CancelBookingRequest? request = null);
    Task<List<Booking>> GetHistoryAsync(string? customerId = null, string? bikeId = null);
}

public interface IDriverAssignmentService
{
    Task<List<DeliveryTask>> GetAllAsync(string? driverId = null, string? bookingId = null, string? status = null);
    Task<DriverAvailabilityResponse> CheckDriverAvailabilityAsync(string driverId);
    Task<DeliveryTask> AssignDriverAsync(AssignDriverRequest request);
    Task<DeliveryTask> UpdateStatusAsync(string taskId, UpdateDriverAssignmentStatusRequest request);
}
