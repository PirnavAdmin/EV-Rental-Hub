using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/bikes")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class BikesController(IBikeService bikeService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<Bike>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Bike>>> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? category,
        [FromQuery] string? search)
    {
        return Ok(await bikeService.GetAllAsync(status, category, search));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Bike), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Bike>> GetById(string id)
    {
        return Ok(await bikeService.GetByIdAsync(id));
    }

    [HttpPost]
    [ProducesResponseType(typeof(Bike), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<Bike>> Create([FromBody] CreateBikeRequest request)
    {
        var bike = await bikeService.CreateAsync(request);
        return CreatedAtAction(nameof(GetById), new { id = bike.Id }, bike);
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(Bike), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Bike>> Update(string id, [FromBody] UpdateBikeRequest request)
    {
        return Ok(await bikeService.UpdateAsync(id, request));
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string id)
    {
        await bikeService.DeleteAsync(id);
        return Ok(new { success = true, message = $"Bike '{id}' deleted successfully." });
    }

    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(Bike), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Bike>> UpdateStatus(string id, [FromBody] UpdateBikeStatusRequest request)
    {
        return Ok(await bikeService.UpdateStatusAsync(id, request.Status));
    }
}
