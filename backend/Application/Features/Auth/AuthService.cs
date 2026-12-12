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
    Task<Result> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken cancellationToken = default);
    Task<Result<AuthMeResponse>> GetCurrentUserAsync(CancellationToken cancellationToken = default);
}

public sealed class AuthService(
    IUserRepository userRepository,
    IRefreshTokenRepository refreshTokenRepository,
    IUnitOfWork unitOfWork,
    IPasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IAuthService
{
    private const int MinPasswordLength = 8;
    private const int MaxPasswordLength = 128;

    public async Task<Result<RegisteredUserResponse>> RegisterStudentAsync(
        RegisterStudentRequest request,
        CancellationToken cancellationToken = default)
    {
        var fullName = request.FullName?.Trim() ?? string.Empty;
        if (fullName.Length < 2 || fullName.Length > 150)
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Validation,
                "Họ tên không hợp lệ.",
                "Họ và tên phải có độ dài từ 2 đến 150 ký tự.");
        }

        if (!InputValidator.IsValidStudentCode(request.StudentCode))
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Validation,
                "Mã sinh viên không hợp lệ.",
                "Mã sinh viên phải gồm 6 đến 15 ký tự chữ cái hoặc chữ số.");
        }

        if (!InputValidator.IsValidEmail(request.Email))
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Validation,
                "Email không hợp lệ.",
                "Vui lòng nhập địa chỉ email đúng định dạng.");
        }

        if (string.IsNullOrWhiteSpace(request.Password)
            || request.Password.Length < MinPasswordLength
            || request.Password.Length > MaxPasswordLength)
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Validation,
                "Mật khẩu không hợp lệ.",
                $"Mật khẩu phải có độ dài từ {MinPasswordLength} đến {MaxPasswordLength} ký tự.");
        }

        var normalizedEmail = request.Email.Trim().ToUpperInvariant();
        if (await userRepository.ExistsByNormalizedEmailAsync(normalizedEmail, cancellationToken))
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Conflict,
                "Email đã được sử dụng.",
                "Địa chỉ email này đã tồn tại trong hệ thống.");
        }

        var normalizedStudentCode = request.StudentCode.Trim().ToUpperInvariant();
        if (await userRepository.ExistsByNormalizedStudentCodeAsync(normalizedStudentCode, cancellationToken))
        {
            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Conflict,
                "Mã sinh viên đã tồn tại.",
                "Mã sinh viên này đã được đăng ký tài khoản.");
        }

        var utcNow = dateTimeProvider.UtcNow;
        var student = User.CreateStudent(
            fullName,
            request.Email.Trim(),
            request.StudentCode.Trim(),
            passwordHash: "pending-hash",
            utcNow);

        var passwordHash = passwordHasher.HashPassword(student, request.Password);
        student.ChangePassword(passwordHash, utcNow);

        await userRepository.AddAsync(student, cancellationToken);
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (UniqueConstraintException ex)
        {
            if (ex.ConstraintHint?.Contains("NormalizedStudentCode", StringComparison.OrdinalIgnoreCase) == true
                || await userRepository.ExistsByNormalizedStudentCodeAsync(normalizedStudentCode, cancellationToken))
            {
                return Result<RegisteredUserResponse>.Failure(
                    ErrorKind.Conflict,
                    "Mã sinh viên đã tồn tại.",
                    "Mã sinh viên này đã được đăng ký tài khoản.");
            }

            return Result<RegisteredUserResponse>.Failure(
                ErrorKind.Conflict,
                "Email đã được sử dụng.",
                "Địa chỉ email này đã tồn tại trong hệ thống.");
        }

        return Result<RegisteredUserResponse>.Success(new RegisteredUserResponse(
            student.Id.ToString(),
            student.FullName,
            student.Email,
            student.StudentCode!,
            student.Role.ToWire()));
    }

    public async Task<Result<AuthTokensResponse>> LoginAsync(
        LoginRequest request,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu thông tin đăng nhập.",
                "Vui lòng nhập đầy đủ email và mật khẩu.");
        }

        var normalizedEmail = request.Email.Trim().ToUpperInvariant();
        var user = await userRepository.GetByNormalizedEmailAsync(
            normalizedEmail,
            includeOrganization: true,
            cancellationToken);

        if (user is null || !user.IsActive || !passwordHasher.VerifyPassword(user, user.PasswordHash, request.Password))
        {
            return Result<AuthTokensResponse>.Failure(
                ErrorKind.Unauthorized,
                "Đăng nhập thất bại.",
                "Email hoặc mật khẩu không đúng.");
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
        return new AuthTokensResponse(accessToken.Token, rawRefreshToken, accessToken.ExpiresAt);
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

    public async Task<Result> ChangePasswordAsync(ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
        {
            return Result.Failure(
                ErrorKind.Validation,
                "Thiếu dữ liệu mật khẩu.",
                "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.");
        }

        if (request.NewPassword.Length < MinPasswordLength || request.NewPassword.Length > MaxPasswordLength)
        {
            return Result.Failure(
                ErrorKind.Validation,
                "Mật khẩu mới không hợp lệ.",
                $"Mật khẩu mới phải có độ dài từ {MinPasswordLength} đến {MaxPasswordLength} ký tự.");
        }

        if (string.Equals(request.CurrentPassword, request.NewPassword, StringComparison.Ordinal))
        {
            return Result.Failure(
                ErrorKind.Validation,
                "Mật khẩu mới trùng mật khẩu cũ.",
                "Mật khẩu mới phải khác mật khẩu hiện tại.");
        }

        var user = await userRepository.GetByIdAsync(currentUser.UserId.Value, includeOrganization: false, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result.Failure(ErrorKind.Unauthorized, "Tài khoản không hợp lệ.", "Không tìm thấy tài khoản hoạt động.");
        }

        if (!passwordHasher.VerifyPassword(user, user.PasswordHash, request.CurrentPassword))
        {
            return Result.Failure(
                ErrorKind.Validation,
                "Mật khẩu hiện tại không đúng.",
                "Mật khẩu hiện tại không khớp.");
        }

        var utcNow = dateTimeProvider.UtcNow;
        var newHash = passwordHasher.HashPassword(user, request.NewPassword);
        user.ChangePassword(newHash, utcNow);

        var activeTokens = await refreshTokenRepository.GetActiveByUserIdAsync(user.Id, cancellationToken);
        foreach (var token in activeTokens)
        {
            token.Revoke(utcNow, "PasswordChanged");
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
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
            user.Organization?.Name));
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

        return PersistAndBuildResponseAsync(refreshTokenEntity, accessToken, rawRefreshToken, cancellationToken);
    }

    private async Task<AuthTokensResponse> PersistAndBuildResponseAsync(
        RefreshToken refreshTokenEntity,
        IssuedAccessToken accessToken,
        string rawRefreshToken,
        CancellationToken cancellationToken)
    {
        await refreshTokenRepository.AddAsync(refreshTokenEntity, cancellationToken);
        return new AuthTokensResponse(accessToken.Token, rawRefreshToken, accessToken.ExpiresAt);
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
