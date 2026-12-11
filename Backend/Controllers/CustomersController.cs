using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/customers")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class CustomersController(ICustomerService customerService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<Customer>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Customer>>> GetAll(
        [FromQuery] string? status,
        [FromQuery] string? kycStatus,
        [FromQuery] string? search)
    {
        return Ok(await customerService.GetAllAsync(status, kycStatus, search));
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Customer), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Customer>> GetById(string id)
    {
        return Ok(await customerService.GetByIdAsync(id));
    }

    [HttpPut("{id}")]
    [ProducesResponseType(typeof(Customer), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Customer>> Update(string id, [FromBody] UpdateCustomerRequest request)
    {
        return Ok(await customerService.UpdateAsync(id, request));
    }

    [HttpPatch("{id}/status")]
    [ProducesResponseType(typeof(Customer), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Customer>> UpdateStatus(string id, [FromBody] UpdateCustomerStatusRequest request)
    {
        return Ok(await customerService.UpdateStatusAsync(id, request.Status));
    }
}
