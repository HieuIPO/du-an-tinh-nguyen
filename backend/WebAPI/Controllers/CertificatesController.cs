using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Features.Certificates;
using Volunteer.WebAPI.Common;

namespace Volunteer.WebAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/v1")]
public sealed class CertificatesController(ICertificateService service) : ControllerBase
{
    [HttpPost("registrations/{registrationId:guid}/certificate")]
    [ProducesResponseType<CertificateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<CertificateResponse>> Issue(Guid registrationId, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return this.ToActionResult(await service.IssueAsync(registrationId, cancellationToken));
    }

    [HttpGet("certificates/{certificateId:guid}/file")]
    [Produces("application/pdf")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Download(Guid certificateId, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        var result = await service.DownloadAsync(certificateId, cancellationToken);
        if (!result.IsSuccess)
            return this.ToProblemActionResult(result.Error!);
        return File(result.Value!.Content, "application/pdf", $"giay-xac-nhan-{result.Value.Id}.pdf");
    }

    [HttpPost("certificates/{certificateId:guid}/anchor")]
    [ProducesResponseType<CertificateResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<CertificateResponse>> Anchor(Guid certificateId, CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return this.ToActionResult(await service.AnchorAsync(certificateId, cancellationToken));
    }

    [AllowAnonymous]
    [HttpGet("certificates/{certificateId:guid}/verify")]
    [ProducesResponseType<CertificateVerificationResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CertificateVerificationResponse>> Verify(
        Guid certificateId,
        [FromQuery] string? sha256,
        CancellationToken cancellationToken)
    {
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        return this.ToActionResult(await service.VerifyAsync(certificateId, sha256, cancellationToken));
    }
}
