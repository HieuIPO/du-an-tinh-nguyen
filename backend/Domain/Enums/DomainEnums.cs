namespace Volunteer.Domain.Enums;

/// <summary>
/// Hai vai trò duy nhất trong hệ thống theo phạm vi dự án.
/// </summary>
public enum UserRole
{
    Student = 1,
    Organizer = 2
}

/// <summary>
/// Trạng thái nghiệp vụ của hoạt động tình nguyện (khóa đồng bộ cho Đợt 1 & Đợt 2).
/// </summary>
public enum ActivityStatus
{
    Draft = 0,
    Open = 1,
    Closed = 2,
    Completed = 3,
    Cancelled = 4
}

/// <summary>
/// Trạng thái đơn đăng ký tham gia hoạt động của sinh viên.
/// </summary>
public enum RegistrationStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3,
    Cancelled = 4
}

/// <summary>
/// Trạng thái điểm danh của sinh viên đã được duyệt.
/// </summary>
public enum AttendanceStatus
{
    Unmarked = 0,
    Present = 1,
    Absent = 2
}
