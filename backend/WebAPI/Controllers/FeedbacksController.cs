using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Common;
using Volunteer.Application.Feedbacks;
using Volunteer.WebAPI.Infrastructure;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Authorize]
public sealed class FeedbacksController(IFeedbackService feedbackService) : ControllerBase
{
    [HttpPost("/api/v1/activities/{id}/feedbacks")]
    [ProducesResponseType(typeof(FeedbackDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<FeedbackDto>> SubmitFeedback(
        [FromRoute] string id,
        [FromBody] CreateFeedbackRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var currentUser = User.GetCurrentUserContext();
        var created = await feedbackService.SubmitFeedbackAsync(activityId, request, currentUser, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, created);
    }

    [HttpGet("/api/v1/activities/{id}/feedbacks")]
    [ProducesResponseType(typeof(PagedResult<FeedbackDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PagedResult<FeedbackDto>>> GetActivityFeedbacks(
        [FromRoute] string id,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 12,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var activityId) || activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var currentUser = User.GetCurrentUserContext();
        var result = await feedbackService.GetActivityFeedbacksAsync(
            activityId,
            page,
            pageSize,
            currentUser,
            cancellationToken);

        return Ok(result);
    }
}
