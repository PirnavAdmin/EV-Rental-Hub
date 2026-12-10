using EVRentalHub.Api.Data;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public class AdminOperationsController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminOperationsController(AppDbContext db)
    {
        _db = db;
    }

    // ==================== BOOKINGS ====================

    [HttpGet("bookings")]
    public async Task<ActionResult<IEnumerable<Booking>>> GetBookings([FromQuery] string? status, [FromQuery] string? search)
    {
        var query = _db.Bookings.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(b => b.Status.ToLower() == s);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(b =>
                b.Id.ToLower().Contains(term) ||
                b.CustomerName.ToLower().Contains(term) ||
                b.BikeName.ToLower().Contains(term));
        }

        return Ok(await query.OrderByDescending(b => b.Id).ToListAsync());
    }

    [HttpGet("bookings/{id}")]
    public async Task<ActionResult<Booking>> GetBooking(string id)
    {
        var booking = await _db.Bookings.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id);
        return booking is null ? NotFound(new { error = "Booking not found." }) : Ok(booking);
    }

    [HttpPost("bookings/{id}/settle")]
    public async Task<IActionResult> SettleBooking(string id)
    {
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == id);
        if (booking is null) return NotFound(new { error = "Booking not found." });

        booking.PaymentStatus = "Paid";
        var payments = await _db.Payments.Where(p => p.BookingId == id).ToListAsync();
        var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
        foreach (var p in payments)
        {
            p.Status = "Paid";
            p.Date = today;
        }

        await _db.SaveChangesAsync();
        return Ok(new { booking, payments });
    }

    [HttpPost("bookings/{id}/cancel")]
    public async Task<IActionResult> CancelBooking(string id)
    {
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == id);
        if (booking is null) return NotFound(new { error = "Booking not found." });

        booking.Status = "Cancelled";
        if (booking.PaymentStatus == "Paid")
        {
            booking.PaymentStatus = "Refunded";
        }

        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == booking.BikeId);
        if (bike is not null)
        {
            bike.Status = "Available";
        }

        var payments = await _db.Payments.Where(p => p.BookingId == id).ToListAsync();
        foreach (var p in payments)
        {
            p.Status = "Refunded";
        }

        var notice = new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = "Booking cancelled",
            Body = $"{booking.BikeName} ({booking.Id}) cancelled by admin.",
            Type = "Rental",
            Time = "Just now",
            Read = false,
            Audience = "customer",
            CreatedUtc = DateTime.UtcNow,
        };
        _db.Notifications.Add(notice);

        await _db.SaveChangesAsync();
        return Ok(new { booking, bike, payments, notice });
    }

    [HttpPost("bookings/{id}/complete-return")]
    public async Task<IActionResult> CompleteReturn(string id)
    {
        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == id);
        if (booking is null) return NotFound(new { error = "Booking not found." });

        booking.Status = "Completed";
        booking.PaymentStatus = "Paid";

        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == booking.BikeId);
        if (bike is not null)
        {
            bike.Status = "Available";
        }

        var notice = new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = "Return completed",
            Body = $"{booking.BikeName} returned successfully. Final bill settled.",
            Type = "Rental",
            Time = "Just now",
            Read = false,
            Audience = "customer",
            CreatedUtc = DateTime.UtcNow,
        };
        _db.Notifications.Add(notice);

        await _db.SaveChangesAsync();
        return Ok(new { booking, bike, notice });
    }

    // ==================== PAYMENTS ====================

    [HttpGet("payments")]
    public async Task<ActionResult<IEnumerable<Payment>>> GetPayments([FromQuery] string? status)
    {
        var query = _db.Payments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(p => p.Status.ToLower() == s);
        }
        return Ok(await query.OrderByDescending(p => p.Id).ToListAsync());
    }

    [HttpPost("payments/{id}/mark-paid")]
    public async Task<IActionResult> MarkPaymentPaid(string id)
    {
        var payment = await _db.Payments.FirstOrDefaultAsync(p => p.Id == id);
        if (payment is null) return NotFound(new { error = "Payment not found." });

        payment.Status = "Paid";
        payment.Date = DateTime.UtcNow.ToString("yyyy-MM-dd");

        var booking = await _db.Bookings.FirstOrDefaultAsync(b => b.Id == payment.BookingId);
        if (booking is not null)
        {
            booking.PaymentStatus = "Paid";
        }

        await _db.SaveChangesAsync();
        return Ok(new { payment, booking });
    }

    [HttpPost("payments/{id}/refund")]
    public async Task<ActionResult<Payment>> RefundPayment(string id)
    {
        var payment = await _db.Payments.FirstOrDefaultAsync(p => p.Id == id);
        if (payment is null) return NotFound(new { error = "Payment not found." });

        payment.Status = "Refunded";
        await _db.SaveChangesAsync();
        return Ok(payment);
    }

    // ==================== MEMBERSHIPS & OFFERS ====================

    [HttpGet("memberships")]
    public async Task<ActionResult<IEnumerable<MembershipPlan>>> GetMembershipPlans()
        => Ok(await _db.MembershipPlans.AsNoTracking().OrderBy(m => m.Id).ToListAsync());

    [HttpPost("memberships/assign")]
    public async Task<IActionResult> AssignMembership([FromBody] MembershipAssignDto dto)
    {
        var customer = await _db.Customers.FirstOrDefaultAsync(c => c.Id == dto.CustomerId);
        if (customer is null) return NotFound(new { error = "Customer not found." });

        customer.Membership = dto.Plan;
        Payment? newPayment = null;

        if (!dto.Plan.Equals("None", StringComparison.OrdinalIgnoreCase))
        {
            var plan = await _db.MembershipPlans.AsNoTracking().FirstOrDefaultAsync(m => m.Name == dto.Plan);
            if (plan is not null)
            {
                var existingPayIds = await _db.Payments.Select(p => p.Id).ToListAsync();
                newPayment = new Payment
                {
                    Id = IdGenerator.NextId(existingPayIds, "PAY-", 4, 5001),
                    Customer = customer.Name,
                    BookingId = $"MEM-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds().ToString()[^3..]}",
                    Amount = plan.Price,
                    Method = "UPI",
                    Status = "Paid",
                    Date = DateTime.UtcNow.ToString("yyyy-MM-dd"),
                    Type = "Membership",
                };
                _db.Payments.Add(newPayment);
            }
        }

        await _db.SaveChangesAsync();
        return Ok(new { customer, payment = newPayment });
    }

    [HttpGet("offers")]
    public async Task<ActionResult<IEnumerable<Offer>>> GetOffers()
        => Ok(await _db.Offers.AsNoTracking().OrderBy(o => o.Id).ToListAsync());

    [HttpPost("offers")]
    public async Task<ActionResult<Offer>> CreateOffer([FromBody] OfferCreateDto dto)
    {
        var code = dto.Code.Trim().ToUpperInvariant();
        if (await _db.Offers.AnyAsync(o => o.Code == code))
        {
            return Conflict(new { error = "Promo code already exists." });
        }

        var existingIds = await _db.Offers.Select(o => o.Id).ToListAsync();
        var offer = new Offer
        {
            Id = IdGenerator.NextId(existingIds, "OFR-", 2),
            Title = dto.Title.Trim(),
            Code = code,
            Detail = dto.Detail?.Trim() ?? string.Empty,
            Discount = dto.Discount?.Trim() ?? "10% off",
            Active = dto.Active,
            Color = string.IsNullOrWhiteSpace(dto.Color) ? "yellow" : dto.Color.Trim(),
        };

        _db.Offers.Add(offer);
        await _db.SaveChangesAsync();
        return Ok(offer);
    }

    [HttpPatch("offers/{id}/toggle")]
    public async Task<ActionResult<Offer>> ToggleOffer(string id)
    {
        var offer = await _db.Offers.FirstOrDefaultAsync(o => o.Id == id);
        if (offer is null) return NotFound(new { error = "Offer not found." });

        offer.Active = !offer.Active;
        await _db.SaveChangesAsync();
        return Ok(offer);
    }

    // ==================== COMPLAINTS & REQUESTS ====================

    [HttpGet("complaints")]
    public async Task<ActionResult<IEnumerable<Complaint>>> GetComplaints([FromQuery] string? tab)
    {
        var query = _db.Complaints.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(tab) && !tab.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            if (tab.Equals("open", StringComparison.Ordinal))
            {
                query = query.Where(c => c.Status != "Resolved");
            }
            else
            {
                query = query.Where(c => c.Status == tab);
            }
        }
        return Ok(await query.OrderByDescending(c => c.Id).ToListAsync());
    }

    [HttpPatch("complaints/{id}/status")]
    public async Task<ActionResult<Complaint>> UpdateComplaintStatus(string id, [FromBody] ComplaintStatusDto dto)
    {
        var complaint = await _db.Complaints.FirstOrDefaultAsync(c => c.Id == id);
        if (complaint is null) return NotFound(new { error = "Complaint not found." });

        var allowed = new[] { "Open", "In review", "Resolved" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid complaint status." });
        }

        complaint.Status = dto.Status;
        await _db.SaveChangesAsync();
        return Ok(complaint);
    }

    [HttpGet("requests")]
    public async Task<ActionResult<IEnumerable<SupportRequest>>> GetRequests([FromQuery] string? status)
    {
        var query = _db.Requests.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("All", StringComparison.OrdinalIgnoreCase))
        {
            query = query.Where(r => r.Status == status);
        }
        return Ok(await query.OrderByDescending(r => r.Id).ToListAsync());
    }

    [HttpPatch("requests/{id}/status")]
    public async Task<ActionResult<SupportRequest>> UpdateRequestStatus(string id, [FromBody] RequestStatusDto dto)
    {
        var request = await _db.Requests.FirstOrDefaultAsync(r => r.Id == id);
        if (request is null) return NotFound(new { error = "Request not found." });

        var allowed = new[] { "Pending", "Approved", "Declined" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid request status." });
        }

        request.Status = dto.Status;
        await _db.SaveChangesAsync();
        return Ok(request);
    }

    // ==================== NOTIFICATIONS ====================

    [HttpGet("notifications")]
    public async Task<ActionResult<IEnumerable<Notice>>> GetNotifications()
        => Ok(await _db.Notifications.AsNoTracking().OrderByDescending(n => n.CreatedUtc).ToListAsync());

    [HttpPost("notifications")]
    public async Task<ActionResult<Notice>> SendNotification([FromBody] NotificationCreateDto dto)
    {
        var notice = new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = dto.Title.Trim(),
            Body = dto.Body.Trim(),
            Type = string.IsNullOrWhiteSpace(dto.Type) ? "System" : dto.Type.Trim(),
            Time = "Just now",
            Read = false,
            Audience = dto.Audience.Trim().ToLowerInvariant(),
            CreatedUtc = DateTime.UtcNow,
        };

        _db.Notifications.Add(notice);
        await _db.SaveChangesAsync();
        return Ok(notice);
    }

    [HttpPatch("notifications/{id}/read")]
    public async Task<ActionResult<Notice>> MarkNotificationRead(string id)
    {
        var notice = await _db.Notifications.FirstOrDefaultAsync(n => n.Id == id);
        if (notice is null) return NotFound(new { error = "Notification not found." });

        notice.Read = true;
        await _db.SaveChangesAsync();
        return Ok(notice);
    }

    [HttpPost("notifications/mark-all-read")]
    public async Task<IActionResult> MarkAllRead()
    {
        await _db.Notifications.ExecuteUpdateAsync(s => s.SetProperty(n => n.Read, true));
        return Ok(new { ok = true });
    }

    // ==================== SETTINGS & RESET ====================

    [HttpGet("settings")]
    public async Task<ActionResult<PlatformSettings>> GetSettings()
    {
        var settings = await _db.Settings.AsNoTracking().FirstOrDefaultAsync();
        return settings is null ? NotFound() : Ok(settings);
    }

    [HttpPut("settings")]
    public async Task<ActionResult<PlatformSettings>> UpdateSettings([FromBody] SettingsUpdateDto dto)
    {
        var settings = await _db.Settings.FirstOrDefaultAsync();
        if (settings is null)
        {
            settings = new PlatformSettings { Id = 1 };
            _db.Settings.Add(settings);
        }

        settings.Company = dto.Company.Trim();
        settings.City = dto.City.Trim();
        settings.SupportPhone = dto.SupportPhone.Trim();
        settings.SupportEmail = dto.SupportEmail.Trim();
        settings.DeliveryFee = Math.Max(0, dto.DeliveryFee);
        settings.SecurityDeposit = Math.Max(0, dto.SecurityDeposit);
        settings.LateFee = Math.Max(0, dto.LateFee);
        settings.AutoApproveKyc = dto.AutoApproveKyc;
        settings.MaintenanceMode = dto.MaintenanceMode;

        await _db.SaveChangesAsync();
        return Ok(settings);
    }

    [HttpPost("settings/reset")]
    public async Task<IActionResult> ResetDatabase()
    {
        await DbInitializer.SeedAsync(_db, forceReset: true);
        return Ok(new { ok = true, message = "Database restored to initial seeded state." });
    }
}
