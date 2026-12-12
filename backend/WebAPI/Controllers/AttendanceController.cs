using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Registrations;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1")]
[Authorize]
public sealed class AttendanceController(IAttendanceService attendanceService) : ControllerBase
{
    [HttpPost("activities/{activityId:guid}/attendance-sessions")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<AttendanceSessionOpenedResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AttendanceSessionOpenedResponse>> OpenSession(
        Guid activityId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] OpenAttendanceSessionRequest? request,
        CancellationToken cancellationToken)
    {
        var result = await attendanceService.OpenSessionAsync(
            activityId,
            request ?? new OpenAttendanceSessionRequest(null),
            cancellationToken);

        if (!result.IsSuccess)
        {
            return this.ToProblemActionResult(result.Error!);
        }

        return StatusCode(StatusCodes.Status201Created, result.Value);
    }

    [HttpGet("activities/{activityId:guid}/attendance-sessions")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<IReadOnlyList<AttendanceSessionSummaryResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<AttendanceSessionSummaryResponse>>> GetSessions(
        Guid activityId,
        CancellationToken cancellationToken)
        => this.ToActionResult(await attendanceService.GetActivitySessionsAsync(activityId, cancellationToken));

    [HttpPost("attendance-sessions/{sessionId:guid}/close")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<AttendanceSessionSummaryResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AttendanceSessionSummaryResponse>> CloseSession(
        Guid sessionId,
        CancellationToken cancellationToken)
        => this.ToActionResult(await attendanceService.CloseSessionAsync(sessionId, cancellationToken));

    [HttpPost("attendance/check-in")]
    [Authorize(Policy = "StudentOnly")]
    [ProducesResponseType<QrCheckInResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<QrCheckInResponse>> CheckIn(
        [FromBody] QrCheckInRequest request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await attendanceService.CheckInByQrAsync(request, cancellationToken));

    [HttpPut("registrations/{registrationId:guid}/attendance")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<RegistrationResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<RegistrationResponse>> SetManualAttendance(
        Guid registrationId,
        [FromBody] ManualAttendanceRequest request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await attendanceService.SetManualAttendanceAsync(registrationId, request, cancellationToken));

    [HttpGet("registrations/{registrationId:guid}/attendance-history")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType<IReadOnlyList<AttendanceAuditLogResponse>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IReadOnlyList<AttendanceAuditLogResponse>>> GetAuditHistory(
        Guid registrationId,
        CancellationToken cancellationToken)
        => this.ToActionResult(await attendanceService.GetAuditHistoryAsync(registrationId, cancellationToken));
}
