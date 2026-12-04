namespace Volunteer.Domain.Entities;

public class AttendanceRecord
{
    public Guid Id { get; set; }
    public Guid AttendanceSessionId { get; set; }
    public Guid RegistrationId { get; set; }
    public Guid ActivityId { get; set; }
    public Guid StudentId { get; set; }
    public DateTimeOffset CheckedInAt { get; set; }

    public AttendanceSession AttendanceSession { get; set; } = null!;
    public ActivityRegistration Registration { get; set; } = null!;
    public Activity Activity { get; set; } = null!;
    public User Student { get; set; } = null!;
}
