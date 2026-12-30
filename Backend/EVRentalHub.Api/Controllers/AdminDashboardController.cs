using System.Security.Claims;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "admin")]
public class AdminDashboardController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminDashboardController(AppDbContext db)
    {
        _db = db;
    }

    [HttpGet("bootstrap")]
    public async Task<ActionResult<BootstrapResponse>> GetBootstrap()
    {
        var bikes = await _db.Bikes.AsNoTracking().OrderBy(b => b.Id).ToListAsync();
        var hubs = await _db.Hubs.AsNoTracking().OrderBy(h => h.Id).ToListAsync();
        var customers = await _db.Customers.AsNoTracking().Include(c => c.Documents).OrderBy(c => c.Id).ToListAsync();
        var riders = await _db.Riders.AsNoTracking().OrderBy(r => r.Id).ToListAsync();
        var rawBookings = await _db.Bookings.AsNoTracking().OrderByDescending(b => b.Id).ToListAsync();
        var payments = await _db.Payments.AsNoTracking().OrderByDescending(p => p.Id).ToListAsync();
        var tasks = await _db.Tasks.AsNoTracking().OrderByDescending(t => t.Id).ToListAsync();
        var repairs = await _db.Repairs.AsNoTracking().OrderByDescending(r => r.Id).ToListAsync();
        var complaints = await _db.Complaints.AsNoTracking().OrderByDescending(c => c.Id).ToListAsync();
        var inspections = await _db.Inspections.AsNoTracking().OrderByDescending(i => i.Id).ToListAsync();
        var parts = await _db.Parts.AsNoTracking().OrderBy(p => p.Id).ToListAsync();
        var requests = await _db.Requests.AsNoTracking().OrderByDescending(r => r.Id).ToListAsync();
        var notifications = await _db.Notifications.AsNoTracking().OrderByDescending(n => n.CreatedUtc).ToListAsync();
        var adminId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!string.IsNullOrWhiteSpace(adminId))
        {
            var readIds = (await _db.NoticeReadReceipts.AsNoTracking()
                .Where(r => r.UserId == adminId)
                .Select(r => r.NoticeId)
                .ToListAsync()).ToHashSet(StringComparer.OrdinalIgnoreCase);
            foreach (var n in notifications)
            {
                if ((n.Audience == "admin" || n.Audience == "all") && readIds.Contains(n.Id))
                {
                    n.Read = true;
                }
            }
        }

        var customerPhones = customers.ToDictionary(c => c.Id, c => c.Phone);
        var paymentMethods = payments.GroupBy(p => p.BookingId).ToDictionary(g => g.Key, g => g.First().Method);
        var driverTypes = riders.ToDictionary(r => r.Id, r => r.EmploymentType);
        var bookings = rawBookings
            .Select(b => AdminBookingMapper.ToAdminDto(b, customerPhones, paymentMethods, driverTypes))
            .ToList();

        var attendance = await _db.Attendance.AsNoTracking().OrderBy(a => a.Id).ToListAsync();
        var reports = await _db.Reports.AsNoTracking().OrderBy(r => r.Id).ToListAsync();
        var offers = await _db.Offers.AsNoTracking().OrderBy(o => o.Id).ToListAsync();
        var plans = await _db.MembershipPlans.AsNoTracking().OrderBy(m => m.Id).ToListAsync();
        var admins = await _db.Admins.AsNoTracking()
            .OrderBy(a => a.Id)
            .Select(a => new AdminUserDto(a.Id, a.Name, a.Phone, a.Email, a.Role))
            .ToListAsync();
        var settings = await _db.Settings.AsNoTracking().FirstOrDefaultAsync() ?? new PlatformSettings();

        return Ok(new BootstrapResponse(
            Version: 3,
            Bikes: bikes,
            Hubs: hubs,
            Customers: customers,
            Riders: riders,
            Bookings: bookings,
            Payments: payments,
            Tasks: tasks,
            Repairs: repairs,
            Complaints: complaints,
            Inspections: inspections,
            Parts: parts,
            Requests: requests,
            Notifications: notifications,
            Attendance: attendance,
            Reports: reports,
            Offers: offers,
            MembershipPlans: plans,
            Admins: admins,
            Settings: settings
        ));
    }

    [HttpGet("dashboard/overview")]
    public async Task<IActionResult> GetOverview()
    {
        var bikes = await _db.Bikes.AsNoTracking().ToListAsync();
        var hubs = await _db.Hubs.AsNoTracking().ToListAsync();
        var customers = await _db.Customers.AsNoTracking().ToListAsync();
        var payments = await _db.Payments.AsNoTracking().ToListAsync();
        var bookings = await _db.Bookings.AsNoTracking().OrderByDescending(b => b.Id).ToListAsync();
        var complaints = await _db.Complaints.AsNoTracking().ToListAsync();
        var repairs = await _db.Repairs.AsNoTracking().ToListAsync();
        var parts = await _db.Parts.AsNoTracking().ToListAsync();
        var requests = await _db.Requests.AsNoTracking().ToListAsync();
        var inspections = await _db.Inspections.AsNoTracking().ToListAsync();
        var riders = await _db.Riders.AsNoTracking().ToListAsync();

        var totalFleet = bikes.Count;
        var available = bikes.Count(b => b.Status == "Available");
        var rented = bikes.Count(b => b.Status == "Rented");
        var reserved = bikes.Count(b => b.Status == "Reserved");
        var maintenance = bikes.Count(b => b.Status == "Maintenance");

        var utilisationPct = totalFleet == 0 ? 0 : (int)Math.Round(((rented + reserved) / (double)totalFleet) * 100);

        var customerPhones = customers.ToDictionary(c => c.Id, c => c.Phone);
        var paymentMethods = payments.OrderByDescending(p => p.Date).ThenByDescending(p => p.Id)
            .GroupBy(p => p.BookingId).ToDictionary(g => g.Key, g => g.First().Method);
        var driverTypes = riders.ToDictionary(r => r.Id, r => r.EmploymentType);
        var recentBookings = bookings.Take(5)
            .Select(b => AdminBookingMapper.ToAdminDto(b, customerPhones, paymentMethods, driverTypes))
            .ToList();

        return Ok(new
        {
            kpis = new
            {
                totalFleet,
                availableBikes = available,
                rentedNow = rented,
                reservedBikes = reserved,
                maintenanceBikes = maintenance,
                utilisationPct,
                monthlyRevenue = payments.Where(p => p.Status == "Paid").Sum(p => p.Amount),
                outstandingAmount = payments.Where(p => p.Status == "Pending").Sum(p => p.Amount),
                activeBookings = bookings.Count(b => b.Status is "Active" or "Upcoming"),
                totalBookings = bookings.Count,
                totalCustomers = customers.Count,
                pendingKyc = customers.Count(c => c.KycStatus == "Pending"),
                openComplaints = complaints.Count(c => c.Status != "Resolved"),
                pendingRequests = requests.Count(r => r.Status == "Pending"),
                pendingRepairs = repairs.Count(r => r.Status != "Resolved"),
                lowStockParts = parts.Count(p => p.Stock < p.Reorder),
                pendingInspections = inspections.Count(i => i.Status != "Passed"),
                onlineRiders = riders.Count(r => r.Status != "Offline")
            },
            recentBookings,
            hubStockHealth = hubs.Select(h => new
            {
                h.Id,
                h.Name,
                h.Area,
                h.SwapAvailable,
                h.BatteryStock,
                Percent = h.BatteryStock == 0 ? 0 : (int)Math.Round((h.SwapAvailable / (double)h.BatteryStock) * 100)
            })
        });
    }

    [HttpGet("analytics")]
    public async Task<IActionResult> GetAnalytics([FromQuery] string range = "6m")
    {
        var bikes = await _db.Bikes.AsNoTracking().ToListAsync();
        var bookings = await _db.Bookings.AsNoTracking().ToListAsync();
        var customers = await _db.Customers.AsNoTracking().ToListAsync();
        var payments = await _db.Payments.AsNoTracking().ToListAsync();
        var complaints = await _db.Complaints.AsNoTracking().ToListAsync();
        var riders = await _db.Riders.AsNoTracking().ToListAsync();
        var parts = await _db.Parts.AsNoTracking().ToListAsync();

        var paidRevenue = payments.Where(p => p.Status == "Paid").Sum(p => p.Amount);
        var avgRental = payments.Count == 0 ? 0 : Math.Round(paidRevenue / payments.Count, 2);

        return Ok(new
        {
            range,
            grossRevenue = paidRevenue,
            averageRentalValue = avgRental,
            fleetCount = bikes.Count,
            availableFleet = bikes.Count(b => b.Status == "Available"),
            bookingCompletionRate = bookings.Count == 0 ? 0 : (int)Math.Round(bookings.Count(b => b.Status == "Completed") * 100.0 / bookings.Count),
            kycCoverageRate = customers.Count == 0 ? 0 : (int)Math.Round(customers.Count(c => c.KycStatus == "Verified") * 100.0 / customers.Count),
            complaintResolutionRate = complaints.Count == 0 ? 0 : (int)Math.Round(complaints.Count(c => c.Status == "Resolved") * 100.0 / complaints.Count),
            lowStockCount = parts.Count(p => p.Stock < p.Reorder),
            riderOnlineRate = riders.Count == 0 ? 0 : (int)Math.Round(riders.Count(r => r.Status != "Offline") * 100.0 / riders.Count),
            fleetBreakdown = new[]
            {
                new { name = "Available", value = bikes.Count(b => b.Status == "Available") },
                new { name = "Rented", value = bikes.Count(b => b.Status == "Rented") },
                new { name = "Reserved", value = bikes.Count(b => b.Status == "Reserved") },
                new { name = "Maintenance", value = bikes.Count(b => b.Status == "Maintenance") }
            },
            batteryDistribution = new[]
            {
                new { range = "90–100%", bikes = bikes.Count(b => b.Battery >= 90) },
                new { range = "80–89%", bikes = bikes.Count(b => b.Battery >= 80 && b.Battery < 90) },
                new { range = "70–79%", bikes = bikes.Count(b => b.Battery >= 70 && b.Battery < 80) },
                new { range = "60–69%", bikes = bikes.Count(b => b.Battery >= 60 && b.Battery < 70) },
                new { range = "Below 60%", bikes = bikes.Count(b => b.Battery < 60) }
            },
            complaintMix = complaints
                .GroupBy(c => c.Category)
                .Select(g => new { name = g.Key, value = g.Count() })
        });
    }

    [HttpGet("fleet-map")]
    public async Task<IActionResult> GetFleetMap([FromQuery] string type = "all", [FromQuery] string area = "All")
    {
        var markers = new List<object>();

        if (type is "all" or "hubs")
        {
            var hubs = await _db.Hubs.AsNoTracking().ToListAsync();
            foreach (var h in hubs)
            {
                markers.Add(new { id = h.Id, lat = h.Lat, lng = h.Lng, title = h.Name, subtitle = $"{h.Area} · {h.SwapAvailable} swap packs", type = "hub", href = "/admin/hubs" });
            }
        }

        if (type is "all" or "bikes")
        {
            var bikes = await _db.Bikes.AsNoTracking()
                .Where(b => (area == "All" || b.Area == area) && b.Status != "Maintenance")
                .ToListAsync();
            foreach (var b in bikes)
            {
                var digit = char.IsDigit(b.Id[^1]) ? int.Parse(b.Id[^1].ToString()) : 1;
                markers.Add(new
                {
                    id = b.Id,
                    lat = b.Lat + digit * 0.0006,
                    lng = b.Lng - digit * 0.0005,
                    title = b.Name,
                    subtitle = $"{b.Status} · {b.areaOrEmpty()} · {b.Battery}%",
                    type = b.Status == "Available" ? "available" : "rented",
                    href = $"/bikes/{b.Id}"
                });
            }
        }

        if (type is "all" or "riders")
        {
            var riders = await _db.Riders.AsNoTracking().ToListAsync();
            for (var i = 0; i < riders.Count; i++)
            {
                var r = riders[i];
                markers.Add(new { id = r.Id, lat = 17.44 + i * 0.006, lng = 78.38 + i * 0.009, title = r.Name, subtitle = $"{r.Status} · {r.Zone}", type = "rider" });
            }
        }

        if (type is "all" or "attention")
        {
            var attentionBikes = await _db.Bikes.AsNoTracking()
                .Where(b => b.Battery < 70 || b.Status == "Maintenance")
                .ToListAsync();
            foreach (var b in attentionBikes)
            {
                markers.Add(new { id = $"att-{b.Id}", lat = b.Lat - 0.002, lng = b.Lng + 0.002, title = b.Name, subtitle = $"Attention · {b.Battery}% battery · {b.Status}", type = "maintenance" });
            }
        }

        return Ok(markers);
    }

    [HttpGet("export")]
    public async Task<IActionResult> ExportAll()
    {
        var snapshot = await GetBootstrap();
        return snapshot.Result is OkObjectResult ok ? Ok(ok.Value) : snapshot.Result!;
    }
}

internal static class BikeExtensions
{
    public static string areaOrEmpty(this Bike bike) => bike.Area ?? string.Empty;
}
