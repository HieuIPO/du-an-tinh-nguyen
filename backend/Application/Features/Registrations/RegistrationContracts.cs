namespace Volunteer.Application.Features.Registrations;

public sealed record RegistrationResponse(
    string Id,
    string ActivityId,
    string ActivityTitle,
    string StudentId,
    string StudentName,
    string? StudentCode,
    string Status,
    string? DecisionReason,
    string AttendanceStatus,
    DateTimeOffset? CheckedInAt,
    decimal? RecordedHours,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    string? CertificateId = null);

public sealed record UpdateRegistrationStatusRequest(
    string Status,
    string? Reason);

public sealed record StudentHistoryItemResponse(
    string RegistrationId,
    string ActivityId,
    string ActivityTitle,
    string Category,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    string AttendanceStatus,
    decimal RecordedHours,
    string? CertificateId = null);

public sealed record StudentHistorySummaryResponse(
    decimal TotalConfirmedHours,
    int CompletedActivitiesCount,
    IReadOnlyList<StudentHistoryItemResponse> Items);
