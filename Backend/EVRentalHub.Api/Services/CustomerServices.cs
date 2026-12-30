using System.Globalization;
using System.Text.RegularExpressions;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Middleware;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Repositories;

namespace EVRentalHub.Api.Services;

internal static class CustomerMappingExtensions
{
    public static CustomerProfileDto ToProfileDto(this Customer c) =>
        new(c.Id, c.Name, c.Phone, c.Email, c.Area, c.Joined, c.KycStatus, c.Membership, c.Trips, c.Spend, c.Status);

    public static CustomerDriverDto ToDriverDto(this Rider d) =>
        new(d.Id, d.Name, d.Phone, d.Zone, d.Rating, d.Status, d.EmploymentType, d.DailyCharge, d.Vehicle, d.Status == "Online" && d.IsAvailable);

    public static CustomerBookingDto ToBookingDto(this Booking b) =>
        new(b.Id, b.CustomerId, b.CustomerName, b.BikeId, b.BikeName, b.BikeImage, b.Start, b.End, b.Plan,
            b.Amount, b.Deposit, b.Status, b.PaymentStatus, b.Fulfilment, b.Address, b.HubId, b.Otp, b.CreatedAt,
            b.WithDriver, b.DriverId, b.DriverName, b.DriverCharge);

    public static CustomerPaymentDto ToPaymentDto(this Payment p) =>
        new(p.Id, p.Customer, p.BookingId, p.Amount, p.Method, p.Status, p.Date, p.Type);

    public static string NormalizeIndianPhone(string input)
    {
        var digits = new string((input ?? string.Empty).Where(char.IsDigit).ToArray());
        if (digits.StartsWith("91", StringComparison.Ordinal) && digits.Length == 12)
            digits = digits[2..];
        return digits;
    }
}

public class CustomerAuthService(
    ICustomerAccountRepository customerRepo,
    ICustomerBookingRepository bookingRepo,
    JwtService jwtService) : ICustomerAuthService
{
    public async Task<CustomerAuthResponse> RegisterAsync(CustomerRegisterRequest request)
    {
        var phone = CustomerMappingExtensions.NormalizeIndianPhone(request.Phone);
        if (phone.Length != 10)
            throw new ArgumentException("Enter a valid 10-digit Indian mobile number.");

        var email = request.Email.Trim().ToLowerInvariant();
        if (await customerRepo.ExistsByEmailOrPhoneAsync(email, phone))
            throw new ConflictException("A customer account with this email or mobile number already exists.");

        var existingIds = await customerRepo.GetAllIdsAsync();
        var id = IdGenerator.NextId(existingIds, "C-", 3, 1);

        var customer = new Customer
        {
            Id = id,
            Name = request.Name.Trim(),
            Phone = phone,
            Email = email,
            Area = string.IsNullOrWhiteSpace(request.Area) ? "Madhapur" : request.Area.Trim(),
            Joined = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            KycStatus = "Pending",
            Membership = "None",
            Trips = 0,
            Spend = 0,
            Status = "Active",
            PasswordHash = PasswordHelper.HashPassword(request.Password)
        };

        await customerRepo.AddAsync(customer);

        await bookingRepo.AddNoticeAsync(new Notice
        {
            Id = $"NT-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
            Title = "Welcome to EV Rental Hub",
            Body = $"{customer.Name}, your customer account is ready.",
            Type = "Rental",
            Time = "Just now",
            Read = false,
            Audience = "customer",
            CreatedUtc = DateTime.UtcNow
        });

        var token = jwtService.GenerateToken(new SessionDto("customer", customer.Id, customer.Name, customer.Phone, customer.Email));
        return new CustomerAuthResponse(true, "Customer registered successfully.", token, customer.ToProfileDto());
    }

    public async Task<CustomerAuthResponse> LoginAsync(CustomerLoginRequest request)
    {
        var customer = await customerRepo.GetByEmailAsync(request.Email);
        if (customer is null)
            throw new UnauthorizedAccessException("Invalid email or password.");

        if (customer.Status == "Blocked")
            throw new ForbiddenAccessException("Your customer account is currently blocked. Contact support.");

        if (string.IsNullOrWhiteSpace(customer.PasswordHash) || !PasswordHelper.VerifyPassword(request.Password, customer.PasswordHash))
            throw new UnauthorizedAccessException("Invalid email or password.");

        var token = jwtService.GenerateToken(new SessionDto("customer", customer.Id, customer.Name, customer.Phone, customer.Email));
        return new CustomerAuthResponse(true, "Login successful.", token, customer.ToProfileDto());
    }
}

