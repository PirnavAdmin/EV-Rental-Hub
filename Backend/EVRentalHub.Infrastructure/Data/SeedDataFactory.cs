using EVRentalHub.API.Models;
using Microsoft.AspNetCore.Identity;

namespace EVRentalHub.API.Services;

public static class SeedDataFactory
{
    private static string IsoDate(int offsetDays) =>
        DateOnly.FromDateTime(DateTime.UtcNow.Date.AddDays(offsetDays)).ToString("yyyy-MM-dd");

    private static Bike CreateBike(
        string id,
        string name,
        string brand,
        string model,
        string category,
        string regNo,
        int battery,
        int range,
        int daily,
        string area,
        string hubId,
        string status,
        string image,
        string color,
        double lat,
        double lng,
        int? hourly = null,
        string? load = null,
        double? rating = null,
        int? reviews = null,
        string? chargingTime = null,
        List<string>? features = null)
    {
        var lastDigit = int.Parse(id[^1..]);
        return new Bike
        {
            Id = id,
            Name = name,
            Brand = brand,
            Model = model,
            Category = category,
            RegNo = regNo,
            Battery = battery,
            Range = range,
            Health = 88 + ((lastDigit * 3) % 10),
            Hourly = hourly ?? (int)Math.Round(daily / 5.0, MidpointRounding.AwayFromZero),
            Daily = daily,
            Weekly = daily * 6,
            Monthly = daily * 22,
            Deposit = 1500,
            Area = area,
            HubId = hubId,
            Status = status,
            Odo = 4200 + lastDigit * 371,
            ChargingTime = chargingTime ?? "3.5 hrs",
            TopSpeed = 55 + lastDigit * 2,
            Load = load ?? (category == "Cargo" ? "80 kg cargo" : "150 kg"),
            Rating = rating ?? (4.5 + (lastDigit % 5) / 10.0),
            Reviews = reviews ?? (42 + lastDigit * 17),
            Image = image,
            Color = color,
            Year = 2025,
            Features = features ?? ["Removable battery", "Regenerative braking", "Digital cluster", "GPS enabled"],
            Lat = lat,
            Lng = lng,
        };
    }

    public static List<AdminUser> CreateAdmins(IPasswordHasher<AdminUser> hasher)
    {
        var a1 = new AdminUser
        {
            Id = "A-01",
            Name = "Aarav Menon",
            Phone = "9849000001",
            Email = "admin@evrentalhub.in",
            Role = DomainConstants.AdminRole,
            Title = "Super admin",
        };
        a1.PasswordHash = hasher.HashPassword(a1, "admin123");

        var a2 = new AdminUser
        {
            Id = "A-02",
            Name = "Nisha Kapoor",
            Phone = "9849000002",
            Email = "ops@evrentalhub.in",
            Role = DomainConstants.AdminRole,
            Title = "Operations admin",
        };
        a2.PasswordHash = hasher.HashPassword(a2, "ops12345");

        return [a1, a2];
    }

