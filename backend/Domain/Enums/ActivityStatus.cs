namespace Volunteer.Domain.Enums;

public enum ActivityStatus
{
    Draft = 0,
    Open = 1,
    Closed = 2,
    Completed = 3,
    Cancelled = 4
}

public static class ActivityStatusExtensions
{
    public static string ToStorageCode(this ActivityStatus status) => status switch
    {
        ActivityStatus.Draft => "nhap",
        ActivityStatus.Open => "mo_dang_ky",
        ActivityStatus.Closed => "dong_dang_ky",
        ActivityStatus.Completed => "da_ket_thuc",
        ActivityStatus.Cancelled => "da_huy",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái hoạt động không hợp lệ.")
    };

    public static ActivityStatus FromStorageCode(string code) => code switch
    {
        "nhap" => ActivityStatus.Draft,
        "mo_dang_ky" => ActivityStatus.Open,
        "dong_dang_ky" => ActivityStatus.Closed,
        "da_ket_thuc" => ActivityStatus.Completed,
        "da_huy" => ActivityStatus.Cancelled,
        _ => throw new ArgumentOutOfRangeException(nameof(code), code, "Mã trạng thái lưu DB không hợp lệ.")
    };

    public static string ToUiWireValue(this ActivityStatus status) => status switch
    {
        ActivityStatus.Draft => "draft",
        ActivityStatus.Open => "open",
        ActivityStatus.Closed => "closed",
        ActivityStatus.Completed => "completed",
        ActivityStatus.Cancelled => "cancelled",
        _ => throw new ArgumentOutOfRangeException(nameof(status), status, "Trạng thái hoạt động không hợp lệ.")
    };

    public static bool TryParseFilter(string? raw, out ActivityStatus status)
    {
        switch (raw?.Trim().ToLowerInvariant())
        {
            case "draft":
            case "nhap":
                status = ActivityStatus.Draft;
                return true;
            case "open":
            case "mo_dang_ky":
                status = ActivityStatus.Open;
                return true;
            case "closed":
            case "dong_dang_ky":
                status = ActivityStatus.Closed;
                return true;
            case "completed":
            case "da_ket_thuc":
                status = ActivityStatus.Completed;
                return true;
            case "cancelled":
            case "da_huy":
                status = ActivityStatus.Cancelled;
                return true;
            default:
                status = default;
                return false;
        }
    }

    public static bool IsPublished(this ActivityStatus status) =>
        status is ActivityStatus.Open or ActivityStatus.Closed or ActivityStatus.Completed;
}
