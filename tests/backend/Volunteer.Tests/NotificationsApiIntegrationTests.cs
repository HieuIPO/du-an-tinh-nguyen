using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Common;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Application.Feedbacks;
using Volunteer.Application.Notifications;
using Volunteer.Application.Reports;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class NotificationsApiIntegrationTests
{
    [Fact]
    public async Task NotificationsEndpoints_WhenUnauthenticated_Return401()
    {
        await using var factory = new VolunteerWebApplicationFactory(
            seedWithVolunteerSeeder: false,
            useRealNotifications: true);
        using var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/me/notifications")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/v1/me/notifications/unread-count")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PatchAsync($"/api/v1/me/notifications/{Guid.NewGuid()}/read", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/v1/me/notifications/read-all", null)).StatusCode);
    }

    [Fact]
    public async Task WorkflowHooks_ApproveRejectFinalize_PersistRealNotifications_And_InboxAndManualFeedbackWorkEndToEnd()
    {
        await using var factory = new VolunteerWebApplicationFactory(
            seedWithVolunteerSeeder: false,
            useRealNotifications: true);

        using var orgClient = factory.CreateClient();
        using var student1Client = factory.CreateClient();
        using var student2Client = factory.CreateClient();

        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(student1Client, "sinhvien.mau@volunteer.local", "Student@123");

        var register2 = await student2Client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new RegisterStudentRequest("Trần Thông Báo", "SV20269901", "sv.notif2@volunteer.local", "Student@123"));
        Assert.Equal(HttpStatusCode.Created, register2.StatusCode);
        await AuthenticateAsync(student2Client, "sv.notif2@volunteer.local", "Student@123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;

        var reg1Resp = await student1Client.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, reg1Resp.StatusCode);
        var reg1 = await reg1Resp.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.NotNull(reg1);

        var reg2Resp = await student2Client.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, reg2Resp.StatusCode);
        var reg2 = await reg2Resp.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.NotNull(reg2);

        // 1. BTC duyệt đơn SV1 và từ chối đơn SV2 -> phải sinh Notification thật trong DB kèm activityId & NotificationType
        var approveResp = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg1.Id}/status",
            new UpdateRegistrationStatusRequest("approved", "Đủ điều kiện tham gia."));
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

        var rejectResp = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg2.Id}/status",
            new UpdateRegistrationStatusRequest("rejected", "Đã đủ nhân sự hỗ trợ khu vực A."));
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);

        // Kiểm tra hộp thư SV1 qua HTTP
        var unread1Resp = await student1Client.GetAsync("/api/v1/me/notifications/unread-count");
        Assert.Equal(HttpStatusCode.OK, unread1Resp.StatusCode);
        using (var unreadDoc = JsonDocument.Parse(await unread1Resp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, unreadDoc.RootElement.GetProperty("unreadCount").GetInt32());
        }

        var list1 = await student1Client.GetFromJsonAsync<PagedResult<NotificationDto>>("/api/v1/me/notifications");
        Assert.NotNull(list1);
        Assert.Equal(1, list1.TotalCount);
        Assert.Equal(activityId.ToString(), list1.Items[0].ActivityId);
        Assert.Equal("duyet_dang_ky", list1.Items[0].Type);
        Assert.False(list1.Items[0].IsRead);

        // Kiểm tra hộp thư SV2 qua HTTP
        var list2 = await student2Client.GetFromJsonAsync<PagedResult<NotificationDto>>("/api/v1/me/notifications");
        Assert.NotNull(list2);
        Assert.Equal(1, list2.TotalCount);
        Assert.Equal(activityId.ToString(), list2.Items[0].ActivityId);
        Assert.Equal("tu_choi_dang_ky", list2.Items[0].Type);

        // Bảo mật: SV2 không được phép đánh dấu đã đọc thông báo của SV1 -> 403
        var crossUserReadResp = await student2Client.PatchAsync(
            $"/api/v1/me/notifications/{list1.Items[0].Id}/read",
            null);
        Assert.Equal(HttpStatusCode.Forbidden, crossUserReadResp.StatusCode);

        // 2. BTC điểm danh thủ công Có mặt cho SV1 (không quét QR) và chốt giờ hoạt động
        var manualResp = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{reg1.Id}/attendance",
            new ManualAttendanceRequest("present", "Điểm danh bổ sung trực tiếp tại cổng."));
        Assert.Equal(HttpStatusCode.OK, manualResp.StatusCode);

        factory.Clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
        var finalizeResp = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/finalize",
            new FinalizeActivityRequest(null));
        Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);

        // Sau chốt giờ, SV1 có thêm thông báo chot_gio_hoat_dong gắn activityId
        var afterFinalizeList = await student1Client.GetFromJsonAsync<PagedResult<NotificationDto>>(
            "/api/v1/me/notifications?page=1&pageSize=10");
        Assert.NotNull(afterFinalizeList);
        Assert.Equal(2, afterFinalizeList.TotalCount);
        Assert.Contains(afterFinalizeList.Items, n =>
            n.Type == "chot_gio_hoat_dong" && n.ActivityId == activityId.ToString());

        // Đánh dấu 1 thông báo đã đọc -> unreadCount còn 1
        var readOneResp = await student1Client.PatchAsync(
            $"/api/v1/me/notifications/{afterFinalizeList.Items[0].Id}/read",
            null);
        Assert.Equal(HttpStatusCode.NoContent, readOneResp.StatusCode);

        var unreadAfterOne = await student1Client.GetAsync("/api/v1/me/notifications/unread-count");
        using (var unreadDoc = JsonDocument.Parse(await unreadAfterOne.Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, unreadDoc.RootElement.GetProperty("unreadCount").GetInt32());
        }

        // Đánh dấu toàn bộ đã đọc -> unreadCount = 0
        var readAllResp = await student1Client.PostAsync("/api/v1/me/notifications/read-all", null);
        Assert.Equal(HttpStatusCode.OK, readAllResp.StatusCode);
        using (var readAllDoc = JsonDocument.Parse(await readAllResp.Content.ReadAsStringAsync()))
        {
            Assert.Equal(1, readAllDoc.RootElement.GetProperty("markedCount").GetInt32());
        }

        var finalUnread = await student1Client.GetAsync("/api/v1/me/notifications/unread-count");
        using (var unreadDoc = JsonDocument.Parse(await finalUnread.Content.ReadAsStringAsync()))
        {
            Assert.Equal(0, unreadDoc.RootElement.GetProperty("unreadCount").GetInt32());
        }

        // Kiểm tra DB trực tiếp cũng lưu đúng NotificationType và ActivityId
        await using (var scope = factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var savedNotifs = await db.Notifications.AsNoTracking()
                .Where(n => n.ActivityId == activityId)
                .ToListAsync();
            Assert.Equal(3, savedNotifs.Count); // approve SV1 + reject SV2 + finalize SV1
        }

        // 3. SV1 được điểm danh THỦ CÔNG hợp lệ vẫn gửi được phản hồi sau chốt giờ
        var feedbackResp = await student1Client.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/feedbacks",
            new CreateFeedbackRequest(5, "Điểm danh thủ công và chốt giờ rất minh bạch."));
        Assert.Equal(HttpStatusCode.Created, feedbackResp.StatusCode);

        // 4. Báo cáo ghi nhận đúng số liệu với điểm danh thủ công
        var report = await orgClient.GetFromJsonAsync<ActivityReportDto>($"/api/v1/activities/{activityId}/report");
        Assert.NotNull(report);
        Assert.Equal(2, report.RegistrationCount); // SV1 (approved) + SV2 (rejected), không hủy
        Assert.Equal(1, report.ApprovedCount);
        Assert.Equal(1, report.PresentCount);
        Assert.Equal(0, report.AbsentCount);
        Assert.Equal(3.0m, report.TotalHours);
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var loginResp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = await loginResp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        Assert.NotNull(tokens);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
    }
}
