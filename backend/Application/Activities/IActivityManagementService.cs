namespace Volunteer.Application.Activities;

public interface IActivityManagementService
{
    Task<ActivityDetailDto> CreateActivityAsync(
        CreateActivityRequest request,
        CancellationToken cancellationToken = default);

    Task<ActivityDetailDto> UpdateActivityAsync(
        Guid activityId,
        UpdateActivityRequest request,
        CancellationToken cancellationToken = default);

    Task<ActivityDetailDto> UpdateActivityStatusAsync(
        Guid activityId,
        UpdateActivityStatusRequest request,
        CancellationToken cancellationToken = default);
}
