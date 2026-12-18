using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Features.Students;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Route("api/v1/students")]
[Authorize(Policy = "OrganizerOnly")]
public sealed class StudentsController(IStudentManagementService studentManagementService) : ControllerBase
{
    private const long MaxImportFileBytes = 5 * 1024 * 1024;

    [HttpGet]
    [ProducesResponseType<StudentManagementListResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<StudentManagementListResponse>> GetStudents(
        [FromQuery] string? q,
        [FromQuery] string? status,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        CancellationToken cancellationToken = default)
        => this.ToActionResult(await studentManagementService.GetStudentsAsync(q, status, page, pageSize, cancellationToken));

    [HttpGet("import-template")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public IActionResult DownloadImportTemplate()
    {
        var result = studentManagementService.GenerateImportTemplate();
        if (!result.IsSuccess)
        {
            return this.ToProblemActionResult(result.Error!);
        }

        var file = result.Value!;
        return File(file.Content, file.ContentType, file.FileName);
    }

    [HttpPost("import")]
    [RequestSizeLimit(MaxImportFileBytes)]
    [ProducesResponseType<ImportStudentsResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<ImportStudentsResult>> ImportStudents(
        IFormFile? file,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Thiếu file tải lên.",
                Detail = "Vui lòng chọn file .xlsx hoặc .csv chứa danh sách sinh viên."
            });
        }

        if (file.Length > MaxImportFileBytes)
        {
            return BadRequest(new ProblemDetails
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "File quá lớn.",
                Detail = "Dung lượng file tối đa là 5MB."
            });
        }

        await using var stream = file.OpenReadStream();
        return this.ToActionResult(await studentManagementService.ImportStudentsAsync(stream, file.FileName, cancellationToken));
    }

    [HttpPost("send-initial-passwords")]
    [ProducesResponseType<SendInitialPasswordsResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<SendInitialPasswordsResult>> SendInitialPasswords(
        [FromBody] SendInitialPasswordsRequest request,
        CancellationToken cancellationToken)
        => this.ToActionResult(await studentManagementService.SendInitialPasswordsAsync(request, cancellationToken));

    [HttpPost("{id:guid}/reset-password")]
    [ProducesResponseType<ResetStudentPasswordResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ResetStudentPasswordResult>> ResetPassword(
        Guid id,
        CancellationToken cancellationToken)
        => this.ToActionResult(await studentManagementService.ResetStudentPasswordAsync(id, cancellationToken));
}
