using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/auth")]
public class CustomerAuthController(ICustomerAuthService authService) : ControllerBase
{
    [AllowAnonymous]
    [HttpPost("register")]
    [ProducesResponseType(typeof(CustomerAuthResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<CustomerAuthResponse>> Register([FromBody] CustomerRegisterRequest request)
    {
        var result = await authService.RegisterAsync(request);
        return Created("/api/customer/profile", result);
    }

    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(CustomerAuthResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<CustomerAuthResponse>> Login([FromBody] CustomerLoginRequest request)
    {
        var result = await authService.LoginAsync(request);
        return Ok(result);
    }
}
