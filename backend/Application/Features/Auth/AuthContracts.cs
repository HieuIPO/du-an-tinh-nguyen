using System.Text.Json.Serialization;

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

public sealed record LoginRequest
{
    [JsonConstructor]
    public LoginRequest(string? identifier, string? email, string password)
    {
        Identifier = identifier;
        Email = email;
        Password = password;
    }

    public LoginRequest(string identifierOrEmail, string password)
        : this(identifierOrEmail, identifierOrEmail, password)
    {
    }

    public string? Identifier { get; init; }
    public string? Email { get; init; }
    public string Password { get; init; }

    public string EffectiveIdentifier => !string.IsNullOrWhiteSpace(Identifier) ? Identifier : (Email ?? string.Empty);
}

public sealed record RefreshTokenRequest(
    string RefreshToken);

public sealed record LogoutRequest(
    string RefreshToken);

public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword);

public sealed record ForgotPasswordRequest(
    string Identifier);

public sealed record ForgotPasswordResponse(
    string Message);

public sealed record AuthTokensResponse(
    string AccessToken,
    string RefreshToken,
    DateTimeOffset ExpiresAt,
    bool MustChangePassword = false);

public sealed record AuthMeResponse(
    string Id,
    string FullName,
    string Role,
    string? OrganizationId,
    string? OrganizationName,
    bool MustChangePassword = false);
