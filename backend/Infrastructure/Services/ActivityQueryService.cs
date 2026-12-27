using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ActivityQueryService(
    ApplicationDbContext dbContext,
    ICurrentUser currentUser) : IActivityQueryService
{
    private const int MaxPageSize = 50;
    private const int MaxSearchLength = 100;
    private const int MaxCategoryLength = 100;

    public async Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityListQuery query,
        CancellationToken cancellationToken = default)
    {
        EnsureAuthenticated();
        ValidateListQuery(query, out var parsedStatus);

        var dbQuery = dbContext.Activities
            .AsNoTracking()
            .AsQueryable();

        if (currentUser.Role == UserRole.Student)
        {
            dbQuery = dbQuery.Where(a =>
                a.Status == ActivityStatus.Open ||
                a.Status == ActivityStatus.Closed ||
                a.Status == ActivityStatus.Completed);
        }
        else if (currentUser.Role == UserRole.Organizer)
        {
            if (query.MineOnly)
            {
                if (currentUser.OrganizationId is null)
                {
                    throw new ForbiddenAppException("Tài khoản Ban tổ chức chưa được gán đơn vị quản lý.");
                }

                var organizerOrgId = currentUser.OrganizationId.Value;
                dbQuery = dbQuery.Where(a => a.OrganizationId == organizerOrgId);
            }
            else if (currentUser.OrganizationId is Guid organizerOrgId)
            {
                dbQuery = dbQuery.Where(a =>
                    a.Status == ActivityStatus.Open ||
                    a.Status == ActivityStatus.Closed ||
                    a.Status == ActivityStatus.Completed ||
                    a.OrganizationId == organizerOrgId);
            }
            else
            {
                dbQuery = dbQuery.Where(a =>
                    a.Status == ActivityStatus.Open ||
                    a.Status == ActivityStatus.Closed ||
                    a.Status == ActivityStatus.Completed);
            }
        }

        if (parsedStatus is ActivityStatus statusFilter)
        {
            dbQuery = dbQuery.Where(a => a.Status == statusFilter);
        }

        if (!string.IsNullOrWhiteSpace(query.Category))
        {
            var category = query.Category.Trim();
            dbQuery = dbQuery.Where(a => a.Category == category);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var normalizedSearch = TextSearchHelper.NormalizeForSearch(query.Search);
            if (!string.IsNullOrEmpty(normalizedSearch))
            {
                dbQuery = dbQuery.Where(a => a.SearchText.Contains(normalizedSearch));
            }
        }

        var total = await dbQuery.CountAsync(cancellationToken);

        var rows = await dbQuery
            .OrderBy(a => a.StartsAt)
            .ThenBy(a => a.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(a => new
            {
                a.Id,
                a.Title,
                a.Description,
                a.Category,
                OrganizationName = a.Organization.Name,
                a.Location,
                a.StartsAt,
                a.EndsAt,
                a.RegistrationDeadline,
                a.Capacity,
                ApprovedCount = a.Registrations.Count(r => r.Status == RegistrationStatus.Approved),
                a.ExpectedHours,
                a.Status
            })
            .ToListAsync(cancellationToken);

        var items = rows
            .Select(a => new ActivitySummaryDto(
                Id: a.Id.ToString(),
                Title: a.Title,
                Description: a.Description,
                Category: a.Category,
                OrganizationName: a.OrganizationName,
                Location: a.Location,
                StartsAt: a.StartsAt,
                EndsAt: a.EndsAt,
                RegistrationDeadline: a.RegistrationDeadline,
                Capacity: a.Capacity,
                ApprovedCount: a.ApprovedCount,
                ExpectedHours: a.ExpectedHours,
                Status: a.Status.ToUiWireValue()))
            .ToList();

        return new PagedResult<ActivitySummaryDto>(
            Items: items,
            Page: query.Page,
            PageSize: query.PageSize,
            TotalCount: total);
    }

    public async Task<ActivityDetailDto> GetActivityByIdAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        EnsureAuthenticated();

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

        var isOwnerOrganizer = currentUser.Role == UserRole.Organizer
            && currentUser.OrganizationId.HasValue
            && currentUser.OrganizationId.Value == activity.OrganizationId;

        var isRegisteredStudentOnCancelled = activity.Status == ActivityStatus.Cancelled
            && currentUser.Role == UserRole.Student
            && currentUser.UserId is Guid studentUserId
            && await dbContext.ActivityRegistrations
                .AsNoTracking()
                .AnyAsync(
                    r => r.ActivityId == activityId && r.StudentId == studentUserId,
                    cancellationToken);

        if (!activity.Status.IsPublished() && !isOwnerOrganizer && !isRegisteredStudentOnCancelled)
        {
            throw new ForbiddenAppException("Bạn không có quyền xem hoạt động chưa công bố của đơn vị này.");
        }

        var approvedCount = await dbContext.ActivityRegistrations
            .AsNoTracking()
            .CountAsync(r => r.ActivityId == activityId && r.Status == RegistrationStatus.Approved, cancellationToken);

        return new ActivityDetailDto(
            Id: activity.Id.ToString(),
            Title: activity.Title,
            Description: activity.Description,
            Category: activity.Category,
            OrganizationName: activity.Organization.Name,
            Location: activity.Location,
            StartsAt: activity.StartsAt,
            EndsAt: activity.EndsAt,
            RegistrationDeadline: activity.RegistrationDeadline,
            Capacity: activity.Capacity,
            ApprovedCount: approvedCount,
            ExpectedHours: activity.ExpectedHours,
            Status: activity.Status.ToUiWireValue(),
            IsOwnerOrganization: isOwnerOrganizer,
            OrganizationId: isOwnerOrganizer ? activity.OrganizationId.ToString() : null,
            BusinessStatus: isOwnerOrganizer ? activity.Status.ToStorageCode() : null,
            FinalizedAt: isOwnerOrganizer ? activity.FinalizedAt : null);
    }

    private void EnsureAuthenticated()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null || currentUser.Role is null)
        {
            throw new ForbiddenAppException("Thông tin xác thực người dùng không hợp lệ.");
        }
    }

    private void ValidateListQuery(ActivityListQuery query, out ActivityStatus? parsedStatus)
    {
        if (query.Page < 1)
        {
            throw new ValidationAppException("Tham số page phải lớn hơn hoặc bằng 1.");
        }

        if (query.PageSize is < 1 or > MaxPageSize)
        {
            throw new ValidationAppException($"Tham số pageSize phải nằm trong khoảng từ 1 đến {MaxPageSize}.");
        }

        if (query.Search is not null && query.Search.Trim().Length > MaxSearchLength)
        {
            throw new ValidationAppException($"Từ khóa tìm kiếm không được vượt quá {MaxSearchLength} ký tự.");
        }

        if (query.Category is not null && query.Category.Trim().Length > MaxCategoryLength)
        {
            throw new ValidationAppException($"Tên danh mục lọc không được vượt quá {MaxCategoryLength} ký tự.");
        }

        if (query.MineOnly && currentUser.Role != UserRole.Organizer)
        {
            throw new ForbiddenAppException("Chỉ Ban tổ chức mới được lọc danh sách theo đơn vị quản lý.");
        }

        parsedStatus = null;
        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            if (!ActivityStatusExtensions.TryParseFilter(query.Status, out var status))
            {
                throw new ValidationAppException("Trạng thái lọc không hợp lệ.");
            }

            if (currentUser.Role == UserRole.Student && !status.IsPublished())
            {
                throw new ForbiddenAppException("Sinh viên không được phép lọc các trạng thái nội bộ của Ban tổ chức.");
            }

            parsedStatus = status;
        }
    }
}
