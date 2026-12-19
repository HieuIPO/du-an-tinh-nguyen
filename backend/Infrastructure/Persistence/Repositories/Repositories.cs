using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;

namespace Volunteer.Infrastructure.Persistence.Repositories;

internal sealed class UserRepository(ApplicationDbContext dbContext) : IUserRepository
{
    public Task<User?> GetByIdAsync(Guid id, bool includeOrganization = false, CancellationToken cancellationToken = default)
    {
        var query = includeOrganization
            ? dbContext.Users.Include(u => u.Organization)
            : dbContext.Users.AsQueryable();

        return query.FirstOrDefaultAsync(u => u.Id == id, cancellationToken);
    }

    public Task<User?> GetByNormalizedEmailAsync(string normalizedEmail, bool includeOrganization = false, CancellationToken cancellationToken = default)
    {
        var query = includeOrganization
            ? dbContext.Users.Include(u => u.Organization)
            : dbContext.Users.AsQueryable();

        return query.FirstOrDefaultAsync(u => u.NormalizedEmail == normalizedEmail, cancellationToken);
    }

    public Task<User?> GetByNormalizedStudentCodeAsync(string normalizedStudentCode, bool includeOrganization = false, CancellationToken cancellationToken = default)
    {
        var query = includeOrganization
            ? dbContext.Users.Include(u => u.Organization)
            : dbContext.Users.AsQueryable();

        return query.FirstOrDefaultAsync(u => u.NormalizedStudentCode == normalizedStudentCode, cancellationToken);
    }

    public Task<bool> ExistsByNormalizedEmailAsync(string normalizedEmail, CancellationToken cancellationToken = default)
        => dbContext.Users.AnyAsync(u => u.NormalizedEmail == normalizedEmail, cancellationToken);

    public Task<bool> ExistsByNormalizedStudentCodeAsync(string normalizedStudentCode, CancellationToken cancellationToken = default)
        => dbContext.Users.AnyAsync(u => u.NormalizedStudentCode == normalizedStudentCode, cancellationToken);

    public async Task<(HashSet<string> NormalizedEmails, HashSet<string> NormalizedStudentCodes)> GetExistingStudentKeysAsync(
        IReadOnlyCollection<string> normalizedEmails,
        IReadOnlyCollection<string> normalizedStudentCodes,
        CancellationToken cancellationToken = default)
    {
        var emails = normalizedEmails.Count == 0
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            : (await dbContext.Users
                .AsNoTracking()
                .Where(u => normalizedEmails.Contains(u.NormalizedEmail))
                .Select(u => u.NormalizedEmail)
                .ToListAsync(cancellationToken))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var codes = normalizedStudentCodes.Count == 0
            ? new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            : (await dbContext.Users
                .AsNoTracking()
                .Where(u => u.NormalizedStudentCode != null && normalizedStudentCodes.Contains(u.NormalizedStudentCode))
                .Select(u => u.NormalizedStudentCode!)
                .ToListAsync(cancellationToken))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        return (emails, codes);
    }

    public async Task<StudentListQueryResult> GetStudentsPagedAsync(
        string? search,
        string? statusFilter,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var baseStudents = dbContext.Users
            .AsNoTracking()
            .Where(u => u.Role == Volunteer.Domain.Enums.UserRole.Student);

        var totalStudents = await baseStudents.CountAsync(cancellationToken);
        var unsentCount = await baseStudents.CountAsync(
            u => u.MustChangePassword && u.InitialPasswordSentAt == null && u.LastPasswordEmailError == null,
            cancellationToken);
        var sentPendingChangeCount = await baseStudents.CountAsync(
            u => u.MustChangePassword && u.InitialPasswordSentAt != null && u.LastPasswordEmailError == null,
            cancellationToken);
        var failedCount = await baseStudents.CountAsync(
            u => u.LastPasswordEmailError != null,
            cancellationToken);
        var activeChangedCount = await baseStudents.CountAsync(
            u => !u.MustChangePassword,
            cancellationToken);

        var filtered = baseStudents;

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            var upperTerm = term.ToUpperInvariant();
            filtered = filtered.Where(u =>
                (u.NormalizedStudentCode != null && u.NormalizedStudentCode.Contains(upperTerm)) ||
                u.NormalizedEmail.Contains(upperTerm) ||
                u.FullName.Contains(term) ||
                (u.ClassName != null && u.ClassName.Contains(term)) ||
                (u.Faculty != null && u.Faculty.Contains(term)));
        }

        switch (statusFilter?.Trim().ToLowerInvariant())
        {
            case "unsent":
                filtered = filtered.Where(u => u.MustChangePassword && u.InitialPasswordSentAt == null && u.LastPasswordEmailError == null);
                break;
            case "sent":
                filtered = filtered.Where(u => u.MustChangePassword && u.InitialPasswordSentAt != null && u.LastPasswordEmailError == null);
                break;
            case "failed":
                filtered = filtered.Where(u => u.LastPasswordEmailError != null);
                break;
            case "changed":
            case "active":
                filtered = filtered.Where(u => !u.MustChangePassword);
                break;
        }

