namespace Volunteer.Domain.Enums;

public enum NotificationType
{
    RegistrationApproved = 1,
    RegistrationRejected = 2,
    ActivityFinalized = 3,
    General = 4
}

public static class NotificationTypeExtensions
{
    public static string ToStorageCode(this NotificationType type) => type switch
    {
        NotificationType.RegistrationApproved => "duyet_dang_ky",
        NotificationType.RegistrationRejected => "tu_choi_dang_ky",
        NotificationType.ActivityFinalized => "chot_gio_hoat_dong",
        NotificationType.General => "he_thong",
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Loại thông báo không hợp lệ.")
    };

    public static NotificationType FromStorageCode(string code) => code switch
    {
        "duyet_dang_ky" => NotificationType.RegistrationApproved,
        "tu_choi_dang_ky" => NotificationType.RegistrationRejected,
        "chot_gio_hoat_dong" => NotificationType.ActivityFinalized,
        "he_thong" => NotificationType.General,
        _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Mã loại thông báo không hợp lệ.")
    };
}
