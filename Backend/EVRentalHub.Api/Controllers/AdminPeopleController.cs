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
public class AdminPeopleController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminPeopleController(AppDbContext db)
    {
        _db = db;
    }

    // ==================== CUSTOMERS & KYC ====================

    [HttpGet("customers")]
    public async Task<ActionResult<IEnumerable<Customer>>> GetCustomers([FromQuery] string? tab, [FromQuery] string? search)
    {
        var query = _db.Customers.Include(c => c.Documents).AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(tab) && !tab.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var t = tab.Trim().ToLowerInvariant();
            if (t == "pending") query = query.Where(c => c.KycStatus == "Pending");
            else if (t == "blocked") query = query.Where(c => c.Status == "Blocked");
            else if (t == "active") query = query.Where(c => c.Status == "Active");
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLowerInvariant();
            query = query.Where(c =>
                c.Name.ToLower().Contains(s) ||
                c.Phone.ToLower().Contains(s) ||
                c.Email.ToLower().Contains(s) ||
                c.Area.ToLower().Contains(s) ||
                c.Id.ToLower().Contains(s));
        }

        return Ok(await query.OrderBy(c => c.Id).ToListAsync());
    }

    [HttpGet("customers/{id}")]
    public async Task<ActionResult<Customer>> GetCustomer(string id)
    {
        var customer = await _db.Customers.Include(c => c.Documents).AsNoTracking().FirstOrDefaultAsync(c => c.Id == id);
        return customer is null ? NotFound(new { error = "Customer not found." }) : Ok(customer);
    }

    [HttpPost("customers")]
    public async Task<ActionResult<Customer>> CreateCustomer([FromBody] CustomerCreateDto dto)
    {
        var phone = new string(dto.Phone.Where(char.IsDigit).ToArray());
        if (await _db.Customers.AnyAsync(c => c.Phone == phone))
        {
            return Conflict(new { error = "Phone number already exists." });
        }

        var existingIds = await _db.Customers.Select(c => c.Id).ToListAsync();
        var customer = new Customer
        {
            Id = IdGenerator.NextId(existingIds, "C-", 3),
            Name = dto.Name.Trim(),
            Phone = phone,
            Email = dto.Email.Trim(),
            Area = string.IsNullOrWhiteSpace(dto.Area) ? "Madhapur" : dto.Area.Trim(),
            Joined = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            KycStatus = "Pending",
            Membership = "None",
            Trips = 0,
            Spend = 0,
            Status = "Active",
        };

        _db.Customers.Add(customer);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetCustomer), new { id = customer.Id }, customer);
    }

    [HttpPatch("customers/{id}")]
    public async Task<ActionResult<Customer>> PatchCustomer(string id, [FromBody] CustomerPatchDto dto)
    {
        var customer = await _db.Customers.Include(c => c.Documents).FirstOrDefaultAsync(c => c.Id == id);
        if (customer is null) return NotFound(new { error = "Customer not found." });

        if (dto.Status is not null)
        {
            var nextStatus = dto.Status.Trim();
            if (nextStatus != "Active" && nextStatus != "Blocked")
            {
                return BadRequest(new { error = "Customer status must be 'Active' or 'Blocked'." });
            }
            customer.Status = nextStatus;
        }

        var hasChange = dto.Status is not null;
        if (!string.IsNullOrWhiteSpace(dto.Name)) { customer.Name = dto.Name.Trim(); hasChange = true; }
        if (!string.IsNullOrWhiteSpace(dto.Email)) { customer.Email = dto.Email.Trim(); hasChange = true; }
        if (!string.IsNullOrWhiteSpace(dto.Area)) { customer.Area = dto.Area.Trim(); hasChange = true; }
        if (!string.IsNullOrWhiteSpace(dto.Membership)) { customer.Membership = dto.Membership.Trim(); hasChange = true; }

        if (!hasChange)
        {
            return BadRequest(new { error = "Provide at least one field to update." });
        }

        await _db.SaveChangesAsync();
        return Ok(customer);
    }

    [HttpGet("kyc")]
    public async Task<ActionResult<IEnumerable<Customer>>> GetKycQueue([FromQuery] string? status)
    {
        var query = _db.Customers.Include(c => c.Documents).AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var s = status.Trim().ToLowerInvariant();
            query = query.Where(c => c.KycStatus.ToLower() == s);
        }
        return Ok(await query.OrderBy(c => c.Id).ToListAsync());
    }

    [HttpPost("customers/{id}/kyc")]
    public async Task<ActionResult<Customer>> DecideKyc(string id, [FromBody] KycDecisionDto dto)
    {
        var customer = await _db.Customers.Include(c => c.Documents).FirstOrDefaultAsync(c => c.Id == id);
        if (customer is null) return NotFound(new { error = "Customer not found." });

        if (await _db.RentalCases.AnyAsync(x=>x.CustomerId==id))
            return Conflict(new {message="Review the specific rental application."});
        HttpContext.RequestServices.GetRequiredService<EVRentalHub.Api.Services.RentalWorkflow>().Reviewer(
            User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value??"");
        var decision = dto.Approve ? "Verified" : "Rejected";
        customer.KycStatus = decision;
        foreach (var doc in customer.Documents)
        {
            doc.Status = decision;
        }

        _db.Notifications.Add(new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = dto.Approve ? "KYC approved" : "KYC rejected",
            Body = $"{customer.Name} ({customer.Id}) KYC status updated to {decision}.",
            Type = "System",
            Time = "Just now",
            Read = false,
            Audience = "customer",
            CreatedUtc = DateTime.UtcNow,
        });

        await _db.SaveChangesAsync();
        return Ok(customer);
    }

    // ==================== RIDERS & TASKS ====================

    [HttpGet("riders")]
    public async Task<ActionResult<IEnumerable<Rider>>> GetRiders()
        => Ok(await _db.Riders.AsNoTracking().OrderBy(r => r.Id).ToListAsync());

    [HttpPost("riders")]
    public async Task<ActionResult<Rider>> CreateRider([FromBody] RiderCreateDto dto)
    {
        var phone = new string(dto.Phone.Where(char.IsDigit).ToArray());
        if (await _db.Riders.AnyAsync(r => r.Phone == phone))
        {
            return Conflict(new { error = "A rider with this phone number already exists." });
        }

        var existingIds = await _db.Riders.Select(r => r.Id).ToListAsync();
        var rider = new Rider
        {
            Id = IdGenerator.NextId(existingIds, "D-", 2),
            Name = dto.Name.Trim(),
            Phone = phone,
            Zone = dto.Zone.Trim(),
            Rating = 4.8,
            Status = "Online",
            TasksDone = 0,
            EarningsToday = 0,
            DeliveriesToday = 0,
            Vehicle = string.IsNullOrWhiteSpace(dto.Vehicle) ? "EV Lite · Assigned at hub" : dto.Vehicle.Trim(),
            Joined = DateTime.UtcNow.ToString("yyyy-MM-dd"),
        };

        _db.Riders.Add(rider);
        await _db.SaveChangesAsync();
        return Ok(rider);
    }

    [HttpPatch("riders/{id}/status")]
    public async Task<ActionResult<Rider>> UpdateRiderStatus(string id, [FromBody] RiderStatusDto dto)
    {
        var rider = await _db.Riders.FirstOrDefaultAsync(r => r.Id == id);
        if (rider is null) return NotFound(new { error = "Delivery partner not found." });

        var allowed = new[] { "Online", "On task", "Offline" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid rider status." });
        }

        rider.Status = dto.Status;
        await _db.SaveChangesAsync();
        return Ok(rider);
    }

    [HttpGet("tasks")]
    public async Task<ActionResult<IEnumerable<DeliveryTask>>> GetTasks([FromQuery] string? riderId)
    {
        var query = _db.Tasks.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(riderId))
        {
            query = query.Where(t => t.RiderId == riderId);
        }
        return Ok(await query.OrderByDescending(t => t.Id).ToListAsync());
    }

    [HttpPatch("tasks/{id}/status")]
    public async Task<ActionResult<DeliveryTask>> UpdateTaskStatus(string id, [FromBody] TaskStatusDto dto)
    {
        var task = await _db.Tasks.FirstOrDefaultAsync(t => t.Id == id);
        if (task is null) return NotFound(new { error = "Task not found." });

        var allowed = new[] { "Pending", "Accepted", "In progress", "Completed" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid task status." });
        }

        task.Status = dto.Status;
        task.UpdatedAt = DateTime.UtcNow.ToString("O");
        await _db.SaveChangesAsync();
        return Ok(task);
    }

    // ==================== ATTENDANCE & WORK REPORTS ====================

    [HttpGet("attendance")]
    public async Task<ActionResult<IEnumerable<Attendance>>> GetAttendance([FromQuery] string tab = "all")
    {
        var query = _db.Attendance.AsNoTracking().AsQueryable();
        if (tab.Equals("today", StringComparison.OrdinalIgnoreCase))
        {
            var today = DateTime.UtcNow.ToString("yyyy-MM-dd");
            query = query.Where(a => a.Date == today);
        }
        return Ok(await query.OrderByDescending(a => a.Date).ThenBy(a => a.Id).ToListAsync());
    }

    [HttpPost("attendance")]
    public async Task<ActionResult<Attendance>> LogAttendance([FromBody] AttendanceCreateDto dto)
    {
        var riderName = dto.Rider.Trim();
        if (string.IsNullOrWhiteSpace(riderName) || riderName.Length > 100)
        {
            return BadRequest(new { error = "Select a valid delivery person." });
        }

        var date = string.IsNullOrWhiteSpace(dto.Date) ? DateTime.UtcNow.ToString("yyyy-MM-dd") : dto.Date.Trim();
        if (!DateOnly.TryParseExact(date, "yyyy-MM-dd", out _))
        {
            return BadRequest(new { error = "Enter a valid attendance date in yyyy-MM-dd format." });
        }

        var status = string.IsNullOrWhiteSpace(dto.Status) ? "Present" : dto.Status.Trim();
        var allowedStatuses = new[] { "Present", "Absent", "Late", "Half Day", "On Leave", "Leave" };
        if (!allowedStatuses.Contains(status))
        {
            return BadRequest(new { error = "Select a valid attendance status." });
        }

        if (dto.Hours < 0 || dto.Hours > 24 || double.IsNaN(dto.Hours) || double.IsInfinity(dto.Hours))
        {
            return BadRequest(new { error = "Working hours must be between 0 and 24." });
        }

        var duplicateExists = await _db.Attendance.AnyAsync(a =>
            a.Rider.ToLower() == riderName.ToLower() && a.Date == date);
        if (duplicateExists)
        {
            return Conflict(new { error = "An attendance record already exists for this rider and date." });
        }

        var existingIds = await _db.Attendance.Select(a => a.Id).ToListAsync();
        var record = new Attendance
        {
            Id = IdGenerator.NextId(existingIds, "ATT-", 2),
            Rider = riderName,
            Date = date,
            CheckIn = string.IsNullOrWhiteSpace(dto.CheckIn) ? "09:00 AM" : dto.CheckIn.Trim(),
            CheckOut = string.IsNullOrWhiteSpace(dto.CheckOut) ? "—" : dto.CheckOut.Trim(),
            Status = status,
            Hours = dto.Hours,
        };

        _db.Attendance.Add(record);
        await _db.SaveChangesAsync();
        return Ok(record);
    }

    [HttpGet("reports")]
    public async Task<ActionResult<IEnumerable<WorkReport>>> GetWorkReports()
        => Ok(await _db.Reports.AsNoTracking().OrderByDescending(r => r.Date).ThenBy(r => r.Id).ToListAsync());
}