        var filteredCount = await filtered.CountAsync(cancellationToken);
        var items = await filtered
            .OrderByDescending(u => u.CreatedAt)
            .ThenBy(u => u.StudentCode)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new StudentListQueryResult(
            new PagedResult<User>(items, page, pageSize, filteredCount),
            totalStudents,
            unsentCount,
            sentPendingChangeCount,
            failedCount,
            activeChangedCount);
    }

    public async Task<IReadOnlyList<User>> GetStudentsForInitialPasswordAsync(
        string mode,
        IReadOnlyCollection<Guid>? selectedIds,
        CancellationToken cancellationToken = default)
    {
        var query = dbContext.Users
            .Where(u => u.Role == Volunteer.Domain.Enums.UserRole.Student && u.IsActive && u.MustChangePassword);

        switch (mode.Trim().ToLowerInvariant())
        {
            case "unsent":
                query = query.Where(u => u.InitialPasswordSentAt == null && u.LastPasswordEmailError == null);
                break;
            case "failed":
                query = query.Where(u => u.LastPasswordEmailError != null);
                break;
            case "selected":
                if (selectedIds is null || selectedIds.Count == 0)
                {
                    return [];
                }
                query = query.Where(u => selectedIds.Contains(u.Id));
                break;
            default:
                return [];
        }

        return await query
            .OrderBy(u => u.StudentCode)
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(User user, CancellationToken cancellationToken = default)
        => await dbContext.Users.AddAsync(user, cancellationToken);
}

internal sealed class RefreshTokenRepository(ApplicationDbContext dbContext) : IRefreshTokenRepository
{
    private static readonly SemaphoreSlim InMemoryRotateLock = new(1, 1);

    public Task<RefreshToken?> GetByTokenHashAsync(string tokenHash, CancellationToken cancellationToken = default)
        => dbContext.RefreshTokens
            .Include(rt => rt.User)
            .ThenInclude(u => u.Organization)
            .FirstOrDefaultAsync(rt => rt.TokenHash == tokenHash, cancellationToken);

    public async Task<IReadOnlyList<RefreshToken>> GetActiveByFamilyIdAsync(Guid familyId, CancellationToken cancellationToken = default)
        => await dbContext.RefreshTokens
            .Where(rt => rt.FamilyId == familyId && rt.RevokedAt == null)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<RefreshToken>> GetActiveByUserIdAsync(Guid userId, CancellationToken cancellationToken = default)
        => await dbContext.RefreshTokens
            .Where(rt => rt.UserId == userId && rt.RevokedAt == null)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(RefreshToken refreshToken, CancellationToken cancellationToken = default)
        => await dbContext.RefreshTokens.AddAsync(refreshToken, cancellationToken);

    public async Task<RefreshTokenRotationResult> TryRotateAsync(
        string incomingTokenHash,
        string nextTokenHash,
        DateTimeOffset nextExpiresAt,
        DateTimeOffset utcNow,
        CancellationToken cancellationToken = default)
    {
        if (dbContext.Database.IsRelational())
        {
            return await RelationalTransactionHelper.ExecuteReadCommittedAsync(
                dbContext,
                async ct =>
                {
                    var existing = await dbContext.RefreshTokens
                        .AsNoTracking()
                        .Include(rt => rt.User)
                        .ThenInclude(u => u.Organization)
                        .FirstOrDefaultAsync(rt => rt.TokenHash == incomingTokenHash, ct);

                    if (existing is null)
                    {
                        return (new RefreshTokenRotationResult(RefreshTokenRotationStatus.NotFound, null), true);
                    }

                    if (existing.IsRevoked)
                    {
                        await RevokeFamilySqlAsync(existing.FamilyId, utcNow, "TokenReuseDetected", ct);
                        return (new RefreshTokenRotationResult(RefreshTokenRotationStatus.AlreadyRevoked, null), true);
                    }

                    if (existing.IsExpired(utcNow) || !existing.User.IsActive)
                    {
                        await dbContext.RefreshTokens
                            .Where(rt => rt.Id == existing.Id && rt.RevokedAt == null)
                            .ExecuteUpdateAsync(setters => setters
                                .SetProperty(rt => rt.RevokedAt, utcNow)
                                .SetProperty(rt => rt.RevokedReason, "ExpiredOrInactiveUser")
                                .SetProperty(rt => rt.UpdatedAt, utcNow), ct);
                        return (new RefreshTokenRotationResult(RefreshTokenRotationStatus.ExpiredOrInactiveUser, null), true);
                    }

                    // Cập nhật điều kiện RevokedAt IS NULL để bảo đảm chỉ duy nhất một request đồng thời xoay vòng thành công.
                    var claimedRows = await dbContext.RefreshTokens
                        .Where(rt => rt.Id == existing.Id && rt.RevokedAt == null)
                        .ExecuteUpdateAsync(setters => setters
                            .SetProperty(rt => rt.RevokedAt, utcNow)
                            .SetProperty(rt => rt.RevokedReason, "Rotated")
                            .SetProperty(rt => rt.ReplacedByTokenHash, nextTokenHash)
                            .SetProperty(rt => rt.UpdatedAt, utcNow), ct);

                    if (claimedRows == 0)
                    {
                        await RevokeFamilySqlAsync(existing.FamilyId, utcNow, "TokenReuseDetected", ct);
                        return (new RefreshTokenRotationResult(RefreshTokenRotationStatus.AlreadyRevoked, null), true);
                    }

                    var nextToken = RefreshToken.Issue(
                        existing.UserId,
                        nextTokenHash,
                        existing.FamilyId,
                        nextExpiresAt,
                        utcNow);

                    await dbContext.RefreshTokens.AddAsync(nextToken, ct);
                    await dbContext.SaveChangesAsync(ct);

                    return (new RefreshTokenRotationResult(RefreshTokenRotationStatus.Rotated, existing.User), true);
                },
                cancellationToken);
        }

        await InMemoryRotateLock.WaitAsync(cancellationToken);
        try
        {
            dbContext.ChangeTracker.Clear();
            var existing = await GetByTokenHashAsync(incomingTokenHash, cancellationToken);
            if (existing is null)
            {
                return new RefreshTokenRotationResult(RefreshTokenRotationStatus.NotFound, null);
            }

            if (existing.IsRevoked)
            {
                var activeFamily = await GetActiveByFamilyIdAsync(existing.FamilyId, cancellationToken);
                foreach (var token in activeFamily)
                {
                    token.Revoke(utcNow, "TokenReuseDetected");
                }

                await dbContext.SaveChangesAsync(cancellationToken);
                return new RefreshTokenRotationResult(RefreshTokenRotationStatus.AlreadyRevoked, null);
            }

            if (existing.IsExpired(utcNow) || !existing.User.IsActive)
            {
                existing.Revoke(utcNow, "ExpiredOrInactiveUser");
                await dbContext.SaveChangesAsync(cancellationToken);
                return new RefreshTokenRotationResult(RefreshTokenRotationStatus.ExpiredOrInactiveUser, null);
            }

            existing.Revoke(utcNow, "Rotated", nextTokenHash);
            var nextToken = RefreshToken.Issue(
                existing.UserId,
                nextTokenHash,
                existing.FamilyId,
                nextExpiresAt,
                utcNow);
            await dbContext.RefreshTokens.AddAsync(nextToken, cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);

            return new RefreshTokenRotationResult(RefreshTokenRotationStatus.Rotated, existing.User);
        }
        finally
        {
            dbContext.ChangeTracker.Clear();
            InMemoryRotateLock.Release();
        }
    }

