using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using EVRentalHub.Api.DTOs;
using Microsoft.IdentityModel.Tokens;

namespace EVRentalHub.Api.Services;

public class JwtService
{
    private readonly IConfiguration _config;

    public JwtService(IConfiguration config)
    {
        _config = config;
    }

    public string GenerateToken(SessionDto session)
    {
        var key = _config["Jwt:Key"] ?? "EVRentalHub_SuperSecret_SigningKey_ChangeInProduction_2026!";
        var issuer = _config["Jwt:Issuer"] ?? "EVRentalHub.Api";
        var audience = _config["Jwt:Audience"] ?? "EVRentalHub.Frontend";
        var expiresHours = int.TryParse(_config["Jwt:ExpiresInHours"], out var h) ? h : 24;

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, session.UserId),
            new(ClaimTypes.Name, session.Name),
            new(ClaimTypes.MobilePhone, session.Phone),
            new(ClaimTypes.Role, session.Role),
        };

        if (!string.IsNullOrWhiteSpace(session.Email))
        {
            claims.Add(new Claim(ClaimTypes.Email, session.Email));
        }

        var securityKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
        var credentials = new SigningCredentials(securityKey, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: issuer,
            audience: audience,
            claims: claims,
            expires: DateTime.UtcNow.AddHours(expiresHours),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