public class CustomerProfileService(ICustomerAccountRepository customerRepo) : ICustomerProfileService
{
    public async Task<CustomerProfileDto> GetProfileAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        return customer.ToProfileDto();
    }

    public async Task<CustomerProfileDto> UpdateProfileAsync(string customerId, UpdateCustomerProfileRequest request)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");

        var phone = CustomerMappingExtensions.NormalizeIndianPhone(request.Phone);
        if (phone.Length != 10)
            throw new ArgumentException("Enter a valid 10-digit Indian mobile number.");

        if (await customerRepo.ExistsByEmailOrPhoneAsync(customer.Email, phone, excludeId: customerId))
            throw new ConflictException("This mobile number is already linked to another customer.");

        customer.Name = request.Name.Trim();
        customer.Phone = phone;
        customer.Area = request.Area.Trim();

        await customerRepo.UpdateAsync(customer);
        return customer.ToProfileDto();
    }
}

public class CustomerBikeService(ICustomerBikeRepository bikeRepo) : ICustomerBikeService
{
    public Task<List<Bike>> BrowseBikesAsync(CustomerBikeFilterQuery query) =>
        bikeRepo.GetAllAsync(query.Search, query.Location, query.Category, query.MinDailyPrice, query.MaxDailyPrice, query.AvailableOnly);

    public async Task<Bike> GetBikeByIdAsync(string bikeId) =>
        await bikeRepo.GetByIdAsync(bikeId) ?? throw new KeyNotFoundException($"Bike '{bikeId}' was not found.");

    public async Task<BikeAvailabilityDto> CheckAvailabilityAsync(string bikeId)
    {
        var bike = await bikeRepo.GetByIdAsync(bikeId)
            ?? throw new KeyNotFoundException($"Bike '{bikeId}' was not found.");

        var hasActive = await bikeRepo.HasActiveOrUpcomingBookingAsync(bikeId);
        var isAvailable = bike.Status == "Available" && !hasActive;

        return new BikeAvailabilityDto(bike.Id, bike.Name, bike.Status, isAvailable, bike.Battery, bike.Range, bike.Area, bike.HubId);
    }
}

public class CustomerDriverService(ICustomerDriverRepository driverRepo) : ICustomerDriverService
{
    public async Task<List<CustomerDriverDto>> GetDriversAsync(string? employmentType = null, bool availableOnly = true)
    {
        if (!string.IsNullOrWhiteSpace(employmentType) &&
            !employmentType.Equals("All", StringComparison.OrdinalIgnoreCase) &&
            employmentType != "Full-time" &&
            employmentType != "Part-time")
        {
            throw new ArgumentException("EmploymentType must be 'Full-time', 'Part-time', or 'All'.");
        }

        var drivers = await driverRepo.GetAllAsync(employmentType, availableOnly);
        return drivers.Select(d => d.ToDriverDto()).ToList();
    }

    public async Task<CustomerDriverDto> GetDriverByIdAsync(string driverId)
    {
        var driver = await driverRepo.GetByIdAsync(driverId)
            ?? throw new KeyNotFoundException($"Driver '{driverId}' was not found.");
        return driver.ToDriverDto();
    }
}

