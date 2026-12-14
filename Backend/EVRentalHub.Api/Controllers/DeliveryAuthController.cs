using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/delivery/auth")]
public class DeliveryAuthController : ControllerBase
{
    private readonly IDeliveryAuthService _authService;

    public DeliveryAuthController(IDeliveryAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<ActionResult<DeliveryAuthResponse>> Register([FromBody] DeliveryRegisterRequest request)
    {
        var result = await _authService.RegisterAsync(request);
        return Created($"/api/delivery/profile", result);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<DeliveryAuthResponse>> Login([FromBody] DeliveryLoginRequest request)
    {
        var result = await _authService.LoginAsync(request);
        return Ok(result);
    }
}