    public static List<Bike> CreateBikes() =>
    [
        CreateBike("EV-001", "AMO Jaunty", "AMO", "Jaunty X", "Standard", "TG 09 EZ 2145", 94, 90, 399, "Madhapur", "HUB-01", "Available", "/images/bike-amber.jpg", "Butter cream", 17.4483, 78.3915, rating: 4.9, reviews: 128),
        CreateBike("EV-002", "Astrid Glide", "Astrid", "Glide 110", "Premium", "TG 09 EV 5182", 86, 110, 449, "Hitech City", "HUB-02", "Rented", "/images/bike-astrid.jpg", "Pearl white", 17.4435, 78.3772, rating: 4.8, reviews: 96, features: ["Removable battery", "Fast charging", "Cruise control", "GPS enabled"]),
        CreateBike("EV-003", "BGauss D15", "BGauss", "D15 Pro", "Standard", "TG 08 EV 9034", 72, 95, 429, "Gachibowli", "HUB-03", "Available", "/images/bike-astrid.jpg", "Glacier white", 17.4401, 78.3489),
        CreateBike("EV-004", "Ryder Pro", "Ryder", "Pro 2.0", "Premium", "TG 07 EV 3378", 91, 120, 499, "Jubilee Hills", "HUB-04", "Available", "/images/bike-ryder.jpg", "Matte black", 17.4325, 78.4072, rating: 4.9, reviews: 211),
        CreateBike("EV-005", "Zip Cargo", "EV Hub", "Cargo 80", "Cargo", "TG 09 CG 4410", 78, 100, 549, "Kukatpally", "HUB-05", "Available", "/images/bike-cargo.jpg", "Forest green", 17.4948, 78.3996, load: "80 kg cargo", rating: 4.7, reviews: 74),
        CreateBike("EV-006", "Volt Urban", "Volt", "Urban 90", "Commuter", "TG 10 EV 6721", 88, 85, 349, "Secunderabad", "HUB-06", "Available", "/images/bike-amber.jpg", "Sand", 17.4399, 78.4983),
        CreateBike("EV-007", "Nimbus Lite", "Nimbus", "Lite 70", "Commuter", "TG 09 EV 2256", 64, 72, 299, "Madhapur", "HUB-01", "Available", "/images/bike-astrid.jpg", "Cloud white", 17.4483, 78.3915, hourly: 69),
        CreateBike("EV-008", "Tracker X", "Ryder", "Tracker X", "Premium", "TG 07 EV 8819", 97, 130, 529, "Banjara Hills", "HUB-04", "Rented", "/images/bike-ryder.jpg", "Carbon black", 17.4156, 78.4347),
        CreateBike("EV-009", "Sprint One", "Sprint", "One", "Standard", "TG 08 EV 1570", 81, 88, 379, "Hitech City", "HUB-02", "Available", "/images/bike-astrid.jpg", "Steel blue", 17.4435, 78.3772),
        CreateBike("EV-010", "Cargo Max", "EV Hub", "Cargo Max", "Cargo", "TG 09 CG 7723", 69, 115, 599, "Kukatpally", "HUB-05", "Reserved", "/images/bike-cargo.jpg", "Hunter green", 17.4948, 78.3996, load: "120 kg cargo"),
        CreateBike("EV-011", "Metro E1", "Metro", "E1 Commute", "Commuter", "TG 10 EV 4408", 76, 80, 329, "Secunderabad", "HUB-06", "Maintenance", "/images/bike-amber.jpg", "Latte", 17.4399, 78.4983),
        CreateBike("EV-012", "Charge GT", "Charge", "GT 450", "Premium", "TG 07 EV 9931", 100, 140, 579, "Financial District", "HUB-03", "Available", "/images/bike-ryder.jpg", "Obsidian", 17.4191, 78.3421, chargingTime: "2.5 hrs"),
        CreateBike("EV-013", "Hauler 2.0", "EV Hub", "Hauler", "Cargo", "TG 08 CG 6055", 84, 105, 519, "Gachibowli", "HUB-03", "Available", "/images/bike-cargo.jpg", "Olive", 17.4401, 78.3489),
        CreateBike("EV-014", "Glide Neo", "Astrid", "Neo", "Standard", "TG 09 EV 3140", 58, 78, 359, "Madhapur", "HUB-01", "Available", "/images/bike-amber.jpg", "Ivory", 17.4483, 78.3915),
        CreateBike("EV-015", "Vector S", "Ryder", "Vector S", "Premium", "TG 07 EV 7782", 93, 125, 549, "Jubilee Hills", "HUB-04", "Available", "/images/bike-ryder.jpg", "Gunmetal", 17.4325, 78.4072),
        CreateBike("EV-016", "Pace Mini", "Pace", "Mini 60", "Commuter", "TG 09 EV 1204", 90, 65, 279, "Hitech City", "HUB-02", "Available", "/images/bike-astrid.jpg", "Pearl grey", 17.4435, 78.3772),
    ];

