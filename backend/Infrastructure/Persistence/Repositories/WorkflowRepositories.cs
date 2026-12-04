using System.Collections.Concurrent;
using System.Data;
using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence.Repositories;

internal sealed class ActivityRepository(ApplicationDbContext dbContext) : IActivityRepository
{
    public Task<Activity?> GetByIdAsync(Guid id, bool includeOrganization = false, CancellationToken cancellationToken = default)
    {
        var query = includeOrganization
            ? dbContext.Activities.Include(a => a.Organization)
            : dbContext.Activities.AsQueryable();

        return query.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
    }

    public Task<Activity?> GetByIdForUpdateAsync(Guid id, CancellationToken cancellationToken = default)
    {
        if (dbContext.Database.IsRelational())
        {
            return dbContext.Activities
                .FromSql($"SELECT * FROM [Activities] WITH (UPDLOCK, ROWLOCK) WHERE [Id] = {id}")
                .FirstOrDefaultAsync(cancellationToken);
        }

        return dbContext.Activities.FirstOrDefaultAsync(a => a.Id == id, cancellationToken);
    }
}

internal sealed class RegistrationRepository(ApplicationDbContext dbContext) : IRegistrationRepository
{
    public Task<Guid?> GetActivityIdByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => dbContext.ActivityRegistrations
            .AsNoTracking()
            .Where(r => r.Id == id)
            .Select(r => (Guid?)r.ActivityId)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<ActivityRegistration?> GetByIdAsync(Guid id, bool includeActivityAndStudent = false, CancellationToken cancellationToken = default)
    {
        var query = includeActivityAndStudent
            ? dbContext.ActivityRegistrations.Include(r => r.Activity).Include(r => r.Student)
            : dbContext.ActivityRegistrations.AsQueryable();

        return query.FirstOrDefaultAsync(r => r.Id == id, cancellationToken);
    }

    public Task<ActivityRegistration?> GetByActivityAndStudentAsync(Guid activityId, Guid studentId, CancellationToken cancellationToken = default)
        => dbContext.ActivityRegistrations
            .FirstOrDefaultAsync(r => r.ActivityId == activityId && r.StudentId == studentId, cancellationToken);

    public Task<int> CountOccupiedSlotsAsync(Guid activityId, CancellationToken cancellationToken = default)
        => dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId && (r.Status == RegistrationStatus.Pending || r.Status == RegistrationStatus.Approved),
            cancellationToken);

    public Task<int> CountApprovedAsync(Guid activityId, CancellationToken cancellationToken = default)
        => dbContext.ActivityRegistrations.CountAsync(
            r => r.ActivityId == activityId && r.Status == RegistrationStatus.Approved,
            cancellationToken);

    public Task<bool> HasPendingRegistrationsAsync(Guid activityId, CancellationToken cancellationToken = default)
        => dbContext.ActivityRegistrations.AnyAsync(
            r => r.ActivityId == activityId && r.Status == RegistrationStatus.Pending,
            cancellationToken);

    public async Task<IReadOnlyList<ActivityRegistration>> GetByStudentIdAsync(Guid studentId, bool onlyCompleted = false, CancellationToken cancellationToken = default)
    {
        var query = dbContext.ActivityRegistrations
            .AsNoTracking()
            .Include(r => r.Activity)
            .Include(r => r.Student)
            .Where(r => r.StudentId == studentId);

        if (onlyCompleted)
        {
            query = query.Where(r =>
                r.Status == RegistrationStatus.Approved &&
                r.Activity.Status == ActivityStatus.Completed);
        }

        return await query
            .OrderByDescending(r => r.UpdatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<ActivityRegistration>> GetByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default)
        => await dbContext.ActivityRegistrations
            .AsNoTracking()
            .Include(r => r.Student)
            .Where(r => r.ActivityId == activityId)
            .OrderBy(r => r.CreatedAt)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ActivityRegistration>> GetApprovedByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default)
        => await dbContext.ActivityRegistrations
            .Where(r => r.ActivityId == activityId && r.Status == RegistrationStatus.Approved)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(ActivityRegistration registration, CancellationToken cancellationToken = default)
        => await dbContext.ActivityRegistrations.AddAsync(registration, cancellationToken);
}

