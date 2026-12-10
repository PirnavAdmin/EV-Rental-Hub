using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using EVRentalHub.API.Models;
using EVRentalHub.API.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace EVRentalHub.API.Services;

public class AdminAuthService(
    IAdminRepository adminRepository,
    IPasswordHasher<AdminUser> passwordHasher,
    IConfiguration configuration) : IAdminAuthService
{
    public async Task<AdminAuthResponse> RegisterAsync(AdminRegisterRequest request)
    {
        var cleanEmail = request.Email.Trim().ToLowerInvariant();
        var cleanPhone = request.Phone.Trim();

        if (await adminRepository.ExistsByEmailOrPhoneAsync(cleanEmail, cleanPhone))
        {
            throw new InvalidOperationException("An admin account with this email or phone already exists.");
        }

        var nextNumber = await adminRepository.CountAsync() + 1;
        var admin = new AdminUser
        {
            Id = $"A-{nextNumber:D2}",
            Name = request.Name.Trim(),
            Phone = cleanPhone,
            Email = cleanEmail,
            Role = DomainConstants.AdminRole,
            Title = string.IsNullOrWhiteSpace(request.Title) ? "Operations admin" : request.Title.Trim(),
            CreatedAtUtc = DateTime.UtcNow
        };
        admin.PasswordHash = passwordHasher.HashPassword(admin, request.Password);

        await adminRepository.AddAsync(admin);

        var (token, expiresAt) = GenerateJwtToken(admin);
        return new AdminAuthResponse(true, "Admin registered successfully.", token, expiresAt, ToProfileDto(admin));
    }

    public async Task<AdminAuthResponse> LoginAsync(AdminLoginRequest request)
    {
        var admin = await adminRepository.GetByIdentifierAsync(request.Identifier);
        if (admin is null)
        {
            throw new UnauthorizedAccessException("Invalid admin credentials.");
        }

        var verification = passwordHasher.VerifyHashedPassword(admin, admin.PasswordHash, request.Password);
        if (verification == PasswordVerificationResult.Failed)
        {
            throw new UnauthorizedAccessException("Invalid admin credentials.");
        }

        var (token, expiresAt) = GenerateJwtToken(admin);
        return new AdminAuthResponse(true, "Admin login successful.", token, expiresAt, ToProfileDto(admin));
    }

    public async Task<AdminProfileDto?> GetProfileAsync(string adminId)
    {
        var admin = await adminRepository.GetByIdAsync(adminId);
        return admin is null ? null : ToProfileDto(admin);
    }

    private (string Token, DateTime ExpiresAtUtc) GenerateJwtToken(AdminUser admin)
    {
        var jwtKey = configuration["Jwt:Key"] ?? throw new InvalidOperationException("JWT Key is missing.");
        var issuer = configuration["Jwt:Issuer"] ?? "EVRentalHub.API";
        var audience = configuration["Jwt:Audience"] ?? "EVRentalHub.Admin";
        var expiryMinutes = int.TryParse(configuration["Jwt:ExpiryMinutes"], out var m) ? m : 480;

        var expiresAt = DateTime.UtcNow.AddMinutes(expiryMinutes);
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, admin.Id),
            new(JwtRegisteredClaimNames.Email, admin.Email),
            new(ClaimTypes.NameIdentifier, admin.Id),
            new(ClaimTypes.Name, admin.Name),
            new(ClaimTypes.MobilePhone, admin.Phone),
            new(ClaimTypes.Role, admin.Role),
            new("title", admin.Title)
        };

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }

    private static AdminProfileDto ToProfileDto(AdminUser admin) =>
        new(admin.Id, admin.Name, admin.Phone, admin.Email, admin.Role, admin.Title, admin.CreatedAtUtc);
}
