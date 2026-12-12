using Volunteer.Domain.Common;
using Volunteer.Domain.Enums;

namespace Volunteer.Domain.Entities;

/// <summary>
/// Hoạt động tình nguyện do một đơn vị (Organization) quản lý và tổ chức.
/// </summary>
public sealed class Activity : BaseEntity
{
    public Guid OrganizationId { get; private set; }
    public Organization Organization { get; private set; } = null!;
    public Guid? CreatedByUserId { get; private set; }

    public string Title { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public string Category { get; private set; } = string.Empty;
    public string Location { get; private set; } = string.Empty;
    public string SearchText { get; private set; } = string.Empty;

    public DateTimeOffset StartsAt { get; private set; }
    public DateTimeOffset EndsAt { get; private set; }
    public DateTimeOffset RegistrationDeadline { get; private set; }

    public int Capacity { get; private set; }
    public decimal ExpectedHours { get; private set; }
    public ActivityStatus Status { get; private set; }

    public DateTimeOffset? FinalizedAt { get; private set; }
    public Guid? FinalizedByUserId { get; private set; }

    public ICollection<ActivityRegistration> Registrations { get; private set; } = new List<ActivityRegistration>();
    public ICollection<AttendanceSession> AttendanceSessions { get; private set; } = new List<AttendanceSession>();
    public ICollection<ActivityFeedback> Feedbacks { get; private set; } = new List<ActivityFeedback>();
    public ICollection<Notification> Notifications { get; private set; } = new List<Notification>();

    private Activity()
    {
    }

    private Activity(
        Guid id,
        Guid organizationId,
        Guid? createdByUserId,
        string title,
        string description,
        string category,
        string location,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt,
        DateTimeOffset registrationDeadline,
        int capacity,
        decimal expectedHours,
        ActivityStatus status,
        DateTimeOffset utcNow)
        : base(id, utcNow)
    {
        OrganizationId = organizationId;
        CreatedByUserId = createdByUserId;
        Title = title;
        Description = description;
        Category = category;
        Location = location;
        StartsAt = startsAt;
        EndsAt = endsAt;
        RegistrationDeadline = registrationDeadline;
        Capacity = capacity;
        ExpectedHours = expectedHours;
        Status = status;
        RebuildSearchText();
    }

    public static Activity Create(
        Guid organizationId,
        string title,
        string description,
        string category,
        string location,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt,
        DateTimeOffset registrationDeadline,
        int capacity,
        decimal expectedHours,
        ActivityStatus status,
        DateTimeOffset utcNow,
        Guid? id = null,
        Guid? createdByUserId = null)
    {
        if (organizationId == Guid.Empty)
        {
            throw new ArgumentException("OrganizationId không hợp lệ.", nameof(organizationId));
        }

        ArgumentException.ThrowIfNullOrWhiteSpace(title);
        ArgumentException.ThrowIfNullOrWhiteSpace(category);
        ArgumentException.ThrowIfNullOrWhiteSpace(location);
        if (capacity <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(capacity), "Sức chứa phải lớn hơn 0.");
        }

        if (expectedHours <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(expectedHours), "Số giờ dự kiến phải lớn hơn 0.");
        }

        if (endsAt <= startsAt)
        {
            throw new ArgumentException("Thời gian kết thúc phải sau thời gian bắt đầu.", nameof(endsAt));
        }

        return new Activity(
            id ?? Guid.NewGuid(),
            organizationId,
            createdByUserId,
            title.Trim(),
            description?.Trim() ?? string.Empty,
            category.Trim(),
            location.Trim(),
            startsAt,
            endsAt,
            registrationDeadline,
            capacity,
            expectedHours,
            status,
            utcNow);
    }

    public void RebuildSearchText()
    {
        var combined = TextSearchHelper.NormalizeForSearch($"{Title} {Category} {Location} {Description}");
        SearchText = combined.Length <= 1000 ? combined : combined[..1000];
    }

    public void MarkCompleted(Guid finalizedByUserId, DateTimeOffset utcNow)
    {
        if (Status == ActivityStatus.Completed)
        {
            return;
        }

        Status = ActivityStatus.Completed;
        FinalizedAt = utcNow;
        FinalizedByUserId = finalizedByUserId;
        Touch(utcNow);
    }

    public void UpdateDetails(
        string title,
        string? description,
        string category,
        string location,
        DateTimeOffset startsAt,
        DateTimeOffset endsAt,
        DateTimeOffset registrationDeadline,
        int capacity,
        decimal expectedHours,
        DateTimeOffset utcNow)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(title);
        ArgumentException.ThrowIfNullOrWhiteSpace(category);
        ArgumentException.ThrowIfNullOrWhiteSpace(location);
        if (capacity <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(capacity), "Sức chứa phải lớn hơn 0.");
        }

        if (expectedHours <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(expectedHours), "Số giờ dự kiến phải lớn hơn 0.");
        }

        if (endsAt <= startsAt)
        {
            throw new ArgumentException("Thời gian kết thúc phải sau thời gian bắt đầu.", nameof(endsAt));
        }

        Title = title.Trim();
        Description = description?.Trim() ?? string.Empty;
        Category = category.Trim();
        Location = location.Trim();
        StartsAt = startsAt;
        EndsAt = endsAt;
        RegistrationDeadline = registrationDeadline;
        Capacity = capacity;
        ExpectedHours = expectedHours;
        RebuildSearchText();
        Touch(utcNow);
    }

    public void ChangeStatus(ActivityStatus nextStatus, DateTimeOffset utcNow)
    {
        if (nextStatus == ActivityStatus.Completed)
        {
            throw new InvalidOperationException("Không thể chuyển trực tiếp sang trạng thái hoàn thành; vui lòng dùng thao tác chốt giờ.");
        }

        Status = nextStatus;
        Touch(utcNow);
    }
}
