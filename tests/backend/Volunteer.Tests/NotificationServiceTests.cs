using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Common;
using Volunteer.Application.Notifications;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;
using Volunteer.Infrastructure.Services;

namespace Volunteer.Tests;

public sealed class NotificationServiceTests
{
    private static ApplicationDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase($"NotificationTest_{Guid.NewGuid():N}")
            .Options;

        return new ApplicationDbContext(options);
    }

    [Fact]
    public async Task NotifyRegistrationReviewed_PersistsUnread_And_EnforcesOwnershipWhenMarkingRead()
    {
        await using var db = CreateDbContext();
        await VolunteerDbSeeder.SeedAsync(db);

        var service = new NotificationService(db, new SystemDateTimeProvider());

        var created = await service.NotifyRegistrationReviewedAsync(
            studentId: VolunteerDbSeeder.StudentAnId,
            activityId: VolunteerDbSeeder.ActivityGreenSundayId,
            activityTitle: "Chủ nhật xanh — Cùng làm đẹp khuôn viên",
            isApproved: true,
            reviewNote: "Tập trung lúc 06:45 tại cổng chính.");

        Assert.False(created.IsRead);
        Assert.Null(created.ReadAt);
        Assert.Equal("duyet_dang_ky", created.Type);
        Assert.Contains("Chủ nhật xanh", created.Message);
        Assert.Equal(1, await service.GetUnreadCountAsync(VolunteerDbSeeder.StudentAnId));

        // Sinh viên khác không được đánh dấu đã đọc thông báo của An
        await Assert.ThrowsAsync<ForbiddenAppException>(() =>
            service.MarkAsReadAsync(Guid.Parse(created.Id), VolunteerDbSeeder.StudentBinhId));

        // Chính chủ đánh dấu đã đọc thành công
        await service.MarkAsReadAsync(Guid.Parse(created.Id), VolunteerDbSeeder.StudentAnId);
        Assert.Equal(0, await service.GetUnreadCountAsync(VolunteerDbSeeder.StudentAnId));

        var list = await service.GetUserNotificationsAsync(VolunteerDbSeeder.StudentAnId, page: 1, pageSize: 10, isRead: true);
        Assert.Equal(1, list.TotalCount);
        Assert.True(list.Items[0].IsRead);
        Assert.NotNull(list.Items[0].ReadAt);
    }

    [Fact]
    public async Task NotifyActivityFinalized_CreatesNotificationsForAllDistinctStudents()
    {
        await using var db = CreateDbContext();
        await VolunteerDbSeeder.SeedAsync(db);

        var service = new NotificationService(db, new SystemDateTimeProvider());

        var count = await service.NotifyActivityFinalizedAsync(
            activityId: VolunteerDbSeeder.ActivityGreenSundayId,
            activityTitle: "Chủ nhật xanh — Cùng làm đẹp khuôn viên",
            studentResults:
            [
                new FinalizedStudentHoursInput(VolunteerDbSeeder.StudentAnId, 4.0m, true),
                new FinalizedStudentHoursInput(VolunteerDbSeeder.StudentBinhId, 0m, false),
                new FinalizedStudentHoursInput(VolunteerDbSeeder.StudentAnId, 4.0m, true)
            ]);

        Assert.Equal(2, count);
        Assert.Equal(1, await service.GetUnreadCountAsync(VolunteerDbSeeder.StudentAnId));
        Assert.Equal(1, await service.GetUnreadCountAsync(VolunteerDbSeeder.StudentBinhId));
    }
}
