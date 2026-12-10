using EVRentalHub.API.Models;

namespace EVRentalHub.API.Repositories;

public interface IBikeRepository
{
    Task<List<Bike>> GetAllAsync(string? status = null, string? category = null, string? search = null);
    Task<Bike?> GetByIdAsync(string id);
    Task<bool> ExistsByRegNoAsync(string regNo, string? excludeId = null);
    Task<int> CountAsync();
    Task<Bike> AddAsync(Bike bike);
    Task UpdateAsync(Bike bike);
    Task DeleteAsync(Bike bike);
}

public interface IDriverRepository
{
    Task<List<Rider>> GetAllAsync(string? employmentType = null, bool? isAvailable = null, string? status = null, string? search = null);
    Task<Rider?> GetByIdAsync(string id);
    Task<bool> ExistsByPhoneAsync(string phone, string? excludeId = null);
    Task<int> CountAsync();
    Task<Rider> AddAsync(Rider driver);
    Task UpdateAsync(Rider driver);
    Task DeleteAsync(Rider driver);
}

public interface ICustomerRepository
{
    Task<List<Customer>> GetAllAsync(string? status = null, string? kycStatus = null, string? search = null);
    Task<Customer?> GetByIdAsync(string id);
    Task<bool> ExistsByPhoneAsync(string phone, string? excludeId = null);
    Task UpdateAsync(Customer customer);
}

public interface IBookingRepository
{
    Task<List<Booking>> GetAllAsync(string? status = null, string? approvalStatus = null, string? search = null);
    Task<List<Booking>> GetHistoryAsync(string? customerId = null, string? bikeId = null);
    Task<Booking?> GetByIdAsync(string id);
    Task<bool> HasActiveBookingForBikeAsync(string bikeId);
    Task UpdateAsync(Booking booking);
}

public interface IDriverAssignmentRepository
{
    Task<List<DeliveryTask>> GetAllAsync(string? driverId = null, string? bookingId = null, string? status = null);
    Task<DeliveryTask?> GetByIdAsync(string id);
    Task<int> CountActiveTasksByDriverAsync(string driverId);
    Task<int> CountAsync();
    Task<DeliveryTask> AddAsync(DeliveryTask task);
    Task UpdateAsync(DeliveryTask task);
}
