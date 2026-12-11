using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/delivery")]
[Authorize(Roles = "delivery")]
public class DeliveryProfileController : ControllerBase
{
    private readonly IDeliveryProfileService _profileService;

    public DeliveryProfileController(IDeliveryProfileService profileService)
    {
        _profileService = profileService;
    }

    [HttpGet("profile")]
    public async Task<ActionResult<DeliveryProfileDto>> GetProfile()
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _profileService.GetProfileAsync(riderId));
    }

    [HttpPut("profile")]
    public async Task<ActionResult<DeliveryProfileDto>> UpdateProfile([FromBody] DeliveryProfileUpdateRequest request)
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _profileService.UpdateProfileAsync(riderId, request));
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<DeliveryDashboardDto>> GetDashboard()
    {
        var riderId = GetCurrentRiderId();
        return Ok(await _profileService.GetDashboardAsync(riderId));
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
