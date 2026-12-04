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
