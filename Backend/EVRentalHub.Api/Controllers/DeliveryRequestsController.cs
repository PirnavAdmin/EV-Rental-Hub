using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/delivery/requests")]
[Authorize(Roles = "delivery")]
public class DeliveryRequestsController : ControllerBase
{
    private readonly IDeliveryOperationsService _operations;

    public DeliveryRequestsController(IDeliveryOperationsService operations)
    {
        _operations = operations;
    }

    [HttpGet]
    public async Task<ActionResult<List<DeliveryTaskDto>>> GetAssignedRequests([FromQuery] string? status = null)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.GetAssignedRequestsAsync(riderId, status));
    }

    [HttpGet("history")]
    public async Task<ActionResult<List<DeliveryTaskDto>>> GetDeliveryHistory()
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.GetDeliveryHistoryAsync(riderId));
    }

    [HttpGet("bookings/{bookingId}")]
    public async Task<ActionResult<DeliveryBookingDetailDto>> GetBookingDetails(string bookingId)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.GetBookingDetailsAsync(riderId, bookingId));
    }

    [HttpGet("{taskId}")]
    public async Task<ActionResult<DeliveryTaskDto>> GetTaskDetails(string taskId)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.GetTaskDetailsAsync(riderId, taskId));
    }

    [HttpPost("{taskId}/accept")]
    public async Task<ActionResult<DeliveryTaskDto>> AcceptRequest(string taskId, [FromBody] DeliveryDecisionRequest? request = null)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.AcceptRequestAsync(riderId, taskId, request));
    }

    [HttpPost("{taskId}/reject")]
    public async Task<ActionResult<DeliveryTaskDto>> RejectRequest(string taskId, [FromBody] DeliveryDecisionRequest? request = null)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.RejectRequestAsync(riderId, taskId, request));
    }

    [HttpPatch("{taskId}/status")]
    public async Task<ActionResult<DeliveryTaskDto>> UpdateStatus(string taskId, [FromBody] DeliveryStatusUpdateRequest request)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _operations.UpdateDeliveryStatusAsync(riderId, taskId, request));
    }

    private string GetCurrentRiderId()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(id))
        {
            throw new UnauthorizedAccessException("Driver identity missing from token.");
        }
        return id;
    }
}
