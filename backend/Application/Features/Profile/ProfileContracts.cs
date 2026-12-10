namespace Volunteer.Application.Features.Profile;

public sealed record MyProfileResponse(
    string Id,
    string FullName,
    string Email,
    string Role,
    string? StudentCode,
    string? ClassName,
    string? Faculty,
    string? PhoneNumber,
    string? OrganizationId,
    string? OrganizationName);

public sealed record UpdateMyProfileRequest(
    string FullName,
    string? ClassName,
    string? Faculty,
    string? PhoneNumber);
