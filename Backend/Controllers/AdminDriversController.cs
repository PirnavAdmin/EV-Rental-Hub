using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/drivers")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class AdminDriversController(IDriverService driverService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<Rider>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Rider>>> GetAll(
        [FromQuery] string? employmentType,
        [FromQuery] bool? isAvailable,
        [FromQuery] string? status,
        [FromQuery] string? search)
    {
        return Ok(await driverService.GetAllAsync(employmentType, isAvailable, status, search));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Rider), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Rider>> GetById(string id)
    {
        return Ok(await driverService.GetByIdAsync(id));
    }

    [HttpPost]
    [ProducesResponseType(typeof(Rider), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<Rider>> Create([FromBody] CreateDriverRequest request)
    {
        var driver = await driverService.CreateAsync(request);
        return CreatedAtAction(nameof(GetById), new { id = driver.Id }, driver);
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(Rider), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Rider>> Update(string id, [FromBody] UpdateDriverRequest request)
    {
        return Ok(await driverService.UpdateAsync(id, request));
    }

    [HttpDelete("{id}")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(string id)
    {
        await driverService.DeleteAsync(id);
        return Ok(new { success = true, message = $"Driver '{id}' deleted successfully." });
    }

    [HttpPatch("{id}/employment-type")]
    [ProducesResponseType(typeof(Rider), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Rider>> UpdateEmploymentType(string id, [FromBody] UpdateDriverEmploymentTypeRequest request)
    {
        return Ok(await driverService.UpdateEmploymentTypeAsync(id, request.EmploymentType));
    }

    [HttpPatch("{id}/availability")]
    [ProducesResponseType(typeof(Rider), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Rider>> UpdateAvailability(string id, [FromBody] UpdateDriverAvailabilityRequest request)
    {
        return Ok(await driverService.UpdateAvailabilityAsync(id, request));
    }
}
