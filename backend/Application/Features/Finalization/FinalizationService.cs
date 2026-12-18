using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Features.Finalization;

public interface IFinalizationService
{
    Task<Result<FinalizeActivityResponse>> FinalizeActivityAsync(
        Guid activityId,
        FinalizeActivityRequest? request,
        CancellationToken cancellationToken = default);
}

public sealed class FinalizationService(
    IActivityRepository activityRepository,
    IRegistrationRepository registrationRepository,
    IAttendanceSessionRepository sessionRepository,
    IUnitOfWork unitOfWork,
    IActivityTransactionRunner transactionRunner,
    INotificationService notificationService,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IFinalizationService
{
    private const decimal MaxCustomHours = 100m;

    public async Task<Result<FinalizeActivityResponse>> FinalizeActivityAsync(
        Guid activityId,
        FinalizeActivityRequest? request,
        CancellationToken cancellationToken = default)
    {
        var overrides = new Dictionary<Guid, decimal>();
        if (request?.StudentHours is not null)
        {
            foreach (var item in request.StudentHours)
            {
                if (item is null)
                {
                    return Result<FinalizeActivityResponse>.Failure(
                        ErrorKind.Validation,
                        "Danh sách điều chỉnh giờ không hợp lệ.",
                        "Mỗi phần tử trong danh sách số giờ không được để trống.");
                }

                if (!Guid.TryParse(item.RegistrationId, out var regId) || regId == Guid.Empty)
                {
                    return Result<FinalizeActivityResponse>.Failure(
                        ErrorKind.Validation,
                        "Mã đơn đăng ký không hợp lệ.",
                        "RegistrationId trong danh sách số giờ phải là UUID hợp lệ.");
                }

                if (item.Hours < 0m || item.Hours > MaxCustomHours)
                {
                    return Result<FinalizeActivityResponse>.Failure(
                        ErrorKind.Validation,
                        "Số giờ không hợp lệ.",
                        $"Số giờ tình nguyện phải nằm trong khoảng 0 đến {MaxCustomHours}.");
                }

                if (!overrides.TryAdd(regId, item.Hours))
                {
                    return Result<FinalizeActivityResponse>.Failure(
                        ErrorKind.Validation,
                        "Trùng lặp đơn trong danh sách giờ.",
                        "Mỗi sinh viên chỉ được xuất hiện một lần trong danh sách điều chỉnh giờ.");
                }
            }
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            if (activity is null)
            {
                return Result<FinalizeActivityResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
            }

            var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
            if (!ownership.IsSuccess)
            {
                return Result<FinalizeActivityResponse>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
            }

            if (activity.Status == ActivityStatus.Completed)
            {
                return Result<FinalizeActivityResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động đã chốt kết quả.",
                    "Không thể chốt lặp hoạt động đã ở trạng thái hoàn thành.");
            }

            if (activity.Status is ActivityStatus.Draft or ActivityStatus.Cancelled)
            {
                return Result<FinalizeActivityResponse>.Failure(
                    ErrorKind.Conflict,
                    "Trạng thái hoạt động không hợp lệ.",
                    "Không thể chốt kết quả cho hoạt động nháp hoặc đã hủy.");
            }

            var utcNow = dateTimeProvider.UtcNow;
            var unclosedSessions = await sessionRepository.GetUnclosedByActivityIdAsync(activityId, ct);
            if (unclosedSessions.Any(s => s.IsOpen(utcNow)))
            {
                return Result<FinalizeActivityResponse>.Failure(
                    ErrorKind.Conflict,
                    "Còn phiên QR đang mở.",
                    "Vui lòng đóng toàn bộ phiên điểm danh QR đang mở trước khi chốt kết quả.");
            }

            // Đóng nốt các phiên đã quá hạn nhưng chưa được bấm đóng thủ công.
            foreach (var expiredSession in unclosedSessions)
            {
                expiredSession.Close(currentUser.UserId!.Value, expiredSession.ExpiresAt);
            }

            if (await registrationRepository.HasPendingRegistrationsAsync(activityId, ct))
            {
                return Result<FinalizeActivityResponse>.Failure(
                    ErrorKind.Conflict,
                    "Còn đơn đăng ký chờ duyệt.",
                    "Vui lòng duyệt hoặc từ chối toàn bộ đơn đang chờ duyệt trước khi chốt kết quả.");
            }

            var allSessions = await sessionRepository.GetByActivityIdAsync(activityId, ct);
            var approvedRegistrations = await registrationRepository.GetApprovedByActivityIdAsync(activityId, ct);
            var hasConductedAttendance = allSessions.Any(s => !s.IsOpen(utcNow))
                || approvedRegistrations.Any(r => r.AttendanceStatus != AttendanceStatus.Unmarked);
            if (utcNow < activity.StartsAt && !hasConductedAttendance)
            {
                return Result<FinalizeActivityResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động chưa bắt đầu.",
                    "Chỉ được chốt kết quả khi hoạt động đã bắt đầu diễn ra hoặc đã hoàn thành điểm danh.");
            }
            var approvedLookup = approvedRegistrations.ToDictionary(r => r.Id);

            foreach (var regId in overrides.Keys)
            {
                if (!approvedLookup.TryGetValue(regId, out var targetReg) || targetReg.AttendanceStatus != AttendanceStatus.Present)
                {
                    return Result<FinalizeActivityResponse>.Failure(
                        ErrorKind.Validation,
                        "Điều chỉnh giờ không hợp lệ.",
                        "Chỉ được điều chỉnh số giờ cho sinh viên đã được duyệt và có mặt trong hoạt động này.");
                }
            }

            var presentCount = 0;
            var absentCount = 0;
            var totalRecordedHours = 0m;
            var notifications = new List<NotificationDispatchItem>(approvedRegistrations.Count);

            foreach (var registration in approvedRegistrations)
            {
                overrides.TryGetValue(registration.Id, out var customHours);
                var hasCustom = overrides.ContainsKey(registration.Id);

                registration.FinalizeAttendanceAndHours(
                    activity.ExpectedHours,
                    hasCustom ? customHours : null,
                    utcNow);

                var hours = registration.RecordedHours ?? 0m;
                totalRecordedHours += hours;

                if (registration.AttendanceStatus == AttendanceStatus.Present)
                {
                    presentCount++;
                    notifications.Add(new NotificationDispatchItem(
                        registration.StudentId,
                        activity.Id,
                        NotificationType.ActivityFinalized,
                        "Đã chốt kết quả hoạt động",
                        $"Hoạt động \"{activity.Title}\" đã chốt kết quả: Có mặt ({hours} giờ tình nguyện)."));
                }
                else
                {
                    absentCount++;
                    notifications.Add(new NotificationDispatchItem(
                        registration.StudentId,
                        activity.Id,
                        NotificationType.ActivityFinalized,
                        "Đã chốt kết quả hoạt động",
                        $"Hoạt động \"{activity.Title}\" đã chốt kết quả: Vắng mặt (0 giờ tình nguyện)."));
                }
            }

            activity.MarkCompleted(currentUser.UserId!.Value, utcNow);
            await unitOfWork.SaveChangesAsync(ct);

            if (notifications.Count > 0)
            {
                await notificationService.SendBatchAsync(notifications, ct);
            }

            return Result<FinalizeActivityResponse>.Success(new FinalizeActivityResponse(
                activity.Id.ToString(),
                activity.Status.ToWire(),
                activity.FinalizedAt!.Value,
                approvedRegistrations.Count,
                presentCount,
                absentCount,
                totalRecordedHours));
        }, cancellationToken);
    }
}