public class CustomerBookingService(
    ICustomerAccountRepository customerRepo,
    ICustomerBikeRepository bikeRepo,
    ICustomerDriverRepository driverRepo,
    ICustomerBookingRepository bookingRepo,
    ICustomerPaymentRepository paymentRepo) : ICustomerBookingService
{
    public async Task<CustomerBookingEstimateResponse> EstimateAsync(CustomerBookingEstimateRequest request)
    {
        var bike = await bikeRepo.GetByIdAsync(request.BikeId)
            ?? throw new KeyNotFoundException($"Bike '{request.BikeId}' was not found.");

        var (_, _, days) = ParseAndValidateDates(request.PickupDate, request.ReturnDate);

        Rider? driver = null;
        if (request.WithDriver && !string.IsNullOrWhiteSpace(request.DriverId))
        {
            driver = await driverRepo.GetByIdAsync(request.DriverId)
                ?? throw new KeyNotFoundException($"Driver '{request.DriverId}' was not found.");
        }

        var settings = await bookingRepo.GetSettingsAsync();
        var deliveryFee = request.Fulfilment == "Doorstep delivery" ? (settings?.DeliveryFee ?? 149m) : 0m;
        var bikeAmount = bike.Daily * days;
        var gst = Math.Round(bikeAmount * 0.18m, 0, MidpointRounding.AwayFromZero);
        var driverCharge = request.WithDriver ? (driver?.DailyCharge ?? 500m) * days : 0m;

        var (discount, appliedCode) = await ComputePromoAsync(request.PromoCode, bikeAmount);
        var totalRental = Math.Max(0m, bikeAmount + gst + deliveryFee + driverCharge - discount);

        return new CustomerBookingEstimateResponse(
            bike.Id,
            bike.Name,
            days,
            bikeAmount,
            gst,
            deliveryFee,
            driverCharge,
            discount,
            totalRental,
            bike.Deposit,
            totalRental + bike.Deposit,
            appliedCode);
    }

    public async Task<CustomerBookingDto> CreateBookingAsync(string customerId, CreateCustomerBookingRequest request)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");

        if (customer.Status == "Blocked")
            throw new ForbiddenAccessException("Blocked customer accounts cannot create new bookings.");

        var bike = await bikeRepo.GetByIdAsync(request.BikeId)
            ?? throw new KeyNotFoundException($"Bike '{request.BikeId}' was not found.");

        if (bike.Status != "Available" || await bikeRepo.HasActiveOrUpcomingBookingAsync(bike.Id))
            throw new ConflictException($"Bike '{bike.Name}' is currently not available for booking.");

        var (_, _, days) = ParseAndValidateDates(request.PickupDate, request.ReturnDate);

        if (request.Fulfilment != "Hub pickup" && request.Fulfilment != "Doorstep delivery")
            throw new ArgumentException("Fulfilment must be 'Hub pickup' or 'Doorstep delivery'.");

        if (request.Fulfilment == "Doorstep delivery" && string.IsNullOrWhiteSpace(request.PickupLocation))
            throw new ArgumentException("PickupLocation address is required for Doorstep delivery.");

        Rider? selectedDriver = null;
        if (request.WithDriver)
        {
            if (!string.IsNullOrWhiteSpace(request.DriverId))
            {
                selectedDriver = await driverRepo.GetByIdAsync(request.DriverId)
                    ?? throw new KeyNotFoundException($"Driver '{request.DriverId}' was not found.");

                if (selectedDriver.Status != "Online" || !selectedDriver.IsAvailable)
                    throw new ConflictException($"Driver '{selectedDriver.Name}' is currently unavailable ({selectedDriver.Status}).");
            }
            else
            {
                var candidates = await driverRepo.GetAllAsync(request.DriverEmploymentType, availableOnly: true);
                selectedDriver = candidates.FirstOrDefault()
                    ?? throw new ConflictException("No available drivers found matching the selected type.");
            }
        }

        var settings = await bookingRepo.GetSettingsAsync();
        var deliveryFee = request.Fulfilment == "Doorstep delivery" ? (settings?.DeliveryFee ?? 149m) : 0m;
        var bikeAmount = bike.Daily * days;
        var gst = Math.Round(bikeAmount * 0.18m, 0, MidpointRounding.AwayFromZero);
        var driverCharge = selectedDriver is not null ? selectedDriver.DailyCharge * days : 0m;

        var (discount, _) = await ComputePromoAsync(request.PromoCode, bikeAmount);
        var totalAmount = Math.Max(0m, bikeAmount + gst + deliveryFee + driverCharge - discount);

        var hubId = string.IsNullOrWhiteSpace(request.HubId) ? bike.HubId : request.HubId.Trim();
        var hub = await bookingRepo.GetHubByIdAsync(hubId);
        var address = string.IsNullOrWhiteSpace(request.PickupLocation)
            ? $"{hub?.Name ?? bike.Area}, Hyderabad"
            : request.PickupLocation.Trim();

        var todayIso = DateTime.UtcNow.ToString("yyyy-MM-dd");
        var bookingStatus = string.CompareOrdinal(request.PickupDate, todayIso) > 0 ? "Upcoming" : "Active";
        var bookingId = IdGenerator.NextId(await bookingRepo.GetAllBookingIdsAsync(), "BK-", 4, 1033);
        var otp = Random.Shared.Next(1000, 10000).ToString();

        var paymentMethod = string.IsNullOrWhiteSpace(request.PaymentMethod) ? "UPI" : request.PaymentMethod.Trim();
        var booking = new Booking
        {
            Id = bookingId,
            CustomerId = customer.Id,
            CustomerName = customer.Name,
            BikeId = bike.Id,
            BikeName = bike.Name,
            BikeImage = bike.Image,
            Start = request.PickupDate,
            End = request.ReturnDate,
            Plan = days >= 28 ? "Monthly" : days >= 7 ? "Weekly" : "Daily",
            Amount = totalAmount,
            Deposit = bike.Deposit,
            Status = bookingStatus,
            PaymentStatus = "Paid",
            PaymentMethod = paymentMethod,
            PickupLocation = address,
            Fulfilment = request.Fulfilment,
            Address = address,
            HubId = hubId,
            Otp = otp,
            CreatedAt = todayIso,
            WithDriver = selectedDriver is not null,
            DriverId = selectedDriver?.Id,
            DriverName = selectedDriver?.Name,
            DriverCharge = driverCharge
        };

        await bookingRepo.AddAsync(booking);

        bike.Status = bookingStatus == "Active" ? "Rented" : "Reserved";
        await bikeRepo.UpdateAsync(bike);

        if (selectedDriver is not null)
        {
            selectedDriver.Status = "On task";
            await driverRepo.UpdateAsync(selectedDriver);

            var taskId = IdGenerator.NextId(await bookingRepo.GetAllTaskIdsAsync(), "TSK-", 3, 301);
            await bookingRepo.AddTaskAsync(new DeliveryTask
            {
                Id = taskId,
                BookingId = bookingId,
                Type = request.Fulfilment == "Doorstep delivery" ? "Delivery" : "Pickup",
                Customer = customer.Name,
                Phone = customer.Phone,
                Address = address,
                BikeName = bike.Name,
                RiderId = selectedDriver.Id,
                Status = "Assigned",
                Time = $"{request.PickupDate} · 09:00 AM",
                Amount = driverCharge > 0 ? driverCharge : deliveryFee,
                Otp = otp,
                Notes = $"Customer booking {bookingId} ({selectedDriver.EmploymentType} driver).",
                UpdatedAt = DateTime.UtcNow.ToString("O")
            });
        }

        var paymentId = IdGenerator.NextId(await paymentRepo.GetAllIdsAsync(), "PAY-", 4, 5001);
        await paymentRepo.AddAsync(new Payment
        {
            Id = paymentId,
            Customer = customer.Name,
            BookingId = bookingId,
            Amount = totalAmount + bike.Deposit,
            Method = paymentMethod,
            Status = "Paid",
            Date = todayIso,
            Type = "Rental"
        });

        customer.Trips += 1;
        customer.Spend += totalAmount;
        customer.BikeId = bike.Id;
        await customerRepo.UpdateAsync(customer);

        return booking.ToBookingDto();
    }

    public async Task<List<CustomerBookingDto>> GetMyBookingsAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var bookings = await bookingRepo.GetByCustomerIdAsync(customer.Id, customer.Name);
        return bookings.Select(b => b.ToBookingDto()).ToList();
    }

    public async Task<CustomerBookingDto> GetBookingByIdAsync(string customerId, string bookingId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var booking = await bookingRepo.GetByIdForCustomerAsync(bookingId, customer.Id, customer.Name)
            ?? throw new KeyNotFoundException($"Booking '{bookingId}' was not found.");
        return booking.ToBookingDto();
    }

    public async Task<List<CustomerBookingDto>> GetBookingHistoryAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var bookings = await bookingRepo.GetByCustomerIdAsync(customer.Id, customer.Name);
        return bookings
            .Where(b => b.Status == "Completed" || b.Status == "Cancelled")
            .Select(b => b.ToBookingDto())
            .ToList();
    }

    public async Task<CustomerBookingDto> CancelBookingAsync(string customerId, string bookingId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");

        var booking = await bookingRepo.GetByIdForCustomerAsync(bookingId, customer.Id, customer.Name)
            ?? throw new KeyNotFoundException($"Booking '{bookingId}' was not found.");

        if (booking.Status == "Completed" || booking.Status == "Cancelled")
            throw new ConflictException($"Booking '{bookingId}' is already {booking.Status}.");

        if (booking.Status != "Upcoming")
            throw new UnprocessableEntityException("Cancellation is only permitted for upcoming bookings before handover.");

        booking.Status = "Cancelled";
        if (booking.PaymentStatus == "Paid")
            booking.PaymentStatus = "Refunded";

        await bookingRepo.UpdateAsync(booking);

        var linkedTasks = await bookingRepo.GetTasksByBookingIdAsync(bookingId);
        foreach (var task in linkedTasks.Where(t => t.Status is not ("Delivered" or "Completed" or "Cancelled")))
        {
            task.Status = "Cancelled";
            task.UpdatedAt = DateTime.UtcNow.ToString("O");
            await bookingRepo.UpdateTaskAsync(task);
        }

        var bike = await bikeRepo.GetByIdAsync(booking.BikeId);
        if (bike is not null)
        {
            bike.Status = "Available";
            await bikeRepo.UpdateAsync(bike);
        }

        if (booking.WithDriver && !string.IsNullOrWhiteSpace(booking.DriverId))
        {
            var driver = await driverRepo.GetByIdAsync(booking.DriverId);
            if (driver is not null && driver.Status == "On task")
            {
                driver.Status = driver.IsAvailable ? "Online" : "Offline";
                await driverRepo.UpdateAsync(driver);
            }
        }

        var payments = await paymentRepo.GetByBookingIdAsync(bookingId);
        foreach (var payment in payments.Where(p => p.Status == "Paid"))
        {
            payment.Status = "Refunded";
            await paymentRepo.UpdateAsync(payment);
        }

        return booking.ToBookingDto();
    }

    private static (DateOnly Pickup, DateOnly Return, int Days) ParseAndValidateDates(string pickupStr, string returnStr)
    {
        if (!DateOnly.TryParseExact(pickupStr, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var pickup))
            throw new ArgumentException("PickupDate must be in yyyy-MM-dd format.");

        if (!DateOnly.TryParseExact(returnStr, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var returnDt))
            throw new ArgumentException("ReturnDate must be in yyyy-MM-dd format.");

        if (returnDt < pickup)
            throw new ArgumentException("ReturnDate cannot be earlier than PickupDate.");

        var days = Math.Max(1, returnDt.DayNumber - pickup.DayNumber);
        return (pickup, returnDt, days);
    }

    private async Task<(decimal Discount, string? AppliedCode)> ComputePromoAsync(string? promoCode, decimal subtotal)
    {
        if (string.IsNullOrWhiteSpace(promoCode)) return (0m, null);
        var clean = promoCode.Trim().ToUpperInvariant();
        var offer = await bookingRepo.GetActiveOfferByCodeAsync(clean);
        if (offer is null) return (0m, null);

        if (clean == "RIDEFIRST") return (Math.Round(subtotal * 0.20m, 0, MidpointRounding.AwayFromZero), clean);
        if (clean == "DELIVERMORE") return (500m, clean);
        if (clean == "RIDER2026") return (250m, clean);
        if (clean == "WEEKEND15") return (Math.Round(subtotal * 0.15m, 0, MidpointRounding.AwayFromZero), clean);

        var pctMatch = Regex.Match(offer.Discount, @"(\d+)\s*%");
        if (pctMatch.Success && decimal.TryParse(pctMatch.Groups[1].Value, out var pct))
            return (Math.Round(subtotal * (pct / 100m), 0, MidpointRounding.AwayFromZero), clean);

        var flatMatch = Regex.Match(offer.Discount, @"(\d+)");
        return flatMatch.Success && decimal.TryParse(flatMatch.Groups[1].Value, out var flat)
            ? (flat, clean)
            : (0m, clean);
    }
}

