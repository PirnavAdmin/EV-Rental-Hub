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
    AppDbContext db,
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

        // Optional referral code association during registration
        if (!string.IsNullOrWhiteSpace(request.ReferralCode))
        {
            var code = request.ReferralCode.Trim().ToUpperInvariant();
            var settings = await ReferralRules.GetSettingsAsync(db);
            if (!ReferralRules.IsCampaignActive(settings, DateTime.UtcNow))
                throw new ArgumentException("The referral campaign is currently inactive.");

            var sponsor = await db.LoyaltyAccounts.FirstOrDefaultAsync(x => x.Code == code);
            if (sponsor is null)
                throw new ArgumentException("Invalid referral code. Please check and try again.");
            if (sponsor.Id == customer.Id || sponsor.Sponsor == customer.Id)
                throw new ArgumentException("Self-referral and circular referrals are not permitted.");

            var sponsorCustomer = await db.Customers.AsNoTracking().FirstOrDefaultAsync(c => c.Id == sponsor.Id);
            if (sponsorCustomer is null || sponsorCustomer.Status != "Active")
                throw new ArgumentException("This referral code is no longer active.");

            var myWallet = new EVRentalHub.Api.Data.LoyaltyAccount
            {
                Id = customer.Id,
                Sponsor = sponsor.Id,
                Linked = DateTime.UtcNow,
            };
            db.LoyaltyAccounts.Add(myWallet);
            await ReferralRules.TryNotifyAsync(
                db,
                $"NJ-{customer.Id}-{sponsor.Id}",
                "Your friend has joined!",
                "Someone registered using your referral code. Their first eligible completed ride will unlock your reward.");
            await db.SaveChangesAsync();
        }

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
    EVRentalHub.Api.Data.AppDbContext db,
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
        decimal bikeAmount = bike.Daily * days;
        if (request.Minutes is int minutes) {
            if(minutes<=0 || minutes>527040) throw new ArgumentException("Invalid rental duration.");
            days=(int)Math.Ceiling(minutes/1440m);
            bikeAmount=request.Plan switch {
                "Hourly"=>bike.Hourly*Math.Ceiling(minutes/60m),
                "Daily"=>bike.Daily*days,
                "Weekly"=>bike.Weekly*Math.Ceiling(days/7m),
                "Monthly"=>bike.Monthly*Math.Ceiling(days/30m),
                _=>throw new ArgumentException("Invalid rental plan.")
            };
        }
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

    public Task<CustomerBookingDto> CreateBookingAsync(string customerId, CreateCustomerBookingRequest request) =>
        throw new InvalidOperationException("Submit a rental application and complete verified checkout first.");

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

        if(await db.RentalCases.FindAsync(booking.Id)!=null)
            throw new InvalidOperationException("Contact support for a verified gateway refund.");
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

        // Reconcile referral ledger so cancelled/refunded qualifying rides reverse rewards
        var customerWallet = await db.LoyaltyAccounts.AsNoTracking().FirstOrDefaultAsync(w => w.Id == customer.Id);
        if (customerWallet?.Sponsor is not null)
        {
            var sponsorWallet = await db.LoyaltyAccounts.FirstOrDefaultAsync(w => w.Id == customerWallet.Sponsor);
            if (sponsorWallet is not null)
            {
                var refSettings = await ReferralRules.GetSettingsAsync(db);
                await ReferralRules.SyncLedgerForCustomerAsync(db, sponsorWallet, refSettings, ReferralRules.GetCurrentWeekIst());
            }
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

    public async Task<List<CustomerPaymentDto>> GetMyPaymentsAsync(string customerId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var payments = await paymentRepo.GetByCustomerIdAsync(customer.Id);
        return payments.Select(p => p.ToPaymentDto()).ToList();
    }

    public async Task<CustomerPaymentDto> GetPaymentByIdAsync(string customerId, string paymentId)
    {
        var customer = await customerRepo.GetByIdAsync(customerId)
            ?? throw new KeyNotFoundException("Customer profile not found.");
        var payment = await paymentRepo.GetByIdAsync(paymentId)
            ?? throw new KeyNotFoundException($"Payment '{paymentId}' was not found.");

        if (!payment.Customer.Equals(customer.Name, StringComparison.OrdinalIgnoreCase) &&
            await bookingRepo.GetByIdForCustomerAsync(payment.BookingId, customer.Id, customer.Name) is null)
            throw new ForbiddenAccessException("You do not have access to this payment record.");

        return payment.ToPaymentDto();
    }

    public Task<CustomerPaymentDto> CreatePaymentAsync(string customerId, CreateCustomerPaymentRequest request) =>
        throw new InvalidOperationException("Only approved rental applications can create gateway orders.");

    public Task<CustomerPaymentDto> UpdatePaymentStatusAsync(string customerId, string paymentId, string status) =>
        throw new InvalidOperationException("Only verified gateway events can settle a payment.");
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

        var payments = (await paymentRepo.GetByCustomerIdAsync(customer.Id))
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
