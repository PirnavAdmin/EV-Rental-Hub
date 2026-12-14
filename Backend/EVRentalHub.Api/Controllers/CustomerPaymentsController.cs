using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/payments")]
[Authorize(Roles = "customer")]
public class CustomerPaymentsController(ICustomerPaymentService paymentService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<CustomerPaymentDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CustomerPaymentDto>>> GetMyPayments()
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await paymentService.GetMyPaymentsAsync(customerId));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(CustomerPaymentDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerPaymentDto>> GetById(string id)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await paymentService.GetPaymentByIdAsync(customerId, id));
    }

    [HttpPost]
    [ProducesResponseType(typeof(CustomerPaymentDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<CustomerPaymentDto>> Create([FromBody] CreateCustomerPaymentRequest request)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        var payment = await paymentService.CreatePaymentAsync(customerId, request);
        return CreatedAtAction(nameof(GetById), new { id = payment.Id }, payment);
    }

    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(CustomerPaymentDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerPaymentDto>> UpdateStatus(string id, [FromBody] UpdateCustomerPaymentStatusRequest request)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await paymentService.UpdatePaymentStatusAsync(customerId, id, request.Status));
    }
}
