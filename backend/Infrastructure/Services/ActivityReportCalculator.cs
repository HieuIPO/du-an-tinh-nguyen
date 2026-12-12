using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

internal static class ActivityReportCalculator
{
    public static Guid EnsureOrganizerWithOrganization(ICurrentUser currentUser, string forbiddenMessage)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            throw new UnauthorizedAppException("Vui lòng đăng nhập.");
        }

        if (currentUser.Role != UserRole.Organizer)
        {
            throw new ForbiddenAppException(forbiddenMessage);
        }

        if (!currentUser.OrganizationId.HasValue || currentUser.OrganizationId.Value == Guid.Empty)
        {
            throw new ForbiddenAppException("Tài khoản Ban tổ chức chưa được gắn với đơn vị hợp lệ.");
        }

        return currentUser.OrganizationId.Value;
    }

    public static async Task<IReadOnlyList<ActivityReportDto>> BuildActivityReportsAsync(
        ApplicationDbContext dbContext,
        IReadOnlyList<Activity> activities,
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
