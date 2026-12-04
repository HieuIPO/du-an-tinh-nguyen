using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Common;
using Volunteer.Application.Feedbacks;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;
using Xunit;

namespace Volunteer.Tests;

public sealed class FeedbacksAndReportsApiTests
{
    [Fact]
    public async Task SubmitFeedback_WhenActivityNotFinalized_Returns400()
    {
        await using var factory = new TestWebAppFactory();
        using var client = factory.CreateClient();

        // Bổ sung bản ghi điểm danh cho Sinh viên An ở hoạt động Chủ nhật xanh (đang mở, CHƯA chốt giờ)
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<VolunteerDbContext>();
            var sessionId = Guid.NewGuid();
            db.AttendanceSessions.Add(new AttendanceSession
            {
                Id = sessionId,
                ActivityId = VolunteerDbSeeder.ActivityGreenSundayId,
                CreatedByUserId = VolunteerDbSeeder.OrganizerDtnId,
                QrTokenHash = "TEST-QR-GREEN-SUNDAY",
                ExpiresAt = DateTimeOffset.UtcNow.AddHours(1),
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            });
            db.AttendanceRecords.Add(new AttendanceRecord
            {
                Id = Guid.NewGuid(),
                AttendanceSessionId = sessionId,
                RegistrationId = Guid.Parse("55555555-5555-5555-5555-555555555501"),
                ActivityId = VolunteerDbSeeder.ActivityGreenSundayId,
                StudentId = VolunteerDbSeeder.StudentAnId,
                CheckedInAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        var studentToken = TestWebAppFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentToken);

        var response = await client.PostAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityGreenSundayId}/feedbacks",
            new CreateFeedbackRequest(5, "Hoạt động tổ chức chu đáo nhưng chưa chốt giờ."));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(400, problem.Status);
    }

    [Fact]
    public async Task SubmitFeedback_WhenStudentWasAbsent_Returns403()
    {
        await using var factory = new TestWebAppFactory();
        using var client = factory.CreateClient();

        // Sinh viên Chi được duyệt tham gia hoạt động đã chốt giờ nhưng VẮNG MẶT (không có AttendanceRecord)
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<VolunteerDbContext>();
            db.ActivityRegistrations.Add(new ActivityRegistration
            {
                Id = Guid.NewGuid(),
                ActivityId = VolunteerDbSeeder.ActivityLibrarySupportId,
                StudentId = VolunteerDbSeeder.StudentChiId,
                Status = RegistrationStatus.Approved,
                ReviewedByUserId = VolunteerDbSeeder.OrganizerClbId,
                ReviewedAt = DateTimeOffset.UtcNow.AddDays(-2),
                AwardedHours = 0m,
                IsCompleted = false,
                RegisteredAt = DateTimeOffset.UtcNow.AddDays(-3)
            });
            await db.SaveChangesAsync();
        }

        var absentStudentToken = TestWebAppFactory.CreateJwtToken(VolunteerDbSeeder.StudentChiId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", absentStudentToken);

        var response = await client.PostAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks",
            new CreateFeedbackRequest(4, "Em đăng ký nhưng hôm đó vắng mặt."));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(403, problem.Status);
    }

    [Fact]
    public async Task SubmitFeedback_WhenSubmittedTwice_FirstReturns201_SecondReturns409()
    {
        await using var factory = new TestWebAppFactory();
        using var client = factory.CreateClient();

        // Sinh viên Bình đã được duyệt, có mặt điểm danh QR, hoạt động đã chốt giờ
        var presentStudentToken = TestWebAppFactory.CreateJwtToken(VolunteerDbSeeder.StudentBinhId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", presentStudentToken);

        var firstResponse = await client.PostAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks",
            new CreateFeedbackRequest(5, "Khâu phân loại sách rất khoa học, anh chị hướng dẫn nhiệt tình."));

        Assert.Equal(HttpStatusCode.Created, firstResponse.StatusCode);
        var created = await firstResponse.Content.ReadFromJsonAsync<FeedbackDto>();
        Assert.NotNull(created);
        Assert.Equal(5, created.Rating);
        Assert.Equal("Trần Thị Bình", created.StudentName);
        Assert.Contains("nhiệt tình", created.Comment);

        // Gửi trùng lần 2 cho cùng hoạt động -> 409 Conflict
        var duplicateResponse = await client.PostAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks",
            new CreateFeedbackRequest(4, "Gửi lại lần thứ hai."));

        Assert.Equal(HttpStatusCode.Conflict, duplicateResponse.StatusCode);

        // BTC đúng đơn vị (CLB Cộng đồng) đọc được đúng 1 phản hồi; BTC khác đơn vị bị chặn 403
        var otherOrgToken = TestWebAppFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherOrgToken);
        var forbiddenList = await client.GetAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenList.StatusCode);

        var ownerOrgToken = TestWebAppFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerOrgToken);
        var list = await client.GetFromJsonAsync<PagedResult<FeedbackDto>>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks");

        Assert.NotNull(list);
        Assert.Equal(1, list.Total);
        Assert.Single(list.Items);
    }

    [Fact]
    public async Task GetReports_WhenDataIsEmpty_ReturnsZeros_And_ComputesMetricsWithOrgIsolation()
    {
        await using var factory = new TestWebAppFactory();
        using var client = factory.CreateClient();

        var emptyOrgId = Guid.Parse("11111111-1111-1111-1111-111111111199");
        var emptyOrganizerId = Guid.Parse("22222222-2222-2222-2222-222222222299");

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<VolunteerDbContext>();

            // Tạo thêm 1 đơn vị hoàn toàn trống (chưa có hoạt động nào)
            db.Organizations.Add(new Organization
            {
                Id = emptyOrgId,
                Code = "CLB-MOI",
                Name = "Câu lạc bộ Tình nguyện Trẻ",
                CreatedAt = DateTimeOffset.UtcNow
            });

            // Trên hoạt động Tủ sách cộng đồng: thêm 1 SV được duyệt nhưng vắng (Chi) và 1 SV tự hủy (An)
            db.ActivityRegistrations.AddRange(
                new ActivityRegistration
                {
                    Id = Guid.NewGuid(),
                    ActivityId = VolunteerDbSeeder.ActivityLibrarySupportId,
                    StudentId = VolunteerDbSeeder.StudentChiId,
                    Status = RegistrationStatus.Approved,
                    AwardedHours = 0m,
                    IsCompleted = false,
                    RegisteredAt = DateTimeOffset.UtcNow.AddDays(-5)
                },
                new ActivityRegistration
                {
                    Id = Guid.NewGuid(),
                    ActivityId = VolunteerDbSeeder.ActivityLibrarySupportId,
                    StudentId = VolunteerDbSeeder.StudentAnId,
                    Status = RegistrationStatus.Cancelled,
                    RegisteredAt = DateTimeOffset.UtcNow.AddDays(-5)
                });

            await db.SaveChangesAsync();
        }

        // 1. Dữ liệu trống cấp đơn vị (0 hoạt động)
        var emptyOrgToken = TestWebAppFactory.CreateJwtToken(emptyOrganizerId, "organizer", emptyOrgId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", emptyOrgToken);

        var emptyOrgReport = await client.GetFromJsonAsync<OrganizationReportDto>("/api/v1/reports/organization");
        Assert.NotNull(emptyOrgReport);
        Assert.Equal(0, emptyOrgReport.TotalActivities);
        Assert.Equal(0, emptyOrgReport.RegistrationCount);
        Assert.Equal(0, emptyOrgReport.PresentCount);
        Assert.Equal(0, emptyOrgReport.AbsentCount);
        Assert.Equal(0m, emptyOrgReport.TotalHours);
        Assert.Empty(emptyOrgReport.Activities);

        // 2. Dữ liệu trống cấp hoạt động (Hoạt động Ngày hội hiến máu chưa có đăng ký nào)
        var clbOrganizerToken = TestWebAppFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clbOrganizerToken);

        var emptyActivityReport = await client.GetFromJsonAsync<ActivityReportDto>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityBloodDonationId}/report");
        Assert.NotNull(emptyActivityReport);
        Assert.Equal(0, emptyActivityReport.RegistrationCount);
        Assert.Equal(0, emptyActivityReport.ApprovedCount);
        Assert.Equal(0, emptyActivityReport.PresentCount);
        Assert.Equal(0, emptyActivityReport.AbsentCount);
        Assert.Equal(0m, emptyActivityReport.TotalHours);

        // 3. Kiểm tra cách tính đăng ký / có mặt / vắng / tổng giờ trên hoạt động đã chốt giờ
        var finalizedReport = await client.GetFromJsonAsync<ActivityReportDto>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/report");
        Assert.NotNull(finalizedReport);
        Assert.Equal(2, finalizedReport.RegistrationCount); // Bình + Chi (không tính An đã hủy)
        Assert.Equal(2, finalizedReport.ApprovedCount);     // Bình + Chi
        Assert.Equal(1, finalizedReport.PresentCount);      // Chỉ Bình quét QR
        Assert.Equal(1, finalizedReport.AbsentCount);       // Chi được duyệt nhưng vắng
        Assert.Equal(3.5m, finalizedReport.TotalHours);     // 3.5 giờ của Bình

        // 4. Cô lập đơn vị: BTC CLB Cộng đồng không được xem thống kê hoạt động của Đội TN
        var crossOrgResp = await client.GetAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityGreenSundayId}/report");
        Assert.Equal(HttpStatusCode.Forbidden, crossOrgResp.StatusCode);
    }
}
