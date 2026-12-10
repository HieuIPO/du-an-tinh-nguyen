namespace Volunteer.Application.Features.Finalization;

public sealed record StudentHoursOverrideRequest(
    string RegistrationId,
    decimal Hours);

public sealed record FinalizeActivityRequest(
    IReadOnlyList<StudentHoursOverrideRequest>? StudentHours);

public sealed record FinalizeActivityResponse(
    string ActivityId,
    string Status,
    DateTimeOffset FinalizedAt,
    int TotalApproved,
    int PresentCount,
    int AbsentCount,
    decimal TotalRecordedHours);
