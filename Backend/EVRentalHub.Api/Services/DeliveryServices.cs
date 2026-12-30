using System.Text.RegularExpressions;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Middleware;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Repositories;

namespace EVRentalHub.Api.Services;

public class DeliveryAuthService : IDeliveryAuthService
{
    private readonly IDeliveryRiderRepository _riders;
    private readonly JwtService _jwt;

    public DeliveryAuthService(IDeliveryRiderRepository riders, JwtService jwt)
    {
        _riders = riders;
        _jwt = jwt;
    }

    public async Task<DeliveryAuthResponse> RegisterAsync(DeliveryRegisterRequest request)
    {
        var phone = CustomerMappingExtensions.NormalizeIndianPhone(request.Phone);
        if (await _riders.ExistsByEmailOrPhoneAsync(request.Email, phone))
        {
            throw new ConflictException("A driver with this email or phone number already exists.");
        }

        var existingIds = await _riders.GetExistingIdsAsync();
        var riderId = IdGenerator.NextId(existingIds, "R-", 2, 1);

        var rider = new Rider
        {
            Id = riderId,
            Name = request.Name.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Phone = phone,
            PasswordHash = PasswordHelper.HashPassword(request.Password),
            Zone = string.IsNullOrWhiteSpace(request.Zone) ? "Central" : request.Zone.Trim(),
            Vehicle = string.IsNullOrWhiteSpace(request.Vehicle) ? "EV Scooter" : request.Vehicle.Trim(),
            EmploymentType = request.EmploymentType,
            DailyCharge = request.DailyCharge,
            LicenseNumber = request.LicenseNumber?.Trim(),
            Status = "Online",
            IsAvailable = true,
            Rating = 5.0,
            TasksDone = 0,
            DeliveriesToday = 0,
            EarningsToday = 0,
            Joined = DateTime.UtcNow.ToString("yyyy-MM-dd")
        };

        await _riders.AddAsync(rider);

        var session = new SessionDto("delivery", rider.Id, rider.Name, rider.Phone, rider.Email);
        var token = _jwt.GenerateToken(session);

        return new DeliveryAuthResponse
        {
            Token = token,
            Role = "delivery",
            Driver = DeliveryMappings.ToProfileDto(rider)
        };
    }

    public async Task<DeliveryAuthResponse> LoginAsync(DeliveryLoginRequest request)
    {
        var rider = await _riders.GetByEmailOrPhoneAsync(request.EmailOrPhone);
        if (rider == null || string.IsNullOrEmpty(rider.PasswordHash))
        {
            throw new UnauthorizedAccessException("Invalid driver credentials.");
        }

        if (!PasswordHelper.VerifyPassword(request.Password, rider.PasswordHash))
        {
            throw new UnauthorizedAccessException("Invalid driver credentials.");
        }

        if (Regex.IsMatch(rider.Status, "pending|inactive|suspended|disabled|blocked|rejected", RegexOptions.IgnoreCase))
        {
            throw new ForbiddenAccessException($"Your delivery account status is '{rider.Status}'. Contact support.");
        }

        var session = new SessionDto("delivery", rider.Id, rider.Name, rider.Phone, rider.Email);
        var token = _jwt.GenerateToken(session);

        return new DeliveryAuthResponse
        {
            Token = token,
            Role = "delivery",
            Driver = DeliveryMappings.ToProfileDto(rider)
        };
    }
}

public class DeliveryProfileService : IDeliveryProfileService
{
    private readonly IDeliveryRiderRepository _riders;
    private readonly IDeliveryOperationsService _operations;

    public DeliveryProfileService(IDeliveryRiderRepository riders, IDeliveryOperationsService operations)
    {
        _riders = riders;
        _operations = operations;
    }

    public async Task<DeliveryProfileDto> GetProfileAsync(string riderId)
    {
        var rider = await _riders.GetByIdAsync(riderId)
            ?? throw new KeyNotFoundException($"Driver '{riderId}' not found.");

        return DeliveryMappings.ToProfileDto(rider);
    }

