using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace EVRentalHub.Api.Data;

[Index(nameof(Owner))]
public class HelpThread
{
    [MaxLength(20)] public string Id {get;set;}="";
    [MaxLength(20)] public string Owner {get;set;}="";
    [MaxLength(16)] public string Kind {get;set;}="";
    [MaxLength(150)] public string Subject {get;set;}="";
    [MaxLength(2)] public string Language {get;set;}="";
    [ConcurrencyCheck,MaxLength(20)] public string Status {get;set;}="Open";
    public DateTime Updated {get;set;}
    [ConcurrencyCheck] public int? Rating {get;set;}
    public int Photos {get;set;}
    public string? Evidence {get;set;}
}
[Index(nameof(Thread))]
public class HelpPost
{
    public long Id {get;set;}
    [MaxLength(20)] public string Thread {get;set;}="";
    [MaxLength(16)] public string Sender {get;set;}="";
    [MaxLength(1000)] public string Body {get;set;}="";
    public DateTime Sent {get;set;}
}
public class HelpAgent
{
    [MaxLength(64)] public string Id {get;set;}="";
    public DateTime UntilUtc {get;set;}
}
public class TrustedContact
{
    [MaxLength(32)] public string Id {get;set;}=Guid.NewGuid().ToString("N");
    [MaxLength(20)] public string Owner {get;set;}="";
    [MaxLength(60)] public string Name {get;set;}="";
    [MaxLength(16)] public string Phone {get;set;}="";
}
public static class SupportSchema
{
    public static async Task EnsureAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS TrustedContacts (
          Id varchar(32) PRIMARY KEY, Owner varchar(20) NOT NULL, Name varchar(60) NOT NULL,
          Phone varchar(16) NOT NULL, UNIQUE(Owner,Phone)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS HelpThreads (
          Id varchar(20) PRIMARY KEY, Owner varchar(20) NOT NULL, Kind varchar(16) NOT NULL,
          Subject varchar(150) NOT NULL, Language varchar(2) NOT NULL, Status varchar(20) NOT NULL,
          Updated datetime(6) NOT NULL, Rating int NULL, Photos int NOT NULL, Evidence longtext NULL, INDEX(Owner)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS HelpPosts (
          Id bigint PRIMARY KEY AUTO_INCREMENT, Thread varchar(20) NOT NULL, Sender varchar(16) NOT NULL,
          Body varchar(1000) NOT NULL, Sent datetime(6) NOT NULL, INDEX(Thread)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
        await db.Database.ExecuteSqlRawAsync("""
        CREATE TABLE IF NOT EXISTS HelpAgents (Id varchar(64) PRIMARY KEY, UntilUtc datetime(6) NOT NULL)
        ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        """);
    }
}
