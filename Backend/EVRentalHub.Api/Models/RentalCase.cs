using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;
namespace EVRentalHub.Api.Models;
[Index(nameof(OrderId), IsUnique = true)]
[Index(nameof(PaymentId), IsUnique = true)]
[Index(nameof(BikeId), nameof(State), nameof(Start), nameof(End))]
public class RentalCase
{
    public Customer Customer { get; set; } = null!;
    public Bike Bike { get; set; } = null!;
    [Key][MaxLength(20)] public string Id { get; set; } = "BK-" + Guid.NewGuid().ToString("N")[..16];
    [MaxLength(20)] public string CustomerId { get; set; } = "";
    [MaxLength(20)] public string BikeId { get; set; } = "";
    [MaxLength(30)] public string State { get; set; } = "Draft";
    public string Payload { get; set; } = "";
    [ConcurrencyCheck] public int Revision { get; set; }
    public DateTime Created { get; set; } = DateTime.UtcNow;
    public DateTime Updated { get; set; } = DateTime.UtcNow;
    public DateTime? Submitted { get; set; }
    public DateTime? Start { get; set; }
    public DateTime? End { get; set; }
    [MaxLength(20)] public string? DriverId { get; set; }
    [MaxLength(64)] public string? OrderId { get; set; }
    [MaxLength(64)] public string? PaymentId { get; set; }
    public long Paise { get; set; }
}
public class ContactProof
{
    public Customer Customer { get; set; } = null!;

    [Key][MaxLength(32)] public string Id { get; set; } = "";
    [MaxLength(20)] public string CustomerId { get; set; } = "";
    public string Destination { get; set; } = "";
    public string Challenge { get; set; } = "";
    public DateTime Sent { get; set; } = DateTime.UtcNow;
    public DateTime? Verified { get; set; }
    public int Attempts { get; set; }
    [ConcurrencyCheck] public int Revision { get; set; }
}
