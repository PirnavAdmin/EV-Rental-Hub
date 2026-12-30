using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Data;

public static class CustomerSchemaInitializer
{
    public static async Task EnsureCustomerSchemaAsync(AppDbContext db)
    {
        var statements = new[]
        {
            ("Customers", "PasswordHash", "ALTER TABLE `Customers` ADD COLUMN `PasswordHash` varchar(255) NULL"),
            ("Riders", "EmploymentType", "ALTER TABLE `Riders` ADD COLUMN `EmploymentType` varchar(20) NOT NULL DEFAULT 'Full-time'"),
            ("Riders", "DailyCharge", "ALTER TABLE `Riders` ADD COLUMN `DailyCharge` decimal(10,2) NOT NULL DEFAULT 500.00"),
            ("Bookings", "WithDriver", "ALTER TABLE `Bookings` ADD COLUMN `WithDriver` tinyint(1) NOT NULL DEFAULT 0"),
            ("Bookings", "DriverId", "ALTER TABLE `Bookings` ADD COLUMN `DriverId` varchar(20) NULL"),
            ("Bookings", "DriverName", "ALTER TABLE `Bookings` ADD COLUMN `DriverName` varchar(100) NULL"),
            ("Bookings", "DriverCharge", "ALTER TABLE `Bookings` ADD COLUMN `DriverCharge` decimal(10,2) NOT NULL DEFAULT 0.00"),
            ("Bookings", "PaymentMethod", "ALTER TABLE `Bookings` ADD COLUMN `PaymentMethod` varchar(40) NULL"),
            ("Bookings", "PickupLocation", "ALTER TABLE `Bookings` ADD COLUMN `PickupLocation` varchar(250) NULL"),
            ("Bookings", "CancellationCharge", "ALTER TABLE `Bookings` ADD COLUMN `CancellationCharge` decimal(10,2) NULL"),
        };

        foreach (var (table, column, alterSql) in statements)
        {
            var exists = await db.Database
                .SqlQueryRaw<int>(
                    "SELECT COUNT(*) AS `Value` FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = {0} AND COLUMN_NAME = {1}",
                    table,
                    column)
                .FirstOrDefaultAsync();

            if (exists == 0)
            {
                await db.Database.ExecuteSqlRawAsync(alterSql);
            }
        }

        await db.Database.ExecuteSqlRawAsync(@"
            CREATE TABLE IF NOT EXISTS `NoticeReadReceipts` (
                `Id` int NOT NULL AUTO_INCREMENT,
                `NoticeId` varchar(30) NOT NULL,
                `UserId` varchar(30) NOT NULL,
                `ReadUtc` datetime(6) NOT NULL,
                PRIMARY KEY (`Id`),
                UNIQUE KEY `IX_NoticeReadReceipts_NoticeId_UserId` (`NoticeId`, `UserId`)
            );");
    }
}
