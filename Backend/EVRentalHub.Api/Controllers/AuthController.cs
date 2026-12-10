using EVRentalHub.Api.Data;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public AuthController(AppDbContext db, JwtService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req)
    {
        var role = req.Role.Trim().ToLowerInvariant();
        var phone = new string(req.Phone.Where(char.IsDigit).ToArray());
        if (phone.StartsWith("91") && phone.Length == 12)
        {
            phone = phone[2..];
        }

        if (role == "admin")
        {
            var admin = await _db.Admins.FirstOrDefaultAsync(a => a.Phone == phone);
            if (admin is null)
            {
                return Unauthorized(new AuthResponse(false, "No admin account found for this number.", null, null));
            }

            if (string.IsNullOrEmpty(req.Password) || !PasswordHelper.VerifyPassword(req.Password, admin.PasswordHash))
            {
                return Unauthorized(new AuthResponse(false, "Incorrect password. Demo password: admin123", null, null));
            }

            var session = new SessionDto("admin", admin.Id, admin.Name, admin.Phone, admin.Email);
            return Ok(new AuthResponse(true, null, _jwt.GenerateToken(session), session));
        }

        if (role == "delivery")
        {
            var rider = await _db.Riders.FirstOrDefaultAsync(r => r.Phone == phone);
            if (rider is null)
            {
                return Unauthorized(new AuthResponse(false, "No delivery account found for this number.", null, null));
            }

            var session = new SessionDto("delivery", rider.Id, rider.Name, rider.Phone, null);
            return Ok(new AuthResponse(true, null, _jwt.GenerateToken(session), session));
        }

        if (role == "customer")
        {
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Phone == phone);
            if (customer is null)
            {
                var nextIdx = await _db.Customers.CountAsync() + 1;
                customer = new Customer
                {
                    Id = $"C-{nextIdx:D3}",
                    Name = string.IsNullOrWhiteSpace(req.Name) ? "New Rider" : req.Name.Trim(),
                    Phone = phone,
                    Email = "rider@example.in",
                    Area = "Hyderabad",
                    Joined = DateTime.UtcNow.ToString("yyyy-MM-dd"),
                    KycStatus = "Pending",
                    Membership = "None",
                    Trips = 0,
                    Spend = 0,
                    Status = "Active",
                };
                _db.Customers.Add(customer);
                await _db.SaveChangesAsync();
            }

            var session = new SessionDto("customer", customer.Id, customer.Name, customer.Phone, customer.Email);
            return Ok(new AuthResponse(true, null, _jwt.GenerateToken(session), session));
        }

        return BadRequest(new AuthResponse(false, "Unsupported role.", null, null));
    }

    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest req)
    {
        var phone = new string(req.Phone.Where(char.IsDigit).ToArray());
        if (await _db.Customers.AnyAsync(c => c.Phone == phone))
        {
            return Conflict(new AuthResponse(false, "This phone number is already registered. Please sign in.", null, null));
        }

        var nextIdx = await _db.Customers.CountAsync() + 1;
        var customer = new Customer
        {
            Id = $"C-{nextIdx:D3}",
            Name = req.Name.Trim(),
            Phone = phone,
            Email = req.Email.Trim(),
            Area = req.Area.Trim(),
            Joined = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            KycStatus = "Pending",
            Membership = "None",
            Trips = 0,
            Spend = 0,
            Status = "Active",
        };

        _db.Customers.Add(customer);
        _db.Notifications.Add(new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = "Welcome to EV Rental Hub",
            Body = $"{customer.Name}, your rider account is ready. Complete KYC to unlock bookings.",
            Type = "Rental",
            Time = "Just now",
            Read = false,
            Audience = "customer",
            CreatedUtc = DateTime.UtcNow,
        });
        await _db.SaveChangesAsync();

        var session = new SessionDto("customer", customer.Id, customer.Name, customer.Phone, customer.Email);
        return Ok(new AuthResponse(true, null, _jwt.GenerateToken(session), session));
    }
}
