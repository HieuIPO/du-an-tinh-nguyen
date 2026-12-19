using System.Data;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.EntityFrameworkCore.Storage;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

/// <summary>Deletion is deliberately parent-only: dependent records are never detached or removed.</summary>
public sealed class ActivityDeletionService(ApplicationDbContext db, ICurrentUser currentUser) : IActivityDeletionService
{
    private static readonly HashSet<string> ExpectedDirectDependents =
        ["ActivityRegistrations.ActivityId", "AttendanceSessions.ActivityId",
         "ActivityFeedbacks.ActivityId", "Notifications.ActivityId"];
    private static readonly HashSet<string> ExpectedActivityColumns =
        ["ActivityRegistrations.ActivityId", "AttendanceSessions.ActivityId",
         "AttendanceAuditLogs.ActivityId", "ActivityFeedbacks.ActivityId", "Notifications.ActivityId"];
    private static readonly HashSet<string> ExpectedSqlDirectDependents =
        ExpectedDirectDependents.Select(x => "dbo." + x).ToHashSet(StringComparer.OrdinalIgnoreCase);
    private static readonly HashSet<string> ExpectedSqlActivityColumns =
        ExpectedActivityColumns.Select(x => "dbo." + x).ToHashSet(StringComparer.OrdinalIgnoreCase);

