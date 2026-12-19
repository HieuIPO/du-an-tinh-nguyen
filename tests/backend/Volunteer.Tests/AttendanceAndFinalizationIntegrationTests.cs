using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class AttendanceAndFinalizationIntegrationTests
{
    [Fact]
    public async Task QrSession_AutoClosesPrevious_ValidCheckIn_IdempotentRepeat_ExpiredAndWrongActivity()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        using var studentClient = factory.CreateClient();
        using var unapprovedStudentClient = factory.CreateClient();

        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");

        await factory.SeedStudentAsync("SV Chưa Duyệt", "SVUNAPP01", "unapproved@example.edu.vn", "Password123");
        await AuthenticateAsync(unapprovedStudentClient, "SVUNAPP01", "Password123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;

        // Đăng ký và duyệt sinh viên 1; sinh viên 2 chưa được duyệt.
        var reg1Resp = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg1 = await reg1Resp.Content.ReadFromJsonAsync<RegistrationResponse>();
        await orgClient.PatchAsJsonAsync($"/api/v1/registrations/{reg1!.Id}/status", new UpdateRegistrationStatusRequest("approved", null));
        await unapprovedStudentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);

        // Mở phiên QR 1 -> Mở phiên QR 2 (tự đóng phiên 1).
        var session1Resp = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/attendance-sessions",
            new OpenAttendanceSessionRequest(15));
        Assert.Equal(HttpStatusCode.Created, session1Resp.StatusCode);
        var session1 = await session1Resp.Content.ReadFromJsonAsync<AttendanceSessionOpenedResponse>();
        Assert.Matches(@"^\d{6}$", session1!.QrToken);

        var session2Resp = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/attendance-sessions",
            new OpenAttendanceSessionRequest(10));
        Assert.Equal(HttpStatusCode.Created, session2Resp.StatusCode);
        var session2 = await session2Resp.Content.ReadFromJsonAsync<AttendanceSessionOpenedResponse>();
        Assert.Matches(@"^\d{6}$", session2!.QrToken);

        // Quét token của phiên 1 đã tự đóng -> 409 Conflict
        var closedCheckIn = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), session1!.QrToken));
        Assert.Equal(HttpStatusCode.Conflict, closedCheckIn.StatusCode);

        // Quét đúng token nhưng sai activityId -> 400 Bad Request
        var wrongActivityCheckIn = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(DevDataSeeder.SampleOpenActivityId.ToString(), session2!.QrToken));
        Assert.Equal(HttpStatusCode.BadRequest, wrongActivityCheckIn.StatusCode);

        // SV chưa được duyệt quét QR hợp lệ -> 403 Forbidden
        var unapprovedCheckIn = await unapprovedStudentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), session2.QrToken));
        Assert.Equal(HttpStatusCode.Forbidden, unapprovedCheckIn.StatusCode);

        // SV đã duyệt quét hợp lệ -> 200 OK
        var validCheckIn = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), session2.QrToken));
        Assert.Equal(HttpStatusCode.OK, validCheckIn.StatusCode);
        var checkInData = await validCheckIn.Content.ReadFromJsonAsync<QrCheckInResponse>();
        Assert.False(checkInData!.AlreadyCheckedIn);
        Assert.Equal("present", checkInData.AttendanceStatus);

        // Quét lặp lần 2 -> 200 OK (idempotent) và giữ nguyên thời điểm đầu
        factory.Clock.Advance(TimeSpan.FromMinutes(2));
        var repeatCheckIn = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), session2.QrToken));
        Assert.Equal(HttpStatusCode.OK, repeatCheckIn.StatusCode);
        var repeatData = await repeatCheckIn.Content.ReadFromJsonAsync<QrCheckInResponse>();
        Assert.True(repeatData!.AlreadyCheckedIn);
        Assert.Equal(checkInData.CheckedInAt, repeatData.CheckedInAt);

        // Tua quá hạn phiên QR (10 phút) -> 409 Conflict
        factory.Clock.Advance(TimeSpan.FromMinutes(9));
        var expiredCheckIn = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), session2.QrToken));
        Assert.Equal(HttpStatusCode.Conflict, expiredCheckIn.StatusCode);
    }

    [Fact]
    public async Task ManualAttendance_AndFinalizeWorkflow_EnforcesAllPreconditions_AndBlocksRepeat()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        using var student1Client = factory.CreateClient();
        using var student2Client = factory.CreateClient();

        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(student1Client, "sinhvien.mau@volunteer.local", "Student@123");

        await factory.SeedStudentAsync("SV Thứ Hai", "SVSECOND02", "second@example.edu.vn", "Password123");
        await AuthenticateAsync(student2Client, "SVSECOND02", "Password123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;

        // Đăng ký 2 sinh viên; duyệt cả 2.
        var reg1 = await (await student1Client.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();
        var reg2 = await (await student2Client.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();

        await orgClient.PatchAsJsonAsync($"/api/v1/registrations/{reg1!.Id}/status", new UpdateRegistrationStatusRequest("approved", null));

        // 1. Không cho finalize khi còn đơn pending (reg2 chưa duyệt) -> 409
        var finalizeWithPending = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.Conflict, finalizeWithPending.StatusCode);

        await orgClient.PatchAsJsonAsync($"/api/v1/registrations/{reg2!.Id}/status", new UpdateRegistrationStatusRequest("approved", null));

        // 2. Mở phiên QR -> Không cho finalize khi phiên QR đang mở -> 409
        var opened = await (await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/attendance-sessions",
            new OpenAttendanceSessionRequest(15))).Content.ReadFromJsonAsync<AttendanceSessionOpenedResponse>();

        var finalizeWhileSessionOpen = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.Conflict, finalizeWhileSessionOpen.StatusCode);

        // Đóng phiên QR thủ công
        var closeResp = await orgClient.PostAsync($"/api/v1/attendance-sessions/{opened!.SessionId}/close", null);
        Assert.Equal(HttpStatusCode.OK, closeResp.StatusCode);

        // 3. Điểm danh thủ công thiếu lý do -> 400; có lý do -> 200 và lưu lịch sử sửa
        var manualNoReason = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{reg1.Id}/attendance",
            new ManualAttendanceRequest("present", "  "));
        Assert.Equal(HttpStatusCode.BadRequest, manualNoReason.StatusCode);

        var manualOk = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{reg1.Id}/attendance",
            new ManualAttendanceRequest("present", "Sinh viên quên điện thoại, BTC xác nhận có mặt."));
        Assert.Equal(HttpStatusCode.OK, manualOk.StatusCode);

        var auditLogs = await orgClient.GetFromJsonAsync<IReadOnlyList<AttendanceAuditLogResponse>>(
            $"/api/v1/registrations/{reg1.Id}/attendance-history");
        Assert.NotNull(auditLogs);
        Assert.Single(auditLogs);
        Assert.Equal("unmarked", auditLogs[0].PreviousStatus);
        Assert.Equal("present", auditLogs[0].NewStatus);

        // 4. Chốt hoạt động thành công: SV1 Có mặt (3 giờ), SV2 chưa điểm danh -> Vắng (0 giờ)
        factory.Notifications.SentNotifications.Clear();
        var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);
        var finalized = await finalizeResp.Content.ReadFromJsonAsync<FinalizeActivityResponse>();
        Assert.NotNull(finalized);
        Assert.Equal("completed", finalized.Status);
        Assert.Equal(2, finalized.TotalApproved);
        Assert.Equal(1, finalized.PresentCount);
        Assert.Equal(1, finalized.AbsentCount);
        Assert.Equal(3m, finalized.TotalRecordedHours);
        Assert.Equal(2, factory.Notifications.SentNotifications.Count);

        // 5. Không cho sửa điểm danh sau khi đã chốt -> 409; không cho chốt lặp -> 409
        var manualAfterFinalize = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{reg2.Id}/attendance",
            new ManualAttendanceRequest("present", "Sửa sau khi chốt"));
        Assert.Equal(HttpStatusCode.Conflict, manualAfterFinalize.StatusCode);

        var repeatFinalize = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.Conflict, repeatFinalize.StatusCode);

        // 6. Kiểm tra lịch sử & số giờ của Sinh viên 1 và Sinh viên 2
        var history1 = await student1Client.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        Assert.Equal(3m, history1!.TotalConfirmedHours);
        Assert.Single(history1.Items);
        Assert.Equal("present", history1.Items[0].AttendanceStatus);

        var history2 = await student2Client.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        Assert.Equal(0m, history2!.TotalConfirmedHours);
        Assert.Single(history2.Items);
        Assert.Equal("absent", history2.Items[0].AttendanceStatus);
    }

    [Fact]
    public async Task Finalize_BeforeActivityStarts_Returns409Conflict()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        // SampleOpenActivityId bắt đầu sau 5 ngày -> chưa diễn ra -> không được chốt.
        var resp = await orgClient.PostAsync($"/api/v1/activities/{DevDataSeeder.SampleOpenActivityId}/finalize", null);
        Assert.Equal(HttpStatusCode.Conflict, resp.StatusCode);
    }

    [Fact]
    public async Task Finalize_BeforeScheduledStart_AfterOpeningAndClosingQr_Succeeds()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        using var studentClient = factory.CreateClient();

        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");

        var activityId = DevDataSeeder.SampleOpenActivityId;
        var regResp = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        var reg = await regResp.Content.ReadFromJsonAsync<RegistrationResponse>();
        await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));

        var sessionResp = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/attendance-sessions",
            new OpenAttendanceSessionRequest(15));
        Assert.Equal(HttpStatusCode.Created, sessionResp.StatusCode);
        var opened = await sessionResp.Content.ReadFromJsonAsync<AttendanceSessionOpenedResponse>();
        Assert.Matches(@"^\d{6}$", opened!.QrToken);

        var checkInResp = await studentClient.PostAsJsonAsync(
            "/api/v1/attendance/check-in",
            new QrCheckInRequest(activityId.ToString(), opened.QrToken));
        Assert.Equal(HttpStatusCode.OK, checkInResp.StatusCode);

        // Phiên QR vẫn đang mở -> vẫn chặn chốt kết quả.
        var finalizeWhileOpen = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.Conflict, finalizeWhileOpen.StatusCode);

        // Đóng phiên QR -> chốt kết quả thành công dù chưa tới ngày bắt đầu dự kiến.
        var closeResp = await orgClient.PostAsync($"/api/v1/attendance-sessions/{opened.SessionId}/close", null);
        Assert.Equal(HttpStatusCode.OK, closeResp.StatusCode);

        var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);
        var finalized = await finalizeResp.Content.ReadFromJsonAsync<FinalizeActivityResponse>();
        Assert.NotNull(finalized);
        Assert.Equal("completed", finalized.Status);
        Assert.Equal(1, finalized.PresentCount);
        Assert.True(finalized.TotalRecordedHours > 0m);
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
    }
}
