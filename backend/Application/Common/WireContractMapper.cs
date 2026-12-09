using Volunteer.Domain.Enums;

namespace Volunteer.Application.Common;

/// <summary>
/// Ánh xạ giá trị enum nghiệp vụ sang chuỗi JSON wire thống nhất với frontend.
/// </summary>
public static class WireContractMapper
{
    public static string ToWire(this UserRole role) => role switch
    {
        UserRole.Student => "student",
        UserRole.Organizer => "organizer",
        _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Vai trò không hợp lệ.")
    };

    public static string ToWire(this ActivityStatus status) => status switch
    {
        ActivityStatus.Draft => "draft",
        ActivityStatus.Open => "open",
        ActivityStatus.Closed => "closed",
        ActivityStatus.Completed => "completed",
        ActivityStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái hoạt động không hợp lệ.")
    };

    public static string ToWire(this RegistrationStatus status) => status switch
    {
        RegistrationStatus.Pending => "pending",
        RegistrationStatus.Approved => "approved",
        RegistrationStatus.Rejected => "rejected",
        RegistrationStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái đăng ký không hợp lệ.")
    };

    public static string ToWire(this AttendanceStatus status) => status switch
    {
        AttendanceStatus.Unmarked => "unmarked",
        AttendanceStatus.Present => "present",
        AttendanceStatus.Absent => "absent",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái điểm danh không hợp lệ.")
    };
}
