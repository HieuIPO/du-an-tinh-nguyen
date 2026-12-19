using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

public sealed class ActivityDeletionTests
{
    private static void Authorize(HttpClient client, Guid organizationId = default)
        => client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer",
            VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.OrganizerDtnId, "organizer",
                organizationId == default ? VolunteerDbSeeder.OrgVolunteerTeamId : organizationId));

    private static async Task<Guid> SeedAsync(VolunteerWebApplicationFactory factory, ActivityStatus status = ActivityStatus.Draft)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = factory.Clock.UtcNow;
        var activity = Activity.Create(VolunteerDbSeeder.OrgVolunteerTeamId, "Delete fixture", "", "Community", "Campus",
            now.AddDays(4), now.AddDays(5), now.AddDays(3), 10, 2, status, now);
        db.Activities.Add(activity);
        await db.SaveChangesAsync();
        return activity.Id;
    }

    [Theory]
    [InlineData(ActivityStatus.Draft)]
    [InlineData(ActivityStatus.Cancelled)]
    public async Task EligibleActivity_RequiresConfirmation_ThenDeletesOnlyParent(ActivityStatus status)
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();
        var id = await SeedAsync(factory, status);
        var unrelatedId = await SeedAsync(factory);
        using (var setup = factory.Services.CreateScope())
        {
            var setupDb = setup.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            setupDb.Notifications.Add(Notification.Create(VolunteerDbSeeder.StudentAnId, unrelatedId,
                NotificationType.General, "Unrelated", "Preserve this", factory.Clock.UtcNow));
            await setupDb.SaveChangesAsync();
        }
        Authorize(client);
        var preview = await client.GetFromJsonAsync<DeletionCheck>($"/api/v1/activities/{id}/deletion-check");
        Assert.NotNull(preview);
        Assert.Equal(id, preview.ActivityId);
        Assert.Equal("Delete fixture", preview.Title);
        Assert.True(preview.CanDelete);
        Assert.Empty(preview.Blockers);
        Assert.Equal(0, preview.RegistrationCount);
        Assert.Equal(0, preview.SessionCount);
        Assert.Equal(0, preview.AuditCount);
        Assert.Equal(0, preview.FeedbackCount);
        Assert.Equal(0, preview.NotificationCount);
        Assert.Equal(0, preview.RecordedHoursCount);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.DeleteAsync($"/api/v1/activities/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=false")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        Assert.Null(await db.Activities.FindAsync(id));
        Assert.NotNull(await db.Activities.FindAsync(unrelatedId));
        Assert.Equal(1, db.Notifications.Count(x => x.ActivityId == unrelatedId));
        Assert.NotEmpty(db.Organizations);
    }

    [Fact]
    public async Task PreviewDoesNotAuthorizeLaterDeletion_WhenRegistrationArrives()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();
        var id = await SeedAsync(factory);
        Authorize(client);
        Assert.True((await client.GetFromJsonAsync<DeletionCheck>($"/api/v1/activities/{id}/deletion-check"))!.CanDelete);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.ActivityRegistrations.Add(ActivityRegistration.CreatePending(id, VolunteerDbSeeder.StudentAnId, factory.Clock.UtcNow));
            await db.SaveChangesAsync();
        }
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
        using var verify = factory.Services.CreateScope();
        Assert.NotNull(await verify.ServiceProvider.GetRequiredService<ApplicationDbContext>().Activities.FindAsync(id));
    }

    [Fact]
    public async Task DeletionEndpoints_EnforceAuthenticationAndOrganizationOwnership()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();
        var id = await SeedAsync(factory);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync($"/api/v1/activities/{id}/deletion-check")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student"));
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/activities/{id}/deletion-check")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
        Authorize(client);
        var missing = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/v1/activities/{missing}/deletion-check")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/v1/activities/{missing}?confirm=true")).StatusCode);
        Authorize(client, VolunteerDbSeeder.OrgCommunityClubId);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/v1/activities/{id}/deletion-check")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
    }

    [Fact]
    public async Task AuditScalarActivityId_BlocksEvenWhenRegistrationBelongsElsewhere()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();
        var targetId = await SeedAsync(factory);
        var unrelatedId = await SeedAsync(factory);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var registration = ActivityRegistration.CreatePending(unrelatedId, VolunteerDbSeeder.StudentAnId, factory.Clock.UtcNow);
            db.ActivityRegistrations.Add(registration);
            db.AttendanceAuditLogs.Add(AttendanceAuditLog.Record(registration.Id, targetId,
                VolunteerDbSeeder.StudentAnId, VolunteerDbSeeder.OrganizerDtnId,
                AttendanceStatus.Unmarked, AttendanceStatus.Present, "historical", factory.Clock.UtcNow));
            await db.SaveChangesAsync();
        }
        Authorize(client);
        var check = await client.GetFromJsonAsync<DeletionCheck>($"/api/v1/activities/{targetId}/deletion-check");
        Assert.NotNull(check);
        Assert.Equal(0, check.RegistrationCount);
        Assert.Equal(1, check.AuditCount);
        Assert.False(check.CanDelete);
        Assert.Contains("Hoạt động đã có nhật ký điểm danh.", check.Blockers);
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"/api/v1/activities/{targetId}?confirm=true")).StatusCode);
    }

    [Theory]
    [InlineData("registration")]
    [InlineData("session")]
    [InlineData("closedSession")]
    [InlineData("audit")]
    [InlineData("feedback")]
    [InlineData("notification")]
    [InlineData("recordedHours")]
    [InlineData("status")]
    [InlineData("finalized")]
    public async Task RelatedDataOrProtectedStatus_BlocksDeletion(string scenario)
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();
        var id = await SeedAsync(factory, scenario == "status" ? ActivityStatus.Open : ActivityStatus.Draft);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var now = factory.Clock.UtcNow;
            switch (scenario)
            {
                case "registration":
                case "recordedHours":
                case "audit":
                {
                    var registration = ActivityRegistration.CreatePending(id, VolunteerDbSeeder.StudentAnId, now);
                    db.ActivityRegistrations.Add(registration);
                    if (scenario == "recordedHours")
                        db.Entry(registration).Property(x => x.RecordedHours).CurrentValue = 2m;
                    if (scenario == "audit")
                        db.AttendanceAuditLogs.Add(AttendanceAuditLog.Record(registration.Id, id,
                            VolunteerDbSeeder.StudentAnId, VolunteerDbSeeder.OrganizerDtnId,
                            AttendanceStatus.Unmarked, AttendanceStatus.Present, "manual", now));
                    break;
                }
                case "session":
                case "closedSession":
                {
                    var session = AttendanceSession.Open(id, VolunteerDbSeeder.OrganizerDtnId, Guid.NewGuid().ToString("N"), now, now.AddHours(1));
                    if (scenario == "closedSession") session.Close(VolunteerDbSeeder.OrganizerDtnId, now.AddMinutes(1));
                    db.AttendanceSessions.Add(session);
                    break;
                }
                case "feedback":
                    db.ActivityFeedbacks.Add(ActivityFeedback.Create(id, VolunteerDbSeeder.StudentAnId, 5, "Good", now));
                    break;
                case "notification":
                    db.Notifications.Add(Notification.Create(VolunteerDbSeeder.StudentAnId, id, NotificationType.General,
                        "Activity", "Message", now));
                    break;
                case "finalized":
                    var activity = await db.Activities.FindAsync(id);
                    db.Entry(activity!).Property(x => x.FinalizedAt).CurrentValue = now;
                    break;
            }
            await db.SaveChangesAsync();
        }
        Authorize(client);
        var preview = await client.GetFromJsonAsync<DeletionCheck>($"/api/v1/activities/{id}/deletion-check");
        Assert.NotNull(preview);
        Assert.False(preview.CanDelete);
        var expectedBlocker = scenario switch
        {
            "registration" or "recordedHours" or "audit" => "Hoạt động đã có lượt đăng ký.",
            "session" or "closedSession" => "Hoạt động đã có phiên điểm danh.",
            "feedback" => "Hoạt động đã có đánh giá.",
            "notification" => "Hoạt động đã có thông báo liên quan.",
            "status" => "Chỉ có thể xóa hoạt động ở trạng thái nháp hoặc đã hủy.",
            "finalized" => "Hoạt động đã có thông tin chốt giờ.",
            _ => throw new InvalidOperationException(scenario)
        };
        Assert.Contains(expectedBlocker, preview.Blockers);
        if (scenario == "notification") Assert.Equal(1, preview.NotificationCount);
        if (scenario == "audit") Assert.Equal(1, preview.AuditCount);
        if (scenario == "recordedHours") Assert.Equal(1, preview.RecordedHoursCount);
        Assert.Equal(HttpStatusCode.Conflict, (await client.DeleteAsync($"/api/v1/activities/{id}?confirm=true")).StatusCode);
        using var verify = factory.Services.CreateScope();
        Assert.NotNull(await verify.ServiceProvider.GetRequiredService<ApplicationDbContext>().Activities.FindAsync(id));
    }

    private sealed record DeletionCheck(Guid ActivityId, string Title, bool CanDelete,
        int RegistrationCount, int SessionCount, int AuditCount, int FeedbackCount,
        int NotificationCount, int RecordedHoursCount, string[] Blockers);
}
