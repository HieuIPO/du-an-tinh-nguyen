namespace Volunteer.Domain.Enums;

public enum RegistrationStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3,
    Cancelled = 4
}

public static class RegistrationStatusExtensions
{
    public static string ToStorageCode(this RegistrationStatus status) => status switch
    {
        RegistrationStatus.Pending => "cho_duyet",
        RegistrationStatus.Approved => "da_duyet",
        RegistrationStatus.Rejected => "tu_choi",
        RegistrationStatus.Cancelled => "da_huy",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái đăng ký không hợp lệ.")
    };

    public static RegistrationStatus FromStorageCode(string code) => code switch
    {
        "cho_duyet" => RegistrationStatus.Pending,
        "da_duyet" => RegistrationStatus.Approved,
        "tu_choi" => RegistrationStatus.Rejected,
        "da_huy" => RegistrationStatus.Cancelled,
        _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Mã trạng thái đăng ký không hợp lệ.")
    };
}
