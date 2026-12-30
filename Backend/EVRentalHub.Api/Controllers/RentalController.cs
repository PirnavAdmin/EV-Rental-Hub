using System.Security.Claims;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
namespace EVRentalHub.Api.Controllers;
[ApiController, Route("api/customer/applications"), Authorize(Roles = "customer")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(400), ProducesResponseType(401), ProducesResponseType(404)]
public class RentalController(RentalWorkflow flow) : ControllerBase
{
    string Owner => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();
    [HttpGet] public Task<object> List() => flow.List(Owner, false);
    [HttpGet("{id}")] public async Task<object> Get(string id) => await flow.View(await flow.Load(Owner, id), false);
    [HttpGet("{id}/documents/{kind}")]
    public async Task<IActionResult> Preview(string id, string kind)
    {
        var (bytes, mime) = await flow.Preview(await flow.Load(Owner, id), kind);
        return File(bytes, mime);
    }
    [HttpPost("bike/{bike}")] public Task<object> Create(string bike, AgreementInput agreement) => flow.Create(Owner, bike, agreement);
    [HttpPut("{id}")] public async Task<object> Update(string id, DraftInput input) => await flow.Update(await flow.Load(Owner, id), input);
    [HttpDelete("{id}")] public async Task Delete(string id) => await flow.Delete(await flow.Load(Owner, id));
    [HttpPost("{id}/estimate")] public async Task<object> Estimate(string id, DraftInput input) => await flow.Estimate(await flow.Load(Owner, id), input);
    [HttpPost("{id}/submit")] public async Task<object> Submit(string id, Declaration input) => await flow.Submit(await flow.Load(Owner, id), input);
    [HttpPost("contact/{kind}/send")] public Task<object> Send(string kind, ChallengeInput input) => flow.Contact(Owner, kind, input, false);
    [HttpPost("contact/{kind}/verify")] public Task<object> Verify(string kind, ChallengeInput input) => flow.Contact(Owner, kind, input, true);
    [HttpPost("{id}/documents/{kind}"), RequestSizeLimit(5300000)] public async Task<object> Upload(string id, string kind, int revision, IFormFile file) => await flow.Document(await flow.Load(Owner, id), kind, revision, file);
    [HttpDelete("{id}/documents/{kind}")] public async Task<object> Remove(string id, string kind, int revision) => await flow.Document(await flow.Load(Owner, id), kind, revision, null);
    [HttpPost("{id}/order")] public Task<object> Order(string id) => flow.Order(Owner, id);
    [HttpPost("{id}/verify")] public Task VerifyPayment(string id, CheckoutProof input) => flow.Verify(Owner, id, input);
    [HttpGet("{id}/receipt")] public async Task<IActionResult> Receipt(string id) => File(await flow.Receipt(await flow.Load(Owner, id)), "text/plain", id + ".txt");
    [AllowAnonymous, HttpPost("/api/payments/webhook"), RequestSizeLimit(262144)]
    public async Task Webhook()
    {
        using var stream = new MemoryStream();
        await Request.Body.CopyToAsync(stream);
        await flow.Webhook(stream.ToArray(), Request.Headers["X-Razorpay-Signature"].ToString());
    }
}
[ApiController, Route("api/admin/kyc/applications"), Authorize(Roles = "admin")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
[ProducesResponseType(400), ProducesResponseType(401), ProducesResponseType(404)]
public class ReviewRentalController(RentalWorkflow flow) : ControllerBase
{
    string Owner => User.FindFirstValue(ClaimTypes.NameIdentifier) ?? throw new UnauthorizedAccessException();
    [HttpGet] public Task<object> List() => flow.List(Owner, true);
    [HttpGet("{id}")] public async Task<object> Get(string id) => await flow.View(await flow.Load(Owner, id, true), true);
    [HttpGet("{id}/documents/{kind}")]
    public async Task<IActionResult> Preview(string id, string kind)
    {
        var (bytes, mime) = await flow.Preview(await flow.Load(Owner, id, true), kind);
        return File(bytes, mime);
    }
    [HttpPost("{id}/review")] public async Task<object> Review(string id, ReviewInput input) => await flow.Review(await flow.Load(Owner, id, true), Owner, input);
}
