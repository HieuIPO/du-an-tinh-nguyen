using System.Security.Claims;
using Volunteer.Application.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.WebAPI.Infrastructure;

public static class ClaimsPrincipalExtensions
{
    public static CurrentUserContext GetCurrentUserContext(this ClaimsPrincipal principal)
    {
        var rawUserId = principal.FindFirstValue("sub")
            ?? principal.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!Guid.TryParse(rawUserId, out var userId) || userId == Guid.Empty)
        {
            throw new ForbiddenAppException("Thông tin định danh người dùng trong token không hợp lệ.");
        }

        var rawRole = principal.FindFirstValue("role")
            ?? principal.FindFirstValue(ClaimTypes.Role);

        if (!UserRoleExtensions.TryParseWire(rawRole, out var role))
        {
            throw new ForbiddenAppException("Vai trò người dùng trong token không hợp lệ.");
        }

        Guid? organizationId = null;
        var rawOrgId = principal.FindFirstValue("organizationId")
            ?? principal.FindFirstValue("org_id");

        if (!string.IsNullOrWhiteSpace(rawOrgId))
        {
            if (!Guid.TryParse(rawOrgId, out var parsedOrgId) || parsedOrgId == Guid.Empty)
            {
                throw new ForbiddenAppException("Thông tin đơn vị tổ chức trong token không hợp lệ.");
            }

            organizationId = parsedOrgId;
        }

        return new CurrentUserContext(userId, role, organizationId);
    }
}
