using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/bookings")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class BookingsController(IBookingService bookingService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<Booking>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Booking>>> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? approvalStatus,
        [FromQuery] string? search)
    {
        return Ok(await bookingService.GetAllAsync(status, approvalStatus, search));
    }

    [HttpGet("history")]
    [ProducesResponseType(typeof(List<Booking>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Booking>>> GetHistory(
        [FromQuery] string? customerId,
        [FromQuery] string? bikeId)
    {
        return Ok(await bookingService.GetHistoryAsync(customerId, bikeId));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Booking), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Booking>> GetById(string id)
    {
        return Ok(await bookingService.GetByIdAsync(id));
    }

    [HttpPatch("{id}/decision")]
    [ProducesResponseType(typeof(Booking), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Booking>> Decide(string id, [FromBody] BookingDecisionRequest request)
    {
        return Ok(await bookingService.DecideAsync(id, request));
    }

    [HttpPatch("{id}/cancel")]
    [ProducesResponseType(typeof(Booking), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Booking>> Cancel(string id, [FromBody] CancelBookingRequest? request = null)
    {
        return Ok(await bookingService.CancelAsync(id, request));
    }
}
