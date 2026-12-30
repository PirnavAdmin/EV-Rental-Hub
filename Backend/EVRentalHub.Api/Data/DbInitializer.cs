using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Data;

public static class DbInitializer
{
    private static string Iso(int offsetDays) => DateTime.UtcNow.Date.AddDays(offsetDays).ToString("yyyy-MM-dd");

    private static Bike CreateBike(
        string id, string name, string brand, string model, string category, string regNo,
        int battery, int range, decimal daily, string area, string hubId, string status,
        string image, string color, double lat, double lng,
        double? rating = null, int? reviews = null, decimal? hourly = null,
        string? load = null, string? chargingTime = null, List<string>? features = null)
    {
        var suffix = int.Parse(id[^1].ToString());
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
            Health = 88 + (suffix * 3) % 10,
            Hourly = hourly ?? Math.Round(daily / 5m),
            Daily = daily,
            Weekly = daily * 6m,
            Monthly = daily * 22m,
            Deposit = 1500m,
            Area = area,
            HubId = hubId,
            Status = status,
            Odo = 4200 + suffix * 371,
            ChargingTime = chargingTime ?? "3.5 hrs",
            TopSpeed = 55 + suffix * 2,
            Load = load ?? (category == "Cargo" ? "80 kg cargo" : "150 kg"),
            Rating = rating ?? (4.5 + (suffix % 5) / 10.0),
            Reviews = reviews ?? (42 + suffix * 17),
            Image = image,
            Color = color,
            Year = 2025,
            Features = features ?? new List<string> { "Removable battery", "Regenerative braking", "Digital cluster", "GPS enabled" },
            Lat = lat,
            Lng = lng,
        };
    }

    public static async Task SeedAsync(AppDbContext db, bool forceReset = false)
    {
        if (forceReset)
        {
            db.CustomerDocuments.RemoveRange(db.CustomerDocuments);
            db.Customers.RemoveRange(db.Customers);
            db.Bookings.RemoveRange(db.Bookings);
            db.Payments.RemoveRange(db.Payments);
            db.Tasks.RemoveRange(db.Tasks);
            db.Repairs.RemoveRange(db.Repairs);
            db.Complaints.RemoveRange(db.Complaints);
            db.Inspections.RemoveRange(db.Inspections);
            db.Parts.RemoveRange(db.Parts);
            db.Requests.RemoveRange(db.Requests);
            db.Notifications.RemoveRange(db.Notifications);
            db.Attendance.RemoveRange(db.Attendance);
            db.Reports.RemoveRange(db.Reports);
            db.Offers.RemoveRange(db.Offers);
            db.MembershipPlans.RemoveRange(db.MembershipPlans);
            db.Riders.RemoveRange(db.Riders);
            db.Bikes.RemoveRange(db.Bikes);
            db.Hubs.RemoveRange(db.Hubs);
            db.Admins.RemoveRange(db.Admins);
            db.Settings.RemoveRange(db.Settings);
            await db.SaveChangesAsync();
        }

        if (await db.Bikes.AnyAsync())
        {
            await BackfillRiderCredentialsAsync(db);
            return;
        }

        await db.Admins.AddRangeAsync(
            new AdminUser { Id = "A-01", Name = "ramana", Phone = "9876543212", Email = "admin@ev.in", Role = "Super admin", PasswordHash = PasswordHelper.HashPassword("admin123") },
            new AdminUser { Id = "A-02", Name = "sushritha", Phone = "9876543211", Email = "ops@evb.in", Role = "Operations admin", PasswordHash = PasswordHelper.HashPassword("ops12345") }
        );

        await db.Hubs.AddRangeAsync(
            new Hub { Id = "HUB-01", Name = "Madhapur Mobility Hub", Address = "Plot 24, Ayyappa Society, Madhapur, Hyderabad 500081", Area = "Madhapur", Lat = 17.4483, Lng = 78.3915, ChargingPoints = 8, TotalPoints = 12, BatteryStock = 24, SwapAvailable = 6, Hours = "6:00 AM – 11:00 PM", Contact = "+91 40 4850 1101", Manager = "Sridhar Rao", Status = "Open" },
            new Hub { Id = "HUB-02", Name = "Hitech City Transit Hub", Address = "Cyber Towers service lane, Hitech City, Hyderabad 500081", Area = "Hitech City", Lat = 17.4435, Lng = 78.3772, ChargingPoints = 10, TotalPoints = 14, BatteryStock = 31, SwapAvailable = 9, Hours = "24 hours", Contact = "+91 40 4850 1102", Manager = "Neha Agarwal", Status = "Open" },
            new Hub { Id = "HUB-03", Name = "Gachibowli Energy Point", Address = "Near IIIT Junction, Gachibowli, Hyderabad 500032", Area = "Gachibowli", Lat = 17.4401, Lng = 78.3489, ChargingPoints = 6, TotalPoints = 10, BatteryStock = 18, SwapAvailable = 4, Hours = "6:00 AM – 10:00 PM", Contact = "+91 40 4850 1103", Manager = "Imran Shaikh", Status = "Busy" },
            new Hub { Id = "HUB-04", Name = "Jubilee Hills Charge Studio", Address = "Road No. 36, Jubilee Hills, Hyderabad 500033", Area = "Jubilee Hills", Lat = 17.4325, Lng = 78.4072, ChargingPoints = 7, TotalPoints = 9, BatteryStock = 21, SwapAvailable = 5, Hours = "7:00 AM – 11:30 PM", Contact = "+91 40 4850 1104", Manager = "Kavya Reddy", Status = "Open" },
            new Hub { Id = "HUB-05", Name = "Kukatpally Delivery Depot", Address = "KPHB Phase 1, near Forum Mall, Kukatpally, Hyderabad 500072", Area = "Kukatpally", Lat = 17.4948, Lng = 78.3996, ChargingPoints = 12, TotalPoints = 16, BatteryStock = 42, SwapAvailable = 14, Hours = "5:00 AM – 12:00 AM", Contact = "+91 40 4850 1105", Manager = "Ganesh Yadav", Status = "Open" },
            new Hub { Id = "HUB-06", Name = "Secunderabad Junction Hub", Address = "Opp. Clock Tower, Secunderabad, Hyderabad 500003", Area = "Secunderabad", Lat = 17.4399, Lng = 78.4983, ChargingPoints = 4, TotalPoints = 8, BatteryStock = 12, SwapAvailable = 2, Hours = "6:00 AM – 10:00 PM", Contact = "+91 40 4850 1106", Manager = "Fatima Khan", Status = "Busy" },
            new Hub { Id = "HUB-07", Name = "Financial District Charge Bay", Address = "Nanakramguda service road, Financial District, Hyderabad 500032", Area = "Financial District", Lat = 17.4191, Lng = 78.3421, ChargingPoints = 9, TotalPoints = 12, BatteryStock = 27, SwapAvailable = 7, Hours = "24 hours", Contact = "+91 40 4850 1107", Manager = "Rakesh Nair", Status = "Open" }
        );

        await db.Bikes.AddRangeAsync(
            CreateBike("EV-001", "AMO Jaunty", "AMO", "Jaunty X", "Standard", "TG 09 EZ 2145", 94, 90, 399, "Madhapur", "HUB-01", "Available", "/images/bike-amber.jpg", "Butter cream", 17.4483, 78.3915, rating: 4.9, reviews: 128),
            CreateBike("EV-002", "Astrid Glide", "Astrid", "Glide 110", "Premium", "TG 09 EV 5182", 86, 110, 449, "Hitech City", "HUB-02", "Rented", "/images/bike-astrid.jpg", "Pearl white", 17.4435, 78.3772, rating: 4.8, reviews: 96, features: new List<string> { "Removable battery", "Fast charging", "Cruise control", "GPS enabled" }),
            CreateBike("EV-003", "BGauss D15", "BGauss", "D15 Pro", "Standard", "TG 08 EV 9034", 72, 95, 429, "Gachibowli", "HUB-03", "Available", "/images/bike-astrid.jpg", "Glacier white", 17.4401, 78.3489),
            CreateBike("EV-004", "Ryder Pro", "Ryder", "Pro 2.0", "Premium", "TG 07 EV 3378", 91, 120, 499, "Jubilee Hills", "HUB-04", "Available", "/images/bike-ryder.jpg", "Matte black", 17.4325, 78.4072, rating: 4.9, reviews: 211),
            CreateBike("EV-005", "Zip Cargo", "EV Hub", "Cargo 80", "Cargo", "TG 09 CG 4410", 78,    100, 549, "Kukatpally", "HUB-05", "Available", "/images/bike-cargo.jpg", "Forest green", 17.4948, 78.3996, load: "80 kg cargo", rating: 4.7, reviews: 74),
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
            CreateBike("EV-016", "Pace Mini", "Pace", "Mini 60", "Commuter", "TG 09 EV 1204", 90, 65, 279, "Hitech City", "HUB-02", "Available", "/images/bike-astrid.jpg", "Pearl grey", 17.4435, 78.3772)
        );

        await db.Customers.AddRangeAsync(
            new Customer
            {
                Id = "C-001", Name = "Rohan Mehta", Phone = "9849012345", Email = "rohan.mehta@example.in", Area = "Madhapur", Joined = Iso(-184), KycStatus = "Verified", Membership = "Ride+", Trips = 24, Spend = 18420, Status = "Active", BikeId = "EV-002",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-001", Type = "Driving licence", Name = "DL-TG0920XXXX", Status = "Verified" }, new() { CustomerId = "C-001", Type = "Government ID", Name = "Aadhaar-XXXX-4821", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-002", Name = "Sneha Reddy", Phone = "9849023456", Email = "sneha.reddy@example.in", Area = "Gachibowli", Joined = Iso(-140), KycStatus = "Verified", Membership = "Commute Pro", Trips = 18, Spend = 12980, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-002", Type = "Driving licence", Name = "DL-TG0817XXXX", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-003", Name = "Arjun Kumar", Phone = "9849034567", Email = "arjun.k@example.in", Area = "Kukatpally", Joined = Iso(-95), KycStatus = "Pending", Membership = "Delivery Max", Trips = 31, Spend = 21540, Status = "Active", BikeId = "EV-005",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-003", Type = "Driving licence", Name = "DL-TG0311XXXX", Status = "Pending" } }
            },
            new Customer
            {
                Id = "C-004", Name = "Priya Nair", Phone = "9849045678", Email = "priya.nair@example.in", Area = "Hitech City", Joined = Iso(-72), KycStatus = "Verified", Membership = "Ride+", Trips = 11, Spend = 8280, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-004", Type = "Driving licence", Name = "DL-TG0921XXXX", Status = "Verified" } }
            },
            new Customer { Id = "C-005", Name = "Mohammed Ali", Phone = "9849056789", Email = "md.ali@example.in", Area = "Jubilee Hills", Joined = Iso(-210), KycStatus = "Verified", Membership = "None", Trips = 6, Spend = 4120, Status = "Active" },
            new Customer
            {
                Id = "C-006", Name = "Divya Sharma", Phone = "9849067890", Email = "divya.s@example.in", Area = "Banjara Hills", Joined = Iso(-48), KycStatus = "Pending", Membership = "None", Trips = 2, Spend = 1698, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-006", Type = "Driving licence", Name = "DL-TG0611XXXX", Status = "Pending" } }
            },
            new Customer
            {
                Id = "C-007", Name = "Karthik Rao", Phone = "9849078901", Email = "karthik.rao@example.in", Area = "Secunderabad", Joined = Iso(-320), KycStatus = "Verified", Membership = "Commute Pro", Trips = 43, Spend = 31760, Status = "Active", BikeId = "EV-008",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-007", Type = "Driving licence", Name = "DL-TG0419XXXX", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-008", Name = "Ananya Iyer", Phone = "9849089012", Email = "ananya.iyer@example.in", Area = "Madhapur", Joined = Iso(-26), KycStatus = "Verified", Membership = "Ride+", Trips = 4, Spend = 2780, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-008", Type = "Driving licence", Name = "DL-TG0215XXXX", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-009", Name = "Vikram Singh", Phone = "9849090123", Email = "vikram.s@example.in", Area = "Kukatpally", Joined = Iso(-60), KycStatus = "Rejected", Membership = "None", Trips = 0, Spend = 0, Status = "Blocked",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-009", Type = "Driving licence", Name = "Expired", Status = "Rejected" } }
            },
            new Customer
            {
                Id = "C-010", Name = "Meera Joshi", Phone = "9849010234", Email = "meera.j@example.in", Area = "Gachibowli", Joined = Iso(-15), KycStatus = "Verified", Membership = "None", Trips = 3, Spend = 2240, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-010", Type = "Driving licence", Name = "DL-TG0722XXXX", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-011", Name = "Rahul Teja", Phone = "9849021345", Email = "rahul.teja@example.in", Area = "Financial District", Joined = Iso(-112), KycStatus = "Verified", Membership = "Delivery Max", Trips = 37, Spend = 26880, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-011", Type = "Driving licence", Name = "DL-TG0518XXXX", Status = "Verified" } }
            },
            new Customer
            {
                Id = "C-012", Name = "Fatima Begum", Phone = "9849032456", Email = "fatima.b@example.in", Area = "Secunderabad", Joined = Iso(-5), KycStatus = "Pending", Membership = "None", Trips = 1, Spend = 599, Status = "Active",
                Documents = new List<CustomerDocument> { new() { CustomerId = "C-012", Type = "Driving licence", Name = "Awaiting review", Status = "Pending" } }
            }
        );

        await db.Riders.AddRangeAsync(
            new Rider { Id = "D-01", Name = "Arjun Kumar", Phone = "9849022334", Email = "arjun.rider@ev.in", PasswordHash = PasswordHelper.HashPassword("rider123"), Zone = "West Hyderabad", Rating = 4.9, Status = "On task", IsAvailable = true, EmploymentType = "Full-time", DailyCharge = 500, LicenseNumber = "TG0920210045123", TasksDone = 428, EarningsToday = 1450, DeliveriesToday = 7, Vehicle = "EV Cargo · TG 09 CG 4410", Joined = Iso(-420) },
            new Rider { Id = "D-02", Name = "Ravi Teja", Phone = "9849033445", Email = "ravi.rider@ev.in", PasswordHash = PasswordHelper.HashPassword("rider123"), Zone = "Central Hyderabad", Rating = 4.7, Status = "Online", IsAvailable = true, EmploymentType = "Full-time", DailyCharge = 500, LicenseNumber = "TG0820200018234", TasksDone = 312, EarningsToday = 980, DeliveriesToday = 5, Vehicle = "EV Lite · TG 09 EV 2256", Joined = Iso(-250) },
            new Rider { Id = "D-03", Name = "Sana Begum", Phone = "9849044556", Email = "sana.rider@ev.in", PasswordHash = PasswordHelper.HashPassword("rider123"), Zone = "Hitech City", Rating = 4.8, Status = "Online", IsAvailable = true, EmploymentType = "Part-time", DailyCharge = 350, LicenseNumber = "TG0720220033891", TasksDone = 267, EarningsToday = 1120, DeliveriesToday = 6, Vehicle = "EV Glide · TG 09 EV 5182", Joined = Iso(-180) },
            new Rider { Id = "D-04", Name = "Vikram Rao", Phone = "9849055667", Email = "vikram.rider@ev.in", PasswordHash = PasswordHelper.HashPassword("rider123"), Zone = "Secunderabad", Rating = 4.6, Status = "Offline", IsAvailable = false, EmploymentType = "Part-time", DailyCharge = 350, LicenseNumber = "TG1020190029104", TasksDone = 194, EarningsToday = 0, DeliveriesToday = 0, Vehicle = "EV Sprint · TG 08 EV 1570", Joined = Iso(-90) }
        );

        await db.Bookings.AddRangeAsync(
            new Booking { Id = "BK-1042", CustomerId = "C-001", CustomerName = "Rohan Mehta", BikeId = "EV-002", BikeName = "Astrid Glide", BikeImage = "/images/bike-astrid.jpg", Start = Iso(-3), End = Iso(4), Plan = "Weekly", Amount = 2694, Deposit = 1500, Status = "Active", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Flat 704, My Home Avatar, Narsingi, Hyderabad", HubId = "HUB-02", Otp = "4821", CreatedAt = Iso(-4) },
            new Booking { Id = "BK-1041", CustomerId = "C-002", CustomerName = "Sneha Reddy", BikeId = "EV-004", BikeName = "Ryder Pro", BikeImage = "/images/bike-ryder.jpg", Start = Iso(1), End = Iso(8), Plan = "Weekly", Amount = 2994, Deposit = 1500, Status = "Upcoming", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Gachibowli, Hyderabad", HubId = "HUB-03", Otp = "7293", CreatedAt = Iso(-1) },
            new Booking { Id = "BK-1040", CustomerId = "C-003", CustomerName = "Arjun Kumar", BikeId = "EV-005", BikeName = "Zip Cargo", BikeImage = "/images/bike-cargo.jpg", Start = Iso(-12), End = Iso(18), Plan = "Monthly", Amount = 12078, Deposit = 2000, Status = "Active", PaymentStatus = "Pending", Fulfilment = "Doorstep delivery", Address = "KPHB Phase 3, Kukatpally, Hyderabad", HubId = "HUB-05", Otp = "3310", CreatedAt = Iso(-13) },
            new Booking { Id = "BK-1039", CustomerId = "C-007", CustomerName = "Karthik Rao", BikeId = "EV-008", BikeName = "Tracker X", BikeImage = "/images/bike-ryder.jpg", Start = Iso(-9), End = Iso(5), Plan = "Weekly", Amount = 3174, Deposit = 1500, Status = "Active", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Secunderabad, Hyderabad", HubId = "HUB-06", Otp = "9145", CreatedAt = Iso(-10) },
            new Booking { Id = "BK-1038", CustomerId = "C-001", CustomerName = "Rohan Mehta", BikeId = "EV-001", BikeName = "AMO Jaunty", BikeImage = "/images/bike-amber.jpg", Start = Iso(-32), End = Iso(-25), Plan = "Weekly", Amount = 2394, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Madhapur, Hyderabad", HubId = "HUB-01", Otp = "1120", CreatedAt = Iso(-33) },
            new Booking { Id = "BK-1037", CustomerId = "C-004", CustomerName = "Priya Nair", BikeId = "EV-009", BikeName = "Sprint One", BikeImage = "/images/bike-astrid.jpg", Start = Iso(-20), End = Iso(-17), Plan = "Daily", Amount = 379, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Hitech City, Hyderabad", HubId = "HUB-02", Otp = "5502", CreatedAt = Iso(-21) },
            new Booking { Id = "BK-1036", CustomerId = "C-005", CustomerName = "Mohammed Ali", BikeId = "EV-015", BikeName = "Vector S", BikeImage = "/images/bike-ryder.jpg", Start = Iso(-14), End = Iso(-12), Plan = "Daily", Amount = 549, Deposit = 1500, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Jubilee Hills, Hyderabad", HubId = "HUB-04", Otp = "6678", CreatedAt = Iso(-15) },
            new Booking { Id = "BK-1035", CustomerId = "C-008", CustomerName = "Ananya Iyer", BikeId = "EV-007", BikeName = "Nimbus Lite", BikeImage = "/images/bike-astrid.jpg", Start = Iso(-6), End = Iso(-5), Plan = "Hourly", Amount = 276, Deposit = 1000, Status = "Completed", PaymentStatus = "Paid", Fulfilment = "Hub pickup", Address = "Madhapur, Hyderabad", HubId = "HUB-01", Otp = "4456", CreatedAt = Iso(-6) },
            new Booking { Id = "BK-1034", CustomerId = "C-010", CustomerName = "Meera Joshi", BikeId = "EV-003", BikeName = "BGauss D15", BikeImage = "/images/bike-astrid.jpg", Start = Iso(-3), End = Iso(4), Plan = "Weekly", Amount = 2145, Deposit = 1500, Status = "Cancelled", PaymentStatus = "Refunded", Fulfilment = "Doorstep delivery", Address = "Gachibowli, Hyderabad", HubId = "HUB-03", Otp = "2277", CreatedAt = Iso(-4) },
            new Booking { Id = "BK-1033", CustomerId = "C-011", CustomerName = "Rahul Teja", BikeId = "EV-010", BikeName = "Cargo Max", BikeImage = "/images/bike-cargo.jpg", Start = Iso(2), End = Iso(32), Plan = "Monthly", Amount = 13178, Deposit = 2000, Status = "Upcoming", PaymentStatus = "Paid", Fulfilment = "Doorstep delivery", Address = "Nanakramguda, Financial District, Hyderabad", HubId = "HUB-07", Otp = "8803", CreatedAt = Iso(-2) }
        );

        await db.Payments.AddRangeAsync(
            new Payment { Id = "PAY-5018", Customer = "Rohan Mehta", BookingId = "BK-1042", Amount = 4194, Method = "UPI", Status = "Paid", Date = Iso(-4), Type = "Rental" },
            new Payment { Id = "PAY-5017", Customer = "Sneha Reddy", BookingId = "BK-1041", Amount = 4494, Method = "Card", Status = "Paid", Date = Iso(-1), Type = "Rental" },
            new Payment { Id = "PAY-5016", Customer = "Arjun Kumar", BookingId = "BK-1040", Amount = 12078, Method = "UPI", Status = "Pending", Date = Iso(-12), Type = "Rental" },
            new Payment { Id = "PAY-5015", Customer = "Karthik Rao", BookingId = "BK-1039", Amount = 4674, Method = "Net banking", Status = "Paid", Date = Iso(-10), Type = "Rental" },
            new Payment { Id = "PAY-5014", Customer = "Rohan Mehta", BookingId = "BK-1038", Amount = 2394, Method = "UPI", Status = "Paid", Date = Iso(-33), Type = "Rental" },
            new Payment { Id = "PAY-5013", Customer = "Priya Nair", BookingId = "BK-1037", Amount = 1879, Method = "Wallet", Status = "Paid", Date = Iso(-21), Type = "Rental" },
            new Payment { Id = "PAY-5012", Customer = "Mohammed Ali", BookingId = "BK-1036", Amount = 2049, Method = "UPI", Status = "Paid", Date = Iso(-15), Type = "Rental" },
            new Payment { Id = "PAY-5011", Customer = "Meera Joshi", BookingId = "BK-1034", Amount = 2145, Method = "Card", Status = "Refunded", Date = Iso(-4), Type = "Refund" },
            new Payment { Id = "PAY-5010", Customer = "Ananya Iyer", BookingId = "BK-1035", Amount = 276, Method = "UPI", Status = "Paid", Date = Iso(-6), Type = "Rental" },
            new Payment { Id = "PAY-5009", Customer = "Rahul Teja", BookingId = "BK-1033", Amount = 13178, Method = "Net banking", Status = "Paid", Date = Iso(-2), Type = "Rental" },
            new Payment { Id = "PAY-5008", Customer = "Rohan Mehta", BookingId = "MEM-118", Amount = 599, Method = "UPI", Status = "Paid", Date = Iso(-25), Type = "Membership" },
            new Payment { Id = "PAY-5007", Customer = "Arjun Kumar", BookingId = "BK-1031", Amount = 350, Method = "UPI", Status = "Paid", Date = Iso(-18), Type = "Late fee" }
        );

        await db.Tasks.AddRangeAsync(
            new DeliveryTask { Id = "TSK-301", Type = "Delivery", BookingId = "BK-1041", Customer = "Sneha Reddy", Phone = "9849023456", Address = "Vasavi Nagar, Gachibowli, Hyderabad", BikeName = "Ryder Pro", RiderId = "D-01", Status = "In progress", Time = "Today · 10:30 AM", Amount = 149, Otp = "7293", Notes = "Call on arrival. Handover after OTP.", UpdatedAt = DateTime.UtcNow.ToString("O") },
            new DeliveryTask { Id = "TSK-302", Type = "Pickup", BookingId = "BK-1042", Customer = "Rohan Mehta", Phone = "9849012345", Address = "My Home Avatar, Narsingi, Hyderabad", BikeName = "Astrid Glide", RiderId = "D-01", Status = "Pending", Time = "Today · 4:00 PM", Amount = 149, Otp = "4821", Notes = "Return scheduled. Carry inspection sheet.", UpdatedAt = DateTime.UtcNow.ToString("O") },
            new DeliveryTask { Id = "TSK-303", Type = "Swap", BookingId = "BK-1040", Customer = "Arjun Kumar", Phone = "9849034567", Address = "KPHB Phase 3, Kukatpally, Hyderabad", BikeName = "Zip Cargo", RiderId = "D-01", Status = "Accepted", Time = "Today · 2:15 PM", Amount = 99, Otp = "3310", Notes = "Battery at 24%. Carry one 60V pack.", UpdatedAt = DateTime.UtcNow.ToString("O") },
            new DeliveryTask { Id = "TSK-304", Type = "Delivery", BookingId = "BK-1039", Customer = "Karthik Rao", Phone = "9849078901", Address = "Marredpally, Secunderabad", BikeName = "Sprint One", RiderId = "D-02", Status = "In progress", Time = "Today · 11:00 AM", Amount = 149, Otp = "9145", UpdatedAt = DateTime.UtcNow.ToString("O") },
            new DeliveryTask { Id = "TSK-305", Type = "Pickup", BookingId = "BK-1034", Customer = "Meera Joshi", Phone = "9849010234", Address = "Indira Nagar, Gachibowli", BikeName = "BGauss D15", RiderId = "D-02", Status = "Completed", Time = "Yesterday · 6:00 PM", Amount = 149, Otp = "2277", UpdatedAt = DateTime.UtcNow.AddDays(-1).ToString("O") },
            new DeliveryTask { Id = "TSK-306", Type = "Return", BookingId = "BK-1037", Customer = "Priya Nair", Phone = "9849045678", Address = "Cyber Towers, Hitech City", BikeName = "Nimbus Lite", RiderId = "D-03", Status = "Pending", Time = "Tomorrow · 9:00 AM", Amount = 99, Otp = "5502", Notes = "Confirm charging cable is returned.", UpdatedAt = DateTime.UtcNow.ToString("O") },
            new DeliveryTask { Id = "TSK-307", Type = "Delivery", BookingId = "BK-1035", Customer = "Ananya Iyer", Phone = "9849089012", Address = "Ayyappa Society, Madhapur", BikeName = "Pace Mini", RiderId = "D-03", Status = "Completed", Time = "Yesterday · 12:30 PM", Amount = 149, Otp = "4456", UpdatedAt = DateTime.UtcNow.AddDays(-1).ToString("O") },
            new DeliveryTask { Id = "TSK-308", Type = "Swap", BookingId = "BK-1033", Customer = "Rahul Teja", Phone = "9849021345", Address = "Nanakramguda, Financial District", BikeName = "Cargo Max", RiderId = "D-04", Status = "Pending", Time = "Tomorrow · 11:30 AM", Amount = 99, Otp = "8803", UpdatedAt = DateTime.UtcNow.ToString("O") }
        );

        await db.Repairs.AddRangeAsync(
            new Repair { Id = "REP-208", BikeId = "EV-011", BikeName = "Metro E1", Issue = "Rear brake lever loose, pads worn", Severity = "Medium", Assigned = "AutoCare Madhapur", Status = "In repair", Cost = 850, Date = Iso(-2) },
            new Repair { Id = "REP-207", BikeId = "EV-005", BikeName = "Zip Cargo", Issue = "Cargo box latch broken", Severity = "Low", Assigned = "Hub workshop KPHB", Status = "Reported", Cost = 450, Date = Iso(-1) },
            new Repair { Id = "REP-206", BikeId = "EV-002", BikeName = "Astrid Glide", Issue = "Display flickers at speeds above 45", Severity = "Medium", Assigned = "Astrid Service Point", Status = "Quality check", Cost = 1200, Date = Iso(-4) },
            new Repair { Id = "REP-205", BikeId = "EV-008", BikeName = "Tracker X", Issue = "Front tyre pressure sensor fault", Severity = "Low", Assigned = "Ryder Service Hub", Status = "Resolved", Cost = 600, Date = Iso(-8) },
            new Repair { Id = "REP-204", BikeId = "EV-001", BikeName = "AMO Jaunty", Issue = "Scheduled 5,000 km inspection", Severity = "Low", Assigned = "Hub workshop Madhapur", Status = "Resolved", Cost = 350, Date = Iso(-12) },
            new Repair { Id = "REP-203", BikeId = "EV-012", BikeName = "Charge GT", Issue = "Charger port intermittent connection", Severity = "High", Assigned = "EV Care Hyderabad", Status = "In repair", Cost = 1850, Date = Iso(-3) },
            new Repair { Id = "REP-202", BikeId = "EV-007", BikeName = "Nimbus Lite", Issue = "Kickstand sensor replacement", Severity = "Low", Assigned = "Hub workshop Madhapur", Status = "Resolved", Cost = 420, Date = Iso(-16) }
        );

        await db.Complaints.AddRangeAsync(
            new Complaint { Id = "CMP-512", Customer = "Ananya Iyer", Subject = "Battery drains faster than estimated", Category = "Battery", Priority = "High", Status = "Open", Date = Iso(-1), Description = "The Nimbus Lite lost 40% charge over a 12 km ride. Requesting a battery health check.", BikeName = "Nimbus Lite" },
            new Complaint { Id = "CMP-511", Customer = "Arjun Kumar", Subject = "Cargo box latch is broken", Category = "Vehicle condition", Priority = "Medium", Status = "In review", Date = Iso(-2), Description = "The cargo box does not stay closed over bumps. Need a fix before tomorrow's delivery shift.", BikeName = "Zip Cargo" },
            new Complaint { Id = "CMP-510", Customer = "Sneha Reddy", Subject = "Delivery arrived 40 minutes late", Category = "Delivery", Priority = "Medium", Status = "In review", Date = Iso(-3), Description = "Scheduled handover was at 10:30 AM but the bike arrived at 11:10 AM.", BikeName = "Ryder Pro" },
            new Complaint { Id = "CMP-509", Customer = "Rohan Mehta", Subject = "Charger returned without cable", Category = "Accessories", Priority = "Low", Status = "Resolved", Date = Iso(-9), Description = "Portable charger was in the boot. Cable missing at handover.", BikeName = "Astrid Glide" },
            new Complaint { Id = "CMP-508", Customer = "Priya Nair", Subject = "Refund not reflected yet", Category = "Payment", Priority = "High", Status = "Resolved", Date = Iso(-14), Description = "Cancelled booking refund of ₹1,500 deposit. Refund confirmation requested.", BikeName = "Sprint One" },
            new Complaint { Id = "CMP-507", Customer = "Mohammed Ali", Subject = "App shows wrong return due date", Category = "App issue", Priority = "Low", Status = "Open", Date = Iso(-1), Description = "Booking summary shows an extra day compared to the invoice.", BikeName = "Vector S" }
        );

        await db.Inspections.AddRangeAsync(
            new Inspection { Id = "INS-901", BikeId = "EV-001", BikeName = "AMO Jaunty", Inspector = "Arjun Kumar", Date = Iso(-1), Score = 94, Notes = "All checks passed. Minor cosmetic scratch on left panel.", Status = "Passed" },
            new Inspection { Id = "INS-902", BikeId = "EV-002", BikeName = "Astrid Glide", Inspector = "Ravi Teja", Date = Iso(-2), Score = 82, Notes = "Front tyre at 32 PSI. Battery latch needs attention.", Status = "Needs attention" },
            new Inspection { Id = "INS-903", BikeId = "EV-005", BikeName = "Zip Cargo", Inspector = "Arjun Kumar", Date = Iso(-3), Score = 88, Notes = "Brakes and lights working. Cargo latch reported separately.", Status = "Needs attention" },
            new Inspection { Id = "INS-904", BikeId = "EV-008", BikeName = "Tracker X", Inspector = "Sana Begum", Date = Iso(-4), Score = 97, Notes = "Vehicle returned clean. No structural damage.", Status = "Passed" },
            new Inspection { Id = "INS-905", BikeId = "EV-011", BikeName = "Metro E1", Inspector = "Ravi Teja", Date = Iso(-6), Score = 61, Notes = "Rear brake failure. Vehicle moved to maintenance.", Status = "Failed" }
        );

        await db.Parts.AddRangeAsync(
            new Part { Id = "PRT-001", Name = "60V 30Ah Li-ion battery pack", Category = "Battery", Sku = "BAT-60-30", Stock = 18, Reorder = 8, Price = 24500, Supplier = "Volt Cells India" },
            new Part { Id = "PRT-002", Name = "Tubeless tyre 90/90-12", Category = "Tyres", Sku = "TYR-9090", Stock = 6, Reorder = 10, Price = 1850, Supplier = "MRF Mobility" },
            new Part { Id = "PRT-003", Name = "Disc brake pads (pair)", Category = "Brakes", Sku = "BRK-DSC-1", Stock = 24, Reorder = 12, Price = 420, Supplier = "SafeStop Components" },
            new Part { Id = "PRT-004", Name = "LED headlamp assembly", Category = "Electricals", Sku = "ELE-HL-2", Stock = 9, Reorder = 5, Price = 2250, Supplier = "Lumina EV" },
            new Part { Id = "PRT-005", Name = "Throttle with sensor", Category = "Controls", Sku = "CTL-THR-1", Stock = 14, Reorder = 6, Price = 680, Supplier = "Ride Controls" },
            new Part { Id = "PRT-006", Name = "Portable 3A charger", Category = "Charging", Sku = "CHG-3A-60", Stock = 3, Reorder = 8, Price = 3200, Supplier = "ChargeWell" },
            new Part { Id = "PRT-007", Name = "Cargo box latch set", Category = "Bodywork", Sku = "BDY-CRG-L", Stock = 11, Reorder = 5, Price = 380, Supplier = "DeliverFit" },
            new Part { Id = "PRT-008", Name = "Front suspension fork", Category = "Suspension", Sku = "SUS-FRK-2", Stock = 4, Reorder = 4, Price = 4600, Supplier = "SmoothRide" },
            new Part { Id = "PRT-009", Name = "Digital instrument cluster", Category = "Electricals", Sku = "ELE-DIS-3", Stock = 7, Reorder = 3, Price = 3850, Supplier = "Lumina EV" },
            new Part { Id = "PRT-010", Name = "Brake lever assembly", Category = "Brakes", Sku = "BRK-LVR-2", Stock = 16, Reorder = 8, Price = 540, Supplier = "SafeStop Components" },
            new Part { Id = "PRT-011", Name = "Seat cover — weatherproof", Category = "Bodywork", Sku = "BDY-STC-1", Stock = 22, Reorder = 10, Price = 720, Supplier = "DeliverFit" },
            new Part { Id = "PRT-012", Name = "Motor controller 48V", Category = "Electricals", Sku = "ELE-MTC-48", Stock = 2, Reorder = 4, Price = 5200, Supplier = "Volt Cells India" }
        );

        await db.Requests.AddRangeAsync(
            new SupportRequest { Id = "REQ-702", Customer = "Rohan Mehta", Type = "Extend rental", Detail = "Extend Astrid Glide rental by 3 days (BK-1042).", Status = "Pending", Date = Iso(-1) },
            new SupportRequest { Id = "REQ-701", Customer = "Arjun Kumar", Type = "Doorstep battery swap", Detail = "Need a swapped battery at KPHB Phase 3 today after 5 PM.", Status = "Pending", Date = Iso(0) },
            new SupportRequest { Id = "REQ-700", Customer = "Priya Nair", Type = "Hub change", Detail = "Change return hub to Hitech City Transit Hub.", Status = "Approved", Date = Iso(-2) },
            new SupportRequest { Id = "REQ-699", Customer = "Ananya Iyer", Type = "Invoice copy", Detail = "GST invoice for booking BK-1035.", Status = "Approved", Date = Iso(-5) },
            new SupportRequest { Id = "REQ-698", Customer = "Meera Joshi", Type = "Refund status", Detail = "Cancelled booking BK-1034 deposit refund.", Status = "Declined", Date = Iso(-6) }
        );

        var baseUtc = DateTime.UtcNow;
        await db.Notifications.AddRangeAsync(
            new Notice { Id = "NT-801", Title = "Your rental is active", Body = "Astrid Glide is yours until 12 Mar. Return at Hitech City Transit Hub.", Type = "Rental", Time = "12 min ago", Read = false, Audience = "customer", CreatedUtc = baseUtc.AddMinutes(-12) },
            new Notice { Id = "NT-802", Title = "Battery swap request accepted", Body = "Technician assigned. Expected arrival today at 5:30 PM.", Type = "System", Time = "1 hr ago", Read = false, Audience = "customer", CreatedUtc = baseUtc.AddHours(-1) },
            new Notice { Id = "NT-803", Title = "₹599 cashback credited", Body = "Your Ride+ membership cashback has been added to your wallet.", Type = "Offer", Time = "3 hrs ago", Read = true, Audience = "customer", CreatedUtc = baseUtc.AddHours(-3) },
            new Notice { Id = "NT-804", Title = "New delivery task assigned", Body = "TSK-301 · Rider handover to Sneha Reddy at Gachibowli.", Type = "System", Time = "20 min ago", Read = false, Audience = "delivery", CreatedUtc = baseUtc.AddMinutes(-20) },
            new Notice { Id = "NT-805", Title = "Documents verified", Body = "Your driving licence has been verified. You can accept all tasks.", Type = "System", Time = "Yesterday", Read = true, Audience = "delivery", CreatedUtc = baseUtc.AddDays(-1) },
            new Notice { Id = "NT-806", Title = "3 KYC applications awaiting review", Body = "Review pending customer documents to enable bookings.", Type = "System", Time = "35 min ago", Read = false, Audience = "admin", CreatedUtc = baseUtc.AddMinutes(-35) },
            new Notice { Id = "NT-807", Title = "Weekly revenue up 12.4%", Body = "Fleet utilisation reached 78%. See Analytics for the full breakdown.", Type = "Payment", Time = "2 hrs ago", Read = true, Audience = "admin", CreatedUtc = baseUtc.AddHours(-2) },
            new Notice { Id = "NT-808", Title = "Low stock alert", Body = "Portable 3A charger stock is below the reorder threshold.", Type = "System", Time = "4 hrs ago", Read = false, Audience = "admin", CreatedUtc = baseUtc.AddHours(-4) },
            new Notice { Id = "NT-809", Title = "Monsoon riding offer is live", Body = "Use code RIDEON to get 15% off weekly rentals.", Type = "Offer", Time = "Yesterday", Read = true, Audience = "all", CreatedUtc = baseUtc.AddDays(-1) }
        );

        await db.Attendance.AddRangeAsync(
            new Attendance { Id = "ATT-01", Rider = "Arjun Kumar", Date = Iso(0), CheckIn = "08:42 AM", CheckOut = "—", Status = "Present", Hours = 5.2 },
            new Attendance { Id = "ATT-02", Rider = "Ravi Teja", Date = Iso(0), CheckIn = "09:12 AM", CheckOut = "—", Status = "Present", Hours = 4.8 },
            new Attendance { Id = "ATT-03", Rider = "Sana Begum", Date = Iso(0), CheckIn = "08:58 AM", CheckOut = "—", Status = "Present", Hours = 5.0 },
            new Attendance { Id = "ATT-04", Rider = "Vikram Rao", Date = Iso(0), CheckIn = "—", CheckOut = "—", Status = "Leave", Hours = 0 },
            new Attendance { Id = "ATT-05", Rider = "Arjun Kumar", Date = Iso(-1), CheckIn = "08:35 AM", CheckOut = "07:10 PM", Status = "Present", Hours = 10.5 },
            new Attendance { Id = "ATT-06", Rider = "Ravi Teja", Date = Iso(-1), CheckIn = "09:40 AM", CheckOut = "07:25 PM", Status = "Late", Hours = 9.7 },
            new Attendance { Id = "ATT-07", Rider = "Sana Begum", Date = Iso(-1), CheckIn = "08:50 AM", CheckOut = "06:55 PM", Status = "Present", Hours = 10.1 }
        );

        await db.Reports.AddRangeAsync(
            new WorkReport { Id = "WR-401", Rider = "Arjun Kumar", Date = Iso(0), Deliveries = 7, Pickups = 2, Distance = 96, Earnings = 1450, Rating = 4.9 },
            new WorkReport { Id = "WR-402", Rider = "Ravi Teja", Date = Iso(0), Deliveries = 5, Pickups = 3, Distance = 78, Earnings = 980, Rating = 4.7 },
            new WorkReport { Id = "WR-403", Rider = "Sana Begum", Date = Iso(0), Deliveries = 6, Pickups = 1, Distance = 81, Earnings = 1120, Rating = 4.8 },
            new WorkReport { Id = "WR-404", Rider = "Arjun Kumar", Date = Iso(-1), Deliveries = 9, Pickups = 2, Distance = 112, Earnings = 1820, Rating = 4.9 },
            new WorkReport { Id = "WR-405", Rider = "Ravi Teja", Date = Iso(-1), Deliveries = 6, Pickups = 1, Distance = 84, Earnings = 1060, Rating = 4.6 },
            new WorkReport { Id = "WR-406", Rider = "Sana Begum", Date = Iso(-1), Deliveries = 8, Pickups = 2, Distance = 101, Earnings = 1480, Rating = 4.8 },
            new WorkReport { Id = "WR-407", Rider = "Vikram Rao", Date = Iso(-2), Deliveries = 4, Pickups = 1, Distance = 55, Earnings = 680, Rating = 4.5 }
        );

        await db.Offers.AddRangeAsync(
            new Offer { Id = "OFR-01", Title = "First ride, zero worry", Code = "RIDEFIRST", Detail = "Get 20% off your first rental plus a free doorstep delivery.", Discount = "20% off", Active = true, Color = "yellow" },
            new Offer { Id = "OFR-02", Title = "Delivery partner monthly saver", Code = "DELIVERMORE", Detail = "₹500 off monthly plans for delivery and gig workers.", Discount = "₹500 off", Active = true, Color = "green" },
            new Offer { Id = "OFR-03", Title = "Refer a rider", Code = "RIDER2026", Detail = "You and your friend get ₹250 wallet credit each.", Discount = "₹250 each", Active = true, Color = "dark" },
            new Offer { Id = "OFR-04", Title = "Weekend explorer", Code = "WEEKEND15", Detail = "15% off on daily rentals booked Saturday and Sunday.", Discount = "15% off", Active = false, Color = "yellow" }
        );

        await db.MembershipPlans.AddRangeAsync(
            new MembershipPlan { Id = "MEM-01", Name = "Ride+", Price = 599, Period = "month", Discount = "10% off every rental", Perks = new List<string> { "10% off all rentals", "2 free doorstep deliveries", "Priority battery swaps", "Extended cancellation window" }, Popular = false },
            new MembershipPlan { Id = "MEM-02", Name = "Commute Pro", Price = 999, Period = "month", Discount = "18% off + 24 free hours", Perks = new List<string> { "18% off all rentals", "12 free doorstep deliveries", "24 free rental hours", "Free vehicle health checks" }, Popular = true },
            new MembershipPlan { Id = "MEM-03", Name = "Delivery Max", Price = 1499, Period = "month", Discount = "25% off cargo rentals", Perks = new List<string> { "25% off cargo rentals", "Unlimited priority swaps", "Free roadside assistance", "Dedicated rider support" }, Popular = false }
        );

        await db.Settings.AddAsync(new PlatformSettings
        {
            Id = 1,
            Company = "EV Rental Hub",
            City = "Hyderabad, Telangana",
            SupportPhone = "+91 40 4850 1100",
            SupportEmail = "support@evrentalhub.in",
            DeliveryFee = 149,
            SecurityDeposit = 1500,
            LateFee = 200,
            AutoApproveKyc = false,
            MaintenanceMode = false,
        });

        await db.SaveChangesAsync();
    }

    private static async Task BackfillRiderCredentialsAsync(AppDbContext db)
    {
        var defaults = new Dictionary<string, (string Email, string EmpType, decimal Charge, string License)>
        {
            ["D-01"] = ("arjun.rider@ev.in", "Full-time", 500m, "TG0920210045123"),
            ["D-02"] = ("ravi.rider@ev.in", "Full-time", 500m, "TG0820200018234"),
            ["D-03"] = ("sana.rider@ev.in", "Part-time", 350m, "TG0720220033891"),
            ["D-04"] = ("vikram.rider@ev.in", "Part-time", 350m, "TG1020190029104"),
        };

        var riders = await db.Riders.Where(r => defaults.Keys.Contains(r.Id)).ToListAsync();
        var changed = false;
        foreach (var r in riders)
        {
            if (!defaults.TryGetValue(r.Id, out var info)) continue;
            if (string.IsNullOrWhiteSpace(r.PasswordHash))
            {
                r.PasswordHash = PasswordHelper.HashPassword("rider123");
                changed = true;
            }
            if (string.IsNullOrWhiteSpace(r.Email))
            {
                r.Email = info.Email;
                changed = true;
            }
            if (string.IsNullOrWhiteSpace(r.LicenseNumber))
            {
                r.LicenseNumber = info.License;
                changed = true;
            }
        }

        if (changed)
        {
            await db.SaveChangesAsync();
        }
    }
}
