namespace Volunteer.Application.Activities;

public sealed record ActivityListQuery(
    int Page = 1,
    int PageSize = 12,
    string? Search = null,
    string? Category = null,
    string? Status = null,
    bool MineOnly = false);

public record ActivitySummaryDto(
    string Id,
    string Title,
    string Description,
    string Category,
    string OrganizationName,
    string Location,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset RegistrationDeadline,
    int Capacity,
    int ApprovedCount,
    decimal ExpectedHours,
    string Status);

public sealed record ActivityDetailDto(
    string Id,
    string Title,
    string Description,
    string Category,
    string OrganizationName,
    string Location,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset RegistrationDeadline,
    int Capacity,
    int ApprovedCount,
    decimal ExpectedHours,
    string Status,
    bool IsOwnerOrganization,
    string? OrganizationId = null,
    string? BusinessStatus = null,
    DateTimeOffset? FinalizedAt = null)
    : ActivitySummaryDto(
        Id,
        Title,
        Description,
        Category,
        OrganizationName,
        Location,
        StartsAt,
        EndsAt,
        RegistrationDeadline,
        Capacity,
        ApprovedCount,
        ExpectedHours,
        Status);

public sealed record CreateActivityRequest(
    string Title,
    string? Description,
    string Category,
    string Location,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset RegistrationDeadline,
    int Capacity,
    decimal ExpectedHours,
    string? Status = "draft");

public sealed record UpdateActivityRequest(
    string Title,
    string? Description,
    string Category,
    string Location,
    DateTimeOffset StartsAt,
    DateTimeOffset EndsAt,
    DateTimeOffset RegistrationDeadline,
    int Capacity,
    decimal ExpectedHours);

public sealed record UpdateActivityStatusRequest(string Status);
