using Volunteer.Domain.Common;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Phiên điểm danh QR do Ban tổ chức mở cho một hoạt động với thời hạn hiệu lực cụ thể.
/// </summary>
public sealed class AttendanceSession : BaseEntity
{
    public Guid ActivityId { get; private set; }
    public Activity Activity { get; private set; } = null!;

    public Guid OpenedByUserId { get; private set; }
    public string TokenHash { get; private set; } = string.Empty;

    public DateTimeOffset OpenedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ClosedAt { get; private set; }
    public Guid? ClosedByUserId { get; private set; }

    private AttendanceSession()
    {
    }

    private AttendanceSession(
        Guid id,
        Guid activityId,
        Guid openedByUserId,
        string tokenHash,
        DateTimeOffset openedAt,
        DateTimeOffset expiresAt)
        : base(id, openedAt)
    {
        ActivityId = activityId;
        OpenedByUserId = openedByUserId;
        TokenHash = tokenHash;
        OpenedAt = openedAt;
        ExpiresAt = expiresAt;
    }

    public static AttendanceSession Open(
        Guid activityId,
        Guid openedByUserId,
        string tokenHash,
        DateTimeOffset openedAt,
        DateTimeOffset expiresAt)
    {
        if (activityId == Guid.Empty)
        {
            throw new ArgumentException("ActivityId không hợp lệ.", nameof(activityId));
        }

        if (openedByUserId == Guid.Empty)
        {
            throw new ArgumentException("OpenedByUserId không hợp lệ.", nameof(openedByUserId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(tokenHash);
        if (expiresAt <= openedAt)
        {
            throw new ArgumentException("Thời điểm hết hạn phải sau thời điểm mở phiên.", nameof(expiresAt));
        }

        return new AttendanceSession(Guid.NewGuid(), activityId, openedByUserId, tokenHash, openedAt, expiresAt);
    }

    public bool IsOpen(DateTimeOffset utcNow) => ClosedAt is null && utcNow < ExpiresAt;

    public void Close(Guid? closedByUserId, DateTimeOffset utcNow)
    {
        if (ClosedAt.HasValue)
        {
            return;
        }

        ClosedAt = utcNow;
        ClosedByUserId = closedByUserId;
        Touch(utcNow);
    }
}
