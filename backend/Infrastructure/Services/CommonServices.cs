using Microsoft.Extensions.Logging;
using Volunteer.Application.Abstractions;

namespace Volunteer.Infrastructure.Services;

internal sealed class SystemDateTimeProvider : IDateTimeProvider
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}

/// <summary>
/// Cài đặt mặc định in-process cho đến khi Huy nối dịch vụ Thông báo chính thức trong Monolith.
/// </summary>
internal sealed class NoOpNotificationService(ILogger<NoOpNotificationService> logger) : INotificationService
{
    public Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default)
    {
        logger.LogInformation("Notification queued (stub) for user {RecipientUserId}: {Title}", recipientUserId, title);
        return Task.CompletedTask;
    }
}