    private Task RevokeFamilySqlAsync(Guid familyId, DateTimeOffset utcNow, string reason, CancellationToken cancellationToken)
        => dbContext.RefreshTokens
            .Where(rt => rt.FamilyId == familyId && rt.RevokedAt == null)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(rt => rt.RevokedAt, utcNow)
                .SetProperty(rt => rt.RevokedReason, reason)
                .SetProperty(rt => rt.UpdatedAt, utcNow), cancellationToken);
}

internal sealed class UnitOfWork(ApplicationDbContext dbContext) : IUnitOfWork
{
    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (TryGetSqlUniqueViolationMessage(ex, out var hint))
        {
            dbContext.ChangeTracker.Clear();
            throw new UniqueConstraintException("Dữ liệu bị trùng với bản ghi hiện có.", hint);
        }
    }

    private static bool TryGetSqlUniqueViolationMessage(DbUpdateException ex, out string? hint)
    {
        for (Exception? current = ex.InnerException; current is not null; current = current.InnerException)
        {
            if (current is SqlException sqlEx && sqlEx.Number is 2601 or 2627)
            {
                hint = sqlEx.Message;
                return true;
            }
        }

        hint = null;
        return false;
    }
}

/// <summary>
/// Shared helper for relational ReadCommitted transactions so best-effort rollback never masks
/// transient exceptions and ChangeTracker is always cleared in finally.
/// </summary>
internal static class RelationalTransactionHelper
{
    public static async Task<T> ExecuteReadCommittedAsync<T>(
        ApplicationDbContext dbContext,
        Func<CancellationToken, Task<(T Result, bool ShouldCommit)>> action,
        CancellationToken cancellationToken = default)
    {
        var strategy = dbContext.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            dbContext.ChangeTracker.Clear();
            await using var transaction = await dbContext.Database.BeginTransactionAsync(
                IsolationLevel.ReadCommitted,
                cancellationToken);
            var committed = false;
            try
            {
                var (result, shouldCommit) = await action(cancellationToken);
                if (shouldCommit)
                {
                    await transaction.CommitAsync(cancellationToken);
                    committed = true;
                }
                else
                {
                    await TryRollbackAsync(transaction);
                }

                return result;
            }
            catch
            {
                if (!committed)
                {
                    await TryRollbackAsync(transaction);
                }

                throw;
            }
            finally
            {
                dbContext.ChangeTracker.Clear();
            }
        });
    }

    private static async Task TryRollbackAsync(IDbContextTransaction transaction)
    {
        try
        {
            await transaction.RollbackAsync(CancellationToken.None);
        }
        catch
        {
            // Best-effort rollback: preserve original transient/domain failure rather than masking it.
        }
    }
}
