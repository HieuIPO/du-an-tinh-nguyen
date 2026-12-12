using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Features.Registrations;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1")]
[Authorize]
public sealed class RegistrationsController(IRegistrationService registrationService) : ControllerBase
{
    [HttpPost("activities/{activityId:guid}/registrations")]
    [Authorize(Policy = "StudentOnly")]
    [ProducesResponseType<RegistrationResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RegistrationResponse>> Register(Guid activityId, CancellationToken cancellationToken)
    {
        var result = await registrationService.RegisterAsync(activityId, cancellationToken);
        if (!result.IsSuccess)
        {
            return this.ToProblemActionResult(result.Error!);
        }

        return StatusCode(StatusCodes.Status201Created, result.Value);
    }

    [HttpGet("activities/{activityId:guid}/registrations")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<IReadOnlyList<RegistrationResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<RegistrationResponse>>> GetByActivity(Guid activityId, CancellationToken cancellationToken)
        => this.ToActionResult(await registrationService.GetActivityRegistrationsAsync(activityId, cancellationToken));

    [HttpPatch("registrations/{registrationId:guid}/status")]
    [ProducesResponseType<RegistrationResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RegistrationResponse>> UpdateStatus(
        Guid registrationId,
        [FromBody] UpdateRegistrationStatusRequest request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await registrationService.UpdateStatusAsync(registrationId, request, cancellationToken));

    [HttpGet("me/registrations")]
    [Authorize(Policy = "StudentOnly")]
    [ProducesResponseType<IReadOnlyList<RegistrationResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<RegistrationResponse>>> GetMyRegistrations(CancellationToken cancellationToken)
        => this.ToActionResult(await registrationService.GetMyRegistrationsAsync(cancellationToken));

    [HttpGet("me/history")]
    [Authorize(Policy = "StudentOnly")]
    [ProducesResponseType<StudentHistorySummaryResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<StudentHistorySummaryResponse>> GetMyHistory(CancellationToken cancellationToken)
        => this.ToActionResult(await registrationService.GetMyHistoryAsync(cancellationToken));
}
