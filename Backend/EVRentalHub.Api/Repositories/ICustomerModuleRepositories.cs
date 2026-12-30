using EVRentalHub.Api.Models;

namespace EVRentalHub.Api.Repositories;

public interface ICustomerAccountRepository
{
    Task<Customer?> GetByIdAsync(string id);
    Task<Customer?> GetByEmailAsync(string email);
    Task<Customer?> GetByPhoneAsync(string phone);
    Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone, string? excludeId = null);
    Task<List<string>> GetAllIdsAsync();
    Task<Customer> AddAsync(Customer customer);
    Task UpdateAsync(Customer customer);
}

public interface ICustomerBikeRepository
{
    Task<List<Bike>> GetAllAsync(string? search, string? location, string? category, decimal? minPrice, decimal? maxPrice, bool availableOnly);
    Task<Bike?> GetByIdAsync(string id);
    Task<bool> HasActiveOrUpcomingBookingAsync(string bikeId);
    Task UpdateAsync(Bike bike);
}

public interface ICustomerDriverRepository
{
    Task<List<Rider>> GetAllAsync(string? employmentType, bool availableOnly);
    Task<Rider?> GetByIdAsync(string id);
    Task UpdateAsync(Rider driver);
}

public interface ICustomerBookingRepository
{
    Task<List<Booking>> GetByCustomerIdAsync(string customerId, string customerName);
    Task<Booking?> GetByIdForCustomerAsync(string bookingId, string customerId, string customerName);
    Task<List<string>> GetAllBookingIdsAsync();
    Task<List<string>> GetAllTaskIdsAsync();
    Task<Hub?> GetHubByIdAsync(string hubId);
    Task<Offer?> GetActiveOfferByCodeAsync(string code);
    Task<PlatformSettings?> GetSettingsAsync();
    Task<Booking> AddAsync(Booking booking);
    Task AddTaskAsync(DeliveryTask task);
    Task<List<DeliveryTask>> GetTasksByBookingIdAsync(string bookingId);
    Task UpdateTaskAsync(DeliveryTask task);
    Task UpdateAsync(Booking booking);
    Task AddNoticeAsync(Notice notice);
}

public interface ICustomerPaymentRepository
{
    Task<List<Payment>> GetByCustomerNameAsync(string customerName);
    Task<Payment?> GetByIdAsync(string paymentId);
    Task<List<string>> GetAllIdsAsync();
    Task<Payment> AddAsync(Payment payment);
    Task UpdateAsync(Payment payment);
    Task<List<Payment>> GetByBookingIdAsync(string bookingId);
}