    public async Task<DeliveryProfileDto> UpdateProfileAsync(string riderId, DeliveryProfileUpdateRequest request)
    {
        var rider = await _riders.GetByIdAsync(riderId)
            ?? throw new KeyNotFoundException($"Driver '{riderId}' not found.");

        if (!string.IsNullOrWhiteSpace(request.Email))
        {
            var normalizedEmail = request.Email.Trim().ToLowerInvariant();
            if (!string.Equals(rider.Email, normalizedEmail, StringComparison.OrdinalIgnoreCase))
            {
                var existing = await _riders.GetByEmailOrPhoneAsync(normalizedEmail);
                if (existing != null && existing.Id != rider.Id)
                {
                    throw new InvalidOperationException("Email is already in use by another driver.");
                }
                rider.Email = normalizedEmail;
            }
        }

        rider.Name = request.Name.Trim();
        rider.Zone = request.Zone.Trim();
        rider.Vehicle = request.Vehicle.Trim();
        rider.EmploymentType = request.EmploymentType;
        rider.LicenseNumber = request.LicenseNumber?.Trim();

        await _riders.UpdateAsync(rider);
        return DeliveryMappings.ToProfileDto(rider);
    }

    public async Task<DeliveryAvailabilityResponse> UpdateAvailabilityAsync(string riderId, DeliveryAvailabilityRequest request)
    {
        var rider = await _riders.GetByIdAsync(riderId)
            ?? throw new KeyNotFoundException($"Driver '{riderId}' not found.");

        bool available = request.IsAvailable;
        if (!string.IsNullOrWhiteSpace(request.AvailabilityStatus))
        {
            var normalized = request.AvailabilityStatus.Trim().ToLowerInvariant();
            if (normalized is "available" or "online")
            {
                available = true;
            }
            else if (normalized is "unavailable" or "offline")
            {
                available = false;
            }
            else
            {
                throw new ArgumentException("AvailabilityStatus must be 'Available' or 'Unavailable'.");
            }
        }

        rider.IsAvailable = available;
        if (rider.Status != "On task")
        {
            rider.Status = available ? "Online" : "Offline";
        }

        await _riders.UpdateAsync(rider);

        return new DeliveryAvailabilityResponse
        {
            RiderId = rider.Id,
            IsAvailable = rider.IsAvailable,
            AvailabilityStatus = rider.IsAvailable ? "Available" : "Unavailable",
            RiderStatus = rider.Status,
            Message = rider.IsAvailable ? "Driver is now Available." : "Driver is now Unavailable."
        };
    }

    public async Task<DeliveryDashboardDto> GetDashboardAsync(string riderId)
    {
        var profile = await GetProfileAsync(riderId);
        var allTasks = await _operations.GetAssignedRequestsAsync(riderId);

        return new DeliveryDashboardDto
        {
            Profile = profile,
            AssignedCount = allTasks.Count(t => t.Status is "Assigned" or "Pending"),
            ActiveCount = allTasks.Count(t => t.Status is "Accepted" or "Picked Up" or "In Transit" or "In progress"),
            CompletedCount = allTasks.Count(t => t.Status is "Delivered" or "Completed"),
            CancelledCount = allTasks.Count(t => t.Status == "Cancelled"),
            ActiveRequests = allTasks
                .Where(t => t.Status is not ("Delivered" or "Completed" or "Cancelled"))
                .ToList()
        };
    }
}

public class DeliveryOperationsService : IDeliveryOperationsService
{
    private static readonly string[] ValidStatuses =
    {
        "Assigned",
        "Accepted",
        "Picked Up",
        "In Transit",
        "Delivered",
        "Cancelled"
    };

