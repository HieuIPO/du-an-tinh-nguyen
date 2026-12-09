using System.Data;
using System.Data.Common;
using System.Diagnostics.CodeAnalysis;
using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Xml.Linq;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Repositories;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

public sealed class ReviewRegressionTests
{
    private sealed class HookableTransactionRunner(
        IActivityTransactionRunner inner,
        Action<Guid> beforeExecute) : IActivityTransactionRunner
    {
        public List<Guid> LockedActivityIds { get; } = [];

        public Task<Result<T>> ExecuteWithActivityLockAsync<T>(
            Guid activityId,
            Func<CancellationToken, Task<Result<T>>> action,
            CancellationToken cancellationToken = default)
        {
            LockedActivityIds.Add(activityId);
            beforeExecute(activityId);
            return inner.ExecuteWithActivityLockAsync(activityId, action, cancellationToken);
        }
    }

    private sealed class ThrowingNotificationService : INotificationService
    {
        public Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated notification persistence failure.");

        public Task SendAsync(
            Guid recipientUserId,
            Guid? activityId,
            NotificationType type,
            string title,
            string message,
            CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated notification persistence failure.");
    }

    [Fact]
    public async Task ActivityManagement_CreateAndUpdate_EnforceSqlTitleAndExpectedHoursBounds()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var dtnToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);

        var startsAt = new DateTimeOffset(2027, 4, 1, 8, 0, 0, TimeSpan.FromHours(7));
        object BuildPayload(string title, decimal hours) => new
        {
            title,
            description = "Kiểm thử giới hạn trường SQL.",
            category = "Cộng đồng",
            location = "Hội trường A",
            startsAt,
            endsAt = startsAt.AddHours(4),
            registrationDeadline = startsAt.AddDays(-1),
            capacity = 20,
            expectedHours = hours,
            status = "open"
        };

        var titleTooLongCreate = await client.PostAsJsonAsync(
            "/api/v1/activities",
            BuildPayload(new string('A', 201), 4m));
        Assert.Equal(HttpStatusCode.BadRequest, titleTooLongCreate.StatusCode);

        var hoursOverflowCreate = await client.PostAsJsonAsync(
            "/api/v1/activities",
            BuildPayload("Hoạt động kiểm thử giới hạn giờ", 1000m));
        Assert.Equal(HttpStatusCode.BadRequest, hoursOverflowCreate.StatusCode);

        var maxValidCreate = await client.PostAsJsonAsync(
            "/api/v1/activities",
            BuildPayload(new string('B', 200), 999.99m));
        Assert.Equal(HttpStatusCode.Created, maxValidCreate.StatusCode);
        var created = await maxValidCreate.Content.ReadFromJsonAsync<ActivityDetailDto>();
        Assert.NotNull(created);

        var titleTooLongUpdate = await client.PutAsJsonAsync(
            $"/api/v1/activities/{created.Id}",
            BuildPayload(new string('C', 201), 4m));
        Assert.Equal(HttpStatusCode.BadRequest, titleTooLongUpdate.StatusCode);

