using Volunteer.Application.Common;

namespace Volunteer.Application.Notifications;

public interface INotificationService
{
    /// <summary>
    /// Module duyệt/từ chối đăng ký gọi hàm này để tạo thông báo lưu DB cho sinh viên.
    /// </summary>
    Task<NotificationDto> NotifyRegistrationReviewedAsync(
        Guid studentId,
        Guid activityId,
        string activityTitle,
        bool isApproved,
        string? reviewNote = null,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Module chốt giờ hoạt động gọi hàm này để tạo thông báo kết quả giờ tình nguyện cho các sinh viên liên quan.
    /// </summary>
    Task<int> NotifyActivityFinalizedAsync(
        Guid activityId,
        string activityTitle,
        IReadOnlyCollection<FinalizedStudentHoursInput> studentResults,
        CancellationToken cancellationToken = default);

    Task<PagedResult<NotificationDto>> GetUserNotificationsAsync(
        Guid currentUserId,
        int page = 1,
        int pageSize = 20,
        bool? isRead = null,
        CancellationToken cancellationToken = default);

    Task<int> GetUnreadCountAsync(
        Guid currentUserId,
        CancellationToken cancellationToken = default);

    Task MarkAsReadAsync(
        Guid notificationId,
        Guid currentUserId,
        CancellationToken cancellationToken = default);

    Task<int> MarkAllAsReadAsync(
        Guid currentUserId,
        CancellationToken cancellationToken = default);
}
