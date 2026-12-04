using Volunteer.Application.Common;

namespace Volunteer.Application.Reports;

public interface IReportQueryService
{
    Task<ActivityReportDto> GetActivityReportAsync(
        Guid activityId,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);

    Task<OrganizationReportDto> GetOrganizationReportAsync(
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default);
}