    public static List<Rider> CreateDrivers() =>
    [
        new Rider { Id = "D-01", Name = "Arjun Kumar", Phone = "9849022334", Zone = "West Hyderabad", Rating = 4.9, Status = "On task", TasksDone = 428, EarningsToday = 1450, DeliveriesToday = 7, Vehicle = "EV Cargo · TG 09 CG 4410", Joined = IsoDate(-420), EmploymentType = "Full-time", IsAvailable = true, LicenseNumber = "DL-TG09-2021001" },
        new Rider { Id = "D-02", Name = "Ravi Teja", Phone = "9849033445", Zone = "Central Hyderabad", Rating = 4.7, Status = "Online", TasksDone = 312, EarningsToday = 980, DeliveriesToday = 5, Vehicle = "EV Lite · TG 09 EV 2256", Joined = IsoDate(-250), EmploymentType = "Full-time", IsAvailable = true, LicenseNumber = "DL-TG09-2022042" },
        new Rider { Id = "D-03", Name = "Sana Begum", Phone = "9849044556", Zone = "Hitech City", Rating = 4.8, Status = "Online", TasksDone = 267, EarningsToday = 1120, DeliveriesToday = 6, Vehicle = "EV Glide · TG 09 EV 5182", Joined = IsoDate(-180), EmploymentType = "Part-time", IsAvailable = true, LicenseNumber = "DL-TG08-2023118" },
        new Rider { Id = "D-04", Name = "Vikram Rao", Phone = "9849055667", Zone = "Secunderabad", Rating = 4.6, Status = "Offline", TasksDone = 194, EarningsToday = 0, DeliveriesToday = 0, Vehicle = "EV Sprint · TG 08 EV 1570", Joined = IsoDate(-90), EmploymentType = "Part-time", IsAvailable = false, LicenseNumber = "DL-TG10-2023775" },
    ];

