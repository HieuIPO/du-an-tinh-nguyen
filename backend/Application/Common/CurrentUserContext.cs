using Volunteer.Domain.Enums;

namespace Volunteer.Application.Common;

public sealed record CurrentUserContext(
    Guid UserId,
    UserRole Role,
    Guid? OrganizationId);
