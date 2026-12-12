using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ReportQueryService(
    ApplicationDbContext dbContext,
    ICurrentUser currentUser) : IReportQueryService
{
    public async Task<ActivityReportDto> GetActivityReportAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var organizerOrgId = ActivityReportCalculator.EnsureOrganizerWithOrganization(
            currentUser,
            "Chỉ tài khoản Ban tổ chức mới có quyền xem báo cáo thống kê.");

        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        var activity = await dbContext.Activities
            .AsNoTracking()
            .Include(a => a.Organization)
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken)
            ?? throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");

        if (activity.OrganizationId != organizerOrgId)
        {
            throw new ForbiddenAppException("Ban tổ chức chỉ được phép xem thống kê hoạt động thuộc đơn vị mình.");
        }

        var reports = await ActivityReportCalculator.BuildActivityReportsAsync(dbContext, [activity], cancellationToken);
        return reports[0];
    }

    public async Task<OrganizationReportDto> GetOrganizationReportAsync(CancellationToken cancellationToken = default)
    {
        var organizerOrgId = ActivityReportCalculator.EnsureOrganizerWithOrganization(
            currentUser,
            "Chỉ tài khoản Ban tổ chức mới có quyền xem báo cáo thống kê.");

        var organization = await dbContext.Organizations
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == organizerOrgId, cancellationToken)
            ?? throw new NotFoundAppException("Không tìm thấy đơn vị tổ chức.");

        var activities = await dbContext.Activities
            .AsNoTracking()
            .Include(a => a.Organization)
            .Where(a => a.OrganizationId == organizerOrgId)
            .OrderByDescending(a => a.StartsAt)
            .ThenBy(a => a.Id)
            .ToListAsync(cancellationToken);

        if (activities.Count == 0)
        {
            return new OrganizationReportDto(
                OrganizationId: organization.Id.ToString(),
                OrganizationName: organization.Name,
                TotalActivities: 0,
                RegistrationCount: 0,
                ApprovedCount: 0,
                PresentCount: 0,
                AbsentCount: 0,
                TotalHours: 0m,
                Activities: Array.Empty<ActivityReportDto>());
        }

        var activityReports = await ActivityReportCalculator.BuildActivityReportsAsync(dbContext, activities, cancellationToken);

        return new OrganizationReportDto(
            OrganizationId: organization.Id.ToString(),
            OrganizationName: organization.Name,
            TotalActivities: activityReports.Count,
            RegistrationCount: activityReports.Sum(x => x.RegistrationCount),
            ApprovedCount: activityReports.Sum(x => x.ApprovedCount),
            PresentCount: activityReports.Sum(x => x.PresentCount),
            AbsentCount: activityReports.Sum(x => x.AbsentCount),
            TotalHours: Math.Round(activityReports.Sum(x => x.TotalHours), 2),
            Activities: activityReports);
    }
}
