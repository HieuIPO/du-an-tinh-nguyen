using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Common;
using Volunteer.Application.Feedbacks;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

public sealed class FeedbacksAndReportsApiTests
{
    [Fact]
    public async Task SubmitFeedback_WhenActivityNotFinalized_Returns400()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        // Đánh dấu Sinh viên An có mặt ở hoạt động Chủ nhật xanh (đang mở, CHƯA chốt giờ)
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var regAn = await db.ActivityRegistrations.SingleAsync(
                r => r.ActivityId == VolunteerDbSeeder.ActivityGreenSundayId
                    && r.StudentId == VolunteerDbSeeder.StudentAnId);
            regAn.MarkPresentByQr(DateTimeOffset.UtcNow);
            await db.SaveChangesAsync();
        }

        var studentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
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
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        // Sinh viên Chi được duyệt tham gia hoạt động đã chốt giờ nhưng VẮNG MẶT
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var regChi = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                VolunteerDbSeeder.StudentChiId,
                DateTimeOffset.UtcNow.AddDays(-3));
            regChi.Approve(
                VolunteerDbSeeder.OrganizerClbId,
                null,
                DateTimeOffset.UtcNow.AddDays(-2));
            db.ActivityRegistrations.Add(regChi);
            await db.SaveChangesAsync();
        }

        var absentStudentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentChiId, "student");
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
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        // Sinh viên Bình đã được duyệt, có mặt điểm danh QR, hoạt động đã chốt giờ
        var presentStudentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentBinhId, "student");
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
        var otherOrgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherOrgToken);
        var forbiddenList = await client.GetAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenList.StatusCode);

        var ownerOrgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerOrgToken);
        var list = await client.GetFromJsonAsync<PagedResult<FeedbackDto>>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks");

        Assert.NotNull(list);
        Assert.Equal(1, list.TotalCount);
        Assert.Single(list.Items);
    }

    [Fact]
    public async Task GetReports_WhenDataIsEmpty_ReturnsZeros_And_ComputesMetricsWithOrgIsolation()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var emptyOrgId = Guid.Parse("11111111-1111-1111-1111-111111111199");
        var emptyOrganizerId = Guid.Parse("22222222-2222-2222-2222-222222222299");

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

            // Tạo thêm 1 đơn vị hoàn toàn trống (chưa có hoạt động nào)
            db.Organizations.Add(Organization.Create(
                "CLB-MOI",
                "Câu lạc bộ Tình nguyện Trẻ",
                null,
                DateTimeOffset.UtcNow,
                emptyOrgId));

            // Trên hoạt động Tủ sách cộng đồng: thêm 1 SV được duyệt nhưng vắng (Chi) và 1 SV tự hủy (An)
            var regChi = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                VolunteerDbSeeder.StudentChiId,
                DateTimeOffset.UtcNow.AddDays(-5));
            regChi.Approve(
                VolunteerDbSeeder.OrganizerClbId,
                null,
                DateTimeOffset.UtcNow.AddDays(-4));

            var regAn = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                VolunteerDbSeeder.StudentAnId,
                DateTimeOffset.UtcNow.AddDays(-5));
            regAn.Cancel(DateTimeOffset.UtcNow.AddDays(-4));

            db.ActivityRegistrations.AddRange(regChi, regAn);

            await db.SaveChangesAsync();
        }

        // 1. Dữ liệu trống cấp đơn vị (0 hoạt động)
        var emptyOrgToken = VolunteerWebApplicationFactory.CreateJwtToken(emptyOrganizerId, "organizer", emptyOrgId);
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
        var clbOrganizerToken = VolunteerWebApplicationFactory.CreateJwtToken(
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
        Assert.Equal(1, finalizedReport.PresentCount);      // Chỉ Bình có mặt
        Assert.Equal(1, finalizedReport.AbsentCount);       // Chi được duyệt nhưng vắng
        Assert.Equal(3.5m, finalizedReport.TotalHours);     // 3.5 giờ của Bình

        // 4. Cô lập đơn vị: BTC CLB Cộng đồng không được xem thống kê hoạt động của Đội TN
        var crossOrgResp = await client.GetAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityGreenSundayId}/report");
        Assert.Equal(HttpStatusCode.Forbidden, crossOrgResp.StatusCode);
    }

    [Fact]
    public async Task SubmitFeedback_WhenManualPresentMarked_Returns201_And_CountsInReport()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var regChi = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                VolunteerDbSeeder.StudentChiId,
                DateTimeOffset.UtcNow.AddDays(-5));
            regChi.Approve(VolunteerDbSeeder.OrganizerClbId, null, DateTimeOffset.UtcNow.AddDays(-4));
            regChi.SetManualAttendance(
                Volunteer.Domain.Enums.AttendanceStatus.Present,
                DateTimeOffset.UtcNow.AddDays(-2));
            regChi.FinalizeAttendanceAndHours(3.5m, null, DateTimeOffset.UtcNow.AddDays(-1));
            db.ActivityRegistrations.Add(regChi);
            await db.SaveChangesAsync();
        }

        var chiToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentChiId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", chiToken);

        var fbResp = await client.PostAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/feedbacks",
            new CreateFeedbackRequest(5, "Điểm danh thủ công vẫn gửi được đánh giá."));
        Assert.Equal(HttpStatusCode.Created, fbResp.StatusCode);

        var clbToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clbToken);

        var report = await client.GetFromJsonAsync<ActivityReportDto>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/report");
        Assert.NotNull(report);
        Assert.Equal(2, report.ApprovedCount);
        Assert.Equal(2, report.PresentCount); // Bình (QR) + Chi (manual)
        Assert.Equal(0, report.AbsentCount);
        Assert.Equal(7.0m, report.TotalHours);
    }
}
