using System.Security.Claims;
using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/profile")]
[Authorize(Roles = "customer")]
public class CustomerProfileController(ICustomerProfileService profileService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(CustomerProfileDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerProfileDto>> GetProfile()
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await profileService.GetProfileAsync(customerId));
    }

    [HttpPut]
    [ProducesResponseType(typeof(CustomerProfileDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<CustomerProfileDto>> UpdateProfile([FromBody] UpdateCustomerProfileRequest request)
    {
        var customerId = User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? throw new UnauthorizedAccessException("Customer identity not found in token.");
        return Ok(await profileService.UpdateProfileAsync(customerId, request));
    }
}
