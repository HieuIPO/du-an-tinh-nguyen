using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Abstractions;

public interface IDateTimeProvider
{
    DateTimeOffset UtcNow { get; }
}

public interface IPasswordHasher
{
    string HashPassword(User user, string password);
    bool VerifyPassword(User user, string hashedPassword, string providedPassword);
}

public sealed record IssuedAccessToken(string Token, DateTimeOffset ExpiresAt);

public interface IJwtTokenService
{
    IssuedAccessToken GenerateAccessToken(User user, DateTimeOffset utcNow);
    string GenerateRefreshTokenValue();
    string HashRefreshToken(string refreshToken);
    TimeSpan RefreshTokenLifetime { get; }
}

public interface ICurrentUser
{
    bool IsAuthenticated { get; }
    Guid? UserId { get; }
    UserRole? Role { get; }
    Guid? OrganizationId { get; }
}

/// <summary>
/// Kiểm tra quyền sở hữu tài nguyên và vai trò dùng chung trong Monolith.
/// </summary>
public static class OwnershipGuard
{
    public static Result<Guid> EnsureStudent(ICurrentUser currentUser)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<Guid>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Cần đăng nhập để thực hiện thao tác này.");
        }

        if (currentUser.Role != UserRole.Student)
        {
            return Result<Guid>.Failure(ErrorKind.Forbidden, "Không có quyền truy cập.", "Chỉ tài khoản Sinh viên mới được phép thực hiện thao tác này.");
        }

        return Result<Guid>.Success(currentUser.UserId.Value);
    }

    public static Result EnsureOrganizerOwnsResource(ICurrentUser currentUser, Guid resourceOrganizationId)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Cần đăng nhập để thực hiện thao tác này.");
        }

        if (currentUser.Role != UserRole.Organizer || currentUser.OrganizationId is null)
        {
            return Result.Failure(ErrorKind.Forbidden, "Không có quyền truy cập.", "Chỉ Ban tổ chức của đơn vị mới được phép thực hiện thao tác này.");
        }

        if (currentUser.OrganizationId.Value != resourceOrganizationId)
        {
            return Result.Failure(ErrorKind.Forbidden, "Không có quyền sở hữu.", "Bạn không có quyền thao tác trên tài nguyên của đơn vị khác.");
        }

        return Result.Success();
    }
}

public sealed record StudentListQueryResult(
    PagedResult<User> Paged,
    int TotalStudents,
    int UnsentCount,
    int SentPendingChangeCount,
    int FailedCount,
    int ActiveChangedCount);

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, bool includeOrganization = false, CancellationToken cancellationToken = default);
    Task<User?> GetByNormalizedEmailAsync(string normalizedEmail, bool includeOrganization = false, CancellationToken cancellationToken = default);
    Task<User?> GetByNormalizedStudentCodeAsync(string normalizedStudentCode, bool includeOrganization = false, CancellationToken cancellationToken = default);
    Task<bool> ExistsByNormalizedEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default);
    Task<bool> ExistsByNormalizedStudentCodeAsync(string normalizedStudentCode, CancellationToken cancellationToken = default);
    Task<(HashSet<string> NormalizedEmails, HashSet<string> NormalizedStudentCodes)> GetExistingStudentKeysAsync(
        IReadOnlyCollection<string> normalizedEmails,
        IReadOnlyCollection<string> normalizedStudentCodes,
        CancellationToken cancellationToken = default);
    Task<StudentListQueryResult> GetStudentsPagedAsync(
        string? search,
        string? statusFilter,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<User>> GetStudentsForInitialPasswordAsync(
        string mode,
        IReadOnlyCollection<Guid>? selectedIds,
        CancellationToken cancellationToken = default);
    Task AddAsync(User user, CancellationToken cancellationToken = default);
}

public interface IEmailService
{
    bool IsConfigured { get; }

    Task SendInitialPasswordEmailAsync(
        string toEmail,
        string fullName,
        string studentCode,
        string temporaryPassword,
        CancellationToken cancellationToken = default);

    Task SendPasswordResetEmailAsync(
        string toEmail,
        string fullName,
        string loginIdentifier,
        string temporaryPassword,
        CancellationToken cancellationToken = default);
}

public interface ITemporaryPasswordGenerator
{
    string Generate(int length = 10);
}

public sealed record ParsedStudentRow(
    int RowNumber,
    string StudentCode,
    string FullName,
    string Email,
    string? ClassName,
    string? Faculty,
    string? PhoneNumber);

public sealed record StudentFileParseResult(
    IReadOnlyList<ParsedStudentRow> Rows,
    string? ErrorMessage);

public interface IStudentFileParser
{
    StudentFileParseResult Parse(Stream stream, string fileName);
    byte[] GenerateTemplateXlsx();
}

public enum RefreshTokenRotationStatus
{
    NotFound,
    AlreadyRevoked,
    ExpiredOrInactiveUser,
    Rotated
}

public sealed record RefreshTokenRotationResult(
    RefreshTokenRotationStatus Status,
    User? User);

public interface IRefreshTokenRepository
{
    Task<RefreshToken?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RefreshToken>> GetActiveByFamilyIdAsync(Guid familyId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RefreshToken>> GetActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task AddAsync(RefreshToken refreshToken, CancellationToken cancellationToken = default);
    Task<RefreshTokenRotationResult> TryRotateAsync(
        string incomingTokenHash,
        string nextTokenHash,
        DateTimeOffset nextExpiresAt,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default);
}

public interface IUnitOfWork
{
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

public sealed record NotificationDispatchItem(
    Guid RecipientUserId,
    Guid? ActivityId,
    NotificationType Type,
    string Title,
    string Message);

/// <summary>
/// Hợp đồng dịch vụ thông báo in-process giữa module nghiệp vụ (duyệt/chốt giờ) và module Thông báo.
/// </summary>
public interface INotificationService
{
    Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default);

    Task SendAsync(
        Guid recipientUserId,
        Guid? activityId,
        NotificationType type,
        string title,
        string message,
        CancellationToken cancellationToken = default)
        => SendAsync(recipientUserId, title, message, cancellationToken);

    async Task SendBatchAsync(
        IReadOnlyCollection<NotificationDispatchItem> messages,
        CancellationToken cancellationToken = default)
    {
        foreach (var item in messages)
        {
            await SendAsync(
                item.RecipientUserId,
                item.ActivityId,
                item.Type,
                item.Title,
                item.Message,
                cancellationToken);
        }
    }
}
