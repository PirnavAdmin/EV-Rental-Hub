using EVRentalHub.API.Data;
using EVRentalHub.API.Models;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.API.Repositories;

public class BikeRepository(EvRentalDbContext context) : IBikeRepository
{
    public async Task<List<Bike>> GetAllAsync(string? status = null, string? category = null, string? search = null)
    {
        var query = context.Bikes.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.Status == status);

        if (!string.IsNullOrWhiteSpace(category) && !category.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.Category == category);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(b =>
                b.Id.ToLower().Contains(term) ||
                b.Name.ToLower().Contains(term) ||
                b.Brand.ToLower().Contains(term) ||
                b.RegNo.ToLower().Contains(term) ||
                b.Area.ToLower().Contains(term));
        }

        return await query.OrderBy(b => b.Id).ToListAsync();
    }

    public Task<Bike?> GetByIdAsync(string id) =>
        context.Bikes.FirstOrDefaultAsync(b => b.Id == id);

    public Task<bool> ExistsByRegNoAsync(string regNo, string? excludeId = null)
    {
        var normalized = regNo.Trim().ToLower();
        return context.Bikes.AnyAsync(b =>
            b.RegNo.ToLower() == normalized && (excludeId == null || b.Id != excludeId));
    }

    public Task<int> CountAsync() => context.Bikes.CountAsync();

    public async Task<Bike> AddAsync(Bike bike)
    {
        context.Bikes.Add(bike);
        await context.SaveChangesAsync();
        return bike;
    }

    public async Task UpdateAsync(Bike bike)
    {
        context.Bikes.Update(bike);
        await context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Bike bike)
    {
        context.Bikes.Remove(bike);
        await context.SaveChangesAsync();
    }
}

public class DriverRepository(EvRentalDbContext context) : IDriverRepository
{
    public async Task<List<Rider>> GetAllAsync(string? employmentType = null, bool? isAvailable = null, string? status = null, string? search = null)
    {
        var query = context.Drivers.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(employmentType) && !employmentType.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(d => d.EmploymentType == employmentType);

        if (isAvailable.HasValue)
            query = query.Where(d => d.IsAvailable == isAvailable.Value);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(d => d.Status == status);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(d =>
                d.Id.ToLower().Contains(term) ||
                d.Name.ToLower().Contains(term) ||
                d.Phone.ToLower().Contains(term) ||
                d.Zone.ToLower().Contains(term));
        }

        return await query.OrderBy(d => d.Id).ToListAsync();
    }

    public Task<Rider?> GetByIdAsync(string id) =>
        context.Drivers.FirstOrDefaultAsync(d => d.Id == id);

    public Task<bool> ExistsByPhoneAsync(string phone, string? excludeId = null)
    {
        var normalized = phone.Trim();
        return context.Drivers.AnyAsync(d =>
            d.Phone == normalized && (excludeId == null || d.Id != excludeId));
    }

    public Task<int> CountAsync() => context.Drivers.CountAsync();

    public async Task<Rider> AddAsync(Rider driver)
    {
        context.Drivers.Add(driver);
        await context.SaveChangesAsync();
        return driver;
    }

    public async Task UpdateAsync(Rider driver)
    {
        context.Drivers.Update(driver);
        await context.SaveChangesAsync();
    }

    public async Task DeleteAsync(Rider driver)
    {
        context.Drivers.Remove(driver);
        await context.SaveChangesAsync();
    }
}

public class CustomerRepository(EvRentalDbContext context) : ICustomerRepository
{
    public async Task<List<Customer>> GetAllAsync(string? status = null, string? kycStatus = null, string? search = null)
    {
        var query = context.Customers.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(c => c.Status == status);

        if (!string.IsNullOrWhiteSpace(kycStatus) && !kycStatus.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(c => c.KycStatus == kycStatus);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(c =>
                c.Id.ToLower().Contains(term) ||
                c.Name.ToLower().Contains(term) ||
                c.Phone.ToLower().Contains(term) ||
                c.Email.ToLower().Contains(term) ||
                c.Area.ToLower().Contains(term));
        }

        return await query.OrderBy(c => c.Id).ToListAsync();
    }

