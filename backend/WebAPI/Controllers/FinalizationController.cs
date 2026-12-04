using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Volunteer.Application.Features.Finalization;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/activities")]
[Authorize(Policy = "OrganizerOnly")]
public sealed class FinalizationController(IFinalizationService finalizationService) : ControllerBase
{
    [HttpPost("{activityId:guid}/finalize")]
    [ProducesResponseType<FinalizeActivityResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<FinalizeActivityResponse>> Finalize(
        Guid activityId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] FinalizeActivityRequest? request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await finalizationService.FinalizeActivityAsync(activityId, request, cancellationToken));
}
