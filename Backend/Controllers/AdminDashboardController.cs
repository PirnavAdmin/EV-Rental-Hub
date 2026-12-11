using EVRentalHub.API.Models;
using EVRentalHub.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.API.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[Authorize(Roles = DomainConstants.AdminRole)]
public class AdminDashboardController(IDashboardService dashboardService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(AdminDashboardDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<AdminDashboardDto>> GetOverview()
    {
        var overview = await dashboardService.GetOverviewAsync();
        return Ok(overview);
    }
}
