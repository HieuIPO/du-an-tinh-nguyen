using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Profile;
using Volunteer.Application.Features.Registrations;
using Volunteer.Application.Feedbacks;
using Volunteer.Application.Notifications;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Services;

namespace Volunteer.Tests;

public sealed class CanonicalSchemaIntegrationTests
{
    [Fact]
    public void SqlServerModel_GeneratesCanonicalDdl_WithoutDuplicateEntitiesOrApprovedCount()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer("Server=localhost;Database=DesignCheckOnly;Trusted_Connection=True;TrustServerCertificate=True;")
            .Options;

        using var db = new ApplicationDbContext(options);
        Assert.NotEmpty(db.Database.GetMigrations());
        Assert.False(db.Database.HasPendingModelChanges());
        var ddl = db.Database.GenerateCreateScript();

        Assert.Contains("CREATE TABLE [Organizations]", ddl);
        Assert.Contains("CREATE TABLE [Users]", ddl);
        Assert.Contains("CREATE TABLE [Activities]", ddl);
        Assert.Contains("CREATE TABLE [ActivityRegistrations]", ddl);
        Assert.Contains("CREATE TABLE [AttendanceSessions]", ddl);
        Assert.Contains("CREATE TABLE [AttendanceAuditLogs]", ddl);
        Assert.Contains("CREATE TABLE [Notifications]", ddl);
        Assert.Contains("CREATE TABLE [ActivityFeedbacks]", ddl);
        Assert.Contains("CREATE TABLE [ParticipationCertificates]", ddl);
        Assert.Contains("IX_ParticipationCertificates_RegistrationId_Version", ddl);
        Assert.Contains("CK_ParticipationCertificates_PdfSize", ddl);
        Assert.Contains("[SearchText]", ddl);

        Assert.DoesNotContain("[AttendanceRecords]", ddl);
        Assert.DoesNotContain("[ApprovedCount]", ddl);
    }

    [Fact]
    public async Task CanonicalContainer_ResolvesAllIntegratedServices_WithRealNotificationsAndUnifiedSchema()
    {
        await using var factory = new VolunteerWebApplicationFactory(
            seedWithVolunteerSeeder: true,
            useRealNotifications: true);
        using var _ = factory.CreateClient();

        await using var scope = factory.Services.CreateAsyncScope();
        var sp = scope.ServiceProvider;

        Assert.NotNull(sp.GetRequiredService<IAuthService>());
        Assert.NotNull(sp.GetRequiredService<IProfileService>());
        Assert.NotNull(sp.GetRequiredService<IRegistrationService>());
        Assert.NotNull(sp.GetRequiredService<IAttendanceService>());
        Assert.NotNull(sp.GetRequiredService<IFinalizationService>());
        Assert.NotNull(sp.GetRequiredService<IActivityQueryService>());
        Assert.NotNull(sp.GetRequiredService<IFeedbackService>());
        Assert.NotNull(sp.GetRequiredService<IReportQueryService>());
        Assert.NotNull(sp.GetRequiredService<INotificationInboxService>());

        var notificationService = sp.GetRequiredService<INotificationService>();
        Assert.IsType<NotificationService>(notificationService);

        var db = sp.GetRequiredService<ApplicationDbContext>();
        var entityNames = db.Model.GetEntityTypes().Select(e => e.ClrType.Name).ToHashSet();

        Assert.Contains(nameof(Organization), entityNames);
        Assert.Contains(nameof(User), entityNames);
        Assert.Contains(nameof(RefreshToken), entityNames);
        Assert.Contains(nameof(Activity), entityNames);
        Assert.Contains(nameof(ActivityRegistration), entityNames);
        Assert.Contains(nameof(AttendanceSession), entityNames);
        Assert.Contains(nameof(AttendanceAuditLog), entityNames);
        Assert.Contains(nameof(Notification), entityNames);
        Assert.Contains(nameof(ActivityFeedback), entityNames);
        Assert.Contains(nameof(ParticipationCertificate), entityNames);
        Assert.DoesNotContain("AttendanceRecord", entityNames);

        var activityType = db.Model.FindEntityType(typeof(Activity))!;
        Assert.Null(activityType.FindProperty("ApprovedCount"));
        Assert.NotNull(activityType.FindProperty(nameof(Activity.SearchText)));
        Assert.NotNull(activityType.FindProperty(nameof(Activity.CreatedByUserId)));

        var feedbackType = db.Model.FindEntityType(typeof(ActivityFeedback))!;
        Assert.Contains(feedbackType.GetIndexes(), ix =>
            ix.IsUnique
            && ix.Properties.Select(p => p.Name).SequenceEqual([nameof(ActivityFeedback.ActivityId), nameof(ActivityFeedback.StudentId)]));
    }
}
