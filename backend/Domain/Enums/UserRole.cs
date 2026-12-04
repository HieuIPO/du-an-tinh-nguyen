namespace Volunteer.Domain.Enums;

public enum UserRole
{
    Student = 1,
    Organizer = 2
}

public static class UserRoleExtensions
{
    public const string StudentWire = "student";
    public const string OrganizerWire = "organizer";

    public static string ToWireValue(this UserRole role) => role switch
    {
        UserRole.Student => StudentWire,
        UserRole.Organizer => OrganizerWire,
        _ => throw new ArgumentOutOfRangeException(nameof(role), role, "Vai trò không hợp lệ.")
    };

    public static bool TryParseWire(string? value, out UserRole role)
    {
        switch (value?.Trim().ToLowerInvariant())
        {
            case StudentWire:
                role = UserRole.Student;
                return true;
            case OrganizerWire:
                role = UserRole.Organizer;
                return true;
            default:
                role = default;
                return false;
        }
    }
}
