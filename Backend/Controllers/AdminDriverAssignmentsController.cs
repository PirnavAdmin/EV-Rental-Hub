using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/driver-assignments")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class AdminDriverAssignmentsController(IDriverAssignmentService assignmentService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<DeliveryTask>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<DeliveryTask>>> GetAll(
        [FromQuery] string? driverId,
        [FromQuery] string? bookingId,
        [FromQuery] string? status)
    {
        return Ok(await assignmentService.GetAllAsync(driverId, bookingId, status));
    }

    [HttpGet("check-availability/{driverId}")]
    [ProducesResponseType(typeof(DriverAvailabilityResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DriverAvailabilityResponse>> CheckAvailability(string driverId)
    {
        return Ok(await assignmentService.CheckDriverAvailabilityAsync(driverId));
    }

    [HttpPost]
    [ProducesResponseType(typeof(DeliveryTask), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DeliveryTask>> AssignDriver([FromBody] AssignDriverRequest request)
    {
        var task = await assignmentService.AssignDriverAsync(request);
        return Created($"/api/admin/driver-assignments?bookingId={task.BookingId}", task);
    }

    [HttpPatch("{taskId}/status")]
    [ProducesResponseType(typeof(DeliveryTask), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<DeliveryTask>> UpdateStatus(string taskId, [FromBody] UpdateDriverAssignmentStatusRequest request)
    {
        return Ok(await assignmentService.UpdateStatusAsync(taskId, request));
    }
}
