using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Registrations;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

[Trait("Category", "SqlServer")]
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

        var clock = new ControllableDateTimeProvider();
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<IDateTimeProvider>();
                services.AddSingleton<IDateTimeProvider>(clock);
            });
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

            clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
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

    [Fact]
    public async Task SqlServer_ConcurrencyBoundsAndTransactionalNotifications_EnforcedAtomically()
    {
        var sqlServer = Environment.GetEnvironmentVariable("VOLUNTEER_TEST_SQL_SERVER");
        if (string.IsNullOrWhiteSpace(sqlServer))
        {
            sqlServer = @"MSI\MSSQLSERVER01";
        }

        var dbName = $"VolunteerDb_Conc_{Guid.NewGuid():N}";
        var connectionString = $"Server={sqlServer};Database={dbName};Trusted_Connection=True;TrustServerCertificate=True;";

        var clock = new ControllableDateTimeProvider();
        await using var factory = CreateSqlFactory(connectionString, services =>
        {
            services.RemoveAll<IDateTimeProvider>();
            services.AddSingleton<IDateTimeProvider>(clock);
        });

        try
        {
            using var client1 = factory.CreateClient();
            using var client2 = factory.CreateClient();
            using var orgClient1 = factory.CreateClient();
            using var orgClient2 = factory.CreateClient();

            var orgTokens1 = await LoginAsync(orgClient1, "btc.dtn@uni.edu.vn", "Btc@123456");
            var orgTokens2 = await LoginAsync(orgClient2, "btc.dtn@uni.edu.vn", "Btc@123456");
            orgClient1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens1.AccessToken);
            orgClient2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens2.AccessToken);

            // 1. Đăng ký trùng đồng thời cùng Email và cùng Mã SV trên SQL Server thật -> 201 + 409, không 500
            var dupEmailGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var regEmailTasks = new[]
            {
                Task.Run(async () =>
                {
                    await dupEmailGate.Task;
                    return await client1.PostAsJsonAsync("/api/v1/auth/register",
                        new RegisterStudentRequest("Race User A", "SVRACE11", "race.dup@student.uni.edu.vn", "Password123"));
                }),
                Task.Run(async () =>
                {
                    await dupEmailGate.Task;
                    return await client2.PostAsJsonAsync("/api/v1/auth/register",
                        new RegisterStudentRequest("Race User B", "SVRACE12", "RACE.DUP@student.uni.edu.vn", "Password123"));
                })
            };
            dupEmailGate.SetResult();
            var regEmailResponses = await Task.WhenAll(regEmailTasks);
            Assert.DoesNotContain(regEmailResponses, r => (int)r.StatusCode >= 500);
            Assert.Single(regEmailResponses, r => r.StatusCode == HttpStatusCode.Created);
            Assert.Single(regEmailResponses, r => r.StatusCode == HttpStatusCode.Conflict);

            var dupCodeGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var regCodeTasks = new[]
            {
                Task.Run(async () =>
                {
                    await dupCodeGate.Task;
                    return await client1.PostAsJsonAsync("/api/v1/auth/register",
                        new RegisterStudentRequest("Code User A", "SVCODE99", "code1@student.uni.edu.vn", "Password123"));
                }),
                Task.Run(async () =>
                {
                    await dupCodeGate.Task;
                    return await client2.PostAsJsonAsync("/api/v1/auth/register",
                        new RegisterStudentRequest("Code User B", "svcode99", "code2@student.uni.edu.vn", "Password123"));
                })
            };
            dupCodeGate.SetResult();
            var regCodeResponses = await Task.WhenAll(regCodeTasks);
            Assert.DoesNotContain(regCodeResponses, r => (int)r.StatusCode >= 500);
            Assert.Single(regCodeResponses, r => r.StatusCode == HttpStatusCode.Created);
            Assert.Single(regCodeResponses, r => r.StatusCode == HttpStatusCode.Conflict);

            // 2. Xoay vòng đồng thời cùng 1 refresh token trên SQL Server thật -> tối đa 1 thành công, không 500
            var studentTokens = await LoginAsync(client1, "sv.an@student.uni.edu.vn", "Sv@123456");
            var refreshGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var refreshTasks = new[]
            {
                Task.Run(async () =>
                {
                    await refreshGate.Task;
                    return await client1.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest(studentTokens.RefreshToken));
                }),
                Task.Run(async () =>
                {
                    await refreshGate.Task;
                    return await client2.PostAsJsonAsync("/api/v1/auth/refresh", new RefreshTokenRequest(studentTokens.RefreshToken));
                })
            };
            refreshGate.SetResult();
            var refreshResponses = await Task.WhenAll(refreshTasks);
            Assert.DoesNotContain(refreshResponses, r => (int)r.StatusCode >= 500);
            Assert.True(refreshResponses.Count(r => r.StatusCode == HttpStatusCode.OK) <= 1);
            Assert.Contains(refreshResponses, r => r.StatusCode == HttpStatusCode.Unauthorized);

            // 3. Giới hạn SQL thật: Title 200 & ExpectedHours 999.99 thành công; 201 / 1000 -> 400
            var startPast = DateTimeOffset.UtcNow.AddHours(-2);
            var deadlineBeforeEnd = startPast.AddHours(5);
            var tooLongTitleCreate = await orgClient1.PostAsJsonAsync("/api/v1/activities", new
            {
                title = new string('K', 201),
                description = "Vượt quá giới hạn Title 200 ký tự",
                category = "Cộng đồng",
                location = "Sảnh chính",
                startsAt = startPast,
                endsAt = startPast.AddHours(6),
                registrationDeadline = deadlineBeforeEnd,
                capacity = 5,
                expectedHours = 4m,
                status = "open"
            });
            Assert.Equal(HttpStatusCode.BadRequest, tooLongTitleCreate.StatusCode);

            var tooHighHoursCreate = await orgClient1.PostAsJsonAsync("/api/v1/activities", new
            {
                title = "Vượt quá 999.99 giờ",
                description = "Kiểm tra decimal(5,2)",
                category = "Cộng đồng",
                location = "Sảnh chính",
                startsAt = startPast,
                endsAt = startPast.AddHours(6),
                registrationDeadline = deadlineBeforeEnd,
                capacity = 5,
                expectedHours = 1000m,
                status = "open"
            });
            Assert.Equal(HttpStatusCode.BadRequest, tooHighHoursCreate.StatusCode);

            var validBoundaryCreate = await orgClient1.PostAsJsonAsync("/api/v1/activities", new
            {
                title = new string('K', 200),
                description = "Biên hợp lệ trên SQL Server",
                category = "Cộng đồng",
                location = "Sảnh chính",
                startsAt = startPast,
                endsAt = startPast.AddHours(6),
                registrationDeadline = deadlineBeforeEnd,
                capacity = 5,
                expectedHours = 999.99m,
                status = "open"
            });
            Assert.Equal(HttpStatusCode.Created, validBoundaryCreate.StatusCode);
            var createdBoundary = await validBoundaryCreate.Content.ReadFromJsonAsync<ActivityDetailDto>();

            // 4. Đua PUT capacity=1 vs PATCH approve đơn thứ 2 trên cùng khóa UPDLOCK -> ApprovedCount <= Capacity
            Guid reg1Id;
            Guid reg2Id;
            var raceActivityId = Guid.Parse(createdBoundary!.Id);
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var reg1 = ActivityRegistration.CreatePending(raceActivityId, VolunteerDbSeeder.StudentAnId, DateTimeOffset.UtcNow.AddMinutes(-10));
                reg1.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow.AddMinutes(-5));
                var reg2 = ActivityRegistration.CreatePending(raceActivityId, VolunteerDbSeeder.StudentBinhId, DateTimeOffset.UtcNow.AddMinutes(-10));
                reg1Id = reg1.Id;
                reg2Id = reg2.Id;
                db.ActivityRegistrations.AddRange(reg1, reg2);
                await db.SaveChangesAsync();
            }

            // Approve với reason > 500 phải trả 400 trước khi chạm SQL
            var reasonTooLong = await orgClient1.PatchAsJsonAsync(
                $"/api/v1/registrations/{reg2Id}/status",
                new UpdateRegistrationStatusRequest("approved", new string('r', 501)));
            Assert.Equal(HttpStatusCode.BadRequest, reasonTooLong.StatusCode);

            var capacityGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var putShrinkTask = Task.Run(async () =>
            {
                await capacityGate.Task;
                return await orgClient1.PutAsJsonAsync($"/api/v1/activities/{raceActivityId}", new
                {
                    title = "Hoạt động thu hẹp chỗ",
                    description = "Test UPDLOCK PUT",
                    category = "Cộng đồng",
                    location = "Sảnh chính",
                    startsAt = startPast,
                    endsAt = startPast.AddHours(6),
                    registrationDeadline = deadlineBeforeEnd,
                    capacity = 1,
                    expectedHours = 4m
                });
            });
            var approveSecondTask = Task.Run(async () =>
            {
                await capacityGate.Task;
                return await orgClient2.PatchAsJsonAsync(
                    $"/api/v1/registrations/{reg2Id}/status",
                    new UpdateRegistrationStatusRequest("approved", "Ghi chú hợp lệ"));
            });
            capacityGate.SetResult();
            await Task.WhenAll(putShrinkTask, approveSecondTask);

            using (var verifyScope = factory.Services.CreateScope())
            {
                var db = verifyScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var appliedMigrations = (await db.Database.GetAppliedMigrationsAsync()).ToList();
                Assert.Contains(appliedMigrations, m => m.Contains("InitialCreate", StringComparison.Ordinal));
                var act = await db.Activities.AsNoTracking().SingleAsync(a => a.Id == raceActivityId);
                var approvedTotal = await db.ActivityRegistrations.AsNoTracking()
                    .CountAsync(r => r.ActivityId == raceActivityId && r.Status == RegistrationStatus.Approved);
                Assert.True(approvedTotal <= act.Capacity, $"Invariant violated: approved={approvedTotal} > capacity={act.Capacity}");
            }

            // 5. Đua PATCH status=cancelled vs POST finalize trên cùng khóa UPDLOCK -> chỉ một trạng thái kết thúc thắng
            await orgClient1.PatchAsJsonAsync(
                $"/api/v1/registrations/{reg2Id}/status",
                new UpdateRegistrationStatusRequest("rejected", "Đóng đơn còn chờ để test chốt/hủy."));

            using (var endScope = factory.Services.CreateScope())
            {
                var db = endScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var endsAt = (await db.Activities.AsNoTracking().SingleAsync(a => a.Id == raceActivityId)).EndsAt;
                clock.Advance(endsAt - clock.UtcNow + TimeSpan.FromMinutes(1));
            }

            var finalizeGate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var cancelActTask = Task.Run(async () =>
            {
                await finalizeGate.Task;
                return await orgClient1.PatchAsJsonAsync($"/api/v1/activities/{raceActivityId}/status", new { status = "cancelled" });
            });
            var finalizeActTask = Task.Run(async () =>
            {
                await finalizeGate.Task;
                return await orgClient2.PostAsync($"/api/v1/activities/{raceActivityId}/finalize", null);
            });
            finalizeGate.SetResult();
            var finResponses = await Task.WhenAll(cancelActTask, finalizeActTask);
            Assert.Single(finResponses, r => r.StatusCode == HttpStatusCode.OK);
            Assert.Single(finResponses, r => r.StatusCode == HttpStatusCode.Conflict);
        }
        finally
        {
            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task SqlServer_FinalizeRollback_WhenNotificationBatchFails()
    {
        var sqlServer = Environment.GetEnvironmentVariable("VOLUNTEER_TEST_SQL_SERVER");
        if (string.IsNullOrWhiteSpace(sqlServer))
        {
            sqlServer = @"MSI\MSSQLSERVER01";
        }

        var dbName = $"VolunteerDb_Tx_{Guid.NewGuid():N}";
        var connectionString = $"Server={sqlServer};Database={dbName};Trusted_Connection=True;TrustServerCertificate=True;";

        var clock = new ControllableDateTimeProvider();
        await using var factory = CreateSqlFactory(connectionString, services =>
        {
            services.RemoveAll<IDateTimeProvider>();
            services.AddSingleton<IDateTimeProvider>(clock);
            services.RemoveAll<INotificationService>();
            services.AddScoped<INotificationService, FailingNotificationService>();
        });

        try
        {
            using var orgClient = factory.CreateClient();
            var orgTokens = await LoginAsync(orgClient, "btc.dtn@uni.edu.vn", "Btc@123456");
            orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens.AccessToken);

            var startPast = DateTimeOffset.UtcNow.AddHours(-2);
            var createResp = await orgClient.PostAsJsonAsync("/api/v1/activities", new
            {
                title = "Hoạt động test rollback thông báo",
                description = "Kiểm tra rollback giao dịch khi notification batch lỗi",
                category = "Giáo dục",
                location = "Sảnh C",
                startsAt = startPast,
                endsAt = startPast.AddHours(4),
                registrationDeadline = DateTimeOffset.UtcNow.AddHours(1),
                capacity = 20,
                expectedHours = 4m,
                status = "open"
            });
            createResp.EnsureSuccessStatusCode();
            var createdAct = await createResp.Content.ReadFromJsonAsync<ActivityDetailDto>();
            var activityId = Guid.Parse(createdAct!.Id);
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var reg = ActivityRegistration.CreatePending(activityId, VolunteerDbSeeder.StudentAnId, DateTimeOffset.UtcNow.AddDays(-2));
                reg.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow.AddDays(-1));
                reg.SetManualAttendance(AttendanceStatus.Present, DateTimeOffset.UtcNow);
                db.ActivityRegistrations.Add(reg);
                await db.SaveChangesAsync();
            }

            clock.Advance(startPast.AddHours(4) - clock.UtcNow + TimeSpan.FromMinutes(1));
            var finalizeResp = await orgClient.PostAsync($"/api/v1/activities/{activityId}/finalize", null);
            Assert.Equal(HttpStatusCode.InternalServerError, finalizeResp.StatusCode);

            using (var verifyScope = factory.Services.CreateScope())
            {
                var db = verifyScope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var act = await db.Activities.AsNoTracking().SingleAsync(a => a.Id == activityId);
                Assert.NotEqual(ActivityStatus.Completed, act.Status);
                Assert.Null(act.FinalizedAt);
                var notifCount = await db.Notifications.AsNoTracking().CountAsync(n => n.ActivityId == activityId);
                Assert.Equal(0, notifCount);
            }
        }
        finally
        {
            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await db.Database.EnsureDeletedAsync();
        }
    }

    [Fact]
    public async Task SqlServer_CertificateMigrationAndFirstIssuanceRace_PersistsOneImmutablePdf()
    {
        var sqlServer = Environment.GetEnvironmentVariable("VOLUNTEER_TEST_SQL_SERVER");
        Assert.False(string.IsNullOrWhiteSpace(sqlServer));
        var dbName = $"VolunteerDb_Cert_{Guid.NewGuid():N}";
        var connectionString = $"Server={sqlServer};Database={dbName};Trusted_Connection=True;TrustServerCertificate=True;";
        await using var factory = CreateSqlFactory(connectionString);
        try
        {
            using var student1 = factory.CreateClient();
            using var student2 = factory.CreateClient();
            using var otherStudent = factory.CreateClient();
            using var organizer = factory.CreateClient();
            using var otherOrganizer = factory.CreateClient();
            foreach (var client in new[] { student1, student2 })
            {
                var token = await LoginAsync(client, "sv.binh@student.uni.edu.vn", "Sv@123456");
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.AccessToken);
            }
            var otherToken = await LoginAsync(otherStudent, "sv.an@student.uni.edu.vn", "Sv@123456");
            otherStudent.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherToken.AccessToken);
            var organizerToken = await LoginAsync(organizer, "btc.clb@uni.edu.vn", "Btc@123456");
            organizer.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", organizerToken.AccessToken);
            var wrongOrgToken = await LoginAsync(otherOrganizer, "btc.dtn@uni.edu.vn", "Btc@123456");
            otherOrganizer.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", wrongOrgToken.AccessToken);

            Guid registrationId;
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                Assert.False(db.Database.HasPendingModelChanges());
                Assert.Empty(await db.Database.GetPendingMigrationsAsync());
                Assert.Contains(await db.Database.GetAppliedMigrationsAsync(),
                    migration => migration.EndsWith("_AddParticipationCertificates", StringComparison.Ordinal));
                Assert.Equal(1, await db.Database.SqlQueryRaw<int>(
                    "SELECT COUNT(*) AS [Value] FROM sys.check_constraints WHERE [name] = 'CK_ParticipationCertificates_PdfSize' AND [parent_object_id] = OBJECT_ID(N'[dbo].[ParticipationCertificates]')").SingleAsync());
                Assert.Equal(1, await db.Database.SqlQueryRaw<int>(
                    "SELECT COUNT(*) AS [Value] FROM sys.indexes WHERE [name] = 'IX_ParticipationCertificates_RegistrationId_Version' AND [object_id] = OBJECT_ID(N'[dbo].[ParticipationCertificates]') AND [is_unique] = 1").SingleAsync());
                registrationId = await db.ActivityRegistrations.AsNoTracking()
                    .Where(r => r.ActivityId == VolunteerDbSeeder.ActivityLibrarySupportId && r.StudentId == VolunteerDbSeeder.StudentBinhId)
                    .Select(r => r.Id).SingleAsync();
            }

            var path = $"/api/v1/registrations/{registrationId}/certificate";
            Assert.Equal(HttpStatusCode.Forbidden, (await otherStudent.PostAsync(path, null)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await otherOrganizer.PostAsync(path, null)).StatusCode);
            var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var requests = Enumerable.Range(0, 8).Select(index => Task.Run(async () =>
            {
                await gate.Task;
                return await (index % 2 == 0 ? student1 : student2).PostAsync(path, null);
            })).ToArray();
            gate.SetResult();
            var responses = await Task.WhenAll(requests);
            foreach (var response in responses) Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var metadata = await Task.WhenAll(responses.Select(async response =>
                await response.Content.ReadFromJsonAsync<SqlCertificateResponse>()));
            var issued = Assert.Single(metadata.DistinctBy(item => item!.Id));
            Assert.NotNull(issued);
            Assert.Equal(1, issued.Version);
            Assert.All(metadata, item => Assert.Equal(issued.Sha256, item!.Sha256));
            var filePath = $"/api/v1/certificates/{issued.Id}/file";
            Assert.Equal(HttpStatusCode.Forbidden, (await otherStudent.GetAsync(filePath)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await otherOrganizer.GetAsync(filePath)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await organizer.GetAsync(filePath)).StatusCode);
            var original = await (await student1.GetAsync(filePath)).Content.ReadAsByteArrayAsync();
            Assert.True(original.AsSpan().StartsWith("%PDF"u8));
            Assert.Equal(issued.Sha256, Convert.ToHexString(SHA256.HashData(original)).ToLowerInvariant());
            Assert.Equal(original, await (await student2.GetAsync(filePath)).Content.ReadAsByteArrayAsync());
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
                var stored = await db.ParticipationCertificates.AsNoTracking().SingleAsync(c => c.RegistrationId == registrationId);
                Assert.Equal(original, stored.PdfBytes);
                Assert.Equal(1, await db.ParticipationCertificates.CountAsync(c => c.RegistrationId == registrationId));
            }
        }
        finally
        {
            await using var cleanup = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
                .UseSqlServer(connectionString).Options);
            await cleanup.Database.EnsureDeletedAsync();
            Assert.False(await cleanup.Database.CanConnectAsync());
        }
    }

    private sealed record SqlCertificateResponse(string Id, int Version, string Sha256);

    private sealed class FailingNotificationService : INotificationService
    {
        public Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated SQL notification failure.");

        public Task SendBatchAsync(IReadOnlyCollection<NotificationDispatchItem> messages, CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated SQL batch notification failure.");
    }

    private static WebApplicationFactory<Program> CreateSqlFactory(
        string connectionString,
        Action<IServiceCollection>? configureServices = null)
        => new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.UseSetting("ConnectionStrings:DefaultConnection", connectionString);
            builder.UseSetting("Jwt:Issuer", "Volunteer.WebAPI");
            builder.UseSetting("Jwt:Audience", "Volunteer.Frontend");
            builder.UseSetting("Jwt:SigningKey", "SqlServer-Test-SigningKey-Must-Be-Longer-Than-32Bytes!");
            builder.UseSetting("Jwt:AccessTokenMinutes", "30");
            builder.UseSetting("Jwt:RefreshTokenDays", "2");
            builder.UseSetting("Database:AutoMigrateAndSeed", "true");
            builder.UseSetting("SeedDevData", "false");
            builder.UseSetting("RateLimiting:AuthPermitPerMinute", "500");

            if (configureServices is not null)
            {
                builder.ConfigureServices(configureServices);
            }
        });

    private static async Task<AuthTokensResponse> LoginAsync(HttpClient client, string email, string password)
    {
        var resp = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        resp.EnsureSuccessStatusCode();
        var tokens = await resp.Content.ReadFromJsonAsync<AuthTokensResponse>();
        Assert.NotNull(tokens);
        return tokens;
    }
}
