using EVRentalHub.Api.Data;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Repositories;

public class DeliveryRiderRepository : IDeliveryRiderRepository
{
    private readonly AppDbContext _db;

    public DeliveryRiderRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<Rider?> GetByIdAsync(string riderId)
        => _db.Riders.FirstOrDefaultAsync(r => r.Id == riderId);

    private static string NormalizePhone(string value)
    {
        var digits = new string((value ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.StartsWith("91", StringComparison.Ordinal) && digits.Length == 12)
        {
            digits = digits[2..];
        }
        return digits;
    }

    public Task<Rider?> GetByEmailOrPhoneAsync(string emailOrPhone)
    {
        var normalized = emailOrPhone.Trim();
        var lower = normalized.ToLowerInvariant();
        var phone = NormalizePhone(normalized);
        return _db.Riders.FirstOrDefaultAsync(r =>
            (r.Email != null && r.Email.ToLower() == lower) ||
            r.Phone == normalized ||
            (phone.Length >= 10 && r.Phone == phone));
    }

    public Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone)
    {
        var lowerEmail = email.Trim().ToLowerInvariant();
        var cleanPhone = NormalizePhone(phone);
        return _db.Riders.AnyAsync(r =>
            (r.Email != null && r.Email.ToLower() == lowerEmail) ||
            r.Phone == phone.Trim() ||
            (cleanPhone.Length >= 10 && r.Phone == cleanPhone));
    }

    public Task<List<string>> GetExistingIdsAsync()
        => _db.Riders.Select(r => r.Id).ToListAsync();

    public async Task AddAsync(Rider rider)
    {
        await _db.Riders.AddAsync(rider);
        await _db.SaveChangesAsync();
    }

    public async Task UpdateAsync(Rider rider)
    {
        _db.Riders.Update(rider);
        await _db.SaveChangesAsync();
    }
}

public class DeliveryTaskRepository : IDeliveryTaskRepository
{
    private readonly AppDbContext _db;

    public DeliveryTaskRepository(AppDbContext db)
    {
        _db = db;
    }

    public Task<List<DeliveryTask>> GetTasksByRiderIdAsync(string riderId)
        => _db.Tasks
            .Where(t => t.RiderId == riderId)
            .OrderByDescending(t => t.Id)
            .ToListAsync();

    public Task<DeliveryTask?> GetTaskByIdForRiderAsync(string taskId, string riderId)
        => _db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId && t.RiderId == riderId);

    public Task<List<Booking>> GetBookingsByDriverIdAsync(string riderId)
        => _db.Bookings
            .Where(b => b.DriverId == riderId)
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();

    public async Task<List<Booking>> GetBookingsByIdsAsync(IEnumerable<string> bookingIds)
    {
        var ids = bookingIds.Where(id => !string.IsNullOrWhiteSpace(id)).Distinct().ToList();
        if (ids.Count == 0)
        {
            return new List<Booking>();
        }

        return await _db.Bookings
            .Where(b => ids.Contains(b.Id))
            .ToListAsync();
    }

    public async Task<Booking?> GetBookingByIdForRiderAsync(string bookingId, string riderId)
    {
        var directBooking = await _db.Bookings
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.DriverId == riderId);

        if (directBooking != null)
        {
            return directBooking;
        }

        var hasAssignedTask = await _db.Tasks
            .AnyAsync(t => t.RiderId == riderId && t.BookingId == bookingId);

        if (!hasAssignedTask)
        {
            return null;
        }

        return await _db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId);
    }

    public Task<Customer?> GetCustomerByIdAsync(string customerId)
        => _db.Customers.FirstOrDefaultAsync(c => c.Id == customerId);

    public async Task<List<Customer>> GetCustomersByIdsAsync(IEnumerable<string> customerIds)
    {
        var ids = customerIds.Where(id => !string.IsNullOrWhiteSpace(id)).Distinct().ToList();
        if (ids.Count == 0)
        {
            return new List<Customer>();
        }

        return await _db.Customers
            .Where(c => ids.Contains(c.Id))
            .ToListAsync();
    }

    public Task<List<string>> GetExistingTaskIdsAsync()
        => _db.Tasks.Select(t => t.Id).ToListAsync();

    public async Task AddTaskAsync(DeliveryTask task)
    {
        await _db.Tasks.AddAsync(task);
    }

    public Task UpdateTaskAsync(DeliveryTask task)
    {
        _db.Tasks.Update(task);
        return Task.CompletedTask;
    }

    public Task UpdateBookingAsync(Booking booking)
    {
        _db.Bookings.Update(booking);
        return Task.CompletedTask;
    }

    public Task SaveChangesAsync()
        => _db.SaveChangesAsync();
}
