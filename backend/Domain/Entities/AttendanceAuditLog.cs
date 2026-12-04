using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Nhật ký lưu vết mỗi lần Ban tổ chức điểm danh hoặc chỉnh sửa điểm danh thủ công.
/// </summary>
public sealed class AttendanceAuditLog : BaseEntity
{
    public Guid RegistrationId { get; private set; }
    public ActivityRegistration Registration { get; private set; } = null!;

    public Guid ActivityId { get; private set; }
    public Guid StudentId { get; private set; }
    public Guid ChangedByUserId { get; private set; }

    public AttendanceStatus PreviousStatus { get; private set; }
    public AttendanceStatus NewStatus { get; private set; }
    public string Reason { get; private set; } = string.Empty;
    public DateTimeOffset ChangedAt { get; private set; }

    private AttendanceAuditLog()
    {
    }

    private AttendanceAuditLog(
        Guid id,
        Guid registrationId,
        Guid activityId,
        Guid studentId,
        Guid changedByUserId,
        AttendanceStatus previousStatus,
        AttendanceStatus newStatus,
        string reason,
        DateTimeOffset changedAt)
        : base(id, changedAt)
    {
        RegistrationId = registrationId;
        ActivityId = activityId;
        StudentId = studentId;
        ChangedByUserId = changedByUserId;
        PreviousStatus = previousStatus;
        NewStatus = newStatus;
        Reason = reason.Trim();
        ChangedAt = changedAt;
    }

    public static AttendanceAuditLog Record(
        Guid registrationId,
        Guid activityId,
        Guid studentId,
        Guid changedByUserId,
        AttendanceStatus previousStatus,
        AttendanceStatus newStatus,
        string reason,
        DateTimeOffset changedAt)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(reason);
        return new AttendanceAuditLog(
            Guid.NewGuid(),
            registrationId,
            activityId,
            studentId,
            changedByUserId,
            previousStatus,
            newStatus,
            reason,
            changedAt);
    }
}