    public async Task<ActivityDeletionCheckDto> CheckAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var organizationId = RequireOrganizer();
        var activity = await FindOwnedAsync(activityId, organizationId, cancellationToken);
        return await EvaluateAsync(activity, cancellationToken);
    }

    public async Task DeleteAsync(Guid activityId, CancellationToken cancellationToken = default)
    {
        var organizationId = RequireOrganizer();
        if (activityId == Guid.Empty)
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");

        if (db.Database.ProviderName == "Microsoft.EntityFrameworkCore.InMemory")
        {
            // InMemory has no transactions; the production path below is the concurrency guarantee.
            // Re-evaluate at delete time, never rely on an earlier preview response.
            db.ChangeTracker.Clear();
            var activity = await FindOwnedAsync(activityId, organizationId, cancellationToken);
            var check = await EvaluateAsync(activity, cancellationToken);
            if (!check.CanDelete) throw new ConflictAppException("Hoạt động không đủ điều kiện để xóa.");
            db.Activities.Remove(activity);
            await db.SaveChangesAsync(cancellationToken);
            return;
        }

        if (!db.Database.IsSqlServer())
            throw new InvalidOperationException("Deletion requires SQL Server serializable locking.");

        var strategy = db.Database.CreateExecutionStrategy();
        try
        {
            await strategy.ExecuteAsync(async () =>
            {
                db.ChangeTracker.Clear();
                await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
                // Acquire the parent lock before ANY eligibility read. HOLDLOCK retains it until commit.
                var activity = await db.Activities
                    .FromSql($"SELECT * FROM [dbo].[Activities] WITH (UPDLOCK, HOLDLOCK) WHERE [Id] = {activityId}")
                    .FirstOrDefaultAsync(cancellationToken);
                if (activity is null || activity.OrganizationId != organizationId)
                    throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");

                var check = await EvaluateAsync(activity, cancellationToken);
                if (!check.CanDelete)
                    throw new ConflictAppException("Hoạt động không đủ điều kiện để xóa.");

                db.Activities.Remove(activity);
                await db.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            });
        }
        catch (DbUpdateException)
        {
            db.ChangeTracker.Clear();
            throw new ConflictAppException("Hoạt động đã có dữ liệu liên quan hoặc thay đổi đồng thời.");
        }
        catch (SqlException ex) when (ex.Number is 547 or 1205 or 3960 or 1222)
        {
            db.ChangeTracker.Clear();
            throw new ConflictAppException("Hoạt động đã có dữ liệu liên quan hoặc thay đổi đồng thời.");
        }
    }

    private Guid RequireOrganizer()
    {
        if (!currentUser.IsAuthenticated || !currentUser.UserId.HasValue || currentUser.UserId.Value == Guid.Empty)
            throw new UnauthorizedAppException("Vui lòng đăng nhập.");
        if (currentUser.Role != UserRole.Organizer || !currentUser.OrganizationId.HasValue || currentUser.OrganizationId.Value == Guid.Empty)
            throw new ForbiddenAppException("Chỉ Ban tổ chức được xóa hoạt động thuộc đơn vị mình.");
        return currentUser.OrganizationId.Value;
    }

    private async Task<Activity> FindOwnedAsync(Guid activityId, Guid organizationId, CancellationToken ct)
        => await db.Activities.AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == activityId && a.OrganizationId == organizationId, ct)
            ?? throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");

    private async Task<ActivityDeletionCheckDto> EvaluateAsync(Activity activity, CancellationToken ct)
    {
        // Inspect both the EF model and the actual SQL schema. A new direct FK cannot be silently
        // cascaded or SET NULL without adding an explicit eligibility guard first.
        var blockers = new List<string>();
        const string unknownDependency = "Không thể xác minh đầy đủ dữ liệu liên quan đến hoạt động.";
        if (!HasOnlyKnownModelDependents()) blockers.Add(unknownDependency);
        if (db.Database.IsSqlServer() && !await HasOnlyKnownDatabaseDependentsAsync(ct))
            blockers.Add(unknownDependency);
        if (activity.Status is not (ActivityStatus.Draft or ActivityStatus.Cancelled))
            blockers.Add("Chỉ có thể xóa hoạt động ở trạng thái nháp hoặc đã hủy.");
        if (activity.FinalizedAt is not null || activity.FinalizedByUserId is not null)
            blockers.Add("Hoạt động đã có thông tin chốt giờ.");

        var registrations = await db.ActivityRegistrations.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id, ct);
        var sessions = await db.AttendanceSessions.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id, ct);
        var audit = await db.AttendanceAuditLogs.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id, ct);
        var feedback = await db.ActivityFeedbacks.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id, ct);
        var notifications = await db.Notifications.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id, ct);
        var recordedHours = await db.ActivityRegistrations.AsNoTracking()
            .CountAsync(x => x.ActivityId == activity.Id && x.RecordedHours != null, ct);
        if (registrations != 0) blockers.Add("Hoạt động đã có lượt đăng ký.");
        if (sessions != 0) blockers.Add("Hoạt động đã có phiên điểm danh.");
        if (audit != 0) blockers.Add("Hoạt động đã có nhật ký điểm danh.");
        if (feedback != 0) blockers.Add("Hoạt động đã có đánh giá.");
        if (notifications != 0) blockers.Add("Hoạt động đã có thông báo liên quan.");
        if (recordedHours != 0) blockers.Add("Hoạt động đã có giờ được ghi nhận.");
        return new ActivityDeletionCheckDto(activity.Id, activity.Title, blockers.Count == 0,
            registrations, sessions, audit, feedback, notifications, recordedHours, blockers.Distinct().ToArray());
    }

    private bool HasOnlyKnownModelDependents()
    {
        var activityType = db.Model.FindEntityType(typeof(Activity))!;
        var actual = db.Model.GetEntityTypes()
            .SelectMany(type => type.GetForeignKeys())
            .Where(fk => fk.PrincipalEntityType == activityType)
            .Select(fk => $"{fk.DeclaringEntityType.GetTableName()}.{string.Join(",", fk.Properties.Select(p => p.GetColumnName()))}")
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        // An unmapped scalar reference is also suspicious (the audit log is explicitly known).
        var activityColumns = db.Model.GetEntityTypes()
            .Where(type => type != activityType)
            .SelectMany(type => type.GetProperties()
                .Where(property => property.Name.Equals("ActivityId", StringComparison.OrdinalIgnoreCase))
                .Select(property => $"{type.GetTableName()}.{property.GetColumnName()}"))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        return actual.SetEquals(ExpectedDirectDependents) && activityColumns.SetEquals(ExpectedActivityColumns);
    }

    private async Task<bool> HasOnlyKnownDatabaseDependentsAsync(CancellationToken ct)
    {
        // sys.foreign_key_columns catches SET_NULL/CASCADE as well as restrictive foreign keys.
        // Missing metadata (including insufficient catalog permissions) fails closed.
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose) await connection.OpenAsync(ct);
        try
        {
            // Metadata visibility is permission-filtered. Without database-level visibility an
            // unlisted SET_NULL/CASCADE constraint could still exist: deny deletion instead.
            await using var permissionCommand = connection.CreateCommand();
            permissionCommand.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            permissionCommand.CommandText = "SELECT HAS_PERMS_BY_NAME(DB_NAME(), 'DATABASE', 'VIEW DEFINITION')";
            var canSeeMetadata = await permissionCommand.ExecuteScalarAsync(ct);
            if (canSeeMetadata is not int value || value != 1) return false;

            await using var command = connection.CreateCommand();
            command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            command.CommandText = """
                SELECT OBJECT_SCHEMA_NAME(fk.parent_object_id), OBJECT_NAME(fk.parent_object_id), pc.name
                FROM sys.foreign_keys AS fk
                JOIN sys.foreign_key_columns AS fkc ON fkc.constraint_object_id = fk.object_id
                JOIN sys.columns AS pc ON pc.object_id = fkc.parent_object_id AND pc.column_id = fkc.parent_column_id
                WHERE fk.referenced_object_id = OBJECT_ID(N'dbo.Activities')
                """;
            var actual = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            await using var reader = await command.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
                actual.Add($"{reader.GetString(0)}.{reader.GetString(1)}.{reader.GetString(2)}");
            await reader.DisposeAsync();

            await using var columnsCommand = connection.CreateCommand();
            columnsCommand.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            columnsCommand.CommandText = """
                SELECT s.name, t.name, c.name FROM sys.tables AS t
                JOIN sys.schemas AS s ON s.schema_id = t.schema_id
                JOIN sys.columns AS c ON c.object_id = t.object_id
                WHERE c.name = N'ActivityId'
                """;
            var activityColumns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            await using var columnsReader = await columnsCommand.ExecuteReaderAsync(ct);
            while (await columnsReader.ReadAsync(ct))
                activityColumns.Add($"{columnsReader.GetString(0)}.{columnsReader.GetString(1)}.{columnsReader.GetString(2)}");
            return actual.SetEquals(ExpectedSqlDirectDependents) && activityColumns.SetEquals(ExpectedSqlActivityColumns);
        }
        finally
        {
            if (shouldClose) await connection.CloseAsync();
        }
    }
}
