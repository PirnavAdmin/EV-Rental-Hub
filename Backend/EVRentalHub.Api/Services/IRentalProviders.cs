using System.Text.Json;
namespace EVRentalHub.Api.Services;
public interface IRentalProviders
{
    bool MessagingEnabled { get; }
    bool PaymentsEnabled { get; }
    Task SendCode(string kind, string destination, string code);
    Task Confirm(string kind, string destination, string booking, decimal amount);
    Task<JsonElement> Order(string reference, long paise);
    Task<JsonElement> Payments(string orderId);
    Task<JsonElement> Payment(string paymentId);
}
public sealed class DisabledRentalProviders : IRentalProviders
{
    public bool MessagingEnabled => false;
    public bool PaymentsEnabled => false;
    static Exception Disabled() => new InvalidOperationException("Provider not configured.");
    public Task SendCode(string kind, string destination, string code) => throw Disabled();
    public Task Confirm(string kind, string destination, string booking, decimal amount) => throw Disabled();
    public Task<JsonElement> Order(string reference, long paise) => throw Disabled();
    public Task<JsonElement> Payments(string orderId) => throw Disabled();
    public Task<JsonElement> Payment(string paymentId) => throw Disabled();
}
