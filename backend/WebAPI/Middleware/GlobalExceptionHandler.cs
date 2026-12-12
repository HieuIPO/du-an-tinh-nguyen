using System.Diagnostics;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Common;

namespace Volunteer.WebAPI.Middleware;

internal sealed class GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        var traceId = Activity.Current?.Id ?? httpContext.TraceIdentifier;

        if (exception is AppException appException)
        {
            logger.LogWarning(
                "Business exception ({StatusCode}): {Detail}. TraceId: {TraceId}",
                appException.StatusCode,
                appException.Detail,
                traceId);

            var appProblem = new ProblemDetails
            {
                Status = appException.StatusCode,
                Title = appException.Title,
                Detail = appException.Detail
            };
            appProblem.Extensions["traceId"] = traceId;

            httpContext.Response.StatusCode = appException.StatusCode;
            await httpContext.Response.WriteAsJsonAsync(appProblem, cancellationToken);
            return true;
        }

        logger.LogError(exception, "Unhandled exception occurred. TraceId: {TraceId}", traceId);

        var problem = new ProblemDetails
        {
            Status = StatusCodes.Status500InternalServerError,
            Title = "Đã xảy ra lỗi hệ thống.",
            Detail = "Yêu cầu không thể xử lý vào lúc này."
        };
        problem.Extensions["traceId"] = traceId;

        httpContext.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
        return true;
    }
}
