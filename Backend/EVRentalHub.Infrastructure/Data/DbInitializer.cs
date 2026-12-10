using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EVRentalHub.API.Data;

public static class DbInitializer
{
    public static async Task InitializeAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<EvRentalDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher<AdminUser>>();

        await context.Database.EnsureCreatedAsync();

        if (!await context.Admins.AnyAsync())
        {
            await context.Admins.AddRangeAsync(SeedDataFactory.CreateAdmins(hasher));
        }

        if (!await context.Bikes.AnyAsync())
        {
            await context.Bikes.AddRangeAsync(SeedDataFactory.CreateBikes());
        }

        if (!await context.Drivers.AnyAsync())
        {
            await context.Drivers.AddRangeAsync(SeedDataFactory.CreateDrivers());
        }

        if (!await context.Customers.AnyAsync())
        {
            await context.Customers.AddRangeAsync(SeedDataFactory.CreateCustomers());
        }

        if (!await context.Bookings.AnyAsync())
        {
            await context.Bookings.AddRangeAsync(SeedDataFactory.CreateBookings());
        }

        if (!await context.DriverAssignments.AnyAsync())
        {
            await context.DriverAssignments.AddRangeAsync(SeedDataFactory.CreateTasks());
        }

        await context.SaveChangesAsync();
    }
}
