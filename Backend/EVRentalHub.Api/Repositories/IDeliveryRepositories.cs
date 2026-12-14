using EVRentalHub.Api.Models;

namespace EVRentalHub.Api.Repositories;

public interface IDeliveryRiderRepository
{
    Task<Rider?> GetByIdAsync(string riderId);
    Task<Rider?> GetByEmailOrPhoneAsync(string emailOrPhone);
    Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone);
    Task<List<string>> GetExistingIdsAsync();
    Task AddAsync(Rider rider);
    Task UpdateAsync(Rider rider);
}

public interface IDeliveryTaskRepository
{
    Task<List<DeliveryTask>> GetTasksByRiderIdAsync(string riderId);
    Task<DeliveryTask?> GetTaskByIdForRiderAsync(string taskId, string riderId);
    Task<List<Booking>> GetBookingsByDriverIdAsync(string riderId);
    Task<List<Booking>> GetBookingsByIdsAsync(IEnumerable<string> bookingIds);
    Task<Booking?> GetBookingByIdForRiderAsync(string bookingId, string riderId);
    Task<Customer?> GetCustomerByIdAsync(string customerId);
    Task<List<Customer>> GetCustomersByIdsAsync(IEnumerable<string> customerIds);
    Task<List<string>> GetExistingTaskIdsAsync();
    Task AddTaskAsync(DeliveryTask task);
    Task UpdateTaskAsync(DeliveryTask task);
    Task UpdateBookingAsync(Booking booking);
    Task SaveChangesAsync();
}
