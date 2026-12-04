using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class SqlServerIntegrationTests
{
    [Fact]
    public async Task SqlServer_FullDot1AndDot2Workflow_WorksEndToEndOnMsiInstance()
    {
        var dbName = $"VolunteerDb_Test_{Guid.NewGuid():N}";
        var sqlServer = Environment.GetEnvironmentVariable("VOLUNTEER_TEST_SQL_SERVER");
        if (string.IsNullOrWhiteSpace(sqlServer))
        {
            sqlServer = @"MSI\MSSQLSERVER01";
        }
        var connectionString = $"Server={sqlServer};Database={dbName};Trusted_Connection=True;TrustServerCertificate=True;";

        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
            builder.UseSetting("Jwt:Issuer", "Volunteer.WebAPI");
            builder.UseSetting("Jwt:Audience", "Volunteer.Frontend");
            builder.UseSetting("Jwt:SigningKey", "SqlServer-Test-SigningKey-Must-Be-Longer-Than-32Bytes!");
            builder.UseSetting("Jwt:AccessTokenMinutes", "30");
            builder.UseSetting("Jwt:RefreshTokenDays", "2");
            builder.UseSetting("SeedDevData", "true");
            builder.UseSetting("RateLimiting:AuthPermitPerMinute", "500");
        });

        try
        {
            using var studentClient = factory.CreateClient();
            using var orgClient = factory.CreateClient();

            var health = await studentClient.GetAsync("/health");
            Assert.Equal(HttpStatusCode.OK, health.StatusCode);

            // 1. Đăng ký + Đăng nhập SV mới trên SQL Server thật
            var register = await studentClient.PostAsJsonAsync("/api/v1/auth/register",
                new RegisterStudentRequest("Sinh Viên SQL", "SVSQL001", "sqltest@example.edu.vn", "SqlPass123"));
            Assert.Equal(HttpStatusCode.Created, register.StatusCode);

            var svTokens = await LoginAsync(studentClient, "sqltest@example.edu.vn", "SqlPass123");
            studentClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svTokens.AccessToken);

            var orgTokens = await LoginAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
            orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens.AccessToken);

            // 2. Đăng ký + Duyệt + Mở QR + Quét QR + Đóng QR + Chốt hoạt động trên SQL Server thật (kèm UPDLOCK, ROWLOCK)
            var activityId = DevDataSeeder.SampleOngoingActivityId;

            var regResp = await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
            Assert.Equal(HttpStatusCode.Created, regResp.StatusCode);
            var reg = await regResp.Content.ReadFromJsonAsync<RegistrationResponse>();

            var approveResp = await orgClient.PatchAsJsonAsync(
                $"/api/v1/registrations/{reg!.Id}/status",
                new UpdateRegistrationStatusRequest("approved", null));
            Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

            var qrResp = await orgClient.PostAsJsonAsync(
                $"/api/v1/activities/{activityId}/attendance-sessions",
                new OpenAttendanceSessionRequest(15));
            Assert.Equal(HttpStatusCode.Created, qrResp.StatusCode);
            var qr = await qrResp.Content.ReadFromJsonAsync<AttendanceSessionOpenedResponse>();

            var checkInResp = await studentClient.PostAsJsonAsync(
                "/api/v1/attendance/check-in",
                new QrCheckInRequest(activityId.ToString(), qr!.QrToken));
            Assert.Equal(HttpStatusCode.OK, checkInResp.StatusCode);

            var closeResp = await orgClient.PostAsync($"/api/v1/attendance-sessions/{qr.SessionId}/close", null);
            Assert.Equal(HttpStatusCode.OK, closeResp.StatusCode);

            var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
            Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);
            var finalized = await finalizeResp.Content.ReadFromJsonAsync<FinalizeActivityResponse>();
            Assert.Equal("completed", finalized!.Status);
            Assert.Equal(3m, finalized.TotalRecordedHours);

            var history = await studentClient.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
            Assert.Equal(3m, history!.TotalConfirmedHours);

            var notifResp = await studentClient.GetAsync("/api/v1/me/notifications");
            Assert.Equal(HttpStatusCode.OK, notifResp.StatusCode);

            var reportResp = await orgClient.GetAsync($"/api/v1/activities/{activityId}/report");
            Assert.Equal(HttpStatusCode.OK, reportResp.StatusCode);

            var exportResp = await orgClient.GetAsync($"/api/v1/activities/{activityId}/export");
            Assert.Equal(HttpStatusCode.OK, exportResp.StatusCode);
            Assert.Equal("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", exportResp.Content.Headers.ContentType?.MediaType);
        }
        finally
        {
            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.Database.EnsureDeletedAsync();
        }
    }

    private static async Task<AuthTokensResponse> LoginAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        Assert.NotNull(tokens);
        return tokens;
    }
}