        var hoursOverflowUpdate = await client.PutAsJsonAsync(
            $"/api/v1/activities/{created.Id}",
            BuildPayload("Tiêu đề hợp lệ", 1000m));
        Assert.Equal(HttpStatusCode.BadRequest, hoursOverflowUpdate.StatusCode);
    }

    [Fact]
    public async Task Registration_ApproveWithReasonOver500Chars_Returns400()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        var regResp = await studentClient.PostAsync(
            $"/api/v1/activities/{DevDataSeeder.SampleOpenActivityId}/registrations",
            null);
        var reg = await regResp.Content.ReadFromJsonAsync<RegistrationResponse>();

        var approveTooLong = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", new string('x', 501)));
        Assert.Equal(HttpStatusCode.BadRequest, approveTooLong.StatusCode);
    }

    [Fact]
    public async Task Registration_CancelAfterCheckInOrManualPresent_Returns409Conflict()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var studentClient = factory.CreateClient();
        using var orgClient = factory.CreateClient();

        await AuthenticateAsync(studentClient, "sinhvien.mau@volunteer.local", "Student@123");
        await AuthenticateAsync(orgClient, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        // Dùng hoạt động đang mở đăng ký (chưa quá hạn RegistrationDeadline)
        var activityId = DevDataSeeder.SampleOpenActivityId;
        var reg = await (await studentClient.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();

        var approveResp = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);

        // Điểm danh thủ công hoặc quét QR -> Có mặt trước hạn đăng ký
        var manualResp = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{reg.Id}/attendance",
            new ManualAttendanceRequest("present", "Đã điểm danh sớm tại bàn đón tiếp."));
        Assert.Equal(HttpStatusCode.OK, manualResp.StatusCode);

        // Sinh viên không được hủy đơn sau khi đã điểm danh có mặt -> 409 Conflict
        var cancelResp = await studentClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{reg.Id}/status",
            new UpdateRegistrationStatusRequest("cancelled", null));
        Assert.Equal(HttpStatusCode.Conflict, cancelResp.StatusCode);
    }

    [Fact]
    public async Task ExportXlsx_NeutralizesLeadingNewlineAndWhitespaceFormulas()
    {
        // 1. Kiểm tra trực tiếp hàm SanitizeSpreadsheetText với ký tự đầu dòng/khoảng trắng chưa bị Trim
        Assert.Equal("'\n=SUM(A1:A2)", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText("\n=SUM(A1:A2)"));
        Assert.Equal("' =cmd|'/C calc'!A0", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText(" =cmd|'/C calc'!A0"));
        Assert.Equal("'  \t+1+1", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText("  \t+1+1"));
        Assert.Equal("'\r\n@HYPERLINK(\"http://evil.example\")", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText("\r\n@HYPERLINK(\"http://evil.example\")"));
        Assert.Equal("' -2+3", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText(" -2+3"));
        Assert.Equal("Nguyen Van An", Volunteer.Infrastructure.Services.ActivityExportService.SanitizeSpreadsheetText("Nguyen Van An"));

        // 2. Kiểm tra đầu cuối HTTP /export khi bản ghi DB có dữ liệu chưa Trim ở đầu chuỗi
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var activityId = VolunteerDbSeeder.ActivityLibrarySupportId;
        string[] dangerousNames =
        [
            "\n=SUM(A1:A2)",
            " =cmd|'/C calc'!A0",
            "  \t+1+1",
            "\r@HYPERLINK(\"http://evil.example\")",
            " -2+3"
        ];

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            for (var i = 0; i < dangerousNames.Length; i++)
            {
                var student = User.CreateStudent(
                    "Placeholder Name",
                    $"inj{i}@student.uni.edu.vn",
                    $"SVINJ{i:000}",
                    "hash",
                    DateTimeOffset.UtcNow);
                db.Users.Add(student);
                db.Entry(student).Property(u => u.FullName).CurrentValue = dangerousNames[i];

                var reg = ActivityRegistration.CreatePending(activityId, student.Id, DateTimeOffset.UtcNow.AddDays(-3));
                reg.Approve(VolunteerDbSeeder.OrganizerClbId, null, DateTimeOffset.UtcNow.AddDays(-2));
                db.ActivityRegistrations.Add(reg);
            }

            await db.SaveChangesAsync();
        }

        var ownerToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);

        var exportResp = await client.GetAsync($"/api/v1/activities/{activityId}/export");
        Assert.Equal(HttpStatusCode.OK, exportResp.StatusCode);

        var xlsxBytes = await exportResp.Content.ReadAsByteArrayAsync();
        using var ms = new MemoryStream(xlsxBytes);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);
        var sheet2Entry = zip.GetEntry("xl/worksheets/sheet2.xml");
        Assert.NotNull(sheet2Entry);

        XDocument sheet2Doc;
        using (var s2 = sheet2Entry!.Open())
        {
            sheet2Doc = XDocument.Load(s2);
        }

        XNamespace ss = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        var sheet2Texts = sheet2Doc.Descendants(ss + "t").Select(t => t.Value).ToList();

        Assert.Contains("'\n=SUM(A1:A2)", sheet2Texts);
        Assert.Contains("' =cmd|'/C calc'!A0", sheet2Texts);
        Assert.Contains("'  \t+1+1", sheet2Texts);
        // XDocument.Load chuẩn hóa \r đứng lẻ thành \n theo XML 1.0 End-of-Line Handling
        Assert.Contains("'\n@HYPERLINK(\"http://evil.example\")", sheet2Texts);
        Assert.Contains("' -2+3", sheet2Texts);
    }

    [Fact]
    public async Task ActivityManagement_UpdateAndStatus_AcquireActivityTransactionLock()
    {
        var capturedLocks = new List<Guid>();
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            var dbName = $"LockVerify_{Guid.NewGuid():N}";
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:Issuer", VolunteerWebApplicationFactory.TestIssuer);
            builder.UseSetting("Jwt:Audience", VolunteerWebApplicationFactory.TestAudience);
            builder.UseSetting("Jwt:SigningKey", VolunteerWebApplicationFactory.TestSigningKey);
            builder.UseSetting("Database:AutoMigrateAndSeed", "true");
            builder.UseSetting("SeedDevData", "false");

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(o => o.UseInMemoryDatabase(dbName));

                var existingRunner = services.Single(d => d.ServiceType == typeof(IActivityTransactionRunner));
                services.Remove(existingRunner);
                services.AddScoped<IActivityTransactionRunner>(sp =>
                {
                    var runnerType = existingRunner.ImplementationType!;
                    var realRunner = (IActivityTransactionRunner)ActivatorUtilities.CreateInstance(sp, runnerType);
                    return new HookableTransactionRunner(realRunner, id => capturedLocks.Add(id));
                });
            });
        });

        using var client = factory.CreateClient();
        var dtnToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);

        var activityId = VolunteerDbSeeder.ActivityGreenSundayId;
        var start = new DateTimeOffset(2027, 5, 1, 8, 0, 0, TimeSpan.FromHours(7));

        capturedLocks.Clear();
        var putResp = await client.PutAsJsonAsync($"/api/v1/activities/{activityId}", new
        {
            title = "Chủ nhật xanh cập nhật",
            description = "Mô tả",
            category = "Môi trường",
            location = "Cổng chính",
            startsAt = start,
            endsAt = start.AddHours(3),
            registrationDeadline = start.AddDays(-1),
            capacity = 50,
            expectedHours = 3m
        });
        Assert.Equal(HttpStatusCode.OK, putResp.StatusCode);

        var patchResp = await client.PatchAsJsonAsync($"/api/v1/activities/{activityId}/status", new { status = "closed" });
        Assert.Equal(HttpStatusCode.OK, patchResp.StatusCode);

        Assert.Equal(2, capturedLocks.Count);
        Assert.All(capturedLocks, id => Assert.Equal(activityId, id));
    }

    [Fact]
    public async Task PreLockStaleState_IsClearedInsideLock_ForRegistrationAndAttendance()
    {
        var dbName = $"StaleLock_{Guid.NewGuid():N}";
        Guid seededActivityId = VolunteerDbSeeder.ActivityGreenSundayId;
        Guid cancelledBeforeLockRegId = Guid.Empty;
        Guid finalizedBeforeLockRegId = Guid.Empty;
        Guid closedBeforeLockSessionId = Guid.Empty;
        var originalClosedAt = new DateTimeOffset(2026, 12, 4, 9, 15, 0, TimeSpan.Zero);

        var mutateOnNextLock = (Action<ApplicationDbContext>?)null;

        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:Issuer", VolunteerWebApplicationFactory.TestIssuer);
            builder.UseSetting("Jwt:Audience", VolunteerWebApplicationFactory.TestAudience);
            builder.UseSetting("Jwt:SigningKey", VolunteerWebApplicationFactory.TestSigningKey);
            builder.UseSetting("Database:AutoMigrateAndSeed", "true");
            builder.UseSetting("SeedDevData", "false");

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(o => o.UseInMemoryDatabase(dbName));

                var existingRunner = services.Single(d => d.ServiceType == typeof(IActivityTransactionRunner));
                services.Remove(existingRunner);
                services.AddScoped<IActivityTransactionRunner>(sp =>
                {
                    var realRunner = (IActivityTransactionRunner)ActivatorUtilities.CreateInstance(sp, existingRunner.ImplementationType!);
                    return new HookableTransactionRunner(realRunner, _ =>
                    {
                        var hook = Interlocked.Exchange(ref mutateOnNextLock, null);
                        if (hook is null)
                        {
                            return;
                        }

                        var otherOpts = new DbContextOptionsBuilder<ApplicationDbContext>()
                            .UseInMemoryDatabase(dbName)
                            .Options;
                        using var otherDb = new ApplicationDbContext(otherOpts);
                        hook(otherDb);
                        otherDb.SaveChanges();
                    });
                });
            });
        });

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var r1 = ActivityRegistration.CreatePending(seededActivityId, VolunteerDbSeeder.StudentChiId, DateTimeOffset.UtcNow);
            var r2 = ActivityRegistration.CreatePending(seededActivityId, VolunteerDbSeeder.StudentBinhId, DateTimeOffset.UtcNow);
            r2.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow);
            var sess = AttendanceSession.Open(seededActivityId, VolunteerDbSeeder.OrganizerDtnId, "stale-session-hash", DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddMinutes(30));

            cancelledBeforeLockRegId = r1.Id;
            finalizedBeforeLockRegId = r2.Id;
            closedBeforeLockSessionId = sess.Id;
            db.ActivityRegistrations.AddRange(r1, r2);
            db.AttendanceSessions.Add(sess);
            await db.SaveChangesAsync();
        }

        using var orgClient = factory.CreateClient();
        var dtnToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);

        // 1. Giả lập đơn r1 bị sinh viên hủy ngay sau bước lookup trước lock nhưng trước khi lock chạy.
        mutateOnNextLock = otherDb =>
        {
            var reg = otherDb.ActivityRegistrations.Single(r => r.Id == cancelledBeforeLockRegId);
            reg.Cancel(DateTimeOffset.UtcNow);
        };
        var approveRaceResp = await orgClient.PatchAsJsonAsync(
            $"/api/v1/registrations/{cancelledBeforeLockRegId}/status",
            new UpdateRegistrationStatusRequest("approved", null));
        Assert.Equal(HttpStatusCode.Conflict, approveRaceResp.StatusCode);

        // 2. Giả lập phiên QR bị đóng bởi một request khác ngay trước khi CloseSessionAsync vào lock.
        mutateOnNextLock = otherDb =>
        {
            var session = otherDb.AttendanceSessions.Single(s => s.Id == closedBeforeLockSessionId);
            session.Close(VolunteerDbSeeder.OrganizerDtnId, originalClosedAt);
        };
        var closeRaceResp = await orgClient.PostAsync(
            $"/api/v1/attendance-sessions/{closedBeforeLockSessionId}/close",
            null);
        Assert.Equal(HttpStatusCode.OK, closeRaceResp.StatusCode);
        var closeSummary = await closeRaceResp.Content.ReadFromJsonAsync<AttendanceSessionSummaryResponse>();
        Assert.Equal(originalClosedAt, closeSummary!.ClosedAt);

        // 3. Giả lập r2 bị hủy trước khi SetManualAttendanceAsync vào lock.
        mutateOnNextLock = otherDb =>
        {
            var reg = otherDb.ActivityRegistrations.Single(r => r.Id == finalizedBeforeLockRegId);
            reg.Cancel(DateTimeOffset.UtcNow);
        };
        var manualRaceResp = await orgClient.PutAsJsonAsync(
            $"/api/v1/registrations/{finalizedBeforeLockRegId}/attendance",
            new ManualAttendanceRequest("present", "Điểm danh khi đơn vừa bị hủy."));
        Assert.Equal(HttpStatusCode.Conflict, manualRaceResp.StatusCode);
    }

    [Fact]
    public async Task Auth_ConcurrentSameRefreshToken_NeverMintsTwoTokens()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client1 = factory.CreateClient();
        using var client2 = factory.CreateClient();

        var loginResp = await client1.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("sinhvien.mau@volunteer.local", "Student@123"));
        loginResp.EnsureSuccessStatusCode();
        var tokens = await loginResp.Content.ReadFromJsonAsync<AuthTokensResponse>();

        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var req1 = Task.Run(async () =>
        {
            await gate.Task;
            return await client1.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest(tokens!.RefreshToken));
        });
        var req2 = Task.Run(async () =>
        {
            await gate.Task;
            return await client2.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest(tokens!.RefreshToken));
        });
        gate.SetResult();

        var responses = await Task.WhenAll(req1, req2);
        Assert.DoesNotContain(responses, r => (int)r.StatusCode >= 500);
        Assert.True(responses.Count(r => r.StatusCode == HttpStatusCode.OK) <= 1);
        Assert.Contains(responses, r => r.StatusCode == HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task AuthRateLimiter_PartitionsByRemoteIp_AndIgnoresSpoofedXForwardedFor()
    {
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            var dbName = $"RateLimitTest_{Guid.NewGuid():N}";
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:Issuer", VolunteerWebApplicationFactory.TestIssuer);
            builder.UseSetting("Jwt:Audience", VolunteerWebApplicationFactory.TestAudience);
            builder.UseSetting("Jwt:SigningKey", VolunteerWebApplicationFactory.TestSigningKey);
            builder.UseSetting("SeedDevData", "true");
            builder.UseSetting("RateLimiting:AuthPermitPerMinute", "2");

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(o => o.UseInMemoryDatabase(dbName));
                services.AddSingleton<IStartupFilter, RemoteIpHeaderStartupFilter>();
            });
        });

        using var client = factory.CreateClient();
        var loginBody = new LoginRequest("sinhvien.mau@volunteer.local", "Student@123");

        async Task<HttpResponseMessage> PostLoginFromIpAsync(string remoteIp, string? spoofedXff = null)
        {
            using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/auth/login")
            {
                Content = JsonContent.Create(loginBody)
            };
            msg.Headers.Add("X-Test-Remote-Ip", remoteIp);
            if (!string.IsNullOrEmpty(spoofedXff))
            {
                msg.Headers.Add("X-Forwarded-For", spoofedXff);
            }

            return await client.SendAsync(msg);
        }

        // IP A gửi 2 request đầu -> 200 OK; đổi X-Forwarded-For giả mạo ở request thứ 3 vẫn bị 429
        Assert.Equal(HttpStatusCode.OK, (await PostLoginFromIpAsync("203.0.113.10", "198.51.100.1")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await PostLoginFromIpAsync("203.0.113.10", "198.51.100.2")).StatusCode);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await PostLoginFromIpAsync("203.0.113.10", "198.51.100.3")).StatusCode);

        // IP B không bị ảnh hưởng bởi giới hạn của IP A
        Assert.Equal(HttpStatusCode.OK, (await PostLoginFromIpAsync("203.0.113.20")).StatusCode);
    }

    [Fact]
    public async Task SeederConfig_AutoMigrateAndSeed_TakesPrecedenceOverSeedDevData()
    {
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            var dbName = $"SeedPrecedence_{Guid.NewGuid():N}";
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=Ignored;Trusted_Connection=True;");
            builder.UseSetting("Jwt:Issuer", VolunteerWebApplicationFactory.TestIssuer);
            builder.UseSetting("Jwt:Audience", VolunteerWebApplicationFactory.TestAudience);
            builder.UseSetting("Jwt:SigningKey", VolunteerWebApplicationFactory.TestSigningKey);
            builder.UseSetting("SeedDevData", "true");
            builder.UseSetting("Database:AutoMigrateAndSeed", "true");

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<ApplicationDbContext>();
                services.AddDbContext<ApplicationDbContext>(o => o.UseInMemoryDatabase(dbName));
            });
        });

        using var client = factory.CreateClient();

        // VolunteerDbSeeder account phải đăng nhập được thay vì bị DevDataSeeder che mất
        var volunteerSeederLogin = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("sv.an@student.uni.edu.vn", "Sv@123456"));
        Assert.Equal(HttpStatusCode.OK, volunteerSeederLogin.StatusCode);

        var devSeederLogin = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new LoginRequest("sinhvien.mau@volunteer.local", "Student@123"));
        Assert.Equal(HttpStatusCode.Unauthorized, devSeederLogin.StatusCode);
    }

    [Fact]
    public async Task FinalizeActivity_DispatchesSingleBatchNotification_NotPerRecipientLoop()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var orgClient = factory.CreateClient();

        var orgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgToken);

        var startPast = factory.Clock.UtcNow.AddHours(-2);
        var createActResp = await orgClient.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Hoạt động chốt hàng loạt",
            description = "Test notification batching",
            category = "Giáo dục",
            location = "Sảnh B",
            startsAt = startPast,
            endsAt = startPast.AddHours(4),
            registrationDeadline = factory.Clock.UtcNow.AddHours(1),
            capacity = 20,
            expectedHours = 4m,
            status = "open"
        });
        createActResp.EnsureSuccessStatusCode();
        var createdAct = await createActResp.Content.ReadFromJsonAsync<ActivityDetailDto>();
        var activityId = Guid.Parse(createdAct!.Id);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var r1 = ActivityRegistration.CreatePending(activityId, VolunteerDbSeeder.StudentAnId, DateTimeOffset.UtcNow.AddDays(-2));
            r1.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow.AddDays(-1));
            r1.SetManualAttendance(AttendanceStatus.Present, DateTimeOffset.UtcNow);
            var r2 = ActivityRegistration.CreatePending(activityId, VolunteerDbSeeder.StudentBinhId, DateTimeOffset.UtcNow.AddDays(-2));
            r2.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow.AddDays(-1));
            db.ActivityRegistrations.AddRange(r1, r2);
            await db.SaveChangesAsync();
        }

        factory.Clock.Advance(TimeSpan.FromHours(2) + TimeSpan.FromMinutes(1));
        var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
        Assert.Equal(HttpStatusCode.OK, finalizeResp.StatusCode);

        Assert.Equal(1, factory.Notifications.SendBatchCalls);
        Assert.Equal(0, factory.Notifications.SingleSendCalls);
        Assert.Equal(2, factory.Notifications.SentNotifications.Count);
    }

    [Fact]
    public async Task FinalizeActivity_WithNullStudentHoursElement_Returns400ValidationInsteadOf500()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var orgClient = factory.CreateClient();

        var orgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgToken);

        var startPast = factory.Clock.UtcNow.AddHours(-2);
        var createActResp = await orgClient.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Hoạt động kiểm tra phần tử null",
            description = "Test [null] trong studentHours",
            category = "Giáo dục",
            location = "Sảnh C",
            startsAt = startPast,
            endsAt = startPast.AddHours(4),
            registrationDeadline = factory.Clock.UtcNow.AddHours(1),
            capacity = 20,
            expectedHours = 4m,
            status = "open"
        });
        createActResp.EnsureSuccessStatusCode();
        var createdAct = await createActResp.Content.ReadFromJsonAsync<ActivityDetailDto>();

        using var content = new StringContent("{\"studentHours\":[null]}", Encoding.UTF8, "application/json");
        var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{createdAct!.Id}/finalize", content);

        Assert.Equal(HttpStatusCode.BadRequest, finalizeResp.StatusCode);
    }

    [Fact]
    public async Task ActivityTransactionRunner_WhenRollbackThrows_PreservesTransientRetryAndClearsChangeTracker()
    {
        var connection = new FailingRollbackDbConnection(throwOnCommand: false);
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer(connection, sql => sql.EnableRetryOnFailure(1, TimeSpan.FromMilliseconds(1), null))
            .Options;

        await using var dbContext = new ApplicationDbContext(options);
        var runner = new ActivityTransactionRunner(dbContext);

        var attempts = 0;
        var seenDirtyEntriesOnRetry = -1;
        var result = await runner.ExecuteWithActivityLockAsync(Guid.NewGuid(), ct =>
        {
            attempts++;
            seenDirtyEntriesOnRetry = dbContext.ChangeTracker.Entries().Count();
            if (attempts == 1)
            {
                dbContext.Organizations.Add(Organization.Create($"ORG{attempts}", "Tổ chức thử nghiệm", null, DateTimeOffset.UtcNow));
                throw new TimeoutException("Simulated transient SQL timeout");
            }

            return Task.FromResult(Result<string>.Success("retried-ok"));
        });

        Assert.True(result.IsSuccess);
        Assert.Equal("retried-ok", result.Value);
        Assert.Equal(2, attempts);
        Assert.Equal(0, seenDirtyEntriesOnRetry);
        Assert.Empty(dbContext.ChangeTracker.Entries());
    }

    [Fact]
    public async Task ActivityTransactionRunner_WhenRollbackThrowsOnFailureResult_PreservesFailureAndClearsChangeTracker()
    {
        var connection = new FailingRollbackDbConnection(throwOnCommand: false);
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer(connection, sql => sql.EnableRetryOnFailure(1, TimeSpan.FromMilliseconds(1), null))
            .Options;

        await using var dbContext = new ApplicationDbContext(options);
        var runner = new ActivityTransactionRunner(dbContext);

        var result = await runner.ExecuteWithActivityLockAsync(Guid.NewGuid(), _ =>
        {
            dbContext.Organizations.Add(Organization.Create("FAILORG", "Tổ chức thất bại", null, DateTimeOffset.UtcNow));
            return Task.FromResult(Result<string>.Failure(ErrorKind.Conflict, "Xung đột", "Chi tiết"));
        });

        Assert.False(result.IsSuccess);
        Assert.Equal(ErrorKind.Conflict, result.Error!.Kind);
        Assert.Empty(dbContext.ChangeTracker.Entries());
    }

    [Fact]
    public async Task RefreshTokenRepository_TryRotateAsync_WhenRollbackThrows_PreservesOriginalExceptionAndClearsChangeTracker()
    {
        var connection = new FailingRollbackDbConnection(throwOnCommand: true);
        var dirtyingInterceptor = new TrackEntityBeforeCommandInterceptor();
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseSqlServer(connection, sql => sql.EnableRetryOnFailure(1, TimeSpan.FromMilliseconds(1), null))
            .AddInterceptors(dirtyingInterceptor)
            .Options;

        await using var dbContext = new ApplicationDbContext(options);
        var repository = new RefreshTokenRepository(dbContext);

        var ex = await Assert.ThrowsAsync<RetryLimitExceededException>(() => repository.TryRotateAsync(
            "incoming-hash",
            "next-hash",
            DateTimeOffset.UtcNow.AddDays(1),
            DateTimeOffset.UtcNow));

        var inner = Assert.IsType<TimeoutException>(ex.InnerException);
        Assert.Equal("Simulated transient query timeout", inner.Message);
        Assert.Equal(2, connection.CommandAttempts);
        Assert.Equal(2, dirtyingInterceptor.EntriesObservedAfterClear);
        Assert.Empty(dbContext.ChangeTracker.Entries());
    }

    private sealed class TrackEntityBeforeCommandInterceptor : DbCommandInterceptor
    {
        public int EntriesObservedAfterClear { get; private set; }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command,
            CommandEventData eventData,
            InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            if (eventData.Context is ApplicationDbContext db)
            {
                Assert.Empty(db.ChangeTracker.Entries());
                db.Organizations.Add(Organization.Create(
                    $"T{EntriesObservedAfterClear}",
                    "Tracked before failure",
                    null,
                    DateTimeOffset.UtcNow));
                EntriesObservedAfterClear++;
            }

            return base.ReaderExecutingAsync(command, eventData, result, cancellationToken);
        }
    }

    private sealed class FailingRollbackDbConnection(bool throwOnCommand) : DbConnection
    {
        public int CommandAttempts { get; private set; }
        [AllowNull]
        public override string ConnectionString { get; set; } = "Server=127.0.0.1;Database=Fake;";
        public override string Database => "Fake";
        public override string DataSource => "127.0.0.1";
        public override string ServerVersion => "16.0.0";
        public override ConnectionState State => ConnectionState.Open;
        public override void ChangeDatabase(string databaseName) { }
        public override void Close() { }
        public override void Open() { }
        public override Task OpenAsync(CancellationToken cancellationToken) => Task.CompletedTask;
        protected override DbTransaction BeginDbTransaction(IsolationLevel isolationLevel)
            => new FailingRollbackDbTransaction(this, isolationLevel);
        protected override DbCommand CreateDbCommand()
            => new FailingDbCommand(this, throwOnCommand);

        internal void IncrementCommandAttempt() => CommandAttempts++;
    }

    private sealed class FailingRollbackDbTransaction(
        DbConnection connection,
        IsolationLevel isolationLevel) : DbTransaction
    {
        public override IsolationLevel IsolationLevel => isolationLevel;
        protected override DbConnection DbConnection => connection;
        public override void Commit() { }
        public override Task CommitAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public override void Rollback() => throw new InvalidOperationException("Rollback exploded on broken connection");
        public override Task RollbackAsync(CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Rollback exploded on broken connection");
    }

    private sealed class FailingDbCommand(FailingRollbackDbConnection conn, bool throwOnCommand) : DbCommand
    {
        [AllowNull]
        public override string CommandText { get; set; } = string.Empty;
        public override int CommandTimeout { get; set; }
        public override CommandType CommandType { get; set; }
        public override bool DesignTimeVisible { get; set; }
        public override UpdateRowSource UpdatedRowSource { get; set; }
        protected override DbConnection? DbConnection { get; set; } = conn;
        protected override DbParameterCollection DbParameterCollection { get; } = new FakeDbParameterCollection();
        protected override DbTransaction? DbTransaction { get; set; }
        public override void Cancel() { }
        public override int ExecuteNonQuery() => 0;
        public override object? ExecuteScalar() => null;
        public override void Prepare() { }
        protected override DbParameter CreateDbParameter() => new FakeDbParameter();
        protected override DbDataReader ExecuteDbDataReader(CommandBehavior behavior)
            => ExecuteDbDataReaderAsync(behavior, CancellationToken.None).GetAwaiter().GetResult();

        protected override Task<DbDataReader> ExecuteDbDataReaderAsync(CommandBehavior behavior, CancellationToken cancellationToken)
        {
            conn.IncrementCommandAttempt();
            if (throwOnCommand)
            {
                throw new TimeoutException("Simulated transient query timeout");
            }

            throw new NotSupportedException("Unexpected command");
        }
    }

    private sealed class FakeDbParameter : DbParameter
    {
        public override DbType DbType { get; set; }
        public override ParameterDirection Direction { get; set; }
        public override bool IsNullable { get; set; }
        [AllowNull]
        public override string ParameterName { get; set; } = string.Empty;
        [AllowNull]
        public override string SourceColumn { get; set; } = string.Empty;
        public override object? Value { get; set; }
        public override bool SourceColumnNullMapping { get; set; }
        public override int Size { get; set; }
        public override void ResetDbType() { }
    }

    private sealed class FakeDbParameterCollection : DbParameterCollection
    {
        private readonly List<object> _items = [];
        public override int Count => _items.Count;
        public override object SyncRoot => _items;
        public override int Add(object value) { _items.Add(value); return _items.Count - 1; }
        public override void AddRange(Array values) { foreach (var v in values) _items.Add(v!); }
        public override void Clear() => _items.Clear();
        public override bool Contains(object value) => _items.Contains(value);
        public override bool Contains(string value) => false;
        public override void CopyTo(Array array, int index) => ((System.Collections.ICollection)_items).CopyTo(array, index);
        public override System.Collections.IEnumerator GetEnumerator() => _items.GetEnumerator();
        public override int IndexOf(object value) => _items.IndexOf(value);
        public override int IndexOf(string parameterName) => -1;
        public override void Insert(int index, object value) => _items.Insert(index, value);
        public override void Remove(object value) => _items.Remove(value);
        public override void RemoveAt(int index) => _items.RemoveAt(index);
        public override void RemoveAt(string parameterName) { }
        protected override DbParameter GetParameter(int index) => (DbParameter)_items[index];
        protected override DbParameter GetParameter(string parameterName) => throw new IndexOutOfRangeException();
        protected override void SetParameter(int index, DbParameter value) => _items[index] = value;
        protected override void SetParameter(string parameterName, DbParameter value) { }
    }

    private sealed class RemoteIpHeaderStartupFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
        {
            return app =>
            {
                app.Use(async (context, nextMiddleware) =>
                {
                    if (context.Request.Headers.TryGetValue("X-Test-Remote-Ip", out var ipHeader)
                        && IPAddress.TryParse(ipHeader.ToString(), out var parsed))
                    {
                        context.Connection.RemoteIpAddress = parsed;
                    }

                    await nextMiddleware();
                });
                next(app);
            };
        }
    }

    private static async Task AuthenticateAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens!.AccessToken);
    }
}
