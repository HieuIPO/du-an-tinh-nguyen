namespace Volunteer.Application.Notifications;

public sealed record FinalizedStudentHoursInput(
    Guid StudentId,
    decimal AwardedHours,
    bool IsCompleted);

public sealed record NotificationDto(
    string Id,
    string? ActivityId,
    string Type,
    string Title,
    string Message,
    bool IsRead,
    DateTimeOffset? ReadAt,
    DateTimeOffset CreatedAt);

public sealed record NotificationUnreadCountResponse(int UnreadCount);

public sealed record MarkAllNotificationsReadResponse(int MarkedCount);