internal sealed class AttendanceSessionRepository(ApplicationDbContext dbContext) : IAttendanceSessionRepository
{
    public Task<Guid?> GetActivityIdByIdAsync(Guid id, CancellationToken cancellationToken = default)
        => dbContext.AttendanceSessions
            .AsNoTracking()
            .Where(s => s.Id == id)
            .Select(s => (Guid?)s.ActivityId)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<Guid?> GetActivityIdByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
        => dbContext.AttendanceSessions
            .AsNoTracking()
            .Where(s => s.TokenHash == tokenHash)
            .Select(s => (Guid?)s.ActivityId)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<AttendanceSession?> GetByIdAsync(Guid id, bool includeActivity = false, CancellationToken cancellationToken = default)
    {
        var query = includeActivity
            ? dbContext.AttendanceSessions.Include(s => s.Activity)
            : dbContext.AttendanceSessions.AsQueryable();

        return query.FirstOrDefaultAsync(s => s.Id == id, cancellationToken);
    }

    public Task<AttendanceSession?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
        => dbContext.AttendanceSessions
            .Include(s => s.Activity)
            .FirstOrDefaultAsync(s => s.TokenHash == tokenHash, cancellationToken);

    public async Task<IReadOnlyList<AttendanceSession>> GetUnclosedByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default)
        => await dbContext.AttendanceSessions
            .Where(s => s.ActivityId == activityId && s.ClosedAt == null)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<AttendanceSession>> GetByActivityIdAsync(Guid activityId, CancellationToken cancellationToken = default)
        => await dbContext.AttendanceSessions
            .AsNoTracking()
            .Where(s => s.ActivityId == activityId)
            .OrderByDescending(s => s.OpenedAt)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(AttendanceSession session, CancellationToken cancellationToken = default)
        => await dbContext.AttendanceSessions.AddAsync(session, cancellationToken);
}

internal sealed class AttendanceAuditRepository(ApplicationDbContext dbContext) : IAttendanceAuditRepository
{
    public async Task<IReadOnlyList<AttendanceAuditLog>> GetByRegistrationIdAsync(Guid registrationId, CancellationToken cancellationToken = default)
        => await dbContext.AttendanceAuditLogs
            .AsNoTracking()
            .Where(l => l.RegistrationId == registrationId)
            .OrderByDescending(l => l.ChangedAt)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(AttendanceAuditLog log, CancellationToken cancellationToken = default)
        => await dbContext.AttendanceAuditLogs.AddAsync(log, cancellationToken);
}

internal sealed class ActivityTransactionRunner(ApplicationDbContext dbContext) : IActivityTransactionRunner
{
    // Dùng cho provider InMemory trong test đơn vị/tích hợp để mô phỏng khóa mức dòng theo ActivityId.
    private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> InMemoryLocks = new();

    public async Task<Result<T>> ExecuteWithActivityLockAsync<T>(
        Guid activityId,
        Func<CancellationToken, Task<Result<T>>> action,
        CancellationToken cancellationToken = default)
    {
        if (dbContext.Database.IsRelational())
        {
            var strategy = dbContext.Database.CreateExecutionStrategy();
            return await strategy.ExecuteAsync(async () =>
            {
                // Xóa thực thể đã theo dõi trước khóa để bên trong khóa UPDLOCK luôn đọc trạng thái mới nhất từ SQL Server.
                dbContext.ChangeTracker.Clear();
                await using var transaction = await dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
                try
                {
                    var result = await action(cancellationToken);
                    if (result.IsSuccess)
                    {
                        await transaction.CommitAsync(cancellationToken);
                    }
                    else
                    {
                        await transaction.RollbackAsync(cancellationToken);
                        dbContext.ChangeTracker.Clear();
                    }

                    return result;
                }
                catch
                {
                    await transaction.RollbackAsync(cancellationToken);
                    dbContext.ChangeTracker.Clear();
                    throw;
                }
            });
        }

        var semaphore = InMemoryLocks.GetOrAdd(activityId, _ => new SemaphoreSlim(1, 1));
        await semaphore.WaitAsync(cancellationToken);
        try
        {
            dbContext.ChangeTracker.Clear();
            return await action(cancellationToken);
        }
        finally
        {
            semaphore.Release();
        }
    }
}
