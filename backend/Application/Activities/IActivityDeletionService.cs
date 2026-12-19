namespace Volunteer.Application.Activities;

public sealed record ActivityDeletionCheckDto(
    Guid ActivityId, string Title, bool CanDelete,
    int RegistrationCount, int SessionCount, int AuditCount, int FeedbackCount,
    int NotificationCount, int RecordedHoursCount, IReadOnlyList<string> Blockers);

public interface IActivityDeletionService
{
    Task<ActivityDeletionCheckDto> CheckAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid activityId, CancellationToken cancellationToken = default);
}
