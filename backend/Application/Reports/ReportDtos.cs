namespace Volunteer.Application.Reports;

public sealed record ActivityReportDto(
    string ActivityId,
    string ActivityTitle,
    string OrganizationId,
    string OrganizationName,
    string Status,
    bool IsFinalized,
    int RegistrationCount,
    int ApprovedCount,
    int PresentCount,
    int AbsentCount,
    decimal TotalHours);

public sealed record OrganizationReportDto(
    string OrganizationId,
    string OrganizationName,
    int TotalActivities,
    int RegistrationCount,
    int ApprovedCount,
    int PresentCount,
    int AbsentCount,
    decimal TotalHours,
    IReadOnlyList<ActivityReportDto> Activities);
