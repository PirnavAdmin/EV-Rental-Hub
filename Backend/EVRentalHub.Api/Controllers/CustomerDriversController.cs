using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/drivers")]
[AllowAnonymous]
public class CustomerDriversController(ICustomerDriverService driverService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<CustomerDriverDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<CustomerDriverDto>>> GetDrivers(
        [FromQuery] string? employmentType = null,
        [FromQuery] bool availableOnly = true)
        => Ok(await driverService.GetDriversAsync(employmentType, availableOnly));

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(CustomerDriverDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CustomerDriverDto>> GetById(string id)
        => Ok(await driverService.GetDriverByIdAsync(id));
}
