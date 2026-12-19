using Volunteer.Application.Common;

namespace Volunteer.Application.Features.Students;

public sealed record StudentAccountItem(
    string Id,
    string StudentCode,
    string FullName,
    string Email,
    string? ClassName,
    string? Faculty,
    string? PhoneNumber,
    bool MustChangePassword,
    DateTimeOffset? InitialPasswordSentAt,
    string? LastPasswordEmailError,
    string PasswordStatus,
    DateTimeOffset CreatedAt);

public sealed record StudentSummaryStats(
    int TotalStudents,
    int UnsentCount,
    int SentPendingChangeCount,
    int FailedCount,
    int ActiveChangedCount);

public sealed record StudentManagementListResponse(
    PagedResult<StudentAccountItem> Students,
    StudentSummaryStats Summary);

public sealed record ImportStudentRowError(
    int RowNumber,
    string StudentCode,
    string Email,
    string Reason);

public sealed record ImportStudentsResult(
    int TotalRows,
    int CreatedCount,
    int FailedCount,
    IReadOnlyList<ImportStudentRowError> Errors);

public sealed record SendInitialPasswordsRequest(
    string Mode,
    IReadOnlyCollection<Guid>? StudentIds = null);

public sealed record PasswordEmailFailureItem(
    string StudentId,
    string StudentCode,
    string Email,
    string Reason);

public sealed record SendInitialPasswordsResult(
    int TotalTargeted,
    int SentCount,
    int FailedCount,
    IReadOnlyList<PasswordEmailFailureItem> Failures);

public sealed record ResetStudentPasswordResult(
    string StudentId,
    string StudentCode,
    string Email,
    bool EmailSent,
    string? ErrorMessage);
