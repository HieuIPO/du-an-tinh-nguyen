using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/activities")]
[Authorize]
public sealed class ActivitiesController(
    IActivityQueryService activityQueryService,
    IActivityManagementService activityManagementService,
    IActivityDeletionService activityDeletionService) : ControllerBase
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
        var query = new ActivityListQuery(
            Page: page,
            PageSize: pageSize,
            Search: search,
            Category: category,
            Status: status,
            MineOnly: mineOnly);

        var result = await activityQueryService.GetActivitiesAsync(query, cancellationToken);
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

        var detail = await activityQueryService.GetActivityByIdAsync(activityId, cancellationToken);
        return Ok(detail);
    }

    [HttpGet("{id}/deletion-check")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType(typeof(ActivityDeletionCheckDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDeletionCheckDto>> GetDeletionCheck(
        [FromRoute] string id, CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        return Ok(await activityDeletionService.CheckAsync(activityId, cancellationToken));
    }

    [HttpDelete("{id}")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<IActionResult> DeleteActivity(
        [FromRoute] string id, [FromQuery] bool? confirm, CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        if (confirm != true)
            throw new ValidationAppException("Cần xác nhận xóa hoạt động với confirm=true.");
        await activityDeletionService.DeleteAsync(activityId, cancellationToken);
        return NoContent();
    }

    [HttpPost]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ActivityDetailDto>> CreateActivity(
        [FromBody] CreateActivityRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await activityManagementService.CreateActivityAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetActivityById), new { id = created.Id }, created);
    }

    [HttpPut("{id}")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ActivityDetailDto>> UpdateActivity(
        [FromRoute] string id,
        [FromBody] UpdateActivityRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var updated = await activityManagementService.UpdateActivityAsync(activityId, request, cancellationToken);
        return Ok(updated);
    }

    [HttpPatch("{id}/status")]
    [Authorize(Policy = "OrganizerOnly")]
    [ProducesResponseType(typeof(ActivityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<ActivityDetailDto>> UpdateActivityStatus(
        [FromRoute] string id,
        [FromBody] UpdateActivityStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var updated = await activityManagementService.UpdateActivityStatusAsync(activityId, request, cancellationToken);
        return Ok(updated);
    }
}
