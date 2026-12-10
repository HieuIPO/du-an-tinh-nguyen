namespace Volunteer.Application.Common;

public abstract class AppException(string title, string detail, int statusCode) : Exception(detail)
{
    public string Title { get; } = title;
    public string Detail { get; } = detail;
    public int StatusCode { get; } = statusCode;
}

public sealed class ValidationAppException(string detail)
    : AppException("Dữ liệu đầu vào không hợp lệ.", detail, 400);

public sealed class UnauthorizedAppException(string detail)
    : AppException("Chưa xác thực.", detail, 401);

public sealed class ForbiddenAppException(string detail)
    : AppException("Không có quyền truy cập tài nguyên.", detail, 403);

public sealed class NotFoundAppException(string detail)
    : AppException("Không tìm thấy tài nguyên.", detail, 404);

public class ConflictAppException(string detail)
    : AppException("Xung đột dữ liệu nghiệp vụ.", detail, 409);

public sealed class UniqueConstraintException(string detail, string? constraintHint = null)
    : ConflictAppException(detail)
{
    public string? ConstraintHint { get; } = constraintHint;
}
