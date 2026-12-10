using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace EVRentalHub.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplicationServices(this IServiceCollection services)
    {
        services.AddScoped<IPasswordHasher<AdminUser>, PasswordHasher<AdminUser>>();
        services.AddScoped<IAdminAuthService, AdminAuthService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IBikeService, BikeService>();
        services.AddScoped<IDriverService, DriverService>();
        services.AddScoped<ICustomerService, CustomerService>();
        services.AddScoped<IBookingService, BookingService>();
        services.AddScoped<IDriverAssignmentService, DriverAssignmentService>();
        return services;
    }
}
