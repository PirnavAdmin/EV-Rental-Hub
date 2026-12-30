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
public class AdminFleetController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminFleetController(AppDbContext db)
    {
        _db = db;
    }

    // ==================== BIKES ====================

    [HttpGet("bikes")]
    public async Task<ActionResult<IEnumerable<Bike>>> GetBikes([FromQuery] string? status, [FromQuery] string? search)
    {
        var query = _db.Bikes.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(status) && !status.Equals("all", StringComparison.OrdinalIgnoreCase))
        {
            var normalized = status.Trim().ToLowerInvariant();
            query = query.Where(b => b.Status.ToLower() == normalized);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(b =>
                b.Name.ToLower().Contains(term) ||
                b.Brand.ToLower().Contains(term) ||
                b.RegNo.ToLower().Contains(term) ||
                b.Area.ToLower().Contains(term) ||
                b.Id.ToLower().Contains(term));
        }

        return Ok(await query.OrderBy(b => b.Id).ToListAsync());
    }

    [HttpGet("bikes/{id}")]
    public async Task<ActionResult<Bike>> GetBike(string id)
    {
        var bike = await _db.Bikes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == id);
        return bike is null ? NotFound(new { error = "Vehicle not found." }) : Ok(bike);
    }

    private static string NormalizeRegNo(string regNo)
        => new string((regNo ?? string.Empty).Where(c => !char.IsWhiteSpace(c) && c != '-').ToArray()).ToUpperInvariant();

    [HttpPost("bikes")]
    public async Task<ActionResult<Bike>> SaveBike([FromBody] BikeSaveDto dto)
    {
        var hub = await _db.Hubs.AsNoTracking().FirstOrDefaultAsync(h => h.Id == dto.HubId);
        var area = !string.IsNullOrWhiteSpace(dto.Area) ? dto.Area : hub?.Area ?? "Madhapur";

        var existing = !string.IsNullOrWhiteSpace(dto.Id)
            ? await _db.Bikes.FirstOrDefaultAsync(b => b.Id == dto.Id)
            : null;

        var regKey = NormalizeRegNo(dto.RegNo);
        if (string.IsNullOrWhiteSpace(regKey))
        {
            return BadRequest(new { error = "Registration number is required." });
        }

        var allBikes = await _db.Bikes.AsNoTracking().Select(b => new { b.Id, b.RegNo }).ToListAsync();
        if (allBikes.Any(b => b.Id != existing?.Id && NormalizeRegNo(b.RegNo) == regKey))
        {
            return Conflict(new { error = "A vehicle with this registration number already exists." });
        }

        if (existing is not null)
        {
            existing.Name = dto.Name.Trim();
            existing.Brand = dto.Brand.Trim();
            existing.Model = string.IsNullOrWhiteSpace(dto.Model) ? dto.Name.Trim() : dto.Model.Trim();
            existing.Category = dto.Category;
            existing.RegNo = dto.RegNo.Trim();
            existing.Battery = Math.Clamp(dto.Battery, 0, 100);
            existing.Range = Math.Max(10, dto.Range);
            existing.Health = Math.Clamp(dto.Health, 0, 100);
            existing.Hourly = dto.Hourly > 0 ? dto.Hourly : Math.Round(dto.Daily / 5m);
            existing.Daily = Math.Max(100, dto.Daily);
            existing.Weekly = dto.Weekly > 0 ? dto.Weekly : Math.Max(100, dto.Daily) * 6m;
            existing.Monthly = dto.Monthly > 0 ? dto.Monthly : Math.Max(100, dto.Daily) * 22m;
            existing.Deposit = Math.Max(0, dto.Deposit);
            existing.Area = area;
            existing.HubId = dto.HubId;
            existing.Status = dto.Status;
            existing.Odo = dto.Odo;
            existing.ChargingTime = dto.ChargingTime ?? "3.5 hrs";
            existing.TopSpeed = dto.TopSpeed > 0 ? dto.TopSpeed : 55;
            existing.Load = dto.Load ?? (dto.Category == "Cargo" ? "80 kg cargo" : "150 kg");
            existing.Image = string.IsNullOrWhiteSpace(dto.Image) ? "/images/bike-amber.jpg" : dto.Image;
            existing.Color = dto.Color ?? "White";
            existing.Year = dto.Year > 2000 ? dto.Year : DateTime.UtcNow.Year;
            existing.Features = dto.Features ?? existing.Features;
            existing.Lat = dto.Lat != 0 ? dto.Lat : hub?.Lat ?? 17.4483;
            existing.Lng = dto.Lng != 0 ? dto.Lng : hub?.Lng ?? 78.3915;

            await _db.SaveChangesAsync();
            return Ok(existing);
        }

        var existingIds = await _db.Bikes.Select(b => b.Id).ToListAsync();
        var newId = !string.IsNullOrWhiteSpace(dto.Id) && !existingIds.Contains(dto.Id)
            ? dto.Id
            : IdGenerator.NextId(existingIds, "EV-", 3);

        var bike = new Bike
        {
            Id = newId,
            Name = dto.Name.Trim(),
            Brand = dto.Brand.Trim(),
            Model = string.IsNullOrWhiteSpace(dto.Model) ? dto.Name.Trim() : dto.Model.Trim(),
            Category = string.IsNullOrWhiteSpace(dto.Category) ? "Standard" : dto.Category,
            RegNo = dto.RegNo.Trim(),
            Battery = Math.Clamp(dto.Battery, 0, 100),
            Range = Math.Max(10, dto.Range),
            Health = dto.Health > 0 ? Math.Clamp(dto.Health, 0, 100) : 100,
            Hourly = dto.Hourly > 0 ? dto.Hourly : Math.Round(Math.Max(100, dto.Daily) / 5m),
            Daily = Math.Max(100, dto.Daily),
            Weekly = dto.Weekly > 0 ? dto.Weekly : Math.Max(100, dto.Daily) * 6m,
            Monthly = dto.Monthly > 0 ? dto.Monthly : Math.Max(100, dto.Daily) * 22m,
            Deposit = Math.Max(0, dto.Deposit),
            Area = area,
            HubId = dto.HubId,
            Status = string.IsNullOrWhiteSpace(dto.Status) ? "Available" : dto.Status,
            Odo = dto.Odo,
            ChargingTime = dto.ChargingTime ?? "3.5 hrs",
            TopSpeed = dto.TopSpeed > 0 ? dto.TopSpeed : 55,
            Load = dto.Load ?? (dto.Category == "Cargo" ? "80 kg cargo" : "150 kg"),
            Rating = dto.Rating > 0 ? dto.Rating : 4.5,
            Reviews = dto.Reviews,
            Image = string.IsNullOrWhiteSpace(dto.Image) ? "/images/bike-amber.jpg" : dto.Image,
            Color = string.IsNullOrWhiteSpace(dto.Color) ? "White" : dto.Color,
            Year = dto.Year > 2000 ? dto.Year : DateTime.UtcNow.Year,
            Features = dto.Features ?? new List<string> { "Removable battery", "GPS enabled" },
            Lat = dto.Lat != 0 ? dto.Lat : hub?.Lat ?? 17.4483,
            Lng = dto.Lng != 0 ? dto.Lng : hub?.Lng ?? 78.3915,
        };

        _db.Bikes.Add(bike);
        await _db.SaveChangesAsync();
        return CreatedAtAction(nameof(GetBike), new { id = bike.Id }, bike);
    }

    [HttpPut("bikes/{id}")]
    public async Task<ActionResult<Bike>> UpdateBike(string id, [FromBody] BikeSaveDto dto)
    {
        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == id);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        var updatedDto = dto with { Id = id };
        var result = await SaveBike(updatedDto);
        return result;
    }

    [HttpPatch("bikes/{id}/status")]
    public async Task<ActionResult<Bike>> UpdateBikeStatus(string id, [FromBody] BikeStatusDto dto)
    {
        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == id);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        var allowed = new[] { "Available", "Rented", "Reserved", "Maintenance" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid bike status." });
        }

        if (bike.Status == dto.Status)
        {
            return Ok(bike);
        }

        var hasOpenBooking = await _db.Bookings.AnyAsync(b =>
            b.BikeId == id && b.Status != "Completed" && b.Status != "Cancelled");
        if (hasOpenBooking)
        {
            return Conflict(new { error = "This bike has active or upcoming bookings. Complete or cancel them before changing status." });
        }

        if (dto.Status == "Available")
        {
            var hasUnresolvedRepair = await _db.Repairs.AnyAsync(r => r.BikeId == id && r.Status != "Resolved");
            if (hasUnresolvedRepair)
            {
                return Conflict(new { error = "Unresolved repairs must be closed before marking the bike Available." });
            }

            var hasPendingInspection = await _db.Inspections.AnyAsync(i => i.BikeId == id && i.Status != "Passed");
            if (hasPendingInspection)
            {
                return Conflict(new { error = "Inspection records require review before marking the bike Available." });
            }
        }

        bike.Status = dto.Status;
        await _db.SaveChangesAsync();
        return Ok(bike);
    }

    [HttpPatch("bikes/{id}/charge")]
    public async Task<ActionResult<Bike>> LogBikeCharge(string id)
    {
        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == id);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        bike.Battery = 100;
        await _db.SaveChangesAsync();
        return Ok(bike);
    }

    [HttpDelete("bikes/{id}")]
    public async Task<IActionResult> DeleteBike(string id)
    {
        await using var tx = await _db.Database.BeginTransactionAsync();
        var bike = await _db.Bikes.FirstOrDefaultAsync(b => b.Id == id);
        if (bike is null) return NotFound(new { ok = false, error = "Vehicle not found." });

        if (bike.Status != "Available")
        {
            return Conflict(new { ok = false, error = $"Bike cannot be deleted while status is '{bike.Status}'." });
        }

        var hasOpenBooking = await _db.Bookings.AnyAsync(b =>
            b.BikeId == id && b.Status != "Completed" && b.Status != "Cancelled");
        if (hasOpenBooking)
        {
            return Conflict(new { ok = false, error = "This bike has active, reserved or upcoming bookings." });
        }

        var hasUnresolvedRepair = await _db.Repairs.AnyAsync(r => r.BikeId == id && r.Status != "Resolved");
        if (hasUnresolvedRepair)
        {
            return Conflict(new { ok = false, error = "This bike has unresolved repairs." });
        }

        var hasPendingInspection = await _db.Inspections.AnyAsync(i => i.BikeId == id && i.Status != "Passed");
        if (hasPendingInspection)
        {
            return Conflict(new { ok = false, error = "Inspection records require review." });
        }

        _db.Bikes.Remove(bike);
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        return Ok(new { ok = true, id, message = $"Vehicle {id} deleted." });
    }

    // ==================== HUBS & BATTERY ====================

    [HttpGet("hubs")]
    public async Task<ActionResult<IEnumerable<Hub>>> GetHubs()
        => Ok(await _db.Hubs.AsNoTracking().OrderBy(h => h.Id).ToListAsync());

    [HttpPut("hubs/{id}")]
    public async Task<ActionResult<Hub>> UpdateHub(string id, [FromBody] HubUpdateDto dto)
    {
        var hub = await _db.Hubs.FirstOrDefaultAsync(h => h.Id == id);
        if (hub is null) return NotFound(new { error = "Hub not found." });

        if (!string.IsNullOrWhiteSpace(dto.Name)) hub.Name = dto.Name.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Address)) hub.Address = dto.Address.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Area)) hub.Area = dto.Area.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Hours)) hub.Hours = dto.Hours.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Contact)) hub.Contact = dto.Contact.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Manager)) hub.Manager = dto.Manager.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Status)) hub.Status = dto.Status.Trim();
        if (dto.TotalPoints.HasValue) hub.TotalPoints = Math.Max(1, dto.TotalPoints.Value);
        if (dto.ChargingPoints.HasValue) hub.ChargingPoints = Math.Clamp(dto.ChargingPoints.Value, 0, hub.TotalPoints);
        if (dto.BatteryStock.HasValue) hub.BatteryStock = Math.Max(0, dto.BatteryStock.Value);
        if (dto.SwapAvailable.HasValue) hub.SwapAvailable = Math.Clamp(dto.SwapAvailable.Value, 0, hub.BatteryStock);

        await _db.SaveChangesAsync();
        return Ok(hub);
    }

    [HttpPost("hubs/{id}/rebalance")]
    public async Task<ActionResult<Hub>> RebalanceHub(string id)
    {
        var hub = await _db.Hubs.FirstOrDefaultAsync(h => h.Id == id);
        if (hub is null) return NotFound(new { error = "Hub not found." });

        hub.SwapAvailable = Math.Min(hub.BatteryStock, hub.SwapAvailable + 2);
        hub.ChargingPoints = Math.Min(hub.TotalPoints, hub.ChargingPoints + 1);
        await _db.SaveChangesAsync();
        return Ok(hub);
    }

    [HttpGet("battery")]
    public async Task<IActionResult> GetBatteryOverview()
    {
        var bikes = await _db.Bikes.AsNoTracking().OrderBy(b => b.Id).ToListAsync();
        var hubs = await _db.Hubs.AsNoTracking().OrderBy(h => h.Id).ToListAsync();
        var swapTasks = await _db.Tasks.AsNoTracking().Where(t => t.Type == "Swap").ToListAsync();

        return Ok(new
        {
            averageBattery = bikes.Count == 0 ? 0 : (int)Math.Round(bikes.Average(b => b.Battery)),
            lowBatteryCount = bikes.Count(b => b.Battery < 40),
            averageHealth = bikes.Count == 0 ? 0 : (int)Math.Round(bikes.Average(b => b.Health)),
            swapReadyPacks = hubs.Sum(h => h.SwapAvailable),
            swapTasksCount = swapTasks.Count,
            completedSwapsCount = swapTasks.Count(t => t.Status == "Completed"),
            lowStockHubsCount = hubs.Count(h => h.SwapAvailable < 4),
            bikes,
            hubs
        });
    }

    [HttpPost("battery/swap-task")]
    public async Task<ActionResult<DeliveryTask>> CreateSwapTask([FromBody] SwapTaskCreateDto dto)
    {
        var bike = await _db.Bikes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == dto.BikeId);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        var rider = !string.IsNullOrWhiteSpace(dto.RiderId)
            ? await _db.Riders.AsNoTracking().FirstOrDefaultAsync(r => r.Id == dto.RiderId)
            : await _db.Riders.AsNoTracking().FirstOrDefaultAsync(r => r.Status != "Offline")
              ?? await _db.Riders.AsNoTracking().FirstOrDefaultAsync();

        var existingIds = await _db.Tasks.Select(t => t.Id).ToListAsync();
        var task = new DeliveryTask
        {
            Id = IdGenerator.NextId(existingIds, "TSK-", 3, 301),
            Type = "Swap",
            Customer = string.IsNullOrWhiteSpace(dto.Customer) ? "Fleet Dispatch" : dto.Customer.Trim(),
            Phone = string.IsNullOrWhiteSpace(dto.Phone) ? "9849000000" : dto.Phone.Trim(),
            Address = string.IsNullOrWhiteSpace(dto.Address) ? $"{bike.Area}, Hyderabad" : dto.Address.Trim(),
            BikeName = bike.Name,
            RiderId = rider?.Id ?? "D-01",
            Status = "Pending",
            Time = "Today · ASAP",
            Amount = 99,
            Otp = Random.Shared.Next(1000, 9999).ToString(),
            Notes = string.IsNullOrWhiteSpace(dto.Notes) ? "Battery swap scheduled from admin console." : dto.Notes.Trim(),
        };

        _db.Tasks.Add(task);
        await _db.SaveChangesAsync();
        return Ok(task);
    }

    // ==================== INSPECTIONS ====================

    [HttpGet("inspections")]
    public async Task<ActionResult<IEnumerable<Inspection>>> GetInspections()
        => Ok(await _db.Inspections.AsNoTracking().OrderByDescending(i => i.Id).ToListAsync());

    [HttpPost("inspections")]
    public async Task<ActionResult<Inspection>> AddInspection([FromBody] InspectionCreateDto dto)
    {
        var bike = await _db.Bikes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == dto.BikeId);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        var status = string.IsNullOrWhiteSpace(dto.Status)
            ? (dto.Score >= 85 ? "Passed" : dto.Score >= 60 ? "Needs attention" : "Failed")
            : dto.Status;

        var existingIds = await _db.Inspections.Select(i => i.Id).ToListAsync();
        var inspection = new Inspection
        {
            Id = IdGenerator.NextId(existingIds, "INS-", 3, 901),
            BikeId = bike.Id,
            BikeName = bike.Name,
            Inspector = string.IsNullOrWhiteSpace(dto.Inspector)
                ? (User.Identity?.Name ?? "Admin Inspector")
                : dto.Inspector.Trim(),
            Date = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            Score = Math.Clamp(dto.Score, 0, 100),
            Notes = dto.Notes?.Trim() ?? string.Empty,
            Status = status,
        };

        _db.Inspections.Add(inspection);
        await _db.SaveChangesAsync();
        return Ok(inspection);
    }

    // ==================== REPAIRS ====================

    [HttpGet("repairs")]
    public async Task<ActionResult<IEnumerable<Repair>>> GetRepairs()
        => Ok(await _db.Repairs.AsNoTracking().OrderByDescending(r => r.Id).ToListAsync());

    [HttpPost("repairs")]
    public async Task<ActionResult<Repair>> AddRepair([FromBody] RepairCreateDto dto)
    {
        var bike = await _db.Bikes.AsNoTracking().FirstOrDefaultAsync(b => b.Id == dto.BikeId);
        if (bike is null) return NotFound(new { error = "Vehicle not found." });

        var existingIds = await _db.Repairs.Select(r => r.Id).ToListAsync();
        var repair = new Repair
        {
            Id = IdGenerator.NextId(existingIds, "REP-", 3, 201),
            BikeId = bike.Id,
            BikeName = bike.Name,
            Issue = dto.Issue.Trim(),
            Severity = dto.Severity,
            Assigned = string.IsNullOrWhiteSpace(dto.Assigned) ? $"Hub workshop {bike.Area}" : dto.Assigned.Trim(),
            Status = "Reported",
            Cost = Math.Max(0, dto.Cost),
            Date = DateTime.UtcNow.ToString("yyyy-MM-dd"),
        };

        _db.Repairs.Add(repair);
        await _db.SaveChangesAsync();
        return Ok(repair);
    }

    [HttpPatch("repairs/{id}/status")]
    public async Task<ActionResult<Repair>> UpdateRepairStatus(string id, [FromBody] RepairStatusDto dto)
    {
        var repair = await _db.Repairs.FirstOrDefaultAsync(r => r.Id == id);
        if (repair is null) return NotFound(new { error = "Repair record not found." });

        var allowed = new[] { "Reported", "In repair", "Quality check", "Resolved" };
        if (!allowed.Contains(dto.Status))
        {
            return BadRequest(new { error = "Invalid repair status." });
        }

        repair.Status = dto.Status;
        await _db.SaveChangesAsync();
        return Ok(repair);
    }

    // ==================== SPARE PARTS INVENTORY ====================

    [HttpGet("inventory")]
    public async Task<ActionResult<IEnumerable<Part>>> GetInventory([FromQuery] bool lowOnly = false, [FromQuery] string? search = null)
    {
        var query = _db.Parts.AsNoTracking().AsQueryable();

        if (lowOnly)
        {
            query = query.Where(p => p.Stock < p.Reorder);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            query = query.Where(p =>
                p.Name.ToLower().Contains(term) ||
                p.Sku.ToLower().Contains(term) ||
                p.Category.ToLower().Contains(term));
        }

        return Ok(await query.OrderBy(p => p.Id).ToListAsync());
    }

    [HttpPost("inventory")]
    public async Task<ActionResult<Part>> AddPart([FromBody] PartCreateDto dto)
    {
        var sku = dto.Sku.Trim().ToUpperInvariant();
        if (await _db.Parts.AnyAsync(p => p.Sku == sku))
        {
            return Conflict(new { error = "A spare part with this SKU already exists." });
        }

        var existingIds = await _db.Parts.Select(p => p.Id).ToListAsync();
        var part = new Part
        {
            Id = IdGenerator.NextId(existingIds, "PRT-", 3),
            Name = dto.Name.Trim(),
            Category = dto.Category.Trim(),
            Sku = sku,
            Stock = Math.Max(0, dto.Stock),
            Reorder = Math.Max(0, dto.Reorder),
            Price = Math.Max(0, dto.Price),
            Supplier = string.IsNullOrWhiteSpace(dto.Supplier) ? "EV Hub Supplier" : dto.Supplier.Trim(),
        };

        _db.Parts.Add(part);
        await _db.SaveChangesAsync();
        return Ok(part);
    }

    [HttpPatch("inventory/{id}/stock")]
    public async Task<ActionResult<Part>> AdjustPartStock(string id, [FromBody] PartStockAdjustDto dto)
    {
        var part = await _db.Parts.FirstOrDefaultAsync(p => p.Id == id);
        if (part is null) return NotFound(new { error = "Part not found." });

        part.Stock = Math.Max(0, part.Stock + dto.Delta);
        await _db.SaveChangesAsync();
        return Ok(part);
    }

    [HttpPost("inventory/{id}/restock")]
    public async Task<ActionResult<Part>> RestockPart(string id, [FromQuery] int quantity = 10)
    {
        var part = await _db.Parts.FirstOrDefaultAsync(p => p.Id == id);
        if (part is null) return NotFound(new { error = "Part not found." });

        part.Stock += Math.Max(1, quantity);
        await _db.SaveChangesAsync();
        return Ok(part);
    }
}
