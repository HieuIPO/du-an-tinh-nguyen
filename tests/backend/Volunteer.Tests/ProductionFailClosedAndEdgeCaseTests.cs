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

        factory.Clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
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
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
    }
}
