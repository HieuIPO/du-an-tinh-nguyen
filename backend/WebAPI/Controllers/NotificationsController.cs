using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Notifications;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/me/notifications")]
[Authorize]
public sealed class NotificationsController(
    INotificationInboxService notificationInboxService,
    ICurrentUser currentUser) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType(typeof(PagedResult<NotificationDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<PagedResult<NotificationDto>>> GetMyNotifications(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] bool? isRead = null,
        CancellationToken cancellationToken = default)
    {
        var userId = EnsureUserId();
        var result = await notificationInboxService.GetUserNotificationsAsync(
            userId,
            page,
            pageSize,
            isRead,
            cancellationToken);
        return Ok(result);
    }

    [HttpGet("unread-count")]
    [ProducesResponseType(typeof(NotificationUnreadCountResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<NotificationUnreadCountResponse>> GetUnreadCount(
        CancellationToken cancellationToken = default)
    {
        var userId = EnsureUserId();
        var count = await notificationInboxService.GetUnreadCountAsync(userId, cancellationToken);
        return Ok(new NotificationUnreadCountResponse(count));
    }

    [HttpPatch("{id}/read")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status403Forbidden)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult> MarkAsRead(
        [FromRoute] string id,
        CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParse(id, out var notificationId) || notificationId == Guid.Empty)
        {
            throw new NotFoundAppException("Không tìm thấy thông báo yêu cầu.");
        }

        var userId = EnsureUserId();
        await notificationInboxService.MarkAsReadAsync(notificationId, userId, cancellationToken);
        return NoContent();
    }

    [HttpPost("read-all")]
    [ProducesResponseType(typeof(MarkAllNotificationsReadResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<MarkAllNotificationsReadResponse>> MarkAllAsRead(
        CancellationToken cancellationToken = default)
    {
        var userId = EnsureUserId();
        var markedCount = await notificationInboxService.MarkAllAsReadAsync(userId, cancellationToken);
        return Ok(new MarkAllNotificationsReadResponse(markedCount));
    }

    private Guid EnsureUserId()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null || currentUser.UserId == Guid.Empty)
        {
            throw new UnauthorizedAppException("Thông tin xác thực người dùng không hợp lệ.");
        }

        return currentUser.UserId.Value;
    }
}
