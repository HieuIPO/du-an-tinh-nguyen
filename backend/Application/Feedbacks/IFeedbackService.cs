using Volunteer.Application.Common;

namespace Volunteer.Application.Feedbacks;

public interface IFeedbackService
{
    Task<FeedbackDto> SubmitFeedbackAsync(
        Guid activityId,
        CreateFeedbackRequest request,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);

    Task<PagedResult<FeedbackDto>> GetActivityFeedbacksAsync(
        Guid activityId,
        int page,
        int pageSize,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);
}
