using Volunteer.Application.Common;

namespace Volunteer.Application.Activities;

public interface IActivityQueryService
{
    Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityListQuery query,
        CancellationToken cancellationToken = default);

    Task<ActivityDetailDto> GetActivityByIdAsync(
        Guid activityId,
        CancellationToken cancellationToken = default);
}
