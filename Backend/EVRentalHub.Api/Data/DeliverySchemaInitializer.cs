using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Data;

public static class DeliverySchemaInitializer
{
    public static async Task EnsureDeliverySchemaAsync(AppDbContext db)
    {
        var statements = new (string Table, string Column, string AlterSql)[]
        {
            ("Riders", "Email", "ALTER TABLE `Riders` ADD COLUMN `Email` varchar(150) NULL;"),
            ("Riders", "PasswordHash", "ALTER TABLE `Riders` ADD COLUMN `PasswordHash` varchar(255) NULL;"),
            ("Riders", "IsAvailable", "ALTER TABLE `Riders` ADD COLUMN `IsAvailable` tinyint(1) NOT NULL DEFAULT 1;"),
            ("Riders", "LicenseNumber", "ALTER TABLE `Riders` ADD COLUMN `LicenseNumber` varchar(40) NULL;"),
            ("Tasks", "BookingId", "ALTER TABLE `Tasks` ADD COLUMN `BookingId` varchar(20) NULL;"),
            ("Tasks", "UpdatedAt", "ALTER TABLE `Tasks` ADD COLUMN `UpdatedAt` varchar(30) NULL;")
        };

        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync();
        }

        foreach (var (table, column, alterSql) in statements)
        {
            await using var checkCmd = conn.CreateCommand();
            checkCmd.CommandText = @"
                SELECT COUNT(*)
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = DATABASE()
                  AND TABLE_NAME = @tableName
                  AND COLUMN_NAME = @columnName;";

            var pTable = checkCmd.CreateParameter();
            pTable.ParameterName = "@tableName";
            pTable.Value = table;
            checkCmd.Parameters.Add(pTable);

            var pCol = checkCmd.CreateParameter();
            pCol.ParameterName = "@columnName";
            pCol.Value = column;
            checkCmd.Parameters.Add(pCol);

            var exists = Convert.ToInt32(await checkCmd.ExecuteScalarAsync()) > 0;
            if (!exists)
            {
                await db.Database.ExecuteSqlRawAsync(alterSql);
            }
        }
    }
}
