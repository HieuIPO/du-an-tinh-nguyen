using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class ProductionFailClosedAndEdgeCaseTests
{
    [Fact]
    public void ProductionStartup_MissingJwtSigningKey_FailsClosedOnStart()
    {
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=MSI\\MSSQLSERVER01;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:SigningKey", "");
        });

        Assert.Throws<OptionsValidationException>(() => factory.CreateClient());
    }

    [Fact]
    public async Task ProductionMode_DoesNotExposeOpenApi_AndDoesNotSeedDevAccounts()
    {
        var dbName = $"ProdTest_{Guid.NewGuid():N}";
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=MSI\\MSSQLSERVER01;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:Issuer", "Volunteer.WebAPI");
            builder.UseSetting("Jwt:Audience", "Volunteer.Frontend");
            builder.UseSetting("Jwt:SigningKey", "Production-Test-SigningKey-Must-Be-Longer-Than-32Bytes!");
            builder.UseSetting("Jwt:AccessTokenMinutes", "30");
            builder.UseSetting("Jwt:RefreshTokenDays", "2");
            builder.UseSetting("SeedDevData", "true"); // Ngay cả khi cấu hình true, Production vẫn không seed tự động

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(o => o.UseInMemoryDatabase(dbName));
            });
        });

        using var client = factory.CreateClient();

        var openapi = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.NotFound, openapi.StatusCode);

        var devLogin = await client.PostAsJsonAsync("/api/v1/auth/login",
            new LoginRequest("sinhvien.mau@volunteer.local", "Student@123"));
        Assert.Equal(HttpStatusCode.Unauthorized, devLogin.StatusCode);
    }

    [Fact]
    public async Task SameStudentDoubleClickRegistration_OnlyOneSucceeds()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");

        var activityId = DevDataSeeder.SampleOpenActivityId;
        var responses = await Task.WhenAll(
            studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null),
            studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null));

        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Single(responses, r => r.StatusCode == HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Finalize_WithCustomStudentHours_AppliesOverrideForPresent_AndRejectsInvalidTarget()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        using var studentClient = factory.CreateClient();

        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;

        var reg = await (await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();
        await orgClient.PatchAsJsonAsync($"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));

        // Sinh viên chưa điểm danh (unmarked) -> truyền custom hours phải bị từ chối (400)
        var invalidOverride = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/finalize",
            new FinalizeActivityRequest([new StudentHoursOverrideRequest(reg.Id, 2.5m)]));
        Assert.Equal(HttpStatusCode.BadRequest, invalidOverride.StatusCode);

        // Điểm danh Có mặt, sau đó chốt với số giờ điều chỉnh riêng (4.5 giờ thay vì 3 giờ mặc định)
        await orgClient.PutAsJsonAsync($"/api/v1/registrations/{reg.Id}/attendance",
            new ManualAttendanceRequest("present", "Hỗ trợ thêm khâu thu dọn cuối buổi."));

        // Truyền trùng registrationId -> 400
        var duplicateOverride = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/finalize",
            new FinalizeActivityRequest([
                new StudentHoursOverrideRequest(reg.Id, 4.5m),
                new StudentHoursOverrideRequest(reg.Id, 5.0m)
            ]));
        Assert.Equal(HttpStatusCode.BadRequest, duplicateOverride.StatusCode);

        var finalizeOk = await orgClient.PostAsJsonAsync(
            $"/api/v1/activities/{activityId}/finalize",
            new FinalizeActivityRequest([new StudentHoursOverrideRequest(reg.Id, 4.5m)]));
        Assert.Equal(HttpStatusCode.OK, finalizeOk.StatusCode);

        var result = await finalizeOk.Content.ReadFromJsonAsync<FinalizeActivityResponse>();
        Assert.Equal(4.5m, result!.TotalRecordedHours);

        var history = await studentClient.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        Assert.Equal(4.5m, history!.TotalConfirmedHours);
        Assert.Equal(1, history.CompletedActivitiesCount);
        var historyItem = Assert.Single(history.Items);
        Assert.Equal(3.0m, historyItem.ExpectedHours);
        Assert.Equal(4.5m, historyItem.RecordedHours);
    }

    [Fact]
    public async Task AbsentFinalizedRegistration_IsExcludedFromCompletedActivitiesCount_ButRetainsExpectedHours()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();
        using var absentStudentClient = factory.CreateClient();

        await factory.SeedStudentAsync("SV Vắng Mặt", "SVABSENT01", "absent@student.uni.edu.vn", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await AuthenticateAsync(absentStudentClient, "absent@student.uni.edu.vn", "Student@123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;
        var reg = await (await absentStudentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();
        await orgClient.PatchAsJsonAsync($"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        await orgClient.PutAsJsonAsync($"/api/v1/registrations/{reg.Id}/attendance",
            new ManualAttendanceRequest("absent", "Vắng mặt không phép."));

        var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);

        var history = await absentStudentClient.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        Assert.NotNull(history);
        Assert.Equal(0m, history!.TotalConfirmedHours);
        Assert.Equal(0, history.CompletedActivitiesCount);
        var item = Assert.Single(history.Items);
        Assert.Equal("absent", item.AttendanceStatus);
        Assert.Equal(3.0m, item.ExpectedHours);
        Assert.Equal(0m, item.RecordedHours);
    }

    [Fact]
    public async Task ForgotAndResetPassword_WhenSmtpUnconfiguredOrFails_DoNotOverwriteExistingPasswordOrLockOutAccount()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        var student = await factory.SeedStudentAsync("SV An Toàn", "SVSAFE001", "safe@student.uni.edu.vn", "SafePass@123");

        using var anonClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        // 1. Khi SMTP chưa được cấu hình (như Production chưa bật SMTP): trả 422 và giữ nguyên mật khẩu cũ
        factory.Emails.IsConfigured = false;

        var forgotOrgUnconfigured = await anonClient.PostAsJsonAsync(
            "/api/v1/auth/forgot-password",
            new ForgotPasswordRequest("btc.doitinhnguyen@volunteer.local"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, forgotOrgUnconfigured.StatusCode);

        var resetStudentUnconfigured = await orgClient.PostAsync($"/api/v1/students/{student.Id}/reset-password", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, resetStudentUnconfigured.StatusCode);

        // Cả BTC lẫn SV vẫn đăng nhập bình thường bằng mật khẩu cũ, không bị khóa tài khoản
        var orgStillLogsIn = await anonClient.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("btc.doitinhnguyen@volunteer.local", "Organizer@123"));
        Assert.Equal(HttpStatusCode.OK, orgStillLogsIn.StatusCode);

        var svStillLogsIn = await anonClient.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("SVSAFE001", "SafePass@123"));
        Assert.Equal(HttpStatusCode.OK, svStillLogsIn.StatusCode);

        // 2. Khi SMTP đã cấu hình nhưng gửi lỗi mạng/timeout: không ghi đè mật khẩu cũ trong DB
        factory.Emails.IsConfigured = true;
        factory.Emails.ShouldFailForEmail = _ => true;

        var forgotFailedSend = await anonClient.PostAsJsonAsync(
            "/api/v1/auth/forgot-password",
            new ForgotPasswordRequest("SVSAFE001"));
        Assert.Equal(HttpStatusCode.UnprocessableEntity, forgotFailedSend.StatusCode);

        var svStillLogsInAfterSmtpError = await anonClient.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("SVSAFE001", "SafePass@123"));
        Assert.Equal(HttpStatusCode.OK, svStillLogsInAfterSmtpError.StatusCode);
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
    }
}
