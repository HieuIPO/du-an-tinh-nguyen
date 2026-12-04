namespace Volunteer.Application.Features.Auth;

public sealed record RegisterStudentRequest(
    string FullName,
    string StudentCode,
    string Email,
    string Password);

public sealed record RegisteredUserResponse(
    string Id,
    string FullName,
    string Email,
    string StudentCode,
    string Role);

public sealed record LoginRequest(
    string Email,
    string Password);

public sealed record RefreshTokenRequest(
    string RefreshToken);

public sealed record LogoutRequest(
    string RefreshToken);

public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword);

public sealed record AuthTokensResponse(
    string AccessToken,
    string RefreshToken,
    DateTimeOffset ExpiresAt);

public sealed record AuthMeResponse(
    string Id,
    string FullName,
    string Role,
    string? OrganizationId,
    string? OrganizationName);