public class CustomerPaymentService(
    ICustomerAccountRepository customerRepo,
    ICustomerBookingRepository bookingRepo,
    ICustomerPaymentRepository paymentRepo) : ICustomerPaymentService
{
    private static readonly string[] AllowedStatuses = ["Pending", "Paid", "Failed", "Refunded"];

    public async Task<List<CustomerPaymentDto>> GetMyPaymentsAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var payments = await paymentRepo.GetByCustomerNameAsync(customer.Name);
        return payments.Select(p => p.ToPaymentDto()).ToList();
    }

    public async Task<CustomerPaymentDto> GetPaymentByIdAsync(string customerId, string paymentId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var payment = await paymentRepo.GetByIdAsync(paymentId)
            ?? throw new KeyNotFoundException($"Payment '{paymentId}' was not found.");

        if (!payment.Customer.Equals(customer.Name, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenAccessException("You do not have access to this payment record.");

        return payment.ToPaymentDto();
    }

    public async Task<CustomerPaymentDto> CreatePaymentAsync(string customerId, CreateCustomerPaymentRequest request)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");

        if (!AllowedStatuses.Contains(request.Status))
            throw new ArgumentException($"Invalid payment status. Allowed: {string.Join(", ", AllowedStatuses)}");

        var booking = await bookingRepo.GetByIdForCustomerAsync(request.BookingId, customer.Id, customer.Name)
            ?? throw new KeyNotFoundException($"Booking '{request.BookingId}' was not found.");

        if (booking.Status is not ("Active" or "Upcoming"))
            throw new ConflictException($"Payments cannot be initiated for {booking.Status.ToLowerInvariant()} bookings.");

        if (booking.PaymentStatus is not ("Pending" or "Failed"))
            throw new ConflictException($"Booking '{booking.Id}' already has payment status '{booking.PaymentStatus}'.");

        var totalAmount = booking.Amount + booking.Deposit;
        var paymentId = IdGenerator.NextId(await paymentRepo.GetAllIdsAsync(), "PAY-", 4, 5001);

        var payment = new Payment
        {
            Id = paymentId,
            Customer = customer.Name,
            BookingId = booking.Id,
            Amount = totalAmount,
            Method = request.Method.Trim(),
            Status = request.Status,
            Date = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            Type = string.IsNullOrWhiteSpace(request.Type) ? "Rental" : request.Type.Trim()
        };

        await paymentRepo.AddAsync(payment);

        if (request.Status == "Paid" || request.Status == "Refunded")
        {
            booking.PaymentStatus = request.Status;
            await bookingRepo.UpdateAsync(booking);
        }

        return payment.ToPaymentDto();
    }

    public async Task<CustomerPaymentDto> UpdatePaymentStatusAsync(string customerId, string paymentId, string status)
    {
        if (!AllowedStatuses.Contains(status))
            throw new ArgumentException($"Invalid payment status. Allowed: {string.Join(", ", AllowedStatuses)}");

        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var payment = await paymentRepo.GetByIdAsync(paymentId)
            ?? throw new KeyNotFoundException($"Payment '{paymentId}' was not found.");

        if (!payment.Customer.Equals(customer.Name, StringComparison.OrdinalIgnoreCase))
            throw new ForbiddenAccessException("You do not have access to this payment record.");

        if (payment.Status is "Paid" or "Refunded")
            throw new ConflictException($"Payment '{paymentId}' is already {payment.Status} and cannot be modified.");

        payment.Status = status;
        payment.Date = DateTime.UtcNow.ToString("yyyy-MM-dd");
        await paymentRepo.UpdateAsync(payment);

        var booking = await bookingRepo.GetByIdForCustomerAsync(payment.BookingId, customer.Id, customer.Name);
        if (booking is not null && status is "Paid" or "Pending" or "Failed" or "Refunded")
        {
            booking.PaymentStatus = status;
            await bookingRepo.UpdateAsync(booking);
        }

        return payment.ToPaymentDto();
    }
}

public class CustomerDashboardService(
    ICustomerAccountRepository customerRepo,
    ICustomerBookingRepository bookingRepo,
    ICustomerPaymentRepository paymentRepo) : ICustomerDashboardService
{
    public async Task<CustomerDashboardDto> GetDashboardAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");

        var allBookings = (await bookingRepo.GetByCustomerIdAsync(customer.Id, customer.Name))
            .Select(b => b.ToBookingDto())
            .ToList();

        var payments = (await paymentRepo.GetByCustomerNameAsync(customer.Name))
            .Select(p => p.ToPaymentDto())
            .ToList();

        return new CustomerDashboardDto(
            Profile: customer.ToProfileDto(),
            CurrentBookings: allBookings.Where(b => b.Status == "Active").ToList(),
            UpcomingBookings: allBookings.Where(b => b.Status == "Upcoming").ToList(),
            CompletedBookings: allBookings.Where(b => b.Status == "Completed").ToList(),
            CancelledBookings: allBookings.Where(b => b.Status == "Cancelled").ToList(),
            Payments: payments,
            BookingHistory: allBookings.Where(b => b.Status == "Completed" || b.Status == "Cancelled").ToList());
    }
}
