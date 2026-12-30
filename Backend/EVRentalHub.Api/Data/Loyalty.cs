using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.Api.Data;

[Index(nameof(Code),IsUnique=true)]
public class LoyaltyAccount
{
    [MaxLength(20)] public string Id {get;set;}="";
    [MaxLength(16)] public string Code {get;set;}="EV"+Convert.ToHexString(System.Security.Cryptography.RandomNumberGenerator.GetBytes(6));
    [MaxLength(20)] public string? Sponsor {get;set;}
    public DateTime? Linked {get;set;}
    [MaxLength(60)] public string? Plan {get;set;}
    public DateTime? UntilUtc {get;set;}
    [ConcurrencyCheck] public int Revision {get;set;}
}

[Index(nameof(Owner))]
[Index(nameof(Reference),IsUnique=true)]
public class LoyaltyEntry
{
    [MaxLength(24)] public string Id {get;set;}="LR-"+Guid.NewGuid().ToString("N")[..20];
    [MaxLength(20)] public string Owner {get;set;}="";
    [MaxLength(60)] public string Benefit {get;set;}="";
    [MaxLength(60)] public string Previous {get;set;}="";
    [MaxLength(100)] public string? Reference {get;set;}
    [ConcurrencyCheck,MaxLength(20)] public string Status {get;set;}="Pending";
    public decimal Fee {get;set;}
    public int Points {get;set;}
    public DateTime Created {get;set;}=DateTime.UtcNow;
    public DateTime? Processed {get;set;}
}

public static class LoyaltySchema
{
    public static async Task EnsureAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS LoyaltyAccounts (
          Id varchar(20) PRIMARY KEY, Code varchar(16) NOT NULL UNIQUE, Sponsor varchar(20) NULL,
          Linked datetime(6) NULL, Plan varchar(60) NULL, UntilUtc datetime(6) NULL, Revision int NOT NULL, INDEX(Sponsor)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS LoyaltyEntries (
          Id varchar(24) PRIMARY KEY, Owner varchar(20) NOT NULL, Benefit varchar(60) NOT NULL,
          Previous varchar(60) NOT NULL, Reference varchar(100) NULL UNIQUE, Status varchar(20) NOT NULL,
          Fee decimal(12,2) NOT NULL, Points int NOT NULL, Created datetime(6) NOT NULL,
          Processed datetime(6) NULL, INDEX(Owner)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
    }
}
