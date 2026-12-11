using EVRentalHub.Api.DTOs;
using EVRentalHub.Api.Models;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace EVRentalHub.Api.Controllers;

[ApiController]
[Route("api/customer/bikes")]
[AllowAnonymous]
public class CustomerBikesController(ICustomerBikeService bikeService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(List<Bike>), StatusCodes.Status200OK)]
    public async Task<ActionResult<List<Bike>>> Browse([FromQuery] CustomerBikeFilterQuery query)
        => Ok(await bikeService.BrowseBikesAsync(query));

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(Bike), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<Bike>> GetById(string id)
        => Ok(await bikeService.GetBikeByIdAsync(id));

    [HttpGet("{id}/availability")]
    [ProducesResponseType(typeof(BikeAvailabilityDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<BikeAvailabilityDto>> CheckAvailability(string id)
        => Ok(await bikeService.CheckAvailabilityAsync(id));
}
