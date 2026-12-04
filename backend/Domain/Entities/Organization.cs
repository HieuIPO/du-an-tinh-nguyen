namespace Volunteer.Domain.Entities;

public class Organization
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; }

    public ICollection<User> Members { get; set; } = new List<User>();
    public ICollection<Activity> Activities { get; set; } = new List<Activity>();
}
