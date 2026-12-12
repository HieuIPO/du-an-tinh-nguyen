using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Features.Profile;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/me")]
[Authorize]
public sealed class ProfileController(IProfileService profileService) : ControllerBase
{
    [HttpGet("profile")]
    [ProducesResponseType<MyProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MyProfileResponse>> GetProfile(CancellationToken cancellationToken)
        => this.ToActionResult(await profileService.GetMyProfileAsync(cancellationToken));

    [HttpPatch("profile")]
    [ProducesResponseType<MyProfileResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<MyProfileResponse>> UpdateProfile(
        [FromBody] UpdateMyProfileRequest request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await profileService.UpdateMyProfileAsync(request, cancellationToken));
}
