using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/delivery/availability")]
[Authorize(Roles = "delivery")]
public class DeliveryAvailabilityController : ControllerBase
{
    private readonly IDeliveryProfileService _profileService;

    public DeliveryAvailabilityController(IDeliveryProfileService profileService)
    {
        _profileService = profileService;
    }

    [HttpPatch]
    public async Task<ActionResult<DeliveryAvailabilityResponse>> UpdateAvailability([FromBody] DeliveryAvailabilityRequest request)
    {
        var riderId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Driver identity missing from token.");

        return Ok(await _profileService.UpdateAvailabilityAsync(riderId, request));
    }
}