    private static readonly HashSet<string> ActiveStatuses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Accepted",
        "Picked Up",
        "In Transit",
        "In progress"
    };

    private readonly IDeliveryRiderRepository _riders;
    private readonly IDeliveryTaskRepository _tasks;

    public DeliveryOperationsService(IDeliveryRiderRepository riders, IDeliveryTaskRepository tasks)
    {
        _riders = riders;
        _tasks = tasks;
    }

    public async Task<List<DeliveryTaskDto>> GetAssignedRequestsAsync(string riderId, string? status = null)
    {
        await EnsureDriverBookingTasksSyncedAsync(riderId);

        var tasks = await _tasks.GetTasksByRiderIdAsync(riderId);
        if (!string.IsNullOrWhiteSpace(status))
        {
            var filter = status.Trim();
            tasks = tasks.Where(t => string.Equals(t.Status, filter, StringComparison.OrdinalIgnoreCase)).ToList();
        }

        return await MapTasksWithBookingsAsync(tasks);
    }

    public async Task<DeliveryTaskDto> GetTaskDetailsAsync(string riderId, string taskId)
    {
        await EnsureDriverBookingTasksSyncedAsync(riderId);

        var task = await _tasks.GetTaskByIdForRiderAsync(taskId, riderId)
            ?? throw new KeyNotFoundException($"Delivery task '{taskId}' not found for this driver.");

        var mapped = await MapTasksWithBookingsAsync(new List<DeliveryTask> { task });
        return mapped[0];
    }

    public async Task<DeliveryBookingDetailDto> GetBookingDetailsAsync(string riderId, string bookingId)
    {
        var booking = await _tasks.GetBookingByIdForRiderAsync(bookingId, riderId)
            ?? throw new KeyNotFoundException($"Booking '{bookingId}' is not assigned to this driver.");

        var customer = await _tasks.GetCustomerByIdAsync(booking.CustomerId);
        return DeliveryMappings.ToBookingDetailDto(booking, customer?.Phone ?? string.Empty);
    }

    public async Task<DeliveryTaskDto> AcceptRequestAsync(string riderId, string taskId, DeliveryDecisionRequest? request)
    {
        var task = await _tasks.GetTaskByIdForRiderAsync(taskId, riderId)
            ?? throw new KeyNotFoundException($"Delivery task '{taskId}' not found for this driver.");

        if (task.Status is not ("Assigned" or "Pending"))
        {
            throw new ConflictException($"Cannot accept delivery task in '{task.Status}' status.");
        }

        task.Status = "Accepted";
        task.UpdatedAt = DateTime.UtcNow.ToString("O");
        if (!string.IsNullOrWhiteSpace(request?.Notes))
        {
            task.Notes = request.Notes.Trim();
        }

        await _tasks.UpdateTaskAsync(task);

        var rider = await _riders.GetByIdAsync(riderId);
        if (rider != null)
        {
            rider.Status = "On task";
            await _riders.UpdateAsync(rider);
        }

        if (!string.IsNullOrWhiteSpace(task.BookingId))
        {
            var booking = await _tasks.GetBookingByIdForRiderAsync(task.BookingId, riderId);
            if (booking != null && booking.Status == "Pending")
            {
                booking.Status = "Active";
                await _tasks.UpdateBookingAsync(booking);
            }
        }

        await _tasks.SaveChangesAsync();
        return await GetTaskDetailsAsync(riderId, task.Id);
    }

    public async Task<DeliveryTaskDto> RejectRequestAsync(string riderId, string taskId, DeliveryDecisionRequest? request)
    {
        var task = await _tasks.GetTaskByIdForRiderAsync(taskId, riderId)
            ?? throw new KeyNotFoundException($"Delivery task '{taskId}' not found for this driver.");

        if (task.Status is not ("Assigned" or "Pending"))
        {
            throw new ConflictException($"Cannot reject delivery task in '{task.Status}' status.");
        }

        task.Status = "Cancelled";
        task.UpdatedAt = DateTime.UtcNow.ToString("O");
        var reason = string.IsNullOrWhiteSpace(request?.Notes) ? "Rejected by driver." : $"Rejected by driver: {request.Notes.Trim()}";
        task.Notes = reason.Length > 300 ? reason[..300] : reason;

        await _tasks.UpdateTaskAsync(task);
        await _tasks.SaveChangesAsync();

        await RefreshRiderStatusAsync(riderId);
        return await GetTaskDetailsAsync(riderId, task.Id);
    }

    public async Task<DeliveryTaskDto> UpdateDeliveryStatusAsync(string riderId, string taskId, DeliveryStatusUpdateRequest request)
    {
        var normalizedStatus = ValidStatuses.FirstOrDefault(s =>
            string.Equals(s, request.Status.Trim(), StringComparison.OrdinalIgnoreCase));

        if (normalizedStatus == null)
        {
            throw new ArgumentException($"Invalid status '{request.Status}'. Allowed statuses: {string.Join(", ", ValidStatuses)}.");
        }

        var task = await _tasks.GetTaskByIdForRiderAsync(taskId, riderId)
            ?? throw new KeyNotFoundException($"Delivery task '{taskId}' not found for this driver.");

        if (task.Status is "Delivered" or "Completed")
        {
            throw new ConflictException("Completed deliveries cannot be modified.");
        }

        if (task.Status == "Cancelled")
        {
            throw new ConflictException("Cancelled deliveries cannot be reopened or modified.");
        }

        if (task.Status is "Assigned" or "Pending" && normalizedStatus is not ("Accepted" or "Cancelled"))
        {
            throw new ConflictException($"Cannot move task directly from '{task.Status}' to '{normalizedStatus}'. Accept the task first.");
        }

        if (normalizedStatus == "Delivered" && !string.IsNullOrWhiteSpace(task.Otp))
        {
            var suppliedOtp = request.Otp?.Trim() ?? string.Empty;
            if (!Regex.IsMatch(suppliedOtp, @"^\d{4}$"))
            {
                throw new ArgumentException("A 4-digit customer handover OTP is required to complete delivery.");
            }
            if (!string.Equals(suppliedOtp, task.Otp.Trim(), StringComparison.Ordinal))
            {
                throw new ArgumentException("Invalid delivery OTP.");
            }
        }

        var previousStatus = task.Status;
        task.Status = normalizedStatus;
        task.UpdatedAt = DateTime.UtcNow.ToString("O");
        if (!string.IsNullOrWhiteSpace(request.Notes))
        {
            task.Notes = request.Notes.Trim();
        }

        await _tasks.UpdateTaskAsync(task);

        if (!string.IsNullOrWhiteSpace(task.BookingId))
        {
            var booking = await _tasks.GetBookingByIdForRiderAsync(task.BookingId, riderId);
            if (booking != null)
            {
                if (normalizedStatus is "Accepted" or "Picked Up" or "In Transit" && booking.Status == "Pending")
                {
                    booking.Status = "Active";
                    await _tasks.UpdateBookingAsync(booking);
                }
                else if (normalizedStatus == "Delivered" && booking.Status != "Completed")
                {
                    booking.Status = "Completed";
                    await _tasks.UpdateBookingAsync(booking);
                }
            }
        }

        await _tasks.SaveChangesAsync();

        var rider = await _riders.GetByIdAsync(riderId);
        if (rider != null)
        {
            if (normalizedStatus == "Delivered" && previousStatus is not ("Delivered" or "Completed"))
            {
                rider.TasksDone += 1;
                rider.DeliveriesToday += 1;
                rider.EarningsToday += task.Amount;
                await _riders.UpdateAsync(rider);
            }

            await RefreshRiderStatusAsync(riderId);
        }

        return await GetTaskDetailsAsync(riderId, task.Id);
    }

    public async Task<List<DeliveryTaskDto>> GetDeliveryHistoryAsync(string riderId)
    {
        var tasks = await _tasks.GetTasksByRiderIdAsync(riderId);
        var history = tasks
            .Where(t => t.Status is "Delivered" or "Completed" or "Cancelled")
            .ToList();

        return await MapTasksWithBookingsAsync(history);
    }

    private async Task EnsureDriverBookingTasksSyncedAsync(string riderId)
    {
        var driverBookings = await _tasks.GetBookingsByDriverIdAsync(riderId);
        if (driverBookings.Count == 0)
        {
            return;
        }

        var existingTasks = await _tasks.GetTasksByRiderIdAsync(riderId);
        var existingBookingIds = existingTasks
            .Where(t => !string.IsNullOrWhiteSpace(t.BookingId))
            .Select(t => t.BookingId!)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var customerIds = driverBookings.Select(b => b.CustomerId).Distinct().ToList();
        var customers = await _tasks.GetCustomersByIdsAsync(customerIds);
        var customerPhones = customers.ToDictionary(c => c.Id, c => c.Phone);

        var allTaskIds = await _tasks.GetExistingTaskIdsAsync();
        var addedAny = false;

        foreach (var booking in driverBookings)
        {
            if (existingBookingIds.Contains(booking.Id))
            {
                continue;
            }

            var nextTaskId = IdGenerator.NextId(allTaskIds, "T-", 3, 1);
            allTaskIds.Add(nextTaskId);

            var mappedStatus = booking.Status switch
            {
                "Completed" => "Delivered",
                "Cancelled" => "Cancelled",
                "Active" => "Accepted",
                _ => "Assigned"
            };

            var task = new DeliveryTask
            {
                Id = nextTaskId,
                Type = booking.Fulfilment is "Doorstep delivery" or "Home delivery" ? "Delivery" : "Driver Trip",
                Customer = booking.CustomerName,
                Phone = customerPhones.GetValueOrDefault(booking.CustomerId, string.Empty),
                Address = string.IsNullOrWhiteSpace(booking.Address) ? (booking.HubId ?? "Hub Pickup") : booking.Address,
                BikeName = booking.BikeName,
                RiderId = riderId,
                Status = mappedStatus,
                Time = $"{booking.Start} to {booking.End}",
                Amount = booking.DriverCharge > 0 ? booking.DriverCharge : booking.Amount,
                Otp = booking.Otp,
                BookingId = booking.Id,
                Notes = booking.WithDriver ? "Driver booking assigned" : "Home delivery assigned",
                UpdatedAt = booking.CreatedAt
            };

            await _tasks.AddTaskAsync(task);
            addedAny = true;
        }

        if (addedAny)
        {
            await _tasks.SaveChangesAsync();
        }
    }

    private async Task<List<DeliveryTaskDto>> MapTasksWithBookingsAsync(List<DeliveryTask> tasks)
    {
        var bookingIds = tasks
            .Where(t => !string.IsNullOrWhiteSpace(t.BookingId))
            .Select(t => t.BookingId!)
            .Distinct()
            .ToList();

        var bookings = await _tasks.GetBookingsByIdsAsync(bookingIds);
        var bookingMap = bookings.ToDictionary(b => b.Id, b => b);

        var customerIds = bookings.Select(b => b.CustomerId).Distinct().ToList();
        var customers = await _tasks.GetCustomersByIdsAsync(customerIds);
        var customerMap = customers.ToDictionary(c => c.Id, c => c.Phone);

        return tasks.Select(t =>
        {
            DeliveryBookingDetailDto? bookingDto = null;
            if (!string.IsNullOrWhiteSpace(t.BookingId) && bookingMap.TryGetValue(t.BookingId, out var booking))
            {
                var phone = customerMap.GetValueOrDefault(booking.CustomerId, t.Phone);
                bookingDto = DeliveryMappings.ToBookingDetailDto(booking, phone);
            }

            return DeliveryMappings.ToTaskDto(t, bookingDto);
        }).ToList();
    }

    private async Task RefreshRiderStatusAsync(string riderId)
    {
        var rider = await _riders.GetByIdAsync(riderId);
        if (rider == null)
        {
            return;
        }

        var tasks = await _tasks.GetTasksByRiderIdAsync(riderId);
        var hasActive = tasks.Any(t => ActiveStatuses.Contains(t.Status));

        rider.Status = hasActive ? "On task" : (rider.IsAvailable ? "Online" : "Offline");
        await _riders.UpdateAsync(rider);
    }
}

