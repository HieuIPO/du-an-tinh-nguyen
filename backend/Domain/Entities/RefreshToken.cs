using Volunteer.Domain.Common;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Phiên Refresh Token được lưu dạng băm SHA-256 hỗ trợ xoay vòng (rotation) và thu hồi theo chuỗi.
/// </summary>
public sealed class RefreshToken : BaseEntity
{
    public Guid UserId { get; private set; }
    public User User { get; private set; } = null!;

    public string TokenHash { get; private set; } = string.Empty;
    public Guid FamilyId { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? RevokedAt { get; private set; }
    public string? ReplacedByTokenHash { get; private set; }
    public string? RevokedReason { get; private set; }

    public bool IsRevoked => RevokedAt.HasValue;

    private RefreshToken()
    {
    }

    private RefreshToken(
        Guid id,
        Guid userId,
        string tokenHash,
        Guid familyId,
        DateTimeOffset expiresAt,
        DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        UserId = userId;
        TokenHash = tokenHash;
        FamilyId = familyId;
        ExpiresAt = expiresAt;
    }

    public static RefreshToken Issue(
        Guid userId,
        string tokenHash,
        Guid familyId,
        DateTimeOffset expiresAt,
        DateTimeOffset utcNow)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("UserId không hợp lệ.", nameof(userId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(tokenHash);
        if (familyId == Guid.Empty)
        {
            throw new ArgumentException("FamilyId không hợp lệ.", nameof(familyId));
        }

        return new RefreshToken(Guid.NewGuid(), userId, tokenHash, familyId, expiresAt, utcNow);
    }

    public bool IsExpired(DateTimeOffset utcNow) => utcNow >= ExpiresAt;

    public bool IsActive(DateTimeOffset utcNow) => !IsRevoked && !IsExpired(utcNow);

    public void Revoke(DateTimeOffset utcNow, string reason, string? replacedByTokenHash = null)
    {
        if (IsRevoked)
        {
            return;
        }

        RevokedAt = utcNow;
        RevokedReason = reason;
        ReplacedByTokenHash = replacedByTokenHash;
        Touch(utcNow);
    }
}
