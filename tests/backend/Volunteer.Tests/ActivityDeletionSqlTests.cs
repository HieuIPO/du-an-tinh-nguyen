using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Activities;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

/// <summary>
/// Opt-in only. Run against the isolated, disposable Docker service named deletion-sql.
/// Never falls back to local SQL Server or project configuration.
/// </summary>
[Trait("Category", "SqlServer")]
public sealed class ActivityDeletionSqlTests
{
    [Fact]
    public async Task SqlServer_PreviewRaceAndUnknownForeignKey_BlockWithoutDetachingRecords()
    {
        var raw = Environment.GetEnvironmentVariable("VOLUNTEER_DELETION_SQL_CONNECTION");
        if (Environment.GetEnvironmentVariable("VOLUNTEER_DELETION_SQL_ISOLATED") != "YES" || string.IsNullOrWhiteSpace(raw))
            throw new InvalidOperationException("Explicit isolated Docker SQL connection and opt-in marker are required.");
        var builder = new SqlConnectionStringBuilder(raw);
        if (!string.Equals(builder.DataSource, "deletion-sql", StringComparison.OrdinalIgnoreCase)
            || !string.Equals(builder.InitialCatalog, "master", StringComparison.OrdinalIgnoreCase)
            || builder.IntegratedSecurity)
            throw new InvalidOperationException("Only the isolated Docker SQL service/database master is permitted.");

        // The only database this test can create or delete is a generated unique synthetic name.
        builder.InitialCatalog = $"VolunteerDeletion_{Guid.NewGuid():N}";
        var connectionString = builder.ConnectionString;
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(host =>
        {
            host.UseEnvironment("Testing");
            host.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
            host.UseSetting("Jwt:Issuer", VolunteerWebApplicationFactory.TestIssuer);
            host.UseSetting("Jwt:Audience", VolunteerWebApplicationFactory.TestAudience);
            host.UseSetting("Jwt:SigningKey", VolunteerWebApplicationFactory.TestSigningKey);
            host.UseSetting("Jwt:AccessTokenMinutes", "30");
            host.UseSetting("Jwt:RefreshTokenDays", "2");
            host.UseSetting("Database:AutoMigrateAndSeed", "false");
            host.UseSetting("SeedDevData", "false");
        });

        try
        {
            using var client = factory.CreateClient();
            var orgId = Guid.NewGuid();
            var organizerId = Guid.NewGuid();
            var studentId = Guid.NewGuid();
            Guid cleanId;
            Guid racedId;
            Guid unknownId;
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                await db.Database.EnsureCreatedAsync();
                var now = DateTimeOffset.UtcNow;
                db.Organizations.Add(Organization.Create("SQLTEST", "SQL test org", null, now, orgId));
                db.Users.Add(User.CreateOrganizer("Test organizer", "organizer@example.test", orgId, "test-only-hash", now, organizerId));
                db.Users.Add(User.CreateStudent("Test student", "student@example.test", "SQLTEST001", "test-only-hash", now, studentId));
                var clean = NewDraft(orgId, now);
                var raced = NewDraft(orgId, now);
                var unknown = NewDraft(orgId, now);
                cleanId = clean.Id;
                racedId = raced.Id;
                unknownId = unknown.Id;
                db.Activities.AddRange(clean, raced, unknown);
                await db.SaveChangesAsync();
            }

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
                VolunteerWebApplicationFactory.CreateJwtToken(organizerId, "organizer", orgId));
            var cleanCheck = await client.GetFromJsonAsync<ActivityDeletionCheckDto>($"/api/v1/activities/{cleanId}/deletion-check");
            Assert.NotNull(cleanCheck);
            Assert.True(cleanCheck.CanDelete);
            Assert.Equal(HttpStatusCode.NoContent,
                (await client.DeleteAsync($"/api/v1/activities/{cleanId}?confirm=true")).StatusCode);

            Assert.True((await client.GetFromJsonAsync<ActivityDeletionCheckDto>($"/api/v1/activities/{racedId}/deletion-check"))!.CanDelete);
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                db.Notifications.Add(Notification.Create(studentId, racedId, NotificationType.General,
                    "Activity", "Created after preview", DateTimeOffset.UtcNow));
                await db.SaveChangesAsync();
            }
            Assert.Equal(HttpStatusCode.Conflict,
                (await client.DeleteAsync($"/api/v1/activities/{racedId}?confirm=true")).StatusCode);
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                Assert.True(await db.Activities.AnyAsync(a => a.Id == racedId));
                Assert.True(await db.Notifications.AnyAsync(n => n.ActivityId == racedId));
            }

            // A new CASCADE FK with no rows must nevertheless fail closed before DELETE.
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                await db.Database.ExecuteSqlRawAsync("""
                    CREATE TABLE [dbo].[UnknownDeletionLinks] (
                        [Id] uniqueidentifier NOT NULL PRIMARY KEY,
                        [ActivityId] uniqueidentifier NOT NULL,
                        CONSTRAINT [FK_UnknownDeletionLinks_Activities] FOREIGN KEY ([ActivityId])
                        REFERENCES [dbo].[Activities]([Id]) ON DELETE CASCADE
                    )
                    """);
            }
            var unknownCheck = await client.GetFromJsonAsync<ActivityDeletionCheckDto>($"/api/v1/activities/{unknownId}/deletion-check");
            Assert.NotNull(unknownCheck);
            Assert.False(unknownCheck.CanDelete);
            Assert.Contains("Không thể xác minh đầy đủ dữ liệu liên quan đến hoạt động.", unknownCheck.Blockers);
            Assert.Equal(HttpStatusCode.Conflict,
                (await client.DeleteAsync($"/api/v1/activities/{unknownId}?confirm=true")).StatusCode);
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                Assert.False(await db.Activities.AnyAsync(a => a.Id == cleanId));
                Assert.True(await db.Activities.AnyAsync(a => a.Id == unknownId));
            }
        }
        finally
        {
            // Ownership-safe cleanup: only the generated database, never master or a configured app database.
            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.Database.EnsureDeletedAsync();
        }
    }

    private static Activity NewDraft(Guid orgId, DateTimeOffset now)
        => Activity.Create(orgId, "Disposable activity", "", "Community", "Campus",
            now.AddDays(4), now.AddDays(5), now.AddDays(3), 10, 2m, ActivityStatus.Draft, now);
}
