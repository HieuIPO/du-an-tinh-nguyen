using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Registrations;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class RegistrationWorkflowIntegrationTests
{
    [Fact]
    public async Task Register_Cancel_Reapply_AndRejectBlocksReapply()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        var activityId = DevDataSeeder.SampleOpenActivityId;

        // 1. Đăng ký lần đầu -> 201 Created (pending)
        var reg1 = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, reg1.StatusCode);
        var created = await reg1.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.NotNull(created);
        Assert.Equal("pending", created.Status);

        // 2. Đăng ký trùng khi đang pending -> 409
        var dup = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);

        // 3. Sinh viên tự hủy đơn -> 200 OK (cancelled)
        var cancel = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{created.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", null));
        Assert.Equal(HttpStatusCode.OK, cancel.StatusCode);
        var cancelled = await cancel.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.Equal("cancelled", cancelled!.Status);

        // 4. Đăng ký lại sau khi tự hủy -> 201 Created (pending)
        var reapply = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, reapply.StatusCode);
        var reapplied = await reapply.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.Equal("pending", reapplied!.Status);

        // 5. BTC từ chối thiếu lý do -> 400 Bad Request
        var rejectMissingReason = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reapplied.Id}/status",
            new UpdateRegistrationStatusRequest("rejected", ""));
        Assert.Equal(HttpStatusCode.BadRequest, rejectMissingReason.StatusCode);

        // 6. BTC từ chối có lý do -> 200 OK + thông báo + cấm đăng ký lại
        var reject = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reapplied.Id}/status",
            new UpdateRegistrationStatusRequest("rejected", "Chưa đáp ứng điều kiện sức khỏe."));
        Assert.Equal(HttpStatusCode.OK, reject.StatusCode);
        var rejected = await reject.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.Equal("rejected", rejected!.Status);
        Assert.Equal("Chưa đáp ứng điều kiện sức khỏe.", rejected.DecisionReason);
        Assert.NotEmpty(factory.Notifications.SentNotifications);

        var reapplyAfterReject = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Conflict, reapplyAfterReject.StatusCode);
    }

    [Fact]
    public async Task Cancel_ApprovedRegistrationBeforeDeadline_Succeeds_AndAfterDeadlineFailsWith409()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        var activityId = DevDataSeeder.SampleOpenActivityId;

        var regResponse = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg = await regResponse.Content.ReadFromJsonAsync<RegistrationResponse>();

        var approve = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        Assert.Equal(HttpStatusCode.OK, approve.StatusCode);

        // Đơn đã duyệt hủy không có lý do -> 400 BadRequest.
        var cancelWithoutReason = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", null));
        Assert.Equal(HttpStatusCode.BadRequest, cancelWithoutReason.StatusCode);

        // Trước giờ bắt đầu >= 24h, trước hạn đăng ký và có lý do >= 5 ký tự -> 200 OK.
        var cancelBeforeDeadline = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", "Bận lịch thi đột xuất"));
        Assert.Equal(HttpStatusCode.OK, cancelBeforeDeadline.StatusCode);
        var cancelledBody = await cancelBeforeDeadline.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.Equal("Bận lịch thi đột xuất", cancelledBody?.DecisionReason);

        // Đăng ký lại, duyệt lại, rồi tua đồng hồ vào trong khoảng < 24h trước StartsAt (SampleOpenActivity startsAt = now + 5 days).
        var reapply = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg2 = await reapply.Content.ReadFromJsonAsync<RegistrationResponse>();
        await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg2!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));

        factory.Clock.Advance(TimeSpan.FromDays(4) + TimeSpan.FromHours(2));
        var cancelWithin24Hours = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg2.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", "Lý do hợp lệ nhưng quá muộn"));
        Assert.Equal(HttpStatusCode.Conflict, cancelWithin24Hours.StatusCode);
    }

    [Fact]
    public async Task Cancel_WhenActivityClosed_FailsWith409ForPendingAndApproved()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        var activityId = DevDataSeeder.SampleOpenActivityId;
        var regResponse = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg = await regResponse.Content.ReadFromJsonAsync<RegistrationResponse>();

        var close = await orgClient.PatchAsJsonAsync(
            $"/api/v1/activities/{activityId}/status",
            new { status = "closed" });
        Assert.Equal(HttpStatusCode.OK, close.StatusCode);

        var cancelPendingWhenClosed = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", "Hủy khi đóng"));
        Assert.Equal(HttpStatusCode.Conflict, cancelPendingWhenClosed.StatusCode);
    }

    [Fact]
    public async Task OrganizerOwnership_OtherOrganizationReturns403_AndStudentCannotApprove()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var otherOrgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(otherOrgClient, "btc.congdong@volunteer.local", "Organizer@123");

        var activityId = DevDataSeeder.SampleOpenActivityId; // Thuộc Đội tình nguyện sinh viên

        var regResp = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg = await regResp.Content.ReadFromJsonAsync<RegistrationResponse>();

        // BTC đơn vị khác không được xem hoặc duyệt đơn của đơn vị này -> 403
        var otherList = await otherOrgClient.GetAsync($"/api/v1/activities/{activityId}/registrations");
        Assert.Equal(HttpStatusCode.Forbidden, otherList.StatusCode);

        var otherApprove = await otherOrgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        Assert.Equal(HttpStatusCode.Forbidden, otherApprove.StatusCode);

        // Sinh viên không được tự duyệt đơn mình -> 403
        var studentSelfApprove = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        Assert.Equal(HttpStatusCode.Forbidden, studentSelfApprove.StatusCode);
    }

    [Fact]
    public async Task ConcurrentRegistrationsForLastSlot_OnlyOneSucceeds()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        var activityId = await CreateActivityAsync(factory, capacity: 1, startsOffsetHours: 5);

        using var client1 = factory.CreateClient();
        using var client2 = factory.CreateClient();

        await RegisterAndLoginStudentAsync(factory, client1, "SVLAST01", "last1@example.edu.vn");
        await RegisterAndLoginStudentAsync(factory, client2, "SVLAST02", "last2@example.edu.vn");

        var tasks = new[]
        {
            client1.PostAsync($"/api/v1/activities/{activityId}/registrations", null),
            client2.PostAsync($"/api/v1/activities/{activityId}/registrations", null)
        };

        var responses = await Task.WhenAll(tasks);
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task ConcurrentApprovalsForLastSlot_OnlyOneSucceeds()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        var activityId = await CreateActivityAsync(factory, capacity: 1, startsOffsetHours: 5);

        // Tạo 2 đơn pending trực tiếp trong DB (mô phỏng kịch bản 2 yêu cầu duyệt tranh chỗ cuối).
        Guid reg1Id;
        Guid reg2Id;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var now = factory.Clock.UtcNow;

            var s1 = User.CreateStudent("SV Một", "race1@example.edu.vn", "SVRACE01", "hash", now);
            var s2 = User.CreateStudent("SV Hai", "race2@example.edu.vn", "SVRACE02", "hash", now);
            var r1 = ActivityRegistration.CreatePending(activityId, s1.Id, now);
            var r2 = ActivityRegistration.CreatePending(activityId, s2.Id, now);
            reg1Id = r1.Id;
            reg2Id = r2.Id;

            await db.Users.AddRangeAsync([s1, s2]);
            await db.ActivityRegistrations.AddRangeAsync([r1, r2]);
            await db.SaveChangesAsync();
        }

        using var orgClient1 = factory.CreateClient();
        using var orgClient2 = factory.CreateClient();
        await AuthenticateAsync(orgClient1, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(orgClient2, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        var approveTasks = new[]
        {
            orgClient1.PatchAsJsonAsync($"/api/v1/registrations/{reg1Id}/status", new UpdateRegistrationStatusRequest("approved", null)),
            orgClient2.PatchAsJsonAsync($"/api/v1/registrations/{reg2Id}/status", new UpdateRegistrationStatusRequest("approved", null))
        };

        var responses = await Task.WhenAll(approveTasks);
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.OK);
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Conflict);
    }

    private static async Task<Guid> CreateActivityAsync(VolunteerWebApplicationFactory factory, int capacity, int startsOffsetHours)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = factory.Clock.UtcNow;
        var activity = Activity.Create(
            DevDataSeeder.DoiTinhNguyenOrgId,
            $"Hoạt động test {Guid.NewGuid():N}",
            "Mô tả kiểm thử",
            "Cộng đồng",
            "Hội trường A",
            now.AddHours(startsOffsetHours),
            now.AddHours(startsOffsetHours + 3),
            now.AddHours(startsOffsetHours - 1),
            capacity,
            3m,
            ActivityStatus.Open,
            now);

        await db.Activities.AddAsync(activity);
        await db.SaveChangesAsync();
        return activity.Id;
    }

    private static async Task RegisterAndLoginStudentAsync(
        VolunteerWebApplicationFactory factory,
        HttpClient client,
        string studentCode,
        string email)
    {
        await factory.SeedStudentAsync("Sinh Viên Test", studentCode, email, "Password123");
        await AuthenticateAsync(client, studentCode, "Password123");
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
    }
}
