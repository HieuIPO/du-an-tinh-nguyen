using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Features.Certificates;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Features.Registrations;

public interface IRegistrationService
{
    Task<Result<RegistrationResponse>> RegisterAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<Result<RegistrationResponse>> UpdateStatusAsync(Guid registrationId, UpdateRegistrationStatusRequest request, CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<RegistrationResponse>>> GetMyRegistrationsAsync(CancellationToken cancellationToken = default);
    Task<Result<StudentHistorySummaryResponse>> GetMyHistoryAsync(CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<RegistrationResponse>>> GetActivityRegistrationsAsync(Guid activityId, CancellationToken cancellationToken = default);
}

public sealed class RegistrationService(
    IActivityRepository activityRepository,
    IRegistrationRepository registrationRepository,
    IUserRepository userRepository,
    IUnitOfWork unitOfWork,
    IActivityTransactionRunner transactionRunner,
    INotificationService notificationService,
    ICertificateRepository certificateRepository,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IRegistrationService
{
    private const int MinRejectReasonLength = 3;
    private const int MinCancelReasonLength = 5;
    private const int MaxRejectReasonLength = 500;
    private static readonly TimeSpan ApprovedCancelMinimumLeadTime = TimeSpan.FromHours(24);

    public async Task<Result<RegistrationResponse>> RegisterAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var studentGuard = OwnershipGuard.EnsureStudent(currentUser);
        if (!studentGuard.IsSuccess)
        {
            return Result<RegistrationResponse>.Failure(studentGuard.Error!.Kind, studentGuard.Error.Title, studentGuard.Error.Detail);
        }

        var studentId = studentGuard.Value;
        var student = await userRepository.GetByIdAsync(studentId, includeOrganization: false, cancellationToken);
        if (student is null || !student.IsActive)
        {
            return Result<RegistrationResponse>.Failure(ErrorKind.Unauthorized, "Tài khoản không hợp lệ.", "Không tìm thấy sinh viên hoạt động.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            if (activity is null)
            {
                return Result<RegistrationResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
            }

            var utcNow = dateTimeProvider.UtcNow;
            if (activity.Status != ActivityStatus.Open)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động không mở đăng ký.",
                    "Hoạt động hiện không ở trạng thái mở đăng ký.");
            }

            if (utcNow > activity.RegistrationDeadline)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Conflict,
                    "Đã hết hạn đăng ký.",
                    "Thời hạn đăng ký hoạt động này đã kết thúc.");
            }

            var existing = await registrationRepository.GetByActivityAndStudentAsync(activityId, studentId, ct);
            if (existing is not null)
            {
                if (existing.Status is RegistrationStatus.Pending or RegistrationStatus.Approved)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Đã đăng ký hoạt động.",
                        "Bạn đã có đơn đăng ký đang chờ duyệt hoặc đã được duyệt cho hoạt động này.");
                }

