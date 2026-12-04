using Volunteer.Application.Common;
using Volunteer.Domain.Entities;

namespace Volunteer.Application.Abstractions;

public interface IActivityRepository
{
    Task<Activity?> GetByIdAsync(Guid id, bool includeOrganization = false, CancellationToken cancellationToken = default);
    Task<Activity?> GetByIdForUpdateAsync(Guid id, CancellationToken cancellationToken = default);
}

public interface IRegistrationRepository
{
    Task<Guid?> GetActivityIdByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityRegistration?> GetByIdAsync(Guid id, bool includeActivityAndStudent = false, CancellationToken cancellationToken = default);
    Task<ActivityRegistration?> GetByActivityAndStudentAsync(Guid activityId, Guid studentId, CancellationToken cancellationToken = default);
    Task<int> CountOccupiedSlotsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<int> CountApprovedAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<bool> HasPendingRegistrationsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetByStudentIdAsync(Guid studentId, bool onlyCompleted = false, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ActivityRegistration>> GetApprovedByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task AddAsync(ActivityRegistration registration, CancellationToken cancellationToken = default);
}

public interface IAttendanceSessionRepository
{
    Task<Guid?> GetActivityIdByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<Guid?> GetActivityIdByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task<AttendanceSession?> GetByIdAsync(Guid id, bool includeActivity = false, CancellationToken cancellationToken = default);
    Task<AttendanceSession?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AttendanceSession>> GetUnclosedByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AttendanceSession>> GetByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task AddAsync(AttendanceSession session, CancellationToken cancellationToken = default);
}

public interface IAttendanceAuditRepository
{
    Task<IReadOnlyList<AttendanceAuditLog>> GetByRegistrationIdAsync(Guid registrationId, CancellationToken cancellationToken = default);
    Task AddAsync(AttendanceAuditLog log, CancellationToken cancellationToken = default);
}

/// <summary>
/// Điều phối giao dịch có khóa mức dòng hoạt động để chống tranh chấp sức chứa và chốt lặp đồng thời.
/// </summary>
public interface IActivityTransactionRunner
{
    Task<Result<T>> ExecuteWithActivityLockAsync<T>(
        Guid activityId,
        Func<CancellationToken, Task<Result<T>>> action,
        CancellationToken cancellationToken = default);
}
