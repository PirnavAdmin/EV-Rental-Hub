using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EVRentalHub.Api.Models;
using Microsoft.EntityFrameworkCore;
namespace EVRentalHub.Api.Services;
public partial class RentalWorkflow
{
    void Signature(string secret, byte[] raw, string signature)
    {
        var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(Setting(secret)), raw);
        Require(signature.Length == 64 && signature.All(Uri.IsHexDigit) && CryptographicOperations.FixedTimeEquals(expected, Convert.FromHexString(signature)), "Invalid signature.");
    }
    async Task<RentalCase> Locked(string owner, string id)
    {
        var r = await Load(owner, id);
        await db.Database.ExecuteSqlInterpolatedAsync($"SELECT Id FROM Bikes WHERE Id={r.BikeId} FOR UPDATE");
        if (r.DriverId != null) await db.Database.ExecuteSqlInterpolatedAsync($"SELECT Id FROM Riders WHERE Id={r.DriverId} FOR UPDATE");
        await db.Entry(r).ReloadAsync();
        await db.Entry(r.Bike).ReloadAsync();
        await db.Entry(r.Customer).ReloadAsync();
        return r;
    }
    public async Task<object> Order(string owner, string id)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
        var r = await Locked(owner, id);
        var d = Read(r);
        await Eligible(r, d);

        if (r.OrderId == null)
        {
            r.State = "Creating";
            await Save(r, d);
            await tx.CommitAsync();
            var order = await providers.Order(r.Id, r.Paise);
            Require(order.GetProperty("amount").GetInt64() == r.Paise && order.GetProperty("currency").GetString() == "INR" &&
                order.GetProperty("receipt").GetString() == r.Id, "Order mismatch.");
            r.OrderId = order.GetProperty("id").GetString()!;
            r.State = "Payment Pending";
            await Save(r, d);
        }
        else
        {
            var list = await providers.Payments(r.OrderId);
            Require(list.GetProperty("items").EnumerateArray().All(x => x.GetProperty("status").GetString() == "failed"), "Payment processing. Refresh before retrying.");
        }
        if (db.Database.CurrentTransaction != null) await tx.CommitAsync();
        return new { key = Setting("KeyId"), order_id = r.OrderId, amount = r.Paise, currency = "INR" };
    }
    public async Task Verify(string owner, string id, CheckoutProof proof)
    {
        var row = await Load(owner, id);
        Require(row.OrderId != null && row.OrderId == proof.OrderId, "Order mismatch.");
        Signature("KeySecret", Encoding.UTF8.GetBytes(row.OrderId + "|" + proof.PaymentId), proof.Signature);
        await Capture(proof.OrderId, proof.PaymentId);
    }
    public async Task Webhook(byte[] body, string signature)
    {
        Signature("WebhookSecret", body, signature);
        using var json = JsonDocument.Parse(body);
        if (json.RootElement.GetProperty("event").GetString() != "payment.captured") return;
        var p = json.RootElement.GetProperty("payload").GetProperty("payment").GetProperty("entity");
        await Capture(p.GetProperty("order_id").GetString()!, p.GetProperty("id").GetString()!);
    }
    async Task Capture(string order, string payment)
    {
        Require(!string.IsNullOrEmpty(order) && !string.IsNullOrEmpty(payment), "Missing identifiers.");

        var p = await providers.Payment(payment);
        Require(p.GetProperty("id").GetString() == payment && p.GetProperty("order_id").GetString() == order &&
            p.GetProperty("currency").GetString() == "INR" && p.GetProperty("status").GetString() == "captured", "Awaiting gateway capture.");
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
        var match = await db.RentalCases.AsNoTracking().SingleAsync(x => x.OrderId == order);
        var r = await Locked(match.CustomerId, match.Id);
        if (r.PaymentId == payment) return;
        Require(r.OrderId == order && r.Paise == p.GetProperty("amount").GetInt64() && r.PaymentId == null, "Payment mismatch.");
        var d = Read(r);
        r.PaymentId = payment;
        try { await Eligible(r, d); }
        catch (ArgumentException)
        {
            r.State = "Reconciliation";
            await Save(r, d);
            await tx.CommitAsync();
            return;
        }
        var q = d.Price!;
        db.Bookings.Add(new Booking
        {
            Id = r.Id,
            CustomerId = r.CustomerId,
            CustomerName = r.Customer.Name,
            BikeId = r.BikeId,
            BikeName = r.Bike.Name,
            BikeImage = r.Bike.Image,
            HubId = r.Bike.HubId,
            Start = r.Start!.Value.ToString("yyyy-MM-ddTHH:mm"),
            End = r.End!.Value.ToString("yyyy-MM-ddTHH:mm"),
            Plan = d.Get("plan"),
            Amount = q.TotalRentalAmount,
            Deposit = q.DepositAmount,
            Status = "Upcoming",
            PaymentStatus = "Paid",
            CreatedAt = India.ToString("yyyy-MM-dd"),
            Fulfilment = d.Get("delivery") == "yes" ? "Doorstep delivery" : "Hub pickup",
            Address = d.Get("delivery") == "yes" ? d.Get("address") : "",
            WithDriver = r.DriverId != null,
            DriverId = r.DriverId,
            DriverCharge = q.DriverCharge,
            DriverName = r.DriverId == null ? null : (await db.Riders.SingleAsync(x => x.Id == r.DriverId)).Name
        });
        db.Payments.Add(new Payment
        {
            Id = "PAY-" + r.Id[3..],
            Customer = r.Customer.Name,
            BookingId = r.Id,
            Amount = q.TotalPayable,
            Method = p.GetProperty("method").GetString() switch { "upi" => "UPI", "netbanking" => "Net banking", "card" => "Card", _ => "Gateway" },
            Status = "Paid",
            Date = India.ToString("yyyy-MM-dd"),
            Type = "Rental"
        });
        r.State = "Confirmed";
        r.Customer.Spend += q.TotalRentalAmount;
        await Save(r, d);
        await tx.CommitAsync();
        foreach (var kind in new[] { "phone", "email" })
        {
            try { await providers.Confirm(kind, d.Get(kind), r.Id, q.TotalPayable); }
            catch (Exception) { db.Notifications.Add(new Notice { Title = "Confirmation delivery unverified", Id = "N-" + Guid.NewGuid().ToString("N")[..20], Body = r.Id + " / " + kind }); await db.SaveChangesAsync(); }
        }
    }
    public async Task<byte[]> Receipt(RentalCase r)
    {
        Require(r.State == "Confirmed" && r.PaymentId != null, "No confirmed payment.");
        var b = await db.Bookings.SingleAsync(x => x.Id == r.Id && x.CustomerId == r.CustomerId);
        var p = await db.Payments.SingleAsync(x => x.BookingId == b.Id);
        return Encoding.UTF8.GetBytes($"EV Rental Hub\nBooking {r.Id} • {b.Status}\n{b.BikeName} • {b.Plan}\n{b.Start} to {b.End} IST\n{b.Fulfilment} • {b.HubId}\nRental INR {b.Amount:F2}\nDeposit INR {b.Deposit:F2}\nTotal INR {p.Amount:F2} • {p.Status} • {p.Date} • {p.Method}\nTransaction {r.PaymentId}");
    }
}
