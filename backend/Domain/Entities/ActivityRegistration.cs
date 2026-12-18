using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Đơn đăng ký tham gia hoạt động của một sinh viên (duy nhất theo cặp ActivityId + StudentId).
/// </summary>
public sealed class ActivityRegistration : BaseEntity
{
    public Guid ActivityId { get; private set; }
    public Activity Activity { get; private set; } = null!;

    public Guid StudentId { get; private set; }
    public User Student { get; private set; } = null!;

    public RegistrationStatus Status { get; private set; }
    public string? DecisionReason { get; private set; }
    public Guid? DecidedByUserId { get; private set; }
    public DateTimeOffset? DecidedAt { get; private set; }
    public DateTimeOffset? CancelledAt { get; private set; }

    public AttendanceStatus AttendanceStatus { get; private set; } = AttendanceStatus.Unmarked;
    public DateTimeOffset? CheckedInAt { get; private set; }
    public decimal? RecordedHours { get; private set; }

    public ICollection<AttendanceAuditLog> AuditLogs { get; private set; } = new List<AttendanceAuditLog>();

    private ActivityRegistration()
    {
    }

    private ActivityRegistration(Guid id, Guid activityId, Guid studentId, DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        ActivityId = activityId;
        StudentId = studentId;
        Status = RegistrationStatus.Pending;
        AttendanceStatus = AttendanceStatus.Unmarked;
    }

    public static ActivityRegistration CreatePending(Guid activityId, Guid studentId, DateTimeOffset utcNow)
    {
        if (activityId == Guid.Empty)
        {
            throw new ArgumentException("ActivityId không hợp lệ.", nameof(activityId));
        }

        if (studentId == Guid.Empty)
        {
            throw new ArgumentException("StudentId không hợp lệ.", nameof(studentId));
        }

        return new ActivityRegistration(Guid.NewGuid(), activityId, studentId, utcNow);
    }

    public void Reapply(DateTimeOffset utcNow)
    {
        Status = RegistrationStatus.Pending;
        DecisionReason = null;
        DecidedByUserId = null;
        DecidedAt = null;
        CancelledAt = null;
        AttendanceStatus = AttendanceStatus.Unmarked;
        CheckedInAt = null;
        RecordedHours = null;
        Touch(utcNow);
    }

    public void Approve(Guid organizerUserId, string? note, DateTimeOffset utcNow)
    {
        Status = RegistrationStatus.Approved;
        DecisionReason = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        DecidedByUserId = organizerUserId;
        DecidedAt = utcNow;
        Touch(utcNow);
    }

    public void Reject(Guid organizerUserId, string reason, DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(reason);
        Status = RegistrationStatus.Rejected;
        DecisionReason = reason.Trim();
        DecidedByUserId = organizerUserId;
        DecidedAt = utcNow;
        Touch(utcNow);
    }

    public void Cancel(DateTimeOffset utcNow, string? reason = null)
    {
        Status = RegistrationStatus.Cancelled;
        if (!string.IsNullOrWhiteSpace(reason))
        {
            DecisionReason = reason.Trim();
        }
        CancelledAt = utcNow;
        Touch(utcNow);
    }

    public void MarkPresentByQr(DateTimeOffset utcNow)
    {
        if (AttendanceStatus == AttendanceStatus.Present)
        {
            return;
        }

        AttendanceStatus = AttendanceStatus.Present;
        CheckedInAt ??= utcNow;
        Touch(utcNow);
    }

    public AttendanceStatus SetManualAttendance(AttendanceStatus newStatus, DateTimeOffset utcNow)
    {
        if (newStatus is not (AttendanceStatus.Present or AttendanceStatus.Absent))
        {
            throw new ArgumentOutOfRangeException(nameof(newStatus), "Trạng thái điểm danh thủ công chỉ nhận Present hoặc Absent.");
        }

        var previous = AttendanceStatus;
        AttendanceStatus = newStatus;
        if (newStatus == AttendanceStatus.Present)
        {
            CheckedInAt ??= utcNow;
        }
        else
        {
            CheckedInAt = null;
        }

        Touch(utcNow);
        return previous;
    }

    public void FinalizeAttendanceAndHours(decimal expectedHours, decimal? customHours, DateTimeOffset utcNow)
    {
        if (AttendanceStatus == AttendanceStatus.Present)
        {
            RecordedHours = customHours ?? expectedHours;
        }
        else
        {
            AttendanceStatus = AttendanceStatus.Absent;
            RecordedHours = 0m;
        }

        Touch(utcNow);
    }
}
