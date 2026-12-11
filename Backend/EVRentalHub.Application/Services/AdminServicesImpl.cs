using EVRentalHub.API.Models;
using EVRentalHub.API.Repositories;

namespace EVRentalHub.API.Services;

public class DashboardService(
    IBikeRepository bikeRepository,
    IDriverRepository driverRepository,
    ICustomerRepository customerRepository,
    IBookingRepository bookingRepository) : IDashboardService
{
    public async Task<AdminDashboardDto> GetOverviewAsync()
    {
        var bikes = await bikeRepository.GetAllAsync();
        var drivers = await driverRepository.GetAllAsync();
        var customers = await customerRepository.GetAllAsync();
        var bookings = await bookingRepository.GetAllAsync();

        return new AdminDashboardDto(
            TotalBikes: bikes.Count,
            AvailableBikes: bikes.Count(b => b.Status == "Available"),
            RentedBikes: bikes.Count(b => b.Status == "Rented"),
            ReservedBikes: bikes.Count(b => b.Status == "Reserved"),
            MaintenanceBikes: bikes.Count(b => b.Status == "Maintenance"),
            TotalDrivers: drivers.Count,
            AvailableDrivers: drivers.Count(d => d.IsAvailable && d.Status != "Offline"),
            FullTimeDrivers: drivers.Count(d => d.EmploymentType == "Full-time"),
            PartTimeDrivers: drivers.Count(d => d.EmploymentType == "Part-time"),
            TotalCustomers: customers.Count,
            ActiveCustomers: customers.Count(c => c.Status == "Active"),
            TotalBookings: bookings.Count,
            PendingApprovalBookings: bookings.Count(b => b.ApprovalStatus == "Pending"),
            ActiveBookings: bookings.Count(b => b.Status == "Active"));
    }
}

public class BikeService(IBikeRepository bikeRepository, IBookingRepository bookingRepository) : IBikeService
{
    public Task<List<Bike>> GetAllAsync(string? status = null, string? category = null, string? search = null) =>
        bikeRepository.GetAllAsync(status, category, search);

    public async Task<Bike> GetByIdAsync(string id) =>
        await bikeRepository.GetByIdAsync(id) ?? throw new KeyNotFoundException($"Bike '{id}' was not found.");

    public async Task<Bike> CreateAsync(CreateBikeRequest request)
    {
        if (!DomainConstants.BikeCategories.Contains(request.Category))
            throw new ArgumentException($"Invalid category. Allowed: {string.Join(", ", DomainConstants.BikeCategories)}");

        var status = string.IsNullOrWhiteSpace(request.Status) ? "Available" : request.Status;
        if (!DomainConstants.BikeStatuses.Contains(status))
            throw new ArgumentException($"Invalid status. Allowed: {string.Join(", ", DomainConstants.BikeStatuses)}");

        if (await bikeRepository.ExistsByRegNoAsync(request.RegNo))
            throw new InvalidOperationException($"A bike with registration number '{request.RegNo}' already exists.");

        var nextIndex = await bikeRepository.CountAsync() + 1;
        var id = $"EV-{nextIndex:D3}";
        while (await bikeRepository.GetByIdAsync(id) is not null)
        {
            nextIndex++;
            id = $"EV-{nextIndex:D3}";
        }

        var bike = new Bike
        {
            Id = id,
            Name = request.Name.Trim(),
            Brand = request.Brand.Trim(),
            Model = string.IsNullOrWhiteSpace(request.Model) ? request.Name.Trim() : request.Model.Trim(),
            Category = request.Category,
            RegNo = request.RegNo.Trim().ToUpperInvariant(),
            Battery = request.Battery,
            Range = request.Range,
            Health = request.Health,
            Hourly = (int)Math.Round(request.Daily / 5.0, MidpointRounding.AwayFromZero),
            Daily = request.Daily,
            Weekly = request.Daily * 6,
            Monthly = request.Daily * 22,
            Deposit = request.Deposit,
            Area = string.IsNullOrWhiteSpace(request.Area) ? "Madhapur" : request.Area.Trim(),
            HubId = string.IsNullOrWhiteSpace(request.HubId) ? "HUB-01" : request.HubId.Trim(),
            Status = status,
            ChargingTime = string.IsNullOrWhiteSpace(request.ChargingTime) ? "3.5 hrs" : request.ChargingTime.Trim(),
            TopSpeed = request.TopSpeed,
            Load = string.IsNullOrWhiteSpace(request.Load) ? (request.Category == "Cargo" ? "80 kg cargo" : "150 kg") : request.Load.Trim(),
            Image = string.IsNullOrWhiteSpace(request.Image) ? "/images/bike-amber.jpg" : request.Image.Trim(),
            Color = string.IsNullOrWhiteSpace(request.Color) ? "White" : request.Color.Trim(),
            Year = request.Year,
            Features = request.Features ?? ["Removable battery", "GPS enabled"],
            Lat = request.Lat,
            Lng = request.Lng
        };

        return await bikeRepository.AddAsync(bike);
    }

