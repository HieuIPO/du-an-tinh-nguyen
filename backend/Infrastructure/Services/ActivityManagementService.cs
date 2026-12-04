using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class ActivityManagementService(
    ApplicationDbContext dbContext,
    IActivityRepository activityRepository,
    IRegistrationRepository registrationRepository,
    IUnitOfWork unitOfWork,
    IActivityTransactionRunner transactionRunner,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IActivityManagementService
{
    private const int MinTitleLength = 3;
    private const int MaxTitleLength = 200;
    private const int MaxDescriptionLength = 4000;
    private const int MaxCategoryLength = 100;
    private const int MaxLocationLength = 300;
    private const int MaxCapacity = 10000;
    private const decimal MaxExpectedHours = 999.99m;

    public async Task<ActivityDetailDto> CreateActivityAsync(
        CreateActivityRequest request,
        CancellationToken cancellationToken = default)
    {
        var (organizerUserId, organizerOrgId) = EnsureOrganizerWithOrganization();

        ValidateFields(
            request.Title,
            request.Description,
            request.Category,
            request.Location,
            request.StartsAt,
            request.EndsAt,
            request.RegistrationDeadline,
            request.Capacity,
            request.ExpectedHours);

        var initialStatus = ParseInitialStatus(request.Status);

        var organization = await dbContext.Organizations
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.Id == organizerOrgId && o.IsActive, cancellationToken)
            ?? throw new ForbiddenAppException("Đơn vị quản lý không tồn tại hoặc đã ngừng hoạt động.");

        var utcNow = dateTimeProvider.UtcNow;
        var activity = Activity.Create(
            organizationId: organizerOrgId,
            title: request.Title,
            description: request.Description ?? string.Empty,
            category: request.Category,
            location: request.Location,
            startsAt: request.StartsAt,
            endsAt: request.EndsAt,
            registrationDeadline: request.RegistrationDeadline,
            capacity: request.Capacity,
            expectedHours: request.ExpectedHours,
            status: initialStatus,
            utcNow: utcNow,
            createdByUserId: organizerUserId);

        dbContext.Activities.Add(activity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return MapDetail(activity, organization.Name, approvedCount: 0);
    }

    public async Task<ActivityDetailDto> UpdateActivityAsync(
        Guid activityId,
        UpdateActivityRequest request,
        CancellationToken cancellationToken = default)
    {
        var (_, organizerOrgId) = EnsureOrganizerWithOrganization();

        if (activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        ValidateFields(
            request.Title,
            request.Description,
            request.Category,
            request.Location,
            request.StartsAt,
            request.EndsAt,
            request.RegistrationDeadline,
            request.Capacity,
            request.ExpectedHours);

        var txResult = await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            if (activity is null)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động yêu cầu.", "Không tìm thấy hoạt động yêu cầu.");
            }

            if (activity.OrganizationId != organizerOrgId)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.Forbidden, "Không có quyền truy cập.", "Ban tổ chức chỉ được phép chỉnh sửa hoạt động thuộc đơn vị mình.");
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.Conflict, "Xung đột dữ liệu nghiệp vụ.", "Không thể chỉnh sửa hoạt động đã chốt giờ hoặc đã hủy.");
            }

            var approvedCount = await registrationRepository.CountApprovedAsync(activityId, ct);
            if (request.Capacity < approvedCount)
            {
                return Result<ActivityDetailDto>.Failure(
                    ErrorKind.Conflict,
                    "Xung đột dữ liệu nghiệp vụ.",
                    $"Sức chứa mới ({request.Capacity}) nhỏ hơn số sinh viên đã được duyệt ({approvedCount}).");
            }

            activity.UpdateDetails(
                request.Title,
                request.Description,
                request.Category,
                request.Location,
                request.StartsAt,
                request.EndsAt,
                request.RegistrationDeadline,
                request.Capacity,
                request.ExpectedHours,
                dateTimeProvider.UtcNow);

            await unitOfWork.SaveChangesAsync(ct);

            var organizationName = await GetOrganizationNameAsync(activity.OrganizationId, ct);
            return Result<ActivityDetailDto>.Success(MapDetail(activity, organizationName, approvedCount));
        }, cancellationToken);

        return UnwrapOrThrow(txResult);
    }

    public async Task<ActivityDetailDto> UpdateActivityStatusAsync(
        Guid activityId,
        UpdateActivityStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        var (_, organizerOrgId) = EnsureOrganizerWithOrganization();

        if (activityId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        if (!ActivityStatusExtensions.TryParseFilter(request.Status, out var targetStatus))
        {
            throw new ValidationAppException("Trạng thái hoạt động mục tiêu không hợp lệ.");
        }

        if (targetStatus == ActivityStatus.Completed)
        {
            throw new ValidationAppException("Không thể chuyển trực tiếp sang trạng thái hoàn thành; vui lòng dùng đầu mối chốt giờ hoạt động.");
        }

        var txResult = await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            if (activity is null)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động yêu cầu.", "Không tìm thấy hoạt động yêu cầu.");
            }

            if (activity.OrganizationId != organizerOrgId)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.Forbidden, "Không có quyền truy cập.", "Ban tổ chức chỉ được phép thay đổi trạng thái hoạt động thuộc đơn vị mình.");
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled)
            {
                return Result<ActivityDetailDto>.Failure(ErrorKind.Conflict, "Xung đột dữ liệu nghiệp vụ.", "Không thể thay đổi trạng thái hoạt động đã chốt giờ hoặc đã hủy.");
            }

            var isAllowed = (activity.Status, targetStatus) switch
            {
                (ActivityStatus.Draft, ActivityStatus.Draft or ActivityStatus.Open or ActivityStatus.Closed or ActivityStatus.Cancelled) => true,
                (ActivityStatus.Open, ActivityStatus.Open or ActivityStatus.Closed or ActivityStatus.Cancelled) => true,
                (ActivityStatus.Closed, ActivityStatus.Closed or ActivityStatus.Open or ActivityStatus.Cancelled) => true,
                _ => false
            };

            if (!isAllowed)
            {
                return Result<ActivityDetailDto>.Failure(
                    ErrorKind.Conflict,
                    "Xung đột dữ liệu nghiệp vụ.",
                    $"Không thể chuyển trạng thái từ \"{activity.Status.ToUiWireValue()}\" sang \"{targetStatus.ToUiWireValue()}\".");
            }

            if (activity.Status != targetStatus)
            {
                activity.ChangeStatus(targetStatus, dateTimeProvider.UtcNow);
                await unitOfWork.SaveChangesAsync(ct);
            }

            var approvedCount = await registrationRepository.CountApprovedAsync(activityId, ct);
            var organizationName = await GetOrganizationNameAsync(activity.OrganizationId, ct);
            return Result<ActivityDetailDto>.Success(MapDetail(activity, organizationName, approvedCount));
        }, cancellationToken);

        return UnwrapOrThrow(txResult);
    }

    private async Task<string> GetOrganizationNameAsync(Guid organizationId, CancellationToken cancellationToken)
        => await dbContext.Organizations
            .AsNoTracking()
            .Where(o => o.Id == organizationId)
            .Select(o => o.Name)
            .FirstOrDefaultAsync(cancellationToken) ?? string.Empty;

    private static ActivityDetailDto UnwrapOrThrow(Result<ActivityDetailDto> result)
    {
        if (result.IsSuccess)
        {
            return result.Value!;
        }

        var detail = result.Error!.Detail;
        throw result.Error.Kind switch
        {
            ErrorKind.NotFound => new NotFoundAppException(detail),
            ErrorKind.Forbidden => new ForbiddenAppException(detail),
            ErrorKind.Conflict => new ConflictAppException(detail),
            ErrorKind.Unauthorized => new UnauthorizedAppException(detail),
            _ => new ValidationAppException(detail)
        };
    }

    private (Guid UserId, Guid OrganizationId) EnsureOrganizerWithOrganization()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null || currentUser.UserId == Guid.Empty)
        {
            throw new UnauthorizedAppException("Vui lòng đăng nhập.");
        }

        if (currentUser.Role != UserRole.Organizer)
        {
            throw new ForbiddenAppException("Chỉ tài khoản Ban tổ chức mới được phép quản lý hoạt động.");
        }

        if (!currentUser.OrganizationId.HasValue || currentUser.OrganizationId.Value == Guid.Empty)
        {
            throw new ForbiddenAppException("Tài khoản Ban tổ chức chưa được gắn với đơn vị hợp lệ.");
        }

        return (currentUser.UserId.Value, currentUser.OrganizationId.Value);
    }

    private static ActivityStatus ParseInitialStatus(string? rawStatus)
    {
        if (string.IsNullOrWhiteSpace(rawStatus))
        {
            return ActivityStatus.Draft;
        }

        if (!ActivityStatusExtensions.TryParseFilter(rawStatus, out var status))
        {
            throw new ValidationAppException("Trạng thái khởi tạo hoạt động không hợp lệ.");
        }

        if (status is not (ActivityStatus.Draft or ActivityStatus.Open))
        {
            throw new ValidationAppException("Khi tạo mới chỉ hỗ trợ trạng thái bản nháp (draft) hoặc mở đăng ký (open).");
        }

        return status;
    }

    private static void ValidateFields(
        string? title,
        string? description,
        string? category,
        string? location,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt,
        DateTimeOffset registrationDeadline,
        int capacity,
        decimal expectedHours)
    {
        var trimmedTitle = title?.Trim() ?? string.Empty;
        if (trimmedTitle.Length < MinTitleLength || trimmedTitle.Length > MaxTitleLength)
        {
            throw new ValidationAppException($"Tiêu đề hoạt động phải dài từ {MinTitleLength} đến {MaxTitleLength} ký tự.");
        }

        var trimmedDescription = description?.Trim() ?? string.Empty;
        if (trimmedDescription.Length > MaxDescriptionLength)
        {
            throw new ValidationAppException($"Mô tả hoạt động không được vượt quá {MaxDescriptionLength} ký tự.");
        }

        var trimmedCategory = category?.Trim() ?? string.Empty;
        if (trimmedCategory.Length == 0 || trimmedCategory.Length > MaxCategoryLength)
        {
            throw new ValidationAppException($"Danh mục hoạt động phải dài từ 1 đến {MaxCategoryLength} ký tự.");
        }

        var trimmedLocation = location?.Trim() ?? string.Empty;
        if (trimmedLocation.Length == 0 || trimmedLocation.Length > MaxLocationLength)
        {
            throw new ValidationAppException($"Địa điểm tổ chức phải dài từ 1 đến {MaxLocationLength} ký tự.");
        }

        if (capacity is < 1 or > MaxCapacity)
        {
            throw new ValidationAppException($"Sức chứa phải nằm trong khoảng từ 1 đến {MaxCapacity}.");
        }

        if (expectedHours <= 0m || expectedHours > MaxExpectedHours)
        {
            throw new ValidationAppException($"Số giờ tình nguyện dự kiến phải lớn hơn 0 và không vượt quá {MaxExpectedHours}.");
        }

        if (endsAt <= startsAt)
        {
            throw new ValidationAppException("Thời gian kết thúc phải sau thời gian bắt đầu.");
        }

        if (registrationDeadline > endsAt)
        {
            throw new ValidationAppException("Hạn đăng ký không được vượt quá thời gian kết thúc hoạt động.");
        }
    }

    private static ActivityDetailDto MapDetail(Activity activity, string organizationName, int approvedCount)
        => new(
            Id: activity.Id.ToString(),
            Title: activity.Title,
            Description: activity.Description,
            Category: activity.Category,
            OrganizationName: organizationName,
            Location: activity.Location,
            StartsAt: activity.StartsAt,
            EndsAt: activity.EndsAt,
            RegistrationDeadline: activity.RegistrationDeadline,
            Capacity: activity.Capacity,
            ApprovedCount: approvedCount,
            ExpectedHours: activity.ExpectedHours,
            Status: activity.Status.ToUiWireValue(),
            IsOwnerOrganization: true,
            OrganizationId: activity.OrganizationId.ToString(),
            BusinessStatus: activity.Status.ToStorageCode(),
            FinalizedAt: activity.FinalizedAt);
}
