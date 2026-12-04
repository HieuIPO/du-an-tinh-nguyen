using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.WebAPI.Infrastructure;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Authorize]
public sealed class ReportsController(IReportQueryService reportQueryService) : ControllerBase
{
    [HttpGet("/api/v1/activities/{id}/report")]
    [ProducesResponseType(typeof(ActivityReportDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityReportDto>> GetActivityReport(
        [FromRoute] string id,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var currentUser = User.GetCurrentUserContext();
        var report = await reportQueryService.GetActivityReportAsync(activityId, currentUser, cancellationToken);
        return Ok(report);
    }

    [HttpGet("/api/v1/reports/organization")]
    [ProducesResponseType(typeof(OrganizationReportDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OrganizationReportDto>> GetOrganizationReport(
        CancellationToken cancellationToken = default)
    {
        var currentUser = User.GetCurrentUserContext();
        var report = await reportQueryService.GetOrganizationReportAsync(currentUser, cancellationToken);
        return Ok(report);
    }
}