internal static class DeliveryMappings
{
    public static DeliveryProfileDto ToProfileDto(Rider rider) => new()
    {
        Id = rider.Id,
        Name = rider.Name,
        Email = rider.Email,
        Phone = rider.Phone,
        Zone = rider.Zone,
        Vehicle = rider.Vehicle,
        EmploymentType = rider.EmploymentType,
        DailyCharge = rider.DailyCharge,
        LicenseNumber = rider.LicenseNumber,
        Status = rider.Status,
        IsAvailable = rider.IsAvailable,
        Rating = rider.Rating,
        TasksDone = rider.TasksDone,
        DeliveriesToday = rider.DeliveriesToday,
        EarningsToday = rider.EarningsToday,
        Joined = rider.Joined
    };

    public static DeliveryBookingDetailDto ToBookingDetailDto(Booking b, string customerPhone) => new()
    {
        BookingId = b.Id,
        CustomerId = b.CustomerId,
        CustomerName = b.CustomerName,
        CustomerPhone = customerPhone,
        BikeId = b.BikeId,
        BikeName = b.BikeName,
        BikeImage = b.BikeImage,
        Start = b.Start,
        End = b.End,
        Plan = b.Plan,
        Fulfilment = b.Fulfilment,
        Address = b.Address,
        HubId = b.HubId,
        BookingStatus = b.Status,
        PaymentStatus = b.PaymentStatus,
        Amount = b.Amount,
        Deposit = b.Deposit,
        WithDriver = b.WithDriver,
        DriverCharge = b.DriverCharge,
        Otp = b.Otp
    };

    public static DeliveryTaskDto ToTaskDto(DeliveryTask t, DeliveryBookingDetailDto? booking) => new()
    {
        TaskId = t.Id,
        Type = t.Type,
        BookingId = t.BookingId,
        Customer = t.Customer,
        Phone = t.Phone,
        Address = t.Address,
        BikeName = t.BikeName,
        RiderId = t.RiderId,
        Status = t.Status,
        Time = t.Time,
        Amount = t.Amount,
        Otp = t.Otp,
        Notes = t.Notes,
        UpdatedAt = t.UpdatedAt,
        Booking = booking
    };
}
