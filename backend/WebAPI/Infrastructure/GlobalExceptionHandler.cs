using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Common;

namespace Volunteer.WebAPI.Infrastructure;

public sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        int statusCode;
        string title;
        string? detail;

        if (exception is AppException appEx)
        {
            statusCode = appEx.StatusCode;
            title = appEx.Title;
            detail = appEx.Detail;
        }
        else
        {
            logger.LogError(exception, "Lỗi không mong đợi khi xử lý request {TraceId}", httpContext.TraceIdentifier);
            statusCode = StatusCodes.Status500InternalServerError;
            title = "Đã xảy ra lỗi hệ thống.";
            detail = null;
        }

        httpContext.Response.StatusCode = statusCode;
        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = title,
            Detail = detail
        };
        problem.Extensions["traceId"] = httpContext.TraceIdentifier;

        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}
