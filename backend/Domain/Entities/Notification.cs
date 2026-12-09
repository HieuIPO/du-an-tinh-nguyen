using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

public sealed class Notification : BaseEntity
{
    public Guid RecipientUserId { get; private set; }
    public Guid? ActivityId { get; private set; }
    public NotificationType Type { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string Message { get; private set; } = string.Empty;
    public bool IsRead { get; private set; }
    public DateTimeOffset? ReadAt { get; private set; }

    public User RecipientUser { get; private set; } = null!;
    public Activity? Activity { get; private set; }

    private Notification()
    {
    }

    private Notification(
        Guid id,
        Guid recipientUserId,
        Guid? activityId,
        NotificationType type,
        string title,
        string message,
        DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        RecipientUserId = recipientUserId;
        ActivityId = activityId;
        Type = type;
        Title = title;
        Message = message;
        IsRead = false;
        ReadAt = null;
    }

    public static Notification Create(
        Guid recipientUserId,
        Guid? activityId,
        NotificationType type,
        string title,
        string message,
        DateTimeOffset utcNow)
    {
        if (recipientUserId == Guid.Empty)
        {
            throw new ArgumentException("RecipientUserId không hợp lệ.", nameof(recipientUserId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(title);
        ArgumentException.ThrowIfNullOrWhiteSpace(message);

        var trimmedTitle = title.Trim();
        var trimmedMessage = message.Trim();

        return new Notification(
            Guid.NewGuid(),
            recipientUserId,
            activityId,
            type,
            trimmedTitle.Length <= 200 ? trimmedTitle : trimmedTitle[..200],
            trimmedMessage.Length <= 1000 ? trimmedMessage : trimmedMessage[..1000],
            utcNow);
    }

    public void MarkRead(DateTimeOffset readAt)
    {
        if (!IsRead)
        {
            IsRead = true;
            ReadAt = readAt;
            Touch(readAt);
        }
    }
}
