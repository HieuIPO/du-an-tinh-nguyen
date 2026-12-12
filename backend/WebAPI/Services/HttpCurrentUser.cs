using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Volunteer.Application.Abstractions;
using Volunteer.Domain.Enums;

namespace Volunteer.WebAPI.Services;

internal sealed class HttpCurrentUser(IHttpContextAccessor httpContextAccessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => httpContextAccessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated == true;

    public Guid? UserId
    {
        get
        {
            var sub = Principal?.FindFirstValue(JwtRegisteredClaimNames.Sub)
                ?? Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(sub, out var id) ? id : null;
        }
    }

    public UserRole? Role
    {
        get
        {
            var role = Principal?.FindFirstValue("role")
                ?? Principal?.FindFirstValue(ClaimTypes.Role);
            return role switch
            {
                "student" => UserRole.Student,
                "organizer" => UserRole.Organizer,
                _ => null
            };
        }
    }

    public Guid? OrganizationId
    {
        get
        {
            var raw = Principal?.FindFirstValue("organization_id");
            return Guid.TryParse(raw, out var id) ? id : null;
        }
    }
}
