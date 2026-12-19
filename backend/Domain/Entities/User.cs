using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Tài khoản người dùng (Sinh viên hoặc Ban tổ chức).
/// </summary>
public sealed class User : BaseEntity
{
    public string FullName { get; private set; } = string.Empty;
    public string Email { get; private set; } = string.Empty;
    public string NormalizedEmail { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public UserRole Role { get; private set; }

    public string? StudentCode { get; private set; }
    public string? NormalizedStudentCode { get; private set; }
    public string? ClassName { get; private set; }
    public string? Faculty { get; private set; }
    public string? PhoneNumber { get; private set; }

    public Guid? OrganizationId { get; private set; }
    public Organization? Organization { get; private set; }

    public bool IsActive { get; private set; } = true;
    public bool MustChangePassword { get; private set; }
    public DateTimeOffset? InitialPasswordSentAt { get; private set; }
    public string? LastPasswordEmailError { get; private set; }

    public ICollection<RefreshToken> RefreshTokens { get; private set; } = new List<RefreshToken>();
    public ICollection<Notification> Notifications { get; private set; } = new List<Notification>();

    private User()
    {
    }

    private User(
        Guid id,
        string fullName,
        string email,
        string passwordHash,
        UserRole role,
        string? studentCode,
        Guid? organizationId,
        DateTimeOffset utcNow,
        bool mustChangePassword = false)
        : base(id, utcNow)
    {
        FullName = fullName.Trim();
        Email = email.Trim();
        NormalizedEmail = Email.ToUpperInvariant();
        PasswordHash = passwordHash;
        Role = role;
        StudentCode = string.IsNullOrWhiteSpace(studentCode) ? null : studentCode.Trim();
        NormalizedStudentCode = StudentCode?.ToUpperInvariant();
        OrganizationId = organizationId;
        IsActive = true;
        MustChangePassword = mustChangePassword;
    }

    public static User CreateStudent(
        string fullName,
        string email,
        string studentCode,
        string passwordHash,
        DateTimeOffset utcNow,
        Guid? id = null,
        bool mustChangePassword = false)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(fullName);
        ArgumentException.ThrowIfNullOrWhiteSpace(email);
        ArgumentException.ThrowIfNullOrWhiteSpace(studentCode);
        ArgumentException.ThrowIfNullOrWhiteSpace(passwordHash);

        return new User(
            id ?? Guid.NewGuid(),
            fullName,
            email,
            passwordHash,
            UserRole.Student,
            studentCode,
            organizationId: null,
            utcNow,
            mustChangePassword);
    }

    public static User CreateOrganizer(
        string fullName,
        string email,
        Guid organizationId,
        string passwordHash,
        DateTimeOffset utcNow,
        Guid? id = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(fullName);
        ArgumentException.ThrowIfNullOrWhiteSpace(email);
        ArgumentException.ThrowIfNullOrWhiteSpace(passwordHash);
        if (organizationId == Guid.Empty)
        {
            throw new ArgumentException("Ban tổ chức phải thuộc một đơn vị hợp lệ.", nameof(organizationId));
        }

        return new User(
            id ?? Guid.NewGuid(),
            fullName,
            email,
            passwordHash,
            UserRole.Organizer,
            studentCode: null,
            organizationId,
            utcNow);
    }

    public void UpdateProfile(
        string fullName,
        string? className,
        string? faculty,
        string? phoneNumber,
        DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(fullName);

        FullName = fullName.Trim();
        ClassName = NormalizeOptional(className);
        Faculty = NormalizeOptional(faculty);
        PhoneNumber = NormalizeOptional(phoneNumber);
        Touch(utcNow);
    }

    public void ChangePassword(string newPasswordHash, DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(newPasswordHash);
        PasswordHash = newPasswordHash;
        Touch(utcNow);
    }

    public void SetTemporaryPassword(string newPasswordHash, DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(newPasswordHash);
        PasswordHash = newPasswordHash;
        MustChangePassword = true;
        Touch(utcNow);
    }

    public void CompletePasswordChange(string newPasswordHash, DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(newPasswordHash);
        PasswordHash = newPasswordHash;
        MustChangePassword = false;
        Touch(utcNow);
    }

    public void MarkPasswordEmailSent(DateTimeOffset utcNow)
    {
        InitialPasswordSentAt = utcNow;
        LastPasswordEmailError = null;
        Touch(utcNow);
    }

    public void MarkPasswordEmailFailed(string errorMessage, DateTimeOffset utcNow)
    {
        var trimmed = string.IsNullOrWhiteSpace(errorMessage) ? "Gửi email thất bại." : errorMessage.Trim();
        LastPasswordEmailError = trimmed.Length > 500 ? trimmed[..500] : trimmed;
        Touch(utcNow);
    }

    private static string? NormalizeOptional(string? value)
        => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