    public Task<Customer?> GetByIdAsync(string id) =>
        context.Customers.FirstOrDefaultAsync(c => c.Id == id);

    public Task<bool> ExistsByPhoneAsync(string phone, string? excludeId = null)
    {
        var normalized = phone.Trim();
        return context.Customers.AnyAsync(c =>
            c.Phone == normalized && (excludeId == null || c.Id != excludeId));
    }

    public async Task UpdateAsync(Customer customer)
    {
        context.Customers.Update(customer);
        await context.SaveChangesAsync();
    }
}

public class BookingRepository(EvRentalDbContext context) : IBookingRepository
{
    public async Task<List<Booking>> GetAllAsync(string? status = null, string? approvalStatus = null, string? search = null)
    {
        var query = context.Bookings.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.Status == status);

        if (!string.IsNullOrWhiteSpace(approvalStatus) && !approvalStatus.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(b => b.ApprovalStatus == approvalStatus);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(b =>
                b.Id.ToLower().Contains(term) ||
                b.CustomerName.ToLower().Contains(term) ||
                b.BikeName.ToLower().Contains(term) ||
                b.BikeId.ToLower().Contains(term));
        }

        return await query.OrderByDescending(b => b.CreatedAt).ThenByDescending(b => b.Id).ToListAsync();
    }

    public async Task<List<Booking>> GetHistoryAsync(string? customerId = null, string? bikeId = null)
    {
        var query = context.Bookings.AsNoTracking()
            .Where(b => b.Status == "Completed" || b.Status == "Cancelled" || b.ApprovalStatus == "Rejected");

        if (!string.IsNullOrWhiteSpace(customerId))
            query = query.Where(b => b.CustomerId == customerId);

        if (!string.IsNullOrWhiteSpace(bikeId))
            query = query.Where(b => b.BikeId == bikeId);

        return await query.OrderByDescending(b => b.CreatedAt).ThenByDescending(b => b.Id).ToListAsync();
    }

    public Task<Booking?> GetByIdAsync(string id) =>
        context.Bookings.FirstOrDefaultAsync(b => b.Id == id);

    public Task<bool> HasActiveBookingForBikeAsync(string bikeId) =>
        context.Bookings.AnyAsync(b => b.BikeId == bikeId && (b.Status == "Active" || b.Status == "Upcoming"));

    public async Task UpdateAsync(Booking booking)
    {
        context.Bookings.Update(booking);
        await context.SaveChangesAsync();
    }
}

public class DriverAssignmentRepository(EvRentalDbContext context) : IDriverAssignmentRepository
{
    public async Task<List<DeliveryTask>> GetAllAsync(string? driverId = null, string? bookingId = null, string? status = null)
    {
        var query = context.DriverAssignments.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(driverId))
            query = query.Where(t => t.RiderId == driverId);

        if (!string.IsNullOrWhiteSpace(bookingId))
            query = query.Where(t => t.BookingId == bookingId);

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
            query = query.Where(t => t.Status == status);

        return await query.OrderByDescending(t => t.Id).ToListAsync();
    }

    public Task<DeliveryTask?> GetByIdAsync(string id) =>
        context.DriverAssignments.FirstOrDefaultAsync(t => t.Id == id);

    public Task<int> CountActiveTasksByDriverAsync(string driverId) =>
        context.DriverAssignments.CountAsync(t =>
            t.RiderId == driverId && t.Status != "Completed" && t.Status != "Cancelled");

    public Task<int> CountAsync() => context.DriverAssignments.CountAsync();

    public async Task<DeliveryTask> AddAsync(DeliveryTask task)
    {
        context.DriverAssignments.Add(task);
        await context.SaveChangesAsync();
        return task;
    }

    public async Task UpdateAsync(DeliveryTask task)
    {
        context.DriverAssignments.Update(task);
        await context.SaveChangesAsync();
    }
}
