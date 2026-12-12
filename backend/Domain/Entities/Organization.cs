using Volunteer.Domain.Common;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Đơn vị/Câu lạc bộ/Đội tình nguyện sở hữu hoạt động và tài khoản Ban tổ chức.
/// </summary>
public sealed class Organization : BaseEntity
{
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public bool IsActive { get; private set; } = true;

    public ICollection<User> Organizers { get; private set; } = new List<User>();

    private Organization()
    {
    }

    private Organization(Guid id, string code, string name, string? description, DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        Code = code;
        Name = name;
        Description = description;
        IsActive = true;
    }

    public static Organization Create(string code, string name, string? description, DateTimeOffset utcNow, Guid? id = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(code);
        ArgumentException.ThrowIfNullOrWhiteSpace(name);

        return new Organization(
            id ?? Guid.NewGuid(),
            code.Trim().ToUpperInvariant(),
            name.Trim(),
            string.IsNullOrWhiteSpace(description) ? null : description.Trim(),
            utcNow);
    }
}
