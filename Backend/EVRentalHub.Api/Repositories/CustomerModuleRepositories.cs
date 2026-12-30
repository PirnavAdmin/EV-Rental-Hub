using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Repositories;

public class CustomerAccountRepository(AppDbContext db) : ICustomerAccountRepository
{
    public Task<Customer?> GetByIdAsync(string id) =>
        db.Customers.FirstOrDefaultAsync(c => c.Id == id);

    public Task<Customer?> GetByEmailAsync(string email)
    {
        var normalized = email.Trim().ToLower();
        return db.Customers.FirstOrDefaultAsync(c => c.Email.ToLower() == normalized);
    }

    public Task<Customer?> GetByPhoneAsync(string phone) =>
        db.Customers.FirstOrDefaultAsync(c => c.Phone == phone);

    public Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone, string? excludeId = null)
    {
        var lowerEmail = email.Trim().ToLower();
        return db.Customers.AnyAsync(c =>
            (c.Email.ToLower() == lowerEmail || c.Phone == phone) &&
            (excludeId == null || c.Id != excludeId));
    }

    public Task<List<string>> GetAllIdsAsync() =>
        db.Customers.Select(c => c.Id).ToListAsync();

    public async Task<Customer> AddAsync(Customer customer)
    {
        db.Customers.Add(customer);
        await db.SaveChangesAsync();
        return customer;
    }

    public async Task UpdateAsync(Customer customer)
    {
        db.Customers.Update(customer);
        await db.SaveChangesAsync();
    }
}

public class CustomerBikeRepository(AppDbContext db) : ICustomerBikeRepository
{
    public async Task<List<Bike>> GetAllAsync(string? search, string? location, string? category, decimal? minPrice, decimal? maxPrice, bool availableOnly)
    {
        var query = db.Bikes.AsNoTracking().AsQueryable();

        if (availableOnly)
            query = query.Where(b => b.Status == "Available");

        if (!string.IsNullOrWhiteSpace(location) && !location.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            var loc = location.Trim().ToLower();
            query = query.Where(b => b.Area.ToLower().Contains(loc));
        }

        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.Category == category);

        if (minPrice.HasValue)
            query = query.Where(b => b.Daily >= minPrice.Value);

        if (maxPrice.HasValue)
            query = query.Where(b => b.Daily <= maxPrice.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var q = search.Trim().ToLower();
            query = query.Where(b =>
                b.Name.ToLower().Contains(q) ||
                b.Brand.ToLower().Contains(q) ||
                b.Model.ToLower().Contains(q) ||
                b.Area.ToLower().Contains(q) ||
                b.Category.ToLower().Contains(q));
        }

        return await query
            .OrderByDescending(b => b.Status == "Available")
            .ThenBy(b => b.Daily)
            .ToListAsync();
    }

    public Task<Bike?> GetByIdAsync(string id) =>
        db.Bikes.FirstOrDefaultAsync(b => b.Id == id);

    public Task<bool> HasActiveOrUpcomingBookingAsync(string bikeId) =>
        db.Bookings.AnyAsync(b => b.BikeId == bikeId && (b.Status == "Active" || b.Status == "Upcoming"));

    public async Task UpdateAsync(Bike bike)
    {
        db.Bikes.Update(bike);
        await db.SaveChangesAsync();
    }
}

public class CustomerDriverRepository(AppDbContext db) : ICustomerDriverRepository
{
    public async Task<List<Rider>> GetAllAsync(string? employmentType, bool availableOnly)
    {
        var query = db.Riders.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(employmentType) && !employmentType.Equals("All", StringComparison.OrdinalIgnoreCase))
            query = query.Where(d => d.EmploymentType == employmentType);

        if (availableOnly)
            query = query.Where(d => d.Status == "Online" && d.IsAvailable);

        return await query.OrderByDescending(d => d.Rating).ToListAsync();
    }

    public Task<Rider?> GetByIdAsync(string id) =>
        db.Riders.FirstOrDefaultAsync(d => d.Id == id);

    public async Task UpdateAsync(Rider driver)
    {
        db.Riders.Update(driver);
        await db.SaveChangesAsync();
    }
}

public class CustomerBookingRepository(AppDbContext db) : ICustomerBookingRepository
{
    public Task<List<Booking>> GetByCustomerIdAsync(string customerId, string customerName) =>
        db.Bookings.AsNoTracking()
            .Where(b => b.CustomerId == customerId || b.CustomerName == customerName)
            .OrderByDescending(b => b.CreatedAt)
            .ThenByDescending(b => b.Id)
            .ToListAsync();

    public Task<Booking?> GetByIdForCustomerAsync(string bookingId, string customerId, string customerName) =>
        db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId && (b.CustomerId == customerId || b.CustomerName == customerName));

    public Task<List<string>> GetAllBookingIdsAsync() =>
        db.Bookings.Select(b => b.Id).ToListAsync();

    public Task<List<string>> GetAllTaskIdsAsync() =>
        db.Tasks.Select(t => t.Id).ToListAsync();

    public Task<Hub?> GetHubByIdAsync(string hubId) =>
        db.Hubs.AsNoTracking().FirstOrDefaultAsync(h => h.Id == hubId);

    public Task<Offer?> GetActiveOfferByCodeAsync(string code)
    {
        var upper = code.Trim().ToUpper();
        return db.Offers.AsNoTracking().FirstOrDefaultAsync(o => o.Code.ToUpper() == upper && o.Active);
    }

    public Task<PlatformSettings?> GetSettingsAsync() =>
        db.Settings.AsNoTracking().FirstOrDefaultAsync();

    public async Task<Booking> AddAsync(Booking booking)
    {
        db.Bookings.Add(booking);
        await db.SaveChangesAsync();
        return booking;
    }

    public async Task AddTaskAsync(DeliveryTask task)
    {
        db.Tasks.Add(task);
        await db.SaveChangesAsync();
    }

    public Task<List<DeliveryTask>> GetTasksByBookingIdAsync(string bookingId) =>
        db.Tasks.Where(t => t.BookingId == bookingId).ToListAsync();

    public async Task UpdateTaskAsync(DeliveryTask task)
    {
        db.Tasks.Update(task);
        await db.SaveChangesAsync();
    }

    public async Task UpdateAsync(Booking booking)
    {
        db.Bookings.Update(booking);
        await db.SaveChangesAsync();
    }

    public async Task AddNoticeAsync(Notice notice)
    {
        db.Notifications.Add(notice);
        await db.SaveChangesAsync();
    }
}

public class CustomerPaymentRepository(AppDbContext db) : ICustomerPaymentRepository
{
    public Task<List<Payment>> GetByCustomerNameAsync(string customerName) =>
        db.Payments.AsNoTracking()
            .Where(p => p.Customer == customerName)
            .OrderByDescending(p => p.Date)
            .ThenByDescending(p => p.Id)
            .ToListAsync();

    public Task<Payment?> GetByIdAsync(string paymentId) =>
        db.Payments.FirstOrDefaultAsync(p => p.Id == paymentId);

    public Task<List<string>> GetAllIdsAsync() =>
        db.Payments.Select(p => p.Id).ToListAsync();

    public async Task<Payment> AddAsync(Payment payment)
    {
        db.Payments.Add(payment);
        await db.SaveChangesAsync();
        return payment;
    }

    public async Task UpdateAsync(Payment payment)
    {
        db.Payments.Update(payment);
        await db.SaveChangesAsync();
    }

    public Task<List<Payment>> GetByBookingIdAsync(string bookingId) =>
        db.Payments.Where(p => p.BookingId == bookingId).ToListAsync();
}