    public static List<Customer> CreateCustomers() =>
    [
        new Customer { Id = "C-001", Name = "Rohan Mehta", Phone = "9849012345", Email = "rohan.mehta@example.in", Area = "Madhapur", Joined = IsoDate(-184), KycStatus = "Verified", Membership = "Ride+", Trips = 24, Spend = 18420, Status = "Active", BikeId = "EV-002", Documents = [new() { Type = "Driving licence", Name = "DL-TG0920XXXX", Status = "Verified" }, new() { Type = "Government ID", Name = "Aadhaar-XXXX-4821", Status = "Verified" }] },
        new Customer { Id = "C-002", Name = "Sneha Reddy", Phone = "9849023456", Email = "sneha.reddy@example.in", Area = "Gachibowli", Joined = IsoDate(-140), KycStatus = "Verified", Membership = "Commute Pro", Trips = 18, Spend = 12980, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0817XXXX", Status = "Verified" }] },
        new Customer { Id = "C-003", Name = "Arjun Kumar", Phone = "9849034567", Email = "arjun.k@example.in", Area = "Kukatpally", Joined = IsoDate(-95), KycStatus = "Pending", Membership = "Delivery Max", Trips = 31, Spend = 21540, Status = "Active", BikeId = "EV-005", Documents = [new() { Type = "Driving licence", Name = "DL-TG0311XXXX", Status = "Pending" }] },
        new Customer { Id = "C-004", Name = "Priya Nair", Phone = "9849045678", Email = "priya.nair@example.in", Area = "Hitech City", Joined = IsoDate(-72), KycStatus = "Verified", Membership = "Ride+", Trips = 11, Spend = 8280, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0921XXXX", Status = "Verified" }] },
        new Customer { Id = "C-005", Name = "Mohammed Ali", Phone = "9849056789", Email = "md.ali@example.in", Area = "Jubilee Hills", Joined = IsoDate(-210), KycStatus = "Verified", Membership = "None", Trips = 6, Spend = 4120, Status = "Active", Documents = [] },
        new Customer { Id = "C-006", Name = "Divya Sharma", Phone = "9849067890", Email = "divya.s@example.in", Area = "Banjara Hills", Joined = IsoDate(-48), KycStatus = "Pending", Membership = "None", Trips = 2, Spend = 1698, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0611XXXX", Status = "Pending" }] },
        new Customer { Id = "C-007", Name = "Karthik Rao", Phone = "9849078901", Email = "karthik.rao@example.in", Area = "Secunderabad", Joined = IsoDate(-320), KycStatus = "Verified", Membership = "Commute Pro", Trips = 43, Spend = 31760, Status = "Active", BikeId = "EV-008", Documents = [new() { Type = "Driving licence", Name = "DL-TG0419XXXX", Status = "Verified" }] },
        new Customer { Id = "C-008", Name = "Ananya Iyer", Phone = "9849089012", Email = "ananya.iyer@example.in", Area = "Madhapur", Joined = IsoDate(-26), KycStatus = "Verified", Membership = "Ride+", Trips = 4, Spend = 2780, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0215XXXX", Status = "Verified" }] },
        new Customer { Id = "C-009", Name = "Vikram Singh", Phone = "9849090123", Email = "vikram.s@example.in", Area = "Kukatpally", Joined = IsoDate(-60), KycStatus = "Rejected", Membership = "None", Trips = 0, Spend = 0, Status = "Blocked", Documents = [new() { Type = "Driving licence", Name = "Expired", Status = "Rejected" }] },
        new Customer { Id = "C-010", Name = "Meera Joshi", Phone = "9849010234", Email = "meera.j@example.in", Area = "Gachibowli", Joined = IsoDate(-15), KycStatus = "Verified", Membership = "None", Trips = 3, Spend = 2240, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0722XXXX", Status = "Verified" }] },
        new Customer { Id = "C-011", Name = "Rahul Teja", Phone = "9849021345", Email = "rahul.teja@example.in", Area = "Financial District", Joined = IsoDate(-112), KycStatus = "Verified", Membership = "Delivery Max", Trips = 37, Spend = 26880, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "DL-TG0518XXXX", Status = "Verified" }] },
        new Customer { Id = "C-012", Name = "Fatima Begum", Phone = "9849032456", Email = "fatima.b@example.in", Area = "Secunderabad", Joined = IsoDate(-5), KycStatus = "Pending", Membership = "None", Trips = 1, Spend = 599, Status = "Active", Documents = [new() { Type = "Driving licence", Name = "Awaiting review", Status = "Pending" }] },
    ];

    public static List<Booking> CreateBookings() =>
    [
        new Booking { Id = "BK-1042", CustomerId = "C-001", CustomerName = "Rohan Mehta", BikeId = "EV-002", BikeName = "Astrid Glide", BikeImage = "/images/bike-astrid.jpg", Start = IsoDate(-3), End = IsoDate(4), Plan = "Weekly", Amount = 2694, Deposit = 1500, Status = "Active", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Flat 704, My Home Avatar, Narsingi, Hyderabad", HubId = "HUB-02", Otp = "4821", CreatedAt = IsoDate(-4), ApprovalStatus = "Approved", AssignedDriverId = "D-01", AssignmentStatus = "Assigned" },
        new Booking { Id = "BK-1041", CustomerId = "C-002", CustomerName = "Sneha Reddy", BikeId = "EV-004", BikeName = "Ryder Pro", BikeImage = "/images/bike-ryder.jpg", Start = IsoDate(1), End = IsoDate(8), Plan = "Weekly", Amount = 2994, Deposit = 1500, Status = "Upcoming", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Gachibowli, Hyderabad", HubId = "HUB-03", Otp = "7293", CreatedAt = IsoDate(-1), ApprovalStatus = "Pending", AssignedDriverId = "D-01", AssignmentStatus = "In progress" },
        new Booking { Id = "BK-1040", CustomerId = "C-003", CustomerName = "Arjun Kumar", BikeId = "EV-005", BikeName = "Zip Cargo", BikeImage = "/images/bike-cargo.jpg", Start = IsoDate(-12), End = IsoDate(18), Plan = "Monthly", Amount = 12078, Deposit = 2000, Status = "Active", PaymentStatus = "Pending", Fulfilment = "Doorstep delivery", Address = "KPHB Phase 3, Kukatpally, Hyderabad", HubId = "HUB-05", Otp = "3310", CreatedAt = IsoDate(-13), ApprovalStatus = "Approved", AssignedDriverId = "D-01", AssignmentStatus = "Accepted" },
        new Booking { Id = "BK-1039", CustomerId = "C-007", CustomerName = "Karthik Rao", BikeId = "EV-008", BikeName = "Tracker X", BikeImage = "/images/bike-ryder.jpg", Start = IsoDate(-9), End = IsoDate(5), Plan = "Weekly", Amount = 3174, Deposit = 1500, Status = "Active", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Secunderabad, Hyderabad", HubId = "HUB-06", Otp = "9145", CreatedAt = IsoDate(-10), ApprovalStatus = "Approved", AssignedDriverId = "D-02", AssignmentStatus = "In progress" },
        new Booking { Id = "BK-1038", CustomerId = "C-001", CustomerName = "Rohan Mehta", BikeId = "EV-001", BikeName = "AMO Jaunty", BikeImage = "/images/bike-amber.jpg", Start = IsoDate(-32), End = IsoDate(-25), Plan = "Weekly", Amount = 2394, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Madhapur, Hyderabad", HubId = "HUB-01", Otp = "1120", CreatedAt = IsoDate(-33), ApprovalStatus = "Approved", AssignmentStatus = "Completed" },
        new Booking { Id = "BK-1037", CustomerId = "C-004", CustomerName = "Priya Nair", BikeId = "EV-009", BikeName = "Sprint One", BikeImage = "/images/bike-astrid.jpg", Start = IsoDate(-20), End = IsoDate(-17), Plan = "Daily", Amount = 379, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Hitech City, Hyderabad", HubId = "HUB-02", Otp = "5502", CreatedAt = IsoDate(-21), ApprovalStatus = "Approved", AssignedDriverId = "D-03", AssignmentStatus = "Completed" },
        new Booking { Id = "BK-1036", CustomerId = "C-005", CustomerName = "Mohammed Ali", BikeId = "EV-015", BikeName = "Vector S", BikeImage = "/images/bike-ryder.jpg", Start = IsoDate(-14), End = IsoDate(-12), Plan = "Daily", Amount = 549, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Jubilee Hills, Hyderabad", HubId = "HUB-04", Otp = "6678", CreatedAt = IsoDate(-15), ApprovalStatus = "Approved", AssignmentStatus = "Completed" },
        new Booking { Id = "BK-1035", CustomerId = "C-008", CustomerName = "Ananya Iyer", BikeId = "EV-007", BikeName = "Nimbus Lite", BikeImage = "/images/bike-astrid.jpg", Start = IsoDate(-6), End = IsoDate(-5), Plan = "Hourly", Amount = 276, Deposit = 1000, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Madhapur, Hyderabad", HubId = "HUB-01", Otp = "4456", CreatedAt = IsoDate(-6), ApprovalStatus = "Approved", AssignedDriverId = "D-03", AssignmentStatus = "Completed" },
        new Booking { Id = "BK-1034", CustomerId = "C-010", CustomerName = "Meera Joshi", BikeId = "EV-003", BikeName = "BGauss D15", BikeImage = "/images/bike-astrid.jpg", Start = IsoDate(-3), End = IsoDate(4), Plan = "Weekly", Amount = 2145, Deposit = 1500, Status = "Cancelled", PaymentStatus = "Refunded", Fulfilment = "Doorstep delivery", Address = "Gachibowli, Hyderabad", HubId = "HUB-03", Otp = "2277", CreatedAt = IsoDate(-4), ApprovalStatus = "Rejected", RejectionReason = "Customer requested cancellation", AssignedDriverId = "D-02", AssignmentStatus = "Cancelled" },
        new Booking { Id = "BK-1033", CustomerId = "C-011", CustomerName = "Rahul Teja", BikeId = "EV-010", BikeName = "Cargo Max", BikeImage = "/images/bike-cargo.jpg", Start = IsoDate(2), End = IsoDate(32), Plan = "Monthly", Amount = 13178, Deposit = 2000, Status = "Upcoming", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Nanakramguda, Financial District, Hyderabad", HubId = "HUB-07", Otp = "8803", CreatedAt = IsoDate(-2), ApprovalStatus = "Pending", AssignmentStatus = "Unassigned" },
    ];

    public static List<DeliveryTask> CreateTasks() =>
    [
        new DeliveryTask { Id = "TSK-301", BookingId = "BK-1041", Type = "Delivery", Customer = "Sneha Reddy", Phone = "9849023456", Address = "Vasavi Nagar, Gachibowli, Hyderabad", BikeName = "Ryder Pro", RiderId = "D-01", Status = "In progress", Time = "Today · 10:30 AM", Amount = 149, Otp = "7293", Notes = "Call on arrival. Handover after OTP." },
        new DeliveryTask { Id = "TSK-302", BookingId = "BK-1042", Type = "Pickup", Customer = "Rohan Mehta", Phone = "9849012345", Address = "My Home Avatar, Narsingi, Hyderabad", BikeName = "Astrid Glide", RiderId = "D-01", Status = "Pending", Time = "Today · 4:00 PM", Amount = 149, Otp = "4821", Notes = "Return scheduled. Carry inspection sheet." },
        new DeliveryTask { Id = "TSK-303", BookingId = "BK-1040", Type = "Swap", Customer = "Arjun Kumar", Phone = "9849034567", Address = "KPHB Phase 3, Kukatpally, Hyderabad", BikeName = "Zip Cargo", RiderId = "D-01", Status = "Accepted", Time = "Today · 2:15 PM", Amount = 99, Otp = "3310", Notes = "Battery at 24%. Carry one 60V pack." },
        new DeliveryTask { Id = "TSK-304", BookingId = "BK-1039", Type = "Delivery", Customer = "Karthik Rao", Phone = "9849078901", Address = "Marredpally, Secunderabad", BikeName = "Sprint One", RiderId = "D-02", Status = "In progress", Time = "Today · 11:00 AM", Amount = 149, Otp = "9145" },
        new DeliveryTask { Id = "TSK-305", BookingId = "BK-1034", Type = "Pickup", Customer = "Meera Joshi", Phone = "9849010234", Address = "Indira Nagar, Gachibowli", BikeName = "BGauss D15", RiderId = "D-02", Status = "Completed", Time = "Yesterday · 6:00 PM", Amount = 149, Otp = "2277" },
        new DeliveryTask { Id = "TSK-306", BookingId = "BK-1037", Type = "Return", Customer = "Priya Nair", Phone = "9849045678", Address = "Cyber Towers, Hitech City", BikeName = "Nimbus Lite", RiderId = "D-03", Status = "Pending", Time = "Tomorrow · 9:00 AM", Amount = 99, Otp = "5502", Notes = "Confirm charging cable is returned." },
        new DeliveryTask { Id = "TSK-307", BookingId = "BK-1035", Type = "Delivery", Customer = "Ananya Iyer", Phone = "9849089012", Address = "Ayyappa Society, Madhapur", BikeName = "Pace Mini", RiderId = "D-03", Status = "Completed", Time = "Yesterday · 12:30 PM", Amount = 149, Otp = "4456" },
        new DeliveryTask { Id = "TSK-308", BookingId = "BK-1033", Type = "Swap", Customer = "Rahul Teja", Phone = "9849021345", Address = "Nanakramguda, Financial District", BikeName = "Cargo Max", RiderId = "D-04", Status = "Pending", Time = "Tomorrow · 11:30 AM", Amount = 99, Otp = "8803" },
    ];
}
