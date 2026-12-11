using System.Text.Json;
using EVRentalHub.API.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace EVRentalHub.API.Data;

public class EvRentalDbContext(DbContextOptions<EvRentalDbContext> options) : DbContext(options)
{
    public DbSet<AdminUser> Admins => Set<AdminUser>();
    public DbSet<Bike> Bikes => Set<Bike>();
    public DbSet<Rider> Drivers => Set<Rider>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<DeliveryTask> DriverAssignments => Set<DeliveryTask>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<AdminUser>(entity =>
        {
            entity.ToTable("Admins");
            entity.HasIndex(a => a.Email).IsUnique();
            entity.HasIndex(a => a.Phone).IsUnique();
        });

        var featuresConverter = new ValueConverter<List<string>, string>(
            v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
            v => string.IsNullOrWhiteSpace(v) ? new List<string>() : JsonSerializer.Deserialize<List<string>>(v, (JsonSerializerOptions?)null) ?? new List<string>());

        var featuresComparer = new ValueComparer<List<string>>(
            (c1, c2) => (c1 ?? new List<string>()).SequenceEqual(c2 ?? new List<string>()),
            c => c.Aggregate(0, (a, v) => HashCode.Combine(a, v.GetHashCode())),
            c => c.ToList());

        modelBuilder.Entity<Bike>(entity =>
        {
            entity.ToTable("Bikes");
            entity.HasIndex(b => b.RegNo).IsUnique();
            entity.Property(b => b.Features)
                .HasConversion(featuresConverter)
                .Metadata.SetValueComparer(featuresComparer);
        });

        modelBuilder.Entity<Rider>(entity =>
        {
            entity.ToTable("Drivers");
            entity.HasIndex(r => r.Phone).IsUnique();
        });

        var docsConverter = new ValueConverter<List<CustomerDocument>, string>(
            v => JsonSerializer.Serialize(v, (JsonSerializerOptions?)null),
            v => string.IsNullOrWhiteSpace(v) ? new List<CustomerDocument>() : JsonSerializer.Deserialize<List<CustomerDocument>>(v, (JsonSerializerOptions?)null) ?? new List<CustomerDocument>());

        var docsComparer = new ValueComparer<List<CustomerDocument>>(
            (c1, c2) => JsonSerializer.Serialize(c1, (JsonSerializerOptions?)null) == JsonSerializer.Serialize(c2, (JsonSerializerOptions?)null),
            c => JsonSerializer.Serialize(c, (JsonSerializerOptions?)null).GetHashCode(),
            c => c.Select(d => new CustomerDocument { Type = d.Type, Name = d.Name, Status = d.Status }).ToList());

        modelBuilder.Entity<Customer>(entity =>
        {
            entity.ToTable("Customers");
            entity.HasIndex(c => c.Phone).IsUnique();
            entity.Property(c => c.Documents)
                .HasConversion(docsConverter)
                .Metadata.SetValueComparer(docsComparer);
        });

        modelBuilder.Entity<Booking>(entity =>
        {
            entity.ToTable("Bookings");
            entity.HasIndex(b => b.CustomerId);
            entity.HasIndex(b => b.BikeId);
            entity.HasIndex(b => b.AssignedDriverId);
        });

        modelBuilder.Entity<DeliveryTask>(entity =>
        {
            entity.ToTable("DriverAssignments");
            entity.HasIndex(t => t.BookingId);
            entity.HasIndex(t => t.RiderId);
        });
    }
}
