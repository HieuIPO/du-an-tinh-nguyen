namespace Volunteer.Domain.Entities;

public class ActivityFeedback
{
    public Guid Id { get; set; }
    public Guid ActivityId { get; set; }
    public Guid StudentId { get; set; }
    public int Rating { get; set; }
    public string Comment { get; set; } = string.Empty;
    public string? OrganizerReply { get; set; }
    public Guid? RepliedByUserId { get; set; }
    public DateTimeOffset? RepliedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public Activity Activity { get; set; } = null!;
    public User Student { get; set; } = null!;
    public User? RepliedByUser { get; set; }
}
