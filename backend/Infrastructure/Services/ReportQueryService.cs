using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ReportQueryService(VolunteerDbContext dbContext) : IReportQueryService
{
    public async Task<ActivityReportDto> GetActivityReportAsync(
        Guid activityId,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
        var organizerOrgId = EnsureOrganizerWithOrganization(currentUser);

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

        // BTC chỉ thấy số liệu thống kê của hoạt động thuộc đúng đơn vị mình
        if (activity.OrganizationId != organizerOrgId)
        {
            throw new ForbiddenAppException("Ban tổ chức chỉ được phép xem thống kê hoạt động thuộc đơn vị mình.");
        }

        var reports = await BuildActivityReportsAsync([activity], cancellationToken);
        return reports[0];
    }

    public async Task<OrganizationReportDto> GetOrganizationReportAsync(
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
        var organizerOrgId = EnsureOrganizerWithOrganization(currentUser);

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

    private static Guid EnsureOrganizerWithOrganization(CurrentUserContext currentUser)
    {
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
                r.StudentId,
                r.Status,
                r.AwardedHours,
                r.IsCompleted))
            .ToListAsync(cancellationToken);

        var attendanceRows = await dbContext.AttendanceRecords
            .AsNoTracking()
            .Where(ar => activityIds.Contains(ar.ActivityId))
            .Select(ar => new AttendanceMetricRow(ar.ActivityId, ar.StudentId))
            .ToListAsync(cancellationToken);

        var regLookup = registrations.ToLookup(r => r.ActivityId);
        var presentLookup = attendanceRows
            .GroupBy(ar => ar.ActivityId)
            .ToDictionary(
                g => g.Key,
                g => g.Select(x => x.StudentId).ToHashSet());

        var results = new List<ActivityReportDto>(activities.Count);

        foreach (var activity in activities)
        {
            var activityRegs = regLookup[activity.Id].ToList();
            presentLookup.TryGetValue(activity.Id, out var presentStudentSet);
            presentStudentSet ??= [];

            // 1. Số đăng ký hiệu lực: tất cả lượt đăng ký trừ các lượt sinh viên đã tự hủy (da_huy)
            var registrationCount = activityRegs.Count(r => r.Status != RegistrationStatus.Cancelled);

            // 2. Số được duyệt: danh sách chính thức tham gia hoạt động
            var approvedRegs = activityRegs
                .Where(r => r.Status == RegistrationStatus.Approved)
                .ToList();
            var approvedCount = approvedRegs.Count;

            // 3. Số có mặt: sinh viên đã được duyệt VÀ có bản ghi điểm danh QR tại hoạt động
            var presentCount = approvedRegs.Count(r => presentStudentSet.Contains(r.StudentId));

            // 4. Số vắng mặt: sinh viên đã được duyệt nhưng không có bản ghi điểm danh QR
            var absentCount = approvedCount - presentCount;

            // 5. Tổng giờ (đơn vị: giờ): chỉ cộng giờ thực nhận của SV có mặt, hoàn thành ở hoạt động đã chốt giờ
            var isFinalized = activity.Status == ActivityStatus.Completed && activity.FinalizedAt.HasValue;
            var totalHours = isFinalized
                ? Math.Round(
                    approvedRegs
                        .Where(r => presentStudentSet.Contains(r.StudentId)
                            && r.IsCompleted == true
                            && r.AwardedHours is > 0m)
                        .Sum(r => r.AwardedHours!.Value),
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
        Guid StudentId,
        RegistrationStatus Status,
        decimal? AwardedHours,
        bool? IsCompleted);

    private sealed record AttendanceMetricRow(
        Guid ActivityId,
        Guid StudentId);
}
