using Volunteer.Application.Common;

namespace Volunteer.Application.Activities;

public interface IActivityQueryService
{
    Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityListQuery query,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);

    Task<ActivityDetailDto> GetActivityByIdAsync(
        Guid activityId,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);
}
