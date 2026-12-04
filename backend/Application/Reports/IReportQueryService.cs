namespace Volunteer.Application.Reports;

public interface IReportQueryService
{
    Task<ActivityReportDto> GetActivityReportAsync(
        Guid activityId,
        CancellationToken cancellationToken = default);

    Task<OrganizationReportDto> GetOrganizationReportAsync(
        CancellationToken cancellationToken = default);
}
