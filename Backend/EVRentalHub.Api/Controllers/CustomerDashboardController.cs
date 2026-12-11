using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/dashboard")]
[Authorize(Roles = "customer")]
public class CustomerDashboardController(ICustomerDashboardService dashboardService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(CustomerDashboardDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerDashboardDto>> GetDashboard()
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await dashboardService.GetDashboardAsync(customerId));
    }
}
