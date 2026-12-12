namespace Volunteer.Application.Features.Attendance;

public sealed record OpenAttendanceSessionRequest(int? DurationMinutes);

public sealed record AttendanceSessionOpenedResponse(
    string SessionId,
    string ActivityId,
    string QrToken,
    DateTimeOffset OpenedAt,
    DateTimeOffset ExpiresAt,
    bool IsOpen);

public sealed record AttendanceSessionSummaryResponse(
    string SessionId,
    string ActivityId,
    DateTimeOffset OpenedAt,
    DateTimeOffset ExpiresAt,
    DateTimeOffset? ClosedAt,
    bool IsOpen);

public sealed record QrCheckInRequest(
    string ActivityId,
    string QrToken);

public sealed record QrCheckInResponse(
    string RegistrationId,
    string ActivityId,
    string AttendanceStatus,
    DateTimeOffset CheckedInAt,
    bool AlreadyCheckedIn,
    string Message);

public sealed record ManualAttendanceRequest(
    string Status,
    string Reason);

public sealed record AttendanceAuditLogResponse(
    string Id,
    string RegistrationId,
    string PreviousStatus,
    string NewStatus,
    string Reason,
    string ChangedByUserId,
    DateTimeOffset ChangedAt);
