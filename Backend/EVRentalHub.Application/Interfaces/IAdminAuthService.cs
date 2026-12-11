using EVRentalHub.API.Models;

namespace EVRentalHub.API.Services;

public interface IAdminAuthService
{
    Task<AdminAuthResponse> RegisterAsync(AdminRegisterRequest request);
    Task<AdminAuthResponse> LoginAsync(AdminLoginRequest request);
    Task<AdminProfileDto?> GetProfileAsync(string adminId);
}
