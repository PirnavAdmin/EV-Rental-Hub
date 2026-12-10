using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/bookings")]
[Authorize(Roles = "customer")]
public class CustomerBookingsController(ICustomerBookingService bookingService) : ControllerBase
{
    [AllowAnonymous]
    [HttpPost("estimate")]
    [ProducesResponseType(typeof(CustomerBookingEstimateResponse), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerBookingEstimateResponse>> Estimate([FromBody] CustomerBookingEstimateRequest request)
        => Ok(await bookingService.EstimateAsync(request));

    [HttpPost]
    [ProducesResponseType(typeof(CustomerBookingDto), StatusCodes.Status201Created)]
    public async Task<ActionResult<CustomerBookingDto>> Create([FromBody] CreateCustomerBookingRequest request)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        var booking = await bookingService.CreateBookingAsync(customerId, request);
        return CreatedAtAction(nameof(GetById), new { id = booking.Id }, booking);
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<CustomerBookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CustomerBookingDto>>> GetMyBookings()
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await bookingService.GetMyBookingsAsync(customerId));
    }

    [HttpGet("history")]
    [ProducesResponseType(typeof(List<CustomerBookingDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CustomerBookingDto>>> GetHistory()
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await bookingService.GetBookingHistoryAsync(customerId));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(CustomerBookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerBookingDto>> GetById(string id)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await bookingService.GetBookingByIdAsync(customerId, id));
    }

    [HttpPatch("{id}/cancel")]
    [ProducesResponseType(typeof(CustomerBookingDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerBookingDto>> Cancel(string id)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await bookingService.CancelBookingAsync(customerId, id));
    }
}
