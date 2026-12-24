using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace EVRentalHub.Api.Data;

public class RepairShift
{
    [MaxLength(40)] public string Id { get; set; } = "";
    [MaxLength(20)] public string? Account { get; set; }
    public string? Opens { get; set; }
    public string? Closes { get; set; }
    [ConcurrencyCheck] public string? Job { get; set; }
}
public class RepairCode
{
    [MaxLength(40)] public string Id { get; set; } = "";
    public string Secret { get; set; } = "";
    [ConcurrencyCheck] public DateTime Sent { get; set; }
    [ConcurrencyCheck] public int Attempts { get; set; }
}
public class TechnicianPortrait
{
    [MaxLength(40)] public string Id { get; set; } = "";
    public string DataUrl { get; set; } = "";
}

[Index(nameof(Phone), IsUnique = true)]
public class ServiceTechnician
{
    [MaxLength(40)] public string Id { get; set; } = "";
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public string? Account { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string? Opens { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string? Closes { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped] public bool Busy { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped] public bool OutsideHours { get; set; }
    [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string? Photo { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = "";
    [RegularExpression(@"^[6-9]\d{9}$")] public string Phone { get; set; } = "";
    [Required, MaxLength(120)] public string Area { get; set; } = "";
    [RegularExpression(@"^[1-9]\d{5}(,\s*[1-9]\d{5})*$"), MaxLength(240)] public string Pins { get; set; } = "";
    [Range(0, 80)] public int Years { get; set; }
    [Required, MaxLength(120)] public string Specialty { get; set; } = "";
    [Range(-90,90)] public double? Lat { get; set; }
    [Range(-180,180)] public double? Lng { get; set; }
    public bool Active { get; set; }
    public bool Available { get; set; }
    [ConcurrencyCheck] public int Revision { get; set; }
}

[Index(nameof(OpenBooking), IsUnique = true)]
[Index(nameof(Owner))]
public class ServiceTicket
{
    [MaxLength(40)] public string Id { get; set; } = "";
    [MaxLength(20)] public string Owner { get; set; } = "";
    [MaxLength(20)] public string? OpenBooking { get; set; }
    [MaxLength(40)] public string? RatedTechnician { get; set; }
    public int? Stars { get; set; }
    [MaxLength(100)] public string? PaymentReference { get; set; }
    public string Payload { get; set; } = "";
    [ConcurrencyCheck] public int Revision { get; set; }
    public DateTime Created { get; set; }
}

public class ServiceEvidence
{
    [MaxLength(40)] public string Id { get; set; } = "";
    public string Images { get; set; } = "";
}

public static class BikeServiceSchema
{
    public static async Task EnsureAsync(AppDbContext db)
    {
        await SupportSchema.EnsureAsync(db);
        await LoyaltySchema.EnsureAsync(db);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS RepairShifts (
              Id varchar(40) PRIMARY KEY, Account varchar(20) NULL UNIQUE, Opens varchar(5), Closes varchar(5), Job varchar(40)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS RepairCodes (
              Id varchar(40) PRIMARY KEY, Secret longtext NOT NULL, Sent datetime(6), Attempts int NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS ServiceTechnicians (
              Id varchar(40) PRIMARY KEY, Name varchar(100) NOT NULL, Phone varchar(10) NOT NULL UNIQUE,
              Area varchar(120) NOT NULL, Pins varchar(240) NOT NULL, Years int NOT NULL,
              Specialty varchar(120) NOT NULL, Lat double NULL, Lng double NULL,
              Active tinyint(1) NOT NULL, Available tinyint(1) NOT NULL, Revision int NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS ServiceTickets (
              Id varchar(40) PRIMARY KEY, Owner varchar(20) NOT NULL, OpenBooking varchar(20) NULL UNIQUE,
              RatedTechnician varchar(40) NULL, Stars int NULL, PaymentReference varchar(100) NULL,
              Payload longtext NOT NULL, Revision int NOT NULL, Created datetime(6) NOT NULL, INDEX(Owner)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS TechnicianPortraits (
              Id varchar(40) PRIMARY KEY, DataUrl longtext NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS ServiceImages (
              Id varchar(40) PRIMARY KEY, Images longtext NOT NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
            """);
    }
}
