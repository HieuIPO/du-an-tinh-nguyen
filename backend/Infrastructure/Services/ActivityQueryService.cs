using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ActivityQueryService(VolunteerDbContext dbContext) : IActivityQueryService
{
    private const int MaxPageSize = 50;
    private const int MaxSearchLength = 100;
    private const int MaxCategoryLength = 100;

    public async Task<PagedResult<ActivitySummaryDto>> GetActivitiesAsync(
        ActivityListQuery query,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
        ValidateListQuery(query, currentUser, out var parsedStatus);

        var dbQuery = dbContext.Activities
            .AsNoTracking()
            .Include(a => a.Organization)
            .AsQueryable();

        // Phân quyền hiển thị phía máy chủ dựa trên vai trò và đơn vị từ JWT claim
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

        var entities = await dbQuery
            .OrderBy(a => a.StartsAt)
            .ThenBy(a => a.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        var items = entities
            .Select(a => new ActivitySummaryDto(
                Id: a.Id.ToString(),
                Title: a.Title,
                Description: a.Description,
                Category: a.Category,
                OrganizationName: a.Organization.Name,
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
            Total: total);
    }

    public async Task<ActivityDetailDto> GetActivityByIdAsync(
        Guid activityId,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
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

        // Không lộ bản nháp hoặc hoạt động đã hủy cho Sinh viên hoặc BTC đơn vị khác
        if (!activity.Status.IsPublished() && !isOwnerOrganizer)
        {
            throw new ForbiddenAppException("Bạn không có quyền xem hoạt động chưa công bố của đơn vị này.");
        }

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
            ApprovedCount: activity.ApprovedCount,
            ExpectedHours: activity.ExpectedHours,
            Status: activity.Status.ToUiWireValue(),
            IsOwnerOrganization: isOwnerOrganizer,
            OrganizationId: isOwnerOrganizer ? activity.OrganizationId.ToString() : null,
            BusinessStatus: isOwnerOrganizer ? activity.Status.ToStorageCode() : null,
            FinalizedAt: isOwnerOrganizer ? activity.FinalizedAt : null);
    }

    private static void ValidateListQuery(
        ActivityListQuery query,
        CurrentUserContext currentUser,
        out ActivityStatus? parsedStatus)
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
