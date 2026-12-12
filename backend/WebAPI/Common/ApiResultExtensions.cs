using System.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Common;

namespace Volunteer.WebAPI.Common;

internal static class ApiResultExtensions
{
    public static ActionResult ToProblemActionResult(this ControllerBase controller, AppError error)
    {
        var statusCode = (int)error.Kind;
        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = error.Title,
            Detail = error.Detail
        };
        problem.Extensions["traceId"] = Activity.Current?.Id ?? controller.HttpContext.TraceIdentifier;

        return new ObjectResult(problem)
        {
            StatusCode = statusCode
        };
    }

    public static ActionResult<T> ToActionResult<T>(this ControllerBase controller, Result<T> result)
        => result.IsSuccess ? controller.Ok(result.Value) : controller.ToProblemActionResult(result.Error!);

    public static ActionResult ToNoContentOrProblem(this ControllerBase controller, Result result)
        => result.IsSuccess ? controller.NoContent() : controller.ToProblemActionResult(result.Error!);
}
