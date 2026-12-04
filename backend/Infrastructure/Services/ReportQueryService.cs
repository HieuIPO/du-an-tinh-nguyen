using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Enums;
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
        var organizerOrgId = EnsureOrganizerWithOrganization();

        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        var activity = await dbContext.Activities
            .AsNoTracking()
            .Include(a => a.Organization)
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken);

        if (activity is null)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        if (activity.OrganizationId != organizerOrgId)
        {
            throw new ForbiddenAppException("Ban tổ chức chỉ được phép xem thống kê hoạt động thuộc đơn vị mình.");
        }

        var reports = await BuildActivityReportsAsync([activity], cancellationToken);
        return reports[0];
    }

    public async Task<OrganizationReportDto> GetOrganizationReportAsync(CancellationToken cancellationToken = default)
    {
        var organizerOrgId = EnsureOrganizerWithOrganization();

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

        var activityReports = await BuildActivityReportsAsync(activities, cancellationToken);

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

    private Guid EnsureOrganizerWithOrganization()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            throw new UnauthorizedAppException("Vui lòng đăng nhập.");
        }

        if (currentUser.Role != UserRole.Organizer)
        {
            throw new ForbiddenAppException("Chỉ tài khoản Ban tổ chức mới có quyền xem báo cáo thống kê.");
        }

        if (!currentUser.OrganizationId.HasValue || currentUser.OrganizationId.Value == Guid.Empty)
        {
            throw new ForbiddenAppException("Tài khoản Ban tổ chức chưa được gắn với đơn vị hợp lệ.");
        }

        return currentUser.OrganizationId.Value;
    }

    private async Task<IReadOnlyList<ActivityReportDto>> BuildActivityReportsAsync(
        IReadOnlyList<Domain.Entities.Activity> activities,
        CancellationToken cancellationToken)
    {
        var activityIds = activities.Select(a => a.Id).ToList();

        var registrations = await dbContext.ActivityRegistrations
            .AsNoTracking()
            .Where(r => activityIds.Contains(r.ActivityId))
            .Select(r => new RegistrationMetricRow(
                r.ActivityId,
                r.Status,
                r.AttendanceStatus,
                r.RecordedHours))
            .ToListAsync(cancellationToken);

        var regLookup = registrations.ToLookup(r => r.ActivityId);
        var results = new List<ActivityReportDto>(activities.Count);

        foreach (var activity in activities)
        {
            var activityRegs = regLookup[activity.Id].ToList();

            var registrationCount = activityRegs.Count(r => r.Status != RegistrationStatus.Cancelled);

            var approvedRegs = activityRegs
                .Where(r => r.Status == RegistrationStatus.Approved)
                .ToList();
            var approvedCount = approvedRegs.Count;

            var presentCount = approvedRegs.Count(r => r.AttendanceStatus == AttendanceStatus.Present);
            var isFinalized = activity.Status == ActivityStatus.Completed && activity.FinalizedAt.HasValue;
            var absentCount = isFinalized
                ? approvedCount - presentCount
                : approvedRegs.Count(r => r.AttendanceStatus == AttendanceStatus.Absent);

            var totalHours = isFinalized
                ? Math.Round(
                    approvedRegs
                        .Where(r => r.AttendanceStatus == AttendanceStatus.Present && r.RecordedHours is > 0m)
                        .Sum(r => r.RecordedHours!.Value),
                    2)
                : 0m;

            results.Add(new ActivityReportDto(
                ActivityId: activity.Id.ToString(),
                ActivityTitle: activity.Title,
                OrganizationId: activity.OrganizationId.ToString(),
                OrganizationName: activity.Organization.Name,
                Status: activity.Status.ToUiWireValue(),
                IsFinalized: isFinalized,
                RegistrationCount: registrationCount,
                ApprovedCount: approvedCount,
                PresentCount: presentCount,
                AbsentCount: absentCount,
                TotalHours: totalHours));
        }

        return results;
    }

    private sealed record RegistrationMetricRow(
        Guid ActivityId,
        RegistrationStatus Status,
        AttendanceStatus AttendanceStatus,
        decimal? RecordedHours);
}
