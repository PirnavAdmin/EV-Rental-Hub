using EVRentalHub.API.Models;

namespace EVRentalHub.API.Repositories;

public interface IAdminRepository
{
    Task<AdminUser?> GetByIdAsync(string id);
    Task<AdminUser?> GetByIdentifierAsync(string identifier);
    Task<bool> ExistsByEmailOrPhoneAsync(string email, string phone);
    Task<int> CountAsync();
    Task<AdminUser> AddAsync(AdminUser admin);
}
