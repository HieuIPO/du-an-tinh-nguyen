using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

public class Activity
{
    public Guid Id { get; set; }
    public Guid OrganizationId { get; set; }
    public Guid CreatedByUserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Location { get; set; } = string.Empty;
    public string SearchText { get; set; } = string.Empty;
    public DateTimeOffset StartsAt { get; set; }
    public DateTimeOffset EndsAt { get; set; }
    public DateTimeOffset RegistrationDeadline { get; set; }
    public int Capacity { get; set; }
    public int ApprovedCount { get; set; }
    public decimal ExpectedHours { get; set; }
    public ActivityStatus Status { get; set; } = ActivityStatus.Draft;
    public DateTimeOffset? FinalizedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }

    public Organization Organization { get; set; } = null!;
    public User CreatedByUser { get; set; } = null!;
    public ICollection<ActivityRegistration> Registrations { get; set; } = new List<ActivityRegistration>();
    public ICollection<AttendanceSession> AttendanceSessions { get; set; } = new List<AttendanceSession>();
    public ICollection<AttendanceRecord> AttendanceRecords { get; set; } = new List<AttendanceRecord>();
    public ICollection<ActivityFeedback> Feedbacks { get; set; } = new List<ActivityFeedback>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();

    public void RebuildSearchText()
    {
        var combined = TextSearchHelper.NormalizeForSearch($"{Title} {Category} {Location} {Description}");
        SearchText = combined.Length <= 1000 ? combined : combined[..1000];
    }
}
