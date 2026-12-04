using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

public class ActivityRegistration
{
    public Guid Id { get; set; }
    public Guid ActivityId { get; set; }
    public Guid StudentId { get; set; }
    public RegistrationStatus Status { get; set; } = RegistrationStatus.Pending;
    public string? Note { get; set; }
    public string? ReviewNote { get; set; }
    public Guid? ReviewedByUserId { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
    public decimal? AwardedHours { get; set; }
    public bool? IsCompleted { get; set; }
    public DateTimeOffset RegisteredAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }

    public Activity Activity { get; set; } = null!;
    public User Student { get; set; } = null!;
    public User? ReviewedByUser { get; set; }
    public AttendanceRecord? AttendanceRecord { get; set; }
}
