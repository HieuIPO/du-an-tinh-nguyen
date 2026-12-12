namespace Volunteer.Application.Common;

public enum ErrorKind
{
    Validation = 400,
    Unauthorized = 401,
    Forbidden = 403,
    NotFound = 404,
    Conflict = 409,
    UnprocessableEntity = 422
}

public sealed record AppError(ErrorKind Kind, string Title, string Detail);

public class Result
{
    public bool IsSuccess { get; }
    public AppError? Error { get; }

    protected Result(bool isSuccess, AppError? error)
    {
        IsSuccess = isSuccess;
        Error = error;
    }

    public static Result Success() => new(true, null);
    public static Result Failure(ErrorKind kind, string title, string detail)
        => new(false, new AppError(kind, title, detail));
}

public sealed class Result<T> : Result
{
    public T? Value { get; }

    private Result(bool isSuccess, T? value, AppError? error)
        : base(isSuccess, error)
    {
        Value = value;
    }

    public static Result<T> Success(T value) => new(true, value, null);
    public new static Result<T> Failure(ErrorKind kind, string title, string detail)
        => new(false, default, new AppError(kind, title, detail));
}