    public async Task<Bike> UpdateAsync(string id, UpdateBikeRequest request)
    {
        var bike = await bikeRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Bike '{id}' was not found.");

        if (!DomainConstants.BikeCategories.Contains(request.Category))
            throw new ArgumentException($"Invalid category. Allowed: {string.Join(", ", DomainConstants.BikeCategories)}");

        if (!DomainConstants.BikeStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid status. Allowed: {string.Join(", ", DomainConstants.BikeStatuses)}");

        if (await bikeRepository.ExistsByRegNoAsync(request.RegNo, excludeId: id))
            throw new InvalidOperationException($"Another bike already uses registration number '{request.RegNo}'.");

        bike.Name = request.Name.Trim();
        bike.Brand = request.Brand.Trim();
        bike.Model = string.IsNullOrWhiteSpace(request.Model) ? request.Name.Trim() : request.Model.Trim();
        bike.Category = request.Category;
        bike.RegNo = request.RegNo.Trim().ToUpperInvariant();
        bike.Battery = request.Battery;
        bike.Range = request.Range;
        bike.Health = request.Health;
        bike.Daily = request.Daily;
        bike.Hourly = (int)Math.Round(request.Daily / 5.0, MidpointRounding.AwayFromZero);
        bike.Weekly = request.Daily * 6;
        bike.Monthly = request.Daily * 22;
        bike.Deposit = request.Deposit;
        bike.Area = request.Area.Trim();
        bike.HubId = request.HubId.Trim();
        bike.Status = request.Status;
        bike.ChargingTime = request.ChargingTime.Trim();
        bike.TopSpeed = request.TopSpeed;
        bike.Load = request.Load.Trim();
        bike.Image = request.Image.Trim();
        bike.Color = request.Color.Trim();
        bike.Year = request.Year;
        bike.Features = request.Features ?? bike.Features;
        bike.Lat = request.Lat;
        bike.Lng = request.Lng;

        await bikeRepository.UpdateAsync(bike);
        return bike;
    }

    public async Task DeleteAsync(string id)
    {
        var bike = await bikeRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Bike '{id}' was not found.");

        if (bike.Status == "Rented" || await bookingRepository.HasActiveBookingForBikeAsync(id))
            throw new InvalidOperationException("An actively rented or booked bike cannot be deleted.");

        await bikeRepository.DeleteAsync(bike);
    }

    public async Task<Bike> UpdateStatusAsync(string id, string status)
    {
        if (!DomainConstants.BikeStatuses.Contains(status))
            throw new ArgumentException($"Invalid status. Allowed: {string.Join(", ", DomainConstants.BikeStatuses)}");

        var bike = await bikeRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Bike '{id}' was not found.");

        bike.Status = status;
        await bikeRepository.UpdateAsync(bike);
        return bike;
    }
}

public class DriverService(
    IDriverRepository driverRepository,
    IDriverAssignmentRepository assignmentRepository) : IDriverService
{
    public Task<List<Rider>> GetAllAsync(string? employmentType = null, bool? isAvailable = null, string? status = null, string? search = null) =>
        driverRepository.GetAllAsync(employmentType, isAvailable, status, search);

    public async Task<Rider> GetByIdAsync(string id) =>
        await driverRepository.GetByIdAsync(id) ?? throw new KeyNotFoundException($"Driver '{id}' was not found.");

    public async Task<Rider> CreateAsync(CreateDriverRequest request)
    {
        if (!DomainConstants.EmploymentTypes.Contains(request.EmploymentType))
            throw new ArgumentException($"Invalid employment type. Allowed: {string.Join(", ", DomainConstants.EmploymentTypes)}");

        if (!DomainConstants.RiderStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid driver status. Allowed: {string.Join(", ", DomainConstants.RiderStatuses)}");

        if (await driverRepository.ExistsByPhoneAsync(request.Phone))
            throw new InvalidOperationException($"A driver with phone '{request.Phone}' already exists.");

        var nextIndex = await driverRepository.CountAsync() + 1;
        var id = $"D-{nextIndex:D2}";
        while (await driverRepository.GetByIdAsync(id) is not null)
        {
            nextIndex++;
            id = $"D-{nextIndex:D2}";
        }

        var driver = new Rider
        {
            Id = id,
            Name = request.Name.Trim(),
            Phone = request.Phone.Trim(),
            Zone = request.Zone.Trim(),
            EmploymentType = request.EmploymentType,
            Vehicle = string.IsNullOrWhiteSpace(request.Vehicle) ? "EV Fleet Scooter" : request.Vehicle.Trim(),
            LicenseNumber = string.IsNullOrWhiteSpace(request.LicenseNumber) ? $"DL-TG-{nextIndex:D4}" : request.LicenseNumber.Trim(),
            IsAvailable = request.IsAvailable,
            Status = request.IsAvailable ? request.Status : "Offline",
            Rating = 4.5,
            Joined = DateOnly.FromDateTime(DateTime.UtcNow.Date).ToString("yyyy-MM-dd")
        };

        return await driverRepository.AddAsync(driver);
    }

    public async Task<Rider> UpdateAsync(string id, UpdateDriverRequest request)
    {
        var driver = await driverRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Driver '{id}' was not found.");

        if (!DomainConstants.EmploymentTypes.Contains(request.EmploymentType))
            throw new ArgumentException($"Invalid employment type. Allowed: {string.Join(", ", DomainConstants.EmploymentTypes)}");

        if (!DomainConstants.RiderStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid driver status. Allowed: {string.Join(", ", DomainConstants.RiderStatuses)}");

        if (await driverRepository.ExistsByPhoneAsync(request.Phone, excludeId: id))
            throw new InvalidOperationException($"Another driver already uses phone '{request.Phone}'.");

        driver.Name = request.Name.Trim();
        driver.Phone = request.Phone.Trim();
        driver.Zone = request.Zone.Trim();
        driver.EmploymentType = request.EmploymentType;
        driver.Vehicle = request.Vehicle.Trim();
        driver.LicenseNumber = request.LicenseNumber.Trim();
        driver.IsAvailable = request.IsAvailable;
        driver.Status = request.Status;

        await driverRepository.UpdateAsync(driver);
        return driver;
    }

    public async Task DeleteAsync(string id)
    {
        var driver = await driverRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Driver '{id}' was not found.");

        if (await assignmentRepository.CountActiveTasksByDriverAsync(id) > 0)
            throw new InvalidOperationException("Cannot delete a driver with active or pending assignments.");

        await driverRepository.DeleteAsync(driver);
    }

    public async Task<Rider> UpdateEmploymentTypeAsync(string id, string employmentType)
    {
        if (!DomainConstants.EmploymentTypes.Contains(employmentType))
            throw new ArgumentException($"Invalid employment type. Allowed: {string.Join(", ", DomainConstants.EmploymentTypes)}");

        var driver = await driverRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Driver '{id}' was not found.");

        driver.EmploymentType = employmentType;
        await driverRepository.UpdateAsync(driver);
        return driver;
    }

    public async Task<Rider> UpdateAvailabilityAsync(string id, UpdateDriverAvailabilityRequest request)
    {
        var driver = await driverRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Driver '{id}' was not found.");

        driver.IsAvailable = request.IsAvailable;
        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            if (!DomainConstants.RiderStatuses.Contains(request.Status))
                throw new ArgumentException($"Invalid driver status. Allowed: {string.Join(", ", DomainConstants.RiderStatuses)}");
            driver.Status = request.Status;
        }
        else
        {
            driver.Status = request.IsAvailable ? "Online" : "Offline";
        }

        await driverRepository.UpdateAsync(driver);
        return driver;
    }
}

public class CustomerService(ICustomerRepository customerRepository) : ICustomerService
{
    public Task<List<Customer>> GetAllAsync(string? status = null, string? kycStatus = null, string? search = null) =>
        customerRepository.GetAllAsync(status, kycStatus, search);

    public async Task<Customer> GetByIdAsync(string id) =>
        await customerRepository.GetByIdAsync(id) ?? throw new KeyNotFoundException($"Customer '{id}' was not found.");

    public async Task<Customer> UpdateAsync(string id, UpdateCustomerRequest request)
    {
        var customer = await customerRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Customer '{id}' was not found.");

        if (!DomainConstants.CustomerStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid customer status. Allowed: {string.Join(", ", DomainConstants.CustomerStatuses)}");

        if (await customerRepository.ExistsByPhoneAsync(request.Phone, excludeId: id))
            throw new InvalidOperationException($"Another customer already uses phone '{request.Phone}'.");

        customer.Name = request.Name.Trim();
        customer.Phone = request.Phone.Trim();
        customer.Email = request.Email.Trim();
        customer.Area = request.Area.Trim();
        customer.Status = request.Status;
        if (!string.IsNullOrWhiteSpace(request.KycStatus)) customer.KycStatus = request.KycStatus.Trim();
        if (!string.IsNullOrWhiteSpace(request.Membership)) customer.Membership = request.Membership.Trim();

        await customerRepository.UpdateAsync(customer);
        return customer;
    }

    public async Task<Customer> UpdateStatusAsync(string id, string status)
    {
        if (!DomainConstants.CustomerStatuses.Contains(status))
            throw new ArgumentException($"Invalid customer status. Allowed: {string.Join(", ", DomainConstants.CustomerStatuses)}");

        var customer = await customerRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Customer '{id}' was not found.");

        customer.Status = status;
        await customerRepository.UpdateAsync(customer);
        return customer;
    }
}

public class BookingService(
    IBookingRepository bookingRepository,
    IBikeRepository bikeRepository,
    IDriverAssignmentRepository assignmentRepository) : IBookingService
{
    public Task<List<Booking>> GetAllAsync(string? status = null, string? approvalStatus = null, string? search = null) =>
        bookingRepository.GetAllAsync(status, approvalStatus, search);

    public async Task<Booking> GetByIdAsync(string id) =>
        await bookingRepository.GetByIdAsync(id) ?? throw new KeyNotFoundException($"Booking '{id}' was not found.");

    public async Task<Booking> DecideAsync(string id, BookingDecisionRequest request)
    {
        var booking = await bookingRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Booking '{id}' was not found.");

        if (booking.Status == "Cancelled" || booking.Status == "Completed")
            throw new InvalidOperationException($"Cannot approve or reject a booking that is already '{booking.Status}'.");

        var bike = await bikeRepository.GetByIdAsync(booking.BikeId);

        if (request.Approve)
        {
            booking.ApprovalStatus = "Approved";
            booking.RejectionReason = null;
            if (bike is not null && bike.Status == "Available")
            {
                bike.Status = booking.Status == "Active" ? "Rented" : "Reserved";
                await bikeRepository.UpdateAsync(bike);
            }
        }
        else
        {
            booking.ApprovalStatus = "Rejected";
            booking.Status = "Cancelled";
            booking.PaymentStatus = booking.PaymentStatus == "Paid" ? "Refunded" : booking.PaymentStatus;
            booking.RejectionReason = string.IsNullOrWhiteSpace(request.Reason) ? "Rejected by administrator." : request.Reason.Trim();
            if (bike is not null)
            {
                bike.Status = "Available";
                await bikeRepository.UpdateAsync(bike);
            }
        }

        await bookingRepository.UpdateAsync(booking);
        return booking;
    }

    public async Task<Booking> CancelAsync(string id, CancelBookingRequest? request = null)
    {
        var booking = await bookingRepository.GetByIdAsync(id)
            ?? throw new KeyNotFoundException($"Booking '{id}' was not found.");

        if (booking.Status == "Completed")
            throw new InvalidOperationException("Completed bookings cannot be cancelled.");

        booking.Status = "Cancelled";
        if (booking.PaymentStatus == "Paid") booking.PaymentStatus = "Refunded";
        if (!string.IsNullOrWhiteSpace(request?.Reason)) booking.RejectionReason = request.Reason.Trim();
        booking.AssignmentStatus = "Cancelled";

        var bike = await bikeRepository.GetByIdAsync(booking.BikeId);
        if (bike is not null)
        {
            bike.Status = "Available";
            await bikeRepository.UpdateAsync(bike);
        }

        var relatedTasks = await assignmentRepository.GetAllAsync(bookingId: id);
        foreach (var task in relatedTasks.Where(t => t.Status != "Completed" && t.Status != "Cancelled"))
        {
            task.Status = "Cancelled";
            await assignmentRepository.UpdateAsync(task);
        }

        await bookingRepository.UpdateAsync(booking);
        return booking;
    }

    public Task<List<Booking>> GetHistoryAsync(string? customerId = null, string? bikeId = null) =>
        bookingRepository.GetHistoryAsync(customerId, bikeId);
}

public class DriverAssignmentService(
    IDriverAssignmentRepository assignmentRepository,
    IBookingRepository bookingRepository,
    IDriverRepository driverRepository,
    ICustomerRepository customerRepository) : IDriverAssignmentService
{
    public Task<List<DeliveryTask>> GetAllAsync(string? driverId = null, string? bookingId = null, string? status = null) =>
        assignmentRepository.GetAllAsync(driverId, bookingId, status);

    public async Task<DriverAvailabilityResponse> CheckDriverAvailabilityAsync(string driverId)
    {
        var driver = await driverRepository.GetByIdAsync(driverId)
            ?? throw new KeyNotFoundException($"Driver '{driverId}' was not found.");

        var activeTasks = await assignmentRepository.CountActiveTasksByDriverAsync(driverId);
        var canBeAssigned = driver.IsAvailable && driver.Status != "Offline";

        return new DriverAvailabilityResponse(
            driver.Id,
            driver.Name,
            driver.EmploymentType,
            driver.Status,
            driver.IsAvailable,
            activeTasks,
            canBeAssigned);
    }

    public async Task<DeliveryTask> AssignDriverAsync(AssignDriverRequest request)
    {
        if (!DomainConstants.TaskTypes.Contains(request.TaskType))
            throw new ArgumentException($"Invalid task type. Allowed: {string.Join(", ", DomainConstants.TaskTypes)}");

        var booking = await bookingRepository.GetByIdAsync(request.BookingId)
            ?? throw new KeyNotFoundException($"Booking '{request.BookingId}' was not found.");

        if (booking.Status == "Cancelled" || booking.Status == "Completed" || booking.ApprovalStatus == "Rejected")
            throw new InvalidOperationException($"Cannot assign a driver to booking '{booking.Id}' in state '{booking.Status}/{booking.ApprovalStatus}'.");

        var driver = await driverRepository.GetByIdAsync(request.DriverId)
            ?? throw new KeyNotFoundException($"Driver '{request.DriverId}' was not found.");

        if (!driver.IsAvailable || driver.Status == "Offline")
            throw new InvalidOperationException($"Driver '{driver.Name}' ({driver.Id}) is currently unavailable.");

        var customer = await customerRepository.GetByIdAsync(booking.CustomerId);

        var nextIdx = await assignmentRepository.CountAsync() + 301;
        var taskId = $"TSK-{nextIdx}";
        while (await assignmentRepository.GetByIdAsync(taskId) is not null)
        {
            nextIdx++;
            taskId = $"TSK-{nextIdx}";
        }

        var task = new DeliveryTask
        {
            Id = taskId,
            BookingId = booking.Id,
            Type = request.TaskType,
            Customer = booking.CustomerName,
            Phone = customer?.Phone ?? "9849000000",
            Address = booking.Address,
            BikeName = booking.BikeName,
            RiderId = driver.Id,
            Status = "Pending",
            Time = $"{booking.Start} · 09:00 AM",
            Amount = booking.Fulfilment == "Doorstep delivery" ? 149 : 99,
            Otp = booking.Otp,
            Notes = string.IsNullOrWhiteSpace(request.Notes) ? "Assigned by Admin." : request.Notes.Trim()
        };

        await assignmentRepository.AddAsync(task);

        booking.AssignedDriverId = driver.Id;
        booking.AssignmentStatus = "Assigned";
        await bookingRepository.UpdateAsync(booking);

        driver.Status = "On task";
        await driverRepository.UpdateAsync(driver);

        return task;
    }

    public async Task<DeliveryTask> UpdateStatusAsync(string taskId, UpdateDriverAssignmentStatusRequest request)
    {
        if (!DomainConstants.TaskStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid assignment status. Allowed: {string.Join(", ", DomainConstants.TaskStatuses)}");

        var task = await assignmentRepository.GetByIdAsync(taskId)
            ?? throw new KeyNotFoundException($"Driver assignment '{taskId}' was not found.");

        task.Status = request.Status;
        if (!string.IsNullOrWhiteSpace(request.Notes))
            task.Notes = request.Notes.Trim();

        await assignmentRepository.UpdateAsync(task);

        if (!string.IsNullOrWhiteSpace(task.BookingId))
        {
            var booking = await bookingRepository.GetByIdAsync(task.BookingId);
            if (booking is not null)
            {
                booking.AssignmentStatus = request.Status;
                await bookingRepository.UpdateAsync(booking);
            }
        }

        var driver = await driverRepository.GetByIdAsync(task.RiderId);
        if (driver is not null)
        {
            var remainingActive = await assignmentRepository.CountActiveTasksByDriverAsync(driver.Id);
            if (request.Status == "Completed")
            {
                driver.TasksDone += 1;
                driver.DeliveriesToday += 1;
                driver.EarningsToday += task.Amount;
            }
            driver.Status = remainingActive > 0 ? "On task" : (driver.IsAvailable ? "Online" : "Offline");
            await driverRepository.UpdateAsync(driver);
        }

        return task;
    }
}
