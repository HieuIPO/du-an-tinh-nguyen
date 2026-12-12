namespace Volunteer.Application.Reports;

public sealed record ExportedFileResult(
    byte[] Content,
    string ContentType,
    string FileName);

public interface IActivityExportService
{
    Task<ExportedFileResult> ExportActivityReportXlsxAsync(
        Guid activityId,
        CancellationToken cancellationToken = default);
}
