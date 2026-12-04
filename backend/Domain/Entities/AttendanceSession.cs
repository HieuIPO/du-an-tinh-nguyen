namespace Volunteer.Domain.Entities;

public class AttendanceSession
{
    public Guid Id { get; set; }
    public Guid ActivityId { get; set; }
    public Guid CreatedByUserId { get; set; }
    public string QrTokenHash { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; }

    public Activity Activity { get; set; } = null!;
    public User CreatedByUser { get; set; } = null!;
    public ICollection<AttendanceRecord> AttendanceRecords { get; set; } = new List<AttendanceRecord>();
}
