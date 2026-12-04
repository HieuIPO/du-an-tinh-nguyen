using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Notifications;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class NotificationService(
    ApplicationDbContext dbContext,
    IDateTimeProvider dateTimeProvider) : INotificationService, INotificationInboxService
{
    private const int MaxPageSize = 50;

    public Task SendAsync(
        Guid recipientUserId,
        string title,
        string message,
        CancellationToken cancellationToken = default)
        => SendAsync(recipientUserId, null, NotificationType.General, title, message, cancellationToken);

    public async Task SendAsync(
        Guid recipientUserId,
        Guid? activityId,
        NotificationType type,
        string title,
        string message,
        CancellationToken cancellationToken = default)
    {
        var notification = BuildValidatedNotification(
            new NotificationDispatchItem(recipientUserId, activityId, type, title, message),
            dateTimeProvider.UtcNow);

        dbContext.Notifications.Add(notification);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task SendBatchAsync(
        IReadOnlyCollection<NotificationDispatchItem> messages,
        CancellationToken cancellationToken = default)
    {
        if (messages.Count == 0)
        {
            return;
        }

        var utcNow = dateTimeProvider.UtcNow;
        var entities = messages
            .Select(item => BuildValidatedNotification(item, utcNow))
            .ToList();

        await dbContext.Notifications.AddRangeAsync(entities, cancellationToken);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static Notification BuildValidatedNotification(NotificationDispatchItem item, DateTimeOffset utcNow)
    {
        if (item.RecipientUserId == Guid.Empty)
        {
            throw new ValidationAppException("Mã người nhận thông báo không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(item.Title) || string.IsNullOrWhiteSpace(item.Message))
        {
            throw new ValidationAppException("Tiêu đề và nội dung thông báo không được để trống.");
        }

        return Notification.Create(
            item.RecipientUserId,
            item.ActivityId,
            item.Type,
            item.Title,
            item.Message,
            utcNow);
    }

    public async Task<NotificationDto> NotifyRegistrationReviewedAsync(
        Guid studentId,
        Guid activityId,
        string activityTitle,
        bool isApproved,
        string? reviewNote = null,
        CancellationToken cancellationToken = default)
    {
        if (studentId == Guid.Empty)
        {
            throw new ValidationAppException("Mã sinh viên nhận thông báo không hợp lệ.");
        }

        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(activityTitle))
        {
            throw new ValidationAppException("Tiêu đề hoạt động không được để trống.");
        }

        var cleanTitle = activityTitle.Trim();
        var cleanNote = string.IsNullOrWhiteSpace(reviewNote) ? null : reviewNote.Trim();

        var type = isApproved
            ? NotificationType.RegistrationApproved
            : NotificationType.RegistrationRejected;

        var title = isApproved
            ? "Đăng ký hoạt động đã được duyệt"
            : "Đăng ký hoạt động chưa được duyệt";

        var message = isApproved
            ? $"Đăng ký tham gia hoạt động \"{cleanTitle}\" của bạn đã được Ban tổ chức phê duyệt."
            : $"Đăng ký tham gia hoạt động \"{cleanTitle}\" của bạn đã bị từ chối.";

        if (cleanNote is not null)
        {
            message = $"{message} Ghi chú: {cleanNote}";
        }

        var notification = Notification.Create(
            studentId,
            activityId,
            type,
            title,
            message,
            dateTimeProvider.UtcNow);

        dbContext.Notifications.Add(notification);
        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToDto(notification);
    }

    public async Task<int> NotifyActivityFinalizedAsync(
        Guid activityId,
        string activityTitle,
        IReadOnlyCollection<FinalizedStudentHoursInput> studentResults,
        CancellationToken cancellationToken = default)
    {
        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        if (string.IsNullOrWhiteSpace(activityTitle))
        {
            throw new ValidationAppException("Tiêu đề hoạt động không được để trống.");
        }

        ArgumentNullException.ThrowIfNull(studentResults);

        var distinctItems = studentResults
            .Where(x => x.StudentId != Guid.Empty)
            .DistinctBy(x => x.StudentId)
            .ToList();

        if (distinctItems.Count == 0)
        {
            return 0;
        }

        var cleanTitle = activityTitle.Trim();
        var now = dateTimeProvider.UtcNow;
        var entities = new List<Notification>(distinctItems.Count);

        foreach (var item in distinctItems)
        {
            if (item.AwardedHours < 0)
            {
                throw new ValidationAppException("Số giờ tình nguyện được chốt không được âm.");
            }

            var formattedHours = item.AwardedHours.ToString("0.##", CultureInfo.InvariantCulture);
            var message = item.IsCompleted
                ? $"Hoạt động \"{cleanTitle}\" đã được chốt kết quả: bạn hoàn thành và được ghi nhận {formattedHours} giờ tình nguyện."
                : $"Hoạt động \"{cleanTitle}\" đã được chốt kết quả: chưa đủ điều kiện hoàn thành ({formattedHours} giờ).";

            entities.Add(Notification.Create(
                item.StudentId,
                activityId,
                NotificationType.ActivityFinalized,
                "Đã chốt giờ hoạt động tình nguyện",
                message,
                now));
        }

        dbContext.Notifications.AddRange(entities);
        await dbContext.SaveChangesAsync(cancellationToken);

        return entities.Count;
    }

    public async Task<PagedResult<NotificationDto>> GetUserNotificationsAsync(
        Guid currentUserId,
        int page = 1,
        int pageSize = 20,
        bool? isRead = null,
        CancellationToken cancellationToken = default)
    {
        if (currentUserId == Guid.Empty)
        {
            throw new ValidationAppException("Mã người dùng không hợp lệ.");
        }

        if (page < 1)
        {
            throw new ValidationAppException("Tham số page phải lớn hơn hoặc bằng 1.");
        }

        if (pageSize is < 1 or > MaxPageSize)
        {
            throw new ValidationAppException($"Tham số pageSize phải nằm trong khoảng từ 1 đến {MaxPageSize}.");
        }

        var query = dbContext.Notifications
            .AsNoTracking()
            .Where(n => n.RecipientUserId == currentUserId);

        if (isRead.HasValue)
        {
            query = query.Where(n => n.IsRead == isRead.Value);
        }

        var total = await query.CountAsync(cancellationToken);

        var entities = await query
            .OrderByDescending(n => n.CreatedAt)
            .ThenByDescending(n => n.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = entities.Select(MapToDto).ToList();

        return new PagedResult<NotificationDto>(
            Items: items,
            Page: page,
            PageSize: pageSize,
            TotalCount: total);
    }

    public Task<int> GetUnreadCountAsync(Guid currentUserId, CancellationToken cancellationToken = default)
    {
        if (currentUserId == Guid.Empty)
        {
            throw new ValidationAppException("Mã người dùng không hợp lệ.");
        }

        return dbContext.Notifications
            .AsNoTracking()
            .CountAsync(n => n.RecipientUserId == currentUserId && !n.IsRead, cancellationToken);
    }

    public async Task MarkAsReadAsync(
        Guid notificationId,
        Guid currentUserId,
        CancellationToken cancellationToken = default)
    {
        if (notificationId == Guid.Empty)
        {
            throw new ValidationAppException("Mã thông báo không hợp lệ.");
        }

        var notification = await dbContext.Notifications
            .FirstOrDefaultAsync(n => n.Id == notificationId, cancellationToken);

        if (notification is null)
        {
            throw new NotFoundAppException("Không tìm thấy thông báo yêu cầu.");
        }

        if (notification.RecipientUserId != currentUserId)
        {
            throw new ForbiddenAppException("Bạn không có quyền cập nhật thông báo của người dùng khác.");
        }

        if (!notification.IsRead)
        {
            notification.MarkRead(dateTimeProvider.UtcNow);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }

    public async Task<int> MarkAllAsReadAsync(Guid currentUserId, CancellationToken cancellationToken = default)
    {
        if (currentUserId == Guid.Empty)
        {
            throw new ValidationAppException("Mã người dùng không hợp lệ.");
        }

        var unreadList = await dbContext.Notifications
            .Where(n => n.RecipientUserId == currentUserId && !n.IsRead)
            .ToListAsync(cancellationToken);

        if (unreadList.Count == 0)
        {
            return 0;
        }

        var now = dateTimeProvider.UtcNow;
        foreach (var item in unreadList)
        {
            item.MarkRead(now);
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        return unreadList.Count;
    }

    private static NotificationDto MapToDto(Notification entity) =>
        new(
            Id: entity.Id.ToString(),
            ActivityId: entity.ActivityId?.ToString(),
            Type: entity.Type.ToStorageCode(),
            Title: entity.Title,
            Message: entity.Message,
            IsRead: entity.IsRead,
            ReadAt: entity.ReadAt,
            CreatedAt: entity.CreatedAt);
}
