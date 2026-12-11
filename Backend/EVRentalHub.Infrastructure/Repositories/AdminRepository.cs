using EVRentalHub.API.Data;
using EVRentalHub.API.Models;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.API.Repositories;

public class AdminRepository(EvRentalDbContext context) : IAdminRepository
{
    public Task<AdminUser?> GetByIdAsync(string id) =>
        context.Admins.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id);

    public Task<AdminUser?> GetByIdentifierAsync(string identifier)
    {
        var normalized = identifier.Trim();
        return context.Admins.FirstOrDefaultAsync(a =>
            a.Email.ToLower() == normalized.ToLower() || a.Phone == normalized);
    }

    public Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone)
    {
        var lowerEmail = email.Trim().ToLower();
        var cleanPhone = phone.Trim();
        return context.Admins.AnyAsync(a => a.Email.ToLower() == lowerEmail || a.Phone == cleanPhone);
    }

    public Task<int> CountAsync() => context.Admins.CountAsync();

    public async Task<AdminUser> AddAsync(AdminUser admin)
    {
        context.Admins.Add(admin);
        await context.SaveChangesAsync();
        return admin;
    }
}
