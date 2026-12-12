using Volunteer.Domain.Common;

namespace Volunteer.Domain.Entities;

public sealed class ActivityFeedback : BaseEntity
{
    public Guid ActivityId { get; private set; }
    public Guid StudentId { get; private set; }
    public int Rating { get; private set; }
    public string Comment { get; private set; } = string.Empty;
    public string? OrganizerReply { get; private set; }
    public Guid? RepliedByUserId { get; private set; }
    public DateTimeOffset? RepliedAt { get; private set; }

    public Activity Activity { get; private set; } = null!;
    public User Student { get; private set; } = null!;
    public User? RepliedByUser { get; private set; }

    private ActivityFeedback()
    {
    }

    private ActivityFeedback(
        Guid id,
        Guid activityId,
        Guid studentId,
        int rating,
        string comment,
        DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        ActivityId = activityId;
        StudentId = studentId;
        Rating = rating;
        Comment = comment;
    }

    public static ActivityFeedback Create(
        Guid activityId,
        Guid studentId,
        int rating,
        string comment,
        DateTimeOffset utcNow)
    {
        if (activityId == Guid.Empty)
        {
            throw new ArgumentException("ActivityId không hợp lệ.", nameof(activityId));
        }

        if (studentId == Guid.Empty)
        {
            throw new ArgumentException("StudentId không hợp lệ.", nameof(studentId));
        }

        if (rating is < 1 or > 5)
        {
            throw new ArgumentOutOfRangeException(nameof(rating), "Điểm đánh giá phải từ 1 đến 5.");
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(comment);

        return new ActivityFeedback(
            Guid.NewGuid(),
            activityId,
            studentId,
            rating,
            comment.Trim(),
            utcNow);
    }

    public void Reply(Guid repliedByUserId, string organizerReply, DateTimeOffset utcNow)
    {
        if (repliedByUserId == Guid.Empty)
        {
            throw new ArgumentException("RepliedByUserId không hợp lệ.", nameof(repliedByUserId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(organizerReply);

        OrganizerReply = organizerReply.Trim();
        RepliedByUserId = repliedByUserId;
        RepliedAt = utcNow;
        Touch(utcNow);
    }
}
