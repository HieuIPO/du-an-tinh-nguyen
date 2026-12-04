using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.WebAPI.Infrastructure;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/activities")]
[Authorize]
public sealed class ActivitiesController(IActivityQueryService activityQueryService) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<ActivitySummaryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<PagedResult<ActivitySummaryDto>>> GetActivities(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        [FromQuery] string? search = null,
        [FromQuery] string? category = null,
        [FromQuery] string? status = null,
        [FromQuery] bool mineOnly = false,
        CancellationToken cancellationToken = default)
    {
        var currentUser = User.GetCurrentUserContext();
        var query = new ActivityListQuery(
            Page: page,
            PageSize: pageSize,
            Search: search,
            Category: category,
            Status: status,
            MineOnly: mineOnly);

        var result = await activityQueryService.GetActivitiesAsync(query, currentUser, cancellationToken);
        return Ok(result);
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDetailDto>> GetActivityById(
        [FromRoute] string id,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var currentUser = User.GetCurrentUserContext();
        var detail = await activityQueryService.GetActivityByIdAsync(activityId, currentUser, cancellationToken);
        return Ok(detail);
    }
}