                if (existing.Status == RegistrationStatus.Rejected)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Không thể đăng ký lại.",
                        "Đơn đăng ký trước đó đã bị Ban tổ chức từ chối.");
                }
            }

            var occupiedSlots = await registrationRepository.CountOccupiedSlotsAsync(activityId, ct);
            if (occupiedSlots >= activity.Capacity)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động đã đủ số lượng.",
                    "Số lượng đăng ký (chờ duyệt và đã duyệt) đã đạt sức chứa tối đa.");
            }

            ActivityRegistration target;
            if (existing is null)
            {
                target = ActivityRegistration.CreatePending(activityId, studentId, utcNow);
                await registrationRepository.AddAsync(target, ct);
            }
            else
            {
                existing.Reapply(utcNow);
                target = existing;
            }

            await unitOfWork.SaveChangesAsync(ct);

            return Result<RegistrationResponse>.Success(MapToResponse(target, activity.Title, student));
        }, cancellationToken);
    }

    public async Task<Result<RegistrationResponse>> UpdateStatusAsync(
        Guid registrationId,
        UpdateRegistrationStatusRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<RegistrationResponse>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        var normalizedStatus = request.Status?.Trim().ToLowerInvariant();
        if (normalizedStatus is not ("cancelled" or "approved" or "rejected"))
        {
            return Result<RegistrationResponse>.Failure(
                ErrorKind.Validation,
                "Trạng thái không hợp lệ.",
                "Trạng thái cập nhật chỉ chấp nhận: cancelled, approved hoặc rejected.");
        }

        if (normalizedStatus == "rejected")
        {
            var reason = request.Reason?.Trim() ?? string.Empty;
            if (reason.Length < MinRejectReasonLength || reason.Length > MaxRejectReasonLength)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Validation,
                    "Thiếu lý do từ chối.",
                    $"Khi từ chối đăng ký phải nhập lý do từ {MinRejectReasonLength} đến {MaxRejectReasonLength} ký tự.");
            }
        }
        else if (normalizedStatus == "approved")
        {
            var note = request.Reason?.Trim();
            if (!string.IsNullOrEmpty(note) && note.Length > MaxRejectReasonLength)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Validation,
                    "Ghi chú duyệt quá dài.",
                    $"Ghi chú duyệt không được vượt quá {MaxRejectReasonLength} ký tự.");
            }
        }

        var activityId = await registrationRepository.GetActivityIdByIdAsync(registrationId, cancellationToken);
        if (!activityId.HasValue)
        {
            return Result<RegistrationResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId.Value, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId.Value, ct);
            var registration = await registrationRepository.GetByIdAsync(registrationId, includeActivityAndStudent: true, ct);
            if (activity is null || registration is null)
            {
                return Result<RegistrationResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
            }

            var utcNow = dateTimeProvider.UtcNow;

            if (normalizedStatus == "cancelled")
            {
                var studentGuard = OwnershipGuard.EnsureStudent(currentUser);
                if (!studentGuard.IsSuccess)
                {
                    return Result<RegistrationResponse>.Failure(studentGuard.Error!.Kind, studentGuard.Error.Title, studentGuard.Error.Detail);
                }

                if (registration.StudentId != studentGuard.Value)
                {
                    return Result<RegistrationResponse>.Failure(ErrorKind.Forbidden, "Không có quyền hủy.", "Bạn chỉ được hủy đơn đăng ký của chính mình.");
                }

                if (registration.Status is not (RegistrationStatus.Pending or RegistrationStatus.Approved))
                {
                    return Result<RegistrationResponse>.Failure(ErrorKind.Conflict, "Không thể hủy đơn.", "Chỉ đơn đang chờ duyệt hoặc đã duyệt mới có thể hủy.");
                }

                if (registration.AttendanceStatus != AttendanceStatus.Unmarked
                    || registration.CheckedInAt.HasValue
                    || registration.RecordedHours.HasValue)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Không thể hủy đơn.",
                        "Không thể hủy đăng ký sau khi đã có dữ liệu điểm danh hoặc giờ tình nguyện.");
                }

                if (activity.Status != ActivityStatus.Open)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Hoạt động không cho phép hủy.",
                        "Chỉ được phép hủy đăng ký khi hoạt động đang mở đăng ký.");
                }

                if (utcNow >= activity.RegistrationDeadline)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Đã quá hạn hủy đăng ký.",
                        "Đã quá hạn đăng ký của hoạt động, không thể hủy đăng ký.");
                }

                if (utcNow >= activity.StartsAt)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Hoạt động đã bắt đầu.",
                        "Hoạt động đã bắt đầu, không thể hủy đăng ký.");
                }

                var cancelReason = request.Reason?.Trim() ?? string.Empty;
                if (registration.Status == RegistrationStatus.Approved)
                {
                    if (activity.StartsAt - utcNow < ApprovedCancelMinimumLeadTime)
                    {
                        return Result<RegistrationResponse>.Failure(
                            ErrorKind.Conflict,
                            "Đã quá thời hạn hủy đơn đã duyệt.",
                            "Đơn đã được duyệt chỉ có thể hủy trước giờ bắt đầu hoạt động ít nhất 24 giờ.");
                    }

                    if (cancelReason.Length < MinCancelReasonLength || cancelReason.Length > MaxRejectReasonLength)
                    {
                        return Result<RegistrationResponse>.Failure(
                            ErrorKind.Validation,
                            "Thiếu lý do hủy đăng ký.",
                            $"Khi hủy đơn đã được duyệt, vui lòng nhập lý do từ {MinCancelReasonLength} đến {MaxRejectReasonLength} ký tự.");
                    }
                }
                else if (cancelReason.Length > MaxRejectReasonLength)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Validation,
                        "Lý do hủy quá dài.",
                        $"Lý do hủy không được vượt quá {MaxRejectReasonLength} ký tự.");
                }

                registration.Cancel(utcNow, string.IsNullOrEmpty(cancelReason) ? null : cancelReason);
                await unitOfWork.SaveChangesAsync(ct);

                return Result<RegistrationResponse>.Success(MapToResponse(registration, activity.Title, registration.Student));
            }

            var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
            if (!ownership.IsSuccess)
            {
                return Result<RegistrationResponse>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled)
            {
                return Result<RegistrationResponse>.Failure(ErrorKind.Conflict, "Hoạt động đã kết thúc.", "Không thể duyệt hoặc từ chối khi hoạt động đã chốt hoặc đã hủy.");
            }

            if (registration.Status != RegistrationStatus.Pending)
            {
                return Result<RegistrationResponse>.Failure(ErrorKind.Conflict, "Đơn đã được xử lý.", "Chỉ đơn ở trạng thái chờ duyệt mới có thể duyệt hoặc từ chối.");
            }

            NotificationDispatchItem pendingNotification;
            if (normalizedStatus == "approved")
            {
                var approvedCount = await registrationRepository.CountApprovedAsync(activity.Id, ct);
                if (approvedCount >= activity.Capacity)
                {
                    return Result<RegistrationResponse>.Failure(
                        ErrorKind.Conflict,
                        "Đã đủ số lượng được duyệt.",
                        "Hoạt động đã hết chỗ trống để duyệt thêm sinh viên.");
                }

                registration.Approve(currentUser.UserId!.Value, request.Reason, utcNow);
                pendingNotification = new NotificationDispatchItem(
                    registration.StudentId,
                    activity.Id,
                    NotificationType.RegistrationApproved,
                    "Đăng ký đã được duyệt",
                    $"Đơn đăng ký tham gia \"{activity.Title}\" của bạn đã được Ban tổ chức duyệt.");
            }
            else
            {
                registration.Reject(currentUser.UserId!.Value, request.Reason!, utcNow);
                pendingNotification = new NotificationDispatchItem(
                    registration.StudentId,
                    activity.Id,
                    NotificationType.RegistrationRejected,
                    "Đăng ký bị từ chối",
                    $"Đơn đăng ký tham gia \"{activity.Title}\" bị từ chối. Lý do: {registration.DecisionReason}");
            }

            await unitOfWork.SaveChangesAsync(ct);
            await notificationService.SendBatchAsync([pendingNotification], ct);
            return Result<RegistrationResponse>.Success(MapToResponse(registration, activity.Title, registration.Student));
        }, cancellationToken);
    }

    public async Task<Result<IReadOnlyList<RegistrationResponse>>> GetMyRegistrationsAsync(CancellationToken cancellationToken = default)
    {
        var studentGuard = OwnershipGuard.EnsureStudent(currentUser);
        if (!studentGuard.IsSuccess)
        {
            return Result<IReadOnlyList<RegistrationResponse>>.Failure(studentGuard.Error!.Kind, studentGuard.Error.Title, studentGuard.Error.Detail);
        }

        var items = await registrationRepository.GetByStudentIdAsync(studentGuard.Value, onlyCompleted: false, cancellationToken);
        var mapped = items.Select(r => MapToResponse(r, r.Activity.Title, r.Student)).ToList();
        return Result<IReadOnlyList<RegistrationResponse>>.Success(mapped);
    }

    public async Task<Result<StudentHistorySummaryResponse>> GetMyHistoryAsync(CancellationToken cancellationToken = default)
    {
        var studentGuard = OwnershipGuard.EnsureStudent(currentUser);
        if (!studentGuard.IsSuccess)
        {
            return Result<StudentHistorySummaryResponse>.Failure(studentGuard.Error!.Kind, studentGuard.Error.Title, studentGuard.Error.Detail);
        }

        var completedItems = await registrationRepository.GetByStudentIdAsync(studentGuard.Value, onlyCompleted: true, cancellationToken);
        var certificateSummaries = await certificateRepository.GetSummariesByRegistrationIdsAsync(
            completedItems.Select(r => r.Id),
            cancellationToken);
        var presentWire = AttendanceStatus.Present.ToWire();
        var historyItems = completedItems
            .Select(r =>
            {
                var hasCert = certificateSummaries.TryGetValue(r.Id, out var cert);
                return new StudentHistoryItemResponse(
                    r.Id.ToString(),
                    r.ActivityId.ToString(),
                    r.Activity.Title,
                    r.Activity.Category,
                    r.Activity.StartsAt,
                    r.Activity.EndsAt,
                    r.AttendanceStatus.ToWire(),
                    r.RecordedHours ?? 0m,
                    hasCert ? cert!.CertificateId.ToString() : null,
                    r.Activity.ExpectedHours,
                    hasCert ? cert!.AnchorStatus : null);
            })
            .ToList();

        var totalHours = historyItems.Sum(x => x.RecordedHours);
        var completedActivitiesCount = historyItems.Count(x => x.AttendanceStatus == presentWire);
        return Result<StudentHistorySummaryResponse>.Success(new StudentHistorySummaryResponse(
            totalHours,
            completedActivitiesCount,
            historyItems));
    }

    public async Task<Result<IReadOnlyList<RegistrationResponse>>> GetActivityRegistrationsAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var activity = await activityRepository.GetByIdAsync(activityId, includeOrganization: false, cancellationToken);
        if (activity is null)
        {
            return Result<IReadOnlyList<RegistrationResponse>>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
        }

        var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
        if (!ownership.IsSuccess)
        {
            return Result<IReadOnlyList<RegistrationResponse>>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
        }

        var items = await registrationRepository.GetByActivityIdAsync(activityId, cancellationToken);
        var certificateSummaries = await certificateRepository.GetSummariesByRegistrationIdsAsync(
            items.Select(r => r.Id),
            cancellationToken);
        var mapped = items.Select(r =>
        {
            var hasCert = certificateSummaries.TryGetValue(r.Id, out var cert);
            return MapToResponse(
                r,
                activity.Title,
                r.Student,
                hasCert ? cert!.CertificateId.ToString() : null,
                hasCert ? cert!.AnchorStatus : null);
        }).ToList();
        return Result<IReadOnlyList<RegistrationResponse>>.Success(mapped);
    }

    private static RegistrationResponse MapToResponse(
        ActivityRegistration r,
        string activityTitle,
        User student,
        string? certificateId = null,
        string? certificateAnchorStatus = null) => new(
        r.Id.ToString(),
        r.ActivityId.ToString(),
        activityTitle,
        r.StudentId.ToString(),
        student.FullName,
        student.StudentCode,
        r.Status.ToWire(),
        r.DecisionReason,
        r.AttendanceStatus.ToWire(),
        r.CheckedInAt,
        r.RecordedHours,
        r.CreatedAt,
        r.UpdatedAt,
        certificateId,
        certificateAnchorStatus);
}
