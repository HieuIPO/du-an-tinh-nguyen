using Microsoft.Extensions.Logging;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;

namespace Volunteer.Application.Features.Auth;

public interface IAuthService
{
    Task<Result<RegisteredUserResponse>> RegisterStudentAsync(RegisterStudentRequest request, CancellationToken cancellationToken = default);
    Task<Result<AuthTokensResponse>> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
    Task<Result<AuthTokensResponse>> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default);
    Task<Result> LogoutAsync(LogoutRequest request, CancellationToken cancellationToken = default);
    Task<Result<AuthTokensResponse>> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken cancellationToken = default);
    Task<Result<ForgotPasswordResponse>> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default);
    Task<Result<AuthMeResponse>> GetCurrentUserAsync(CancellationToken cancellationToken = default);
}

public sealed class AuthService(
    IUserRepository userRepository,
    IRefreshTokenRepository refreshTokenRepository,
    IUnitOfWork unitOfWork,
    IPasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider,
    IEmailService emailService,
    ITemporaryPasswordGenerator temporaryPasswordGenerator,
    ILogger<AuthService> logger) : IAuthService
{
    private const int MinPasswordLength = 8;
    private const int MaxPasswordLength = 128;

    public Task<Result<RegisteredUserResponse>> RegisterStudentAsync(
        RegisterStudentRequest request,
        CancellationToken cancellationToken = default)
    {
        return Task.FromResult(Result<RegisteredUserResponse>.Failure(
            ErrorKind.Forbidden,
            "Chức năng đăng ký đã đóng.",
            "Sinh viên không tự đăng ký tài khoản. Vui lòng sử dụng tài khoản do Ban tổ chức cấp."));
    }

    public async Task<Result<AuthTokensResponse>> LoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken = default)
    {
        var identifier = request.EffectiveIdentifier.Trim();
        if (string.IsNullOrWhiteSpace(identifier) || string.IsNullOrWhiteSpace(request.Password))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu thông tin đăng nhập.",
                "Vui lòng nhập đầy đủ mã sinh viên (hoặc email) và mật khẩu.");
        }

        var normalized = identifier.ToUpperInvariant();
        User? user;
        if (identifier.Contains('@', StringComparison.Ordinal))
        {
            user = await userRepository.GetByNormalizedEmailAsync(
                normalized,
                includeOrganization: true,
                cancellationToken);
        }
        else
        {
            user = await userRepository.GetByNormalizedStudentCodeAsync(
                normalized,
                includeOrganization: true,
                cancellationToken);

            user ??= await userRepository.GetByNormalizedEmailAsync(
                normalized,
                includeOrganization: true,
                cancellationToken);
        }

        if (user is null || !user.IsActive || !passwordHasher.VerifyPassword(user, user.PasswordHash, request.Password))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Unauthorized,
                "Đăng nhập thất bại.",
                "Mã sinh viên/email hoặc mật khẩu không đúng.");
        }

        var tokens = await IssueTokenPairAsync(user, familyId: Guid.NewGuid(), cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<AuthTokensResponse>.Success(tokens);
    }

    public async Task<Result<AuthTokensResponse>> RefreshAsync(
        RefreshTokenRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu refresh token.",
                "Vui lòng cung cấp refresh token hợp lệ.");
        }

        var utcNow = dateTimeProvider.UtcNow;
        var incomingHash = jwtTokenService.HashRefreshToken(request.RefreshToken.Trim());
        var rawNextToken = jwtTokenService.GenerateRefreshTokenValue();
        var nextRefreshTokenHash = jwtTokenService.HashRefreshToken(rawNextToken);
        var nextExpiresAt = utcNow.Add(jwtTokenService.RefreshTokenLifetime);

        var rotation = await refreshTokenRepository.TryRotateAsync(
            incomingHash,
            nextRefreshTokenHash,
            nextExpiresAt,
            utcNow,
            cancellationToken);

        return rotation.Status switch
        {
            RefreshTokenRotationStatus.NotFound => Result<AuthTokensResponse>.Failure(
                ErrorKind.Unauthorized,
                "Phiên làm việc không hợp lệ.",
                "Refresh token không tồn tại hoặc đã hết hiệu lực."),
            RefreshTokenRotationStatus.AlreadyRevoked => Result<AuthTokensResponse>.Failure(
                ErrorKind.Unauthorized,
                "Phiên làm việc đã bị thu hồi.",
                "Refresh token đã được sử dụng trước đó. Vui lòng đăng nhập lại."),
            RefreshTokenRotationStatus.ExpiredOrInactiveUser => Result<AuthTokensResponse>.Failure(
                ErrorKind.Unauthorized,
                "Phiên làm việc đã hết hạn.",
                "Vui lòng đăng nhập lại."),
            _ => Result<AuthTokensResponse>.Success(
                BuildRotatedTokenResponse(rotation.User!, rawNextToken, utcNow))
        };
    }

    private AuthTokensResponse BuildRotatedTokenResponse(User user, string rawRefreshToken, DateTimeOffset utcNow)
    {
        var accessToken = jwtTokenService.GenerateAccessToken(user, utcNow);
        return new AuthTokensResponse(accessToken.Token, rawRefreshToken, accessToken.ExpiresAt, user.MustChangePassword);
    }

    public async Task<Result> LogoutAsync(LogoutRequest request, CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        if (string.IsNullOrWhiteSpace(request.RefreshToken))
        {
            return Result.Failure(ErrorKind.Validation, "Thiếu refresh token.", "Vui lòng gửi refresh token cần thu hồi.");
        }

        var tokenHash = jwtTokenService.HashRefreshToken(request.RefreshToken.Trim());
        var existingToken = await refreshTokenRepository.GetByTokenHashAsync(tokenHash, cancellationToken);

        if (existingToken is null)
        {
            return Result.Success();
        }

        if (existingToken.UserId != currentUser.UserId.Value)
        {
            return Result.Failure(
                ErrorKind.Forbidden,
                "Không có quyền thu hồi.",
                "Không thể thu hồi phiên đăng nhập của tài khoản khác.");
        }

        if (!existingToken.IsRevoked)
        {
            existingToken.Revoke(dateTimeProvider.UtcNow, "LoggedOut");
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return Result.Success();
    }

    public async Task<Result<AuthTokensResponse>> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<AuthTokensResponse>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu dữ liệu mật khẩu.",
                "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.");
        }

        if (request.NewPassword.Length < MinPasswordLength || request.NewPassword.Length > MaxPasswordLength)
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Mật khẩu mới không hợp lệ.",
                $"Mật khẩu mới phải có độ dài từ {MinPasswordLength} đến {MaxPasswordLength} ký tự.");
        }

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Mật khẩu mới trùng mật khẩu cũ.",
                "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        var user = await userRepository.GetByIdAsync(currentUser.UserId.Value, includeOrganization: true, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<AuthTokensResponse>.Failure(ErrorKind.Unauthorized, "Tài khoản không hợp lệ.", "Không tìm thấy tài khoản hoạt động.");
        }

        if (!passwordHasher.VerifyPassword(user, user.PasswordHash, request.CurrentPassword))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Mật khẩu hiện tại không đúng.",
                "Mật khẩu hiện tại không khớp.");
        }

        var utcNow = dateTimeProvider.UtcNow;
        var newHash = passwordHasher.HashPassword(user, request.NewPassword);
        user.CompletePasswordChange(newHash, utcNow);

        var activeTokens = await refreshTokenRepository.GetActiveByUserIdAsync(user.Id, cancellationToken);
        foreach (var token in activeTokens)
        {
            token.Revoke(utcNow, "PasswordChanged");
        }

        var freshTokens = await IssueTokenPairAsync(user, familyId: Guid.NewGuid(), cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<AuthTokensResponse>.Success(freshTokens);
    }

    public async Task<Result<ForgotPasswordResponse>> ForgotPasswordAsync(
        ForgotPasswordRequest request,
        CancellationToken cancellationToken = default)
    {
        var identifier = request.Identifier?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(identifier))
        {
            return Result<ForgotPasswordResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu thông tin tài khoản.",
                "Vui lòng nhập mã sinh viên hoặc email.");
        }

        if (!emailService.IsConfigured)
        {
            return Result<ForgotPasswordResponse>.Failure(
                ErrorKind.UnprocessableEntity,
                "Chức năng gửi email chưa khả dụng.",
                "Hệ thống chưa bật cấu hình máy chủ email khôi phục mật khẩu. Vui lòng liên hệ Ban tổ chức để được hỗ trợ.");
        }

        const string genericMessage = "Nếu tài khoản tồn tại trong hệ thống, mật khẩu tạm mới đã được gửi tới email đã đăng ký.";
        var normalized = identifier.ToUpperInvariant();

        var user = identifier.Contains('@', StringComparison.Ordinal)
            ? await userRepository.GetByNormalizedEmailAsync(normalized, includeOrganization: false, cancellationToken)
            : await userRepository.GetByNormalizedStudentCodeAsync(normalized, includeOrganization: false, cancellationToken)
              ?? await userRepository.GetByNormalizedEmailAsync(normalized, includeOrganization: false, cancellationToken);

        if (user is not null && user.IsActive)
        {
            var tempPassword = temporaryPasswordGenerator.Generate();
            try
            {
                await emailService.SendPasswordResetEmailAsync(
                    user.Email,
                    user.FullName,
                    user.StudentCode ?? user.Email,
                    tempPassword,
                    cancellationToken);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Không thể gửi email quên mật khẩu cho tài khoản {UserId}; giữ nguyên mật khẩu hiện tại.", user.Id);
                return Result<ForgotPasswordResponse>.Failure(
                    ErrorKind.UnprocessableEntity,
                    "Không thể gửi email khôi phục mật khẩu.",
                    "Máy chủ email tạm thời không phản hồi nên mật khẩu hiện tại của bạn vẫn được giữ nguyên. Vui lòng thử lại sau.");
            }

            var utcNow = dateTimeProvider.UtcNow;
            var tempHash = passwordHasher.HashPassword(user, tempPassword);
            user.SetTemporaryPassword(tempHash, utcNow);
            user.MarkPasswordEmailSent(utcNow);

            var activeTokens = await refreshTokenRepository.GetActiveByUserIdAsync(user.Id, cancellationToken);
            foreach (var token in activeTokens)
            {
                token.Revoke(utcNow, "PasswordReset");
            }

            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return Result<ForgotPasswordResponse>.Success(new ForgotPasswordResponse(genericMessage));
    }

    public async Task<Result<AuthMeResponse>> GetCurrentUserAsync(CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<AuthMeResponse>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        var user = await userRepository.GetByIdAsync(currentUser.UserId.Value, includeOrganization: true, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<AuthMeResponse>.Failure(ErrorKind.Unauthorized, "Phiên không hợp lệ.", "Tài khoản không tồn tại hoặc đã bị khóa.");
        }

        return Result<AuthMeResponse>.Success(new AuthMeResponse(
            user.Id.ToString(),
            user.FullName,
            user.Role.ToWire(),
            user.OrganizationId?.ToString(),
            user.Organization?.Name,
            user.MustChangePassword));
    }

    private Task<AuthTokensResponse> IssueTokenPairAsync(
        User user,
        Guid familyId,
        CancellationToken cancellationToken)
        => IssueTokenPairAsync(user, familyId, cancellationToken, out _);

    private Task<AuthTokensResponse> IssueTokenPairAsync(
        User user,
        Guid familyId,
        CancellationToken cancellationToken,
        out string refreshTokenHash)
    {
        var utcNow = dateTimeProvider.UtcNow;
        var accessToken = jwtTokenService.GenerateAccessToken(user, utcNow);
        var rawRefreshToken = jwtTokenService.GenerateRefreshTokenValue();
        refreshTokenHash = jwtTokenService.HashRefreshToken(rawRefreshToken);

        var refreshTokenEntity = RefreshToken.Issue(
            user.Id,
            refreshTokenHash,
            familyId,
            utcNow.Add(jwtTokenService.RefreshTokenLifetime),
            utcNow);

        return PersistAndBuildResponseAsync(refreshTokenEntity, accessToken, rawRefreshToken, user.MustChangePassword, cancellationToken);
    }

    private async Task<AuthTokensResponse> PersistAndBuildResponseAsync(
        RefreshToken refreshTokenEntity,
        IssuedAccessToken accessToken,
        string rawRefreshToken,
        bool mustChangePassword,
        CancellationToken cancellationToken)
    {
        await refreshTokenRepository.AddAsync(refreshTokenEntity, cancellationToken);
        return new AuthTokensResponse(
            accessToken.Token,
            rawRefreshToken,
            accessToken.ExpiresAt,
            mustChangePassword);
    }

    private async Task RevokeFamilyTokensAsync(
        Guid familyId,
        DateTimeOffset utcNow,
        string reason,
        CancellationToken cancellationToken)
    {
        var activeFamilyTokens = await refreshTokenRepository.GetActiveByFamilyIdAsync(familyId, cancellationToken);
        foreach (var token in activeFamilyTokens)
        {
            token.Revoke(utcNow, reason);
        }
    }
}
