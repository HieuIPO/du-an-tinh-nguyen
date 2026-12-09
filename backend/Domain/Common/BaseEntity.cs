namespace Volunteer.Domain.Common;

/// <summary>
/// Lớp cơ sở cho mọi thực thể nghiệp vụ, dùng khóa chính Guid tương thích với hợp đồng JSON dạng string.
/// </summary>
public abstract class BaseEntity
{
    public Guid Id { get; protected set; }
    public DateTimeOffset CreatedAt { get; protected set; }
    public DateTimeOffset UpdatedAt { get; protected set; }

    protected BaseEntity()
    {
    }

    protected BaseEntity(Guid id, DateTimeOffset utcNow)
    {
        Id = id == Guid.Empty ? Guid.NewGuid() : id;
        CreatedAt = utcNow;
        UpdatedAt = utcNow;
    }

    protected void Touch(DateTimeOffset utcNow)
    {
        UpdatedAt = utcNow;
    }
}
