using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Xml.Linq;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

public sealed class ActivityManagementAndExportTests
{
    private const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    [Fact]
    public async Task CreateUpdateAndStatus_EnforcesRolesOwnershipValidationAndStateTransitions()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var validStart = new DateTimeOffset(2027, 2, 10, 7, 30, 0, TimeSpan.FromHours(7));
        var validCreateBody = new
        {
            title = "Hỗ trợ ngày hội STEM thiếu nhi",
            description = "Hướng dẫn các em học sinh trải nghiệm khoa học.",
            category = "Giáo dục",
            location = "Nhà văn hóa Thanh niên",
            startsAt = validStart,
            endsAt = validStart.AddHours(4),
            registrationDeadline = validStart.AddDays(-2),
            capacity = 30,
            expectedHours = 4.0m,
            status = "draft",
            organizationId = VolunteerDbSeeder.OrgCommunityClubId.ToString() // cố tình giả mạo orgId trong body -> phải bị bỏ qua
        };

        // 1. Chưa đăng nhập -> 401
        var unauthResp = await client.PostAsJsonAsync("/api/v1/activities", validCreateBody);
        Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

        // 2. Sinh viên -> 403
        var studentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentToken);
        var studentCreateResp = await client.PostAsJsonAsync("/api/v1/activities", validCreateBody);
        Assert.Equal(HttpStatusCode.Forbidden, studentCreateResp.StatusCode);

        // 3. BTC Đội TN tạo bản nháp thành công -> OrganizationId lấy từ claim JWT (Đội TN), không lấy từ body giả mạo
        var dtnToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);

        var createResp = await client.PostAsJsonAsync("/api/v1/activities", validCreateBody);
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var created = await createResp.Content.ReadFromJsonAsync<ActivityDetailDto>();
        Assert.NotNull(created);
        Assert.Equal("draft", created.Status);
        Assert.Equal(VolunteerDbSeeder.OrgVolunteerTeamId.ToString(), created.OrganizationId);
        Assert.Equal("Đội tình nguyện sinh viên", created.OrganizationName);
        Assert.Equal(0, created.ApprovedCount);

        // 4. Không được tạo trực tiếp ở trạng thái completed hoặc thời gian ngược
        var invalidStatusResp = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Hoạt động hoàn thành giả",
            description = "Test",
            category = "Cộng đồng",
            location = "Sảnh A",
            startsAt = validStart,
            endsAt = validStart.AddHours(2),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 10,
            expectedHours = 2m,
            status = "completed"
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidStatusResp.StatusCode);

        var invalidDateResp = await client.PostAsJsonAsync("/api/v1/activities", new
        {
            title = "Hoạt động sai ngày",
            description = "Test",
            category = "Cộng đồng",
            location = "Sảnh A",
            startsAt = validStart,
            endsAt = validStart.AddHours(-1),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 10,
            expectedHours = 2m,
            status = "open"
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidDateResp.StatusCode);

        // 5. BTC khác đơn vị không được sửa hoặc đổi trạng thái -> 403
        var clbToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clbToken);

        var crossOrgPut = await client.PutAsJsonAsync($"/api/v1/activities/{created.Id}", new
        {
            title = "Sửa trộm",
            description = "Test",
            category = "Giáo dục",
            location = "Sân trường",
            startsAt = validStart,
            endsAt = validStart.AddHours(3),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 20,
            expectedHours = 3m
        });
        Assert.Equal(HttpStatusCode.Forbidden, crossOrgPut.StatusCode);

        var crossOrgPatch = await client.PatchAsJsonAsync(
            $"/api/v1/activities/{created.Id}/status",
            new { status = "open" });
        Assert.Equal(HttpStatusCode.Forbidden, crossOrgPatch.StatusCode);

        // 6. Chủ sở hữu cập nhật chi tiết -> SearchText cũng phải được cập nhật theo tiêu đề mới
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);
        var updateResp = await client.PutAsJsonAsync($"/api/v1/activities/{created.Id}", new
        {
            title = "Lớp học robot thiện nguyện",
            description = "Hướng dẫn lập trình robot cho học sinh vùng ven.",
            category = "Giáo dục",
            location = "Trung tâm học tập cộng đồng",
            startsAt = validStart,
            endsAt = validStart.AddHours(5),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 25,
            expectedHours = 5.0m
        });
        Assert.Equal(HttpStatusCode.OK, updateResp.StatusCode);
        var updated = await updateResp.Content.ReadFromJsonAsync<ActivityDetailDto>();
        Assert.NotNull(updated);
        Assert.Equal("Lớp học robot thiện nguyện", updated.Title);
        Assert.Equal(25, updated.Capacity);

        // 7. Vòng đời trạng thái hợp lệ: draft -> open -> closed -> open -> cancelled; cấm nhảy sang completed
        var directCompleted = await client.PatchAsJsonAsync(
            $"/api/v1/activities/{created.Id}/status",
            new { status = "completed" });
        Assert.Equal(HttpStatusCode.BadRequest, directCompleted.StatusCode);

        var publishResp = await client.PatchAsJsonAsync(
            $"/api/v1/activities/{created.Id}/status",
            new { status = "open" });
        Assert.Equal(HttpStatusCode.OK, publishResp.StatusCode);

        // Sau khi open, sinh viên tìm thấy theo từ khóa không dấu mới
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentToken);
        var studentSearch = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?search=robot%20thien%20nguyen");
        Assert.NotNull(studentSearch);
        Assert.Single(studentSearch.Items);
        Assert.Equal(created.Id, studentSearch.Items[0].Id);

        // Thêm 2 đơn đã duyệt vào hoạt động mới -> giảm capacity xuống 1 phải báo 409
        var createdGuid = Guid.Parse(created.Id);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var r1 = ActivityRegistration.CreatePending(createdGuid, VolunteerDbSeeder.StudentAnId, DateTimeOffset.UtcNow);
            r1.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow);
            var r2 = ActivityRegistration.CreatePending(createdGuid, VolunteerDbSeeder.StudentBinhId, DateTimeOffset.UtcNow);
            r2.Approve(VolunteerDbSeeder.OrganizerDtnId, null, DateTimeOffset.UtcNow);
            db.ActivityRegistrations.AddRange(r1, r2);
            await db.SaveChangesAsync();
        }

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", dtnToken);
        var shrinkCapacityResp = await client.PutAsJsonAsync($"/api/v1/activities/{created.Id}", new
        {
            title = "Lớp học robot thiện nguyện",
            description = "Cập nhật sức chứa nhỏ hơn số đã duyệt.",
            category = "Giáo dục",
            location = "Trung tâm học tập cộng đồng",
            startsAt = validStart,
            endsAt = validStart.AddHours(5),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 1,
            expectedHours = 5.0m
        });
        Assert.Equal(HttpStatusCode.Conflict, shrinkCapacityResp.StatusCode);

        // Open -> Closed -> Open -> Cancelled
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync($"/api/v1/activities/{created.Id}/status", new { status = "closed" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync($"/api/v1/activities/{created.Id}/status", new { status = "open" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.PatchAsJsonAsync($"/api/v1/activities/{created.Id}/status", new { status = "cancelled" })).StatusCode);

        // Đã hủy hoặc đã hoàn thành -> không được sửa hay chuyển trạng thái nữa (409)
        var editCancelled = await client.PutAsJsonAsync($"/api/v1/activities/{created.Id}", new
        {
            title = "Không được sửa sau hủy",
            description = "Test",
            category = "Giáo dục",
            location = "Sảnh",
            startsAt = validStart,
            endsAt = validStart.AddHours(4),
            registrationDeadline = validStart.AddDays(-1),
            capacity = 25,
            expectedHours = 4m
        });
        Assert.Equal(HttpStatusCode.Conflict, editCancelled.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PatchAsJsonAsync($"/api/v1/activities/{created.Id}/status", new { status = "open" })).StatusCode);

        // Hoạt động đã completed (Tủ sách cộng đồng thuộc CLB) -> 409 nếu sửa hoặc đổi status
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", clbToken);
        Assert.Equal(HttpStatusCode.Conflict, (await client.PatchAsJsonAsync(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityLibrarySupportId}/status",
            new { status = "open" })).StatusCode);
    }

    [Fact]
    public async Task ExportActivityXlsx_EnforcesSecurity_MatchesReportMetrics_AndNeutralizesFormulas()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var dangerousStudentId = Guid.Parse("33333333-3333-3333-3333-333333333399");
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var formulaStudent = User.CreateStudent(
                "=cmd|'/C calc'!A0",
                "SVFORMULA1",
                "formula.student@student.uni.edu.vn",
                "hash",
                DateTimeOffset.UtcNow,
                dangerousStudentId);
            formulaStudent.UpdateProfile("=cmd|'/C calc'!A0", "CNTT-K22", "Công nghệ thông tin", null, DateTimeOffset.UtcNow);
            db.Users.Add(formulaStudent);

            var regManual = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                dangerousStudentId,
                DateTimeOffset.UtcNow.AddDays(-5));
            regManual.Approve(VolunteerDbSeeder.OrganizerClbId, null, DateTimeOffset.UtcNow.AddDays(-4));
            regManual.SetManualAttendance(AttendanceStatus.Present, DateTimeOffset.UtcNow.AddDays(-2));
            regManual.FinalizeAttendanceAndHours(3.5m, 4.0m, DateTimeOffset.UtcNow.AddDays(-1));

            var regAbsent = ActivityRegistration.CreatePending(
                VolunteerDbSeeder.ActivityLibrarySupportId,
                VolunteerDbSeeder.StudentChiId,
                DateTimeOffset.UtcNow.AddDays(-5));
            regAbsent.Approve(VolunteerDbSeeder.OrganizerClbId, null, DateTimeOffset.UtcNow.AddDays(-4));

            db.ActivityRegistrations.AddRange(regManual, regAbsent);
            await db.SaveChangesAsync();
        }

        var activityId = VolunteerDbSeeder.ActivityLibrarySupportId;

        // 1. 401 unauth & 403 student & 403 cross-org
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync($"/api/v1/activities/{activityId}/export")).StatusCode);

        var studentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentBinhId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/activities/{activityId}/export")).StatusCode);

        var otherOrgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherOrgToken);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync($"/api/v1/activities/{activityId}/export")).StatusCode);

        // 2. Owner organizer fetches report JSON + export XLSX and compares parity
        var ownerToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);

        var report = await client.GetFromJsonAsync<ActivityReportDto>($"/api/v1/activities/{activityId}/report");
        Assert.NotNull(report);
        Assert.Equal(3, report.ApprovedCount);
        Assert.Equal(2, report.PresentCount); // Bình (3.5h) + dangerousStudent (4.0h)
        Assert.Equal(1, report.AbsentCount);
        Assert.Equal(7.5m, report.TotalHours);

        var exportResp = await client.GetAsync($"/api/v1/activities/{activityId}/export");
        Assert.Equal(HttpStatusCode.OK, exportResp.StatusCode);
        Assert.Equal(XlsxContentType, exportResp.Content.Headers.ContentType?.MediaType);
        Assert.NotNull(exportResp.Content.Headers.ContentDisposition);

        var xlsxBytes = await exportResp.Content.ReadAsByteArrayAsync();
        Assert.True(xlsxBytes.Length > 200);

        using var ms = new MemoryStream(xlsxBytes);
        using var zip = new ZipArchive(ms, ZipArchiveMode.Read);
        Assert.NotNull(zip.GetEntry("[Content_Types].xml"));
        var workbookEntry = zip.GetEntry("xl/workbook.xml");
        Assert.NotNull(workbookEntry);
        var sheet1Entry = zip.GetEntry("xl/worksheets/sheet1.xml");
        var sheet2Entry = zip.GetEntry("xl/worksheets/sheet2.xml");
        var sheet3Entry = zip.GetEntry("xl/worksheets/sheet3.xml");
        Assert.NotNull(sheet1Entry);
        Assert.NotNull(sheet2Entry);
        Assert.NotNull(sheet3Entry);

        XDocument workbookDoc;
        XDocument sheet1Doc;
        XDocument sheet2Doc;
        XDocument sheet3Doc;
        using (var wb = workbookEntry!.Open())
        {
            workbookDoc = XDocument.Load(wb);
        }
        using (var s1 = sheet1Entry!.Open())
        {
            sheet1Doc = XDocument.Load(s1);
        }
        using (var s2 = sheet2Entry!.Open())
        {
            sheet2Doc = XDocument.Load(s2);
        }
        using (var s3 = sheet3Entry!.Open())
        {
            sheet3Doc = XDocument.Load(s3);
        }

        XNamespace ss = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        var sheetNames = workbookDoc.Descendants(ss + "sheet").Select(s => s.Attribute("name")?.Value).ToList();
        Assert.Equal(["TongQuan", "DanhSachSinhVien", "ThongKeKhoa"], sheetNames);

        var sheet1Text = string.Join("|", sheet1Doc.Descendants(ss + "t").Select(t => t.Value));
        var sheet1Values = sheet1Doc.Descendants(ss + "v").Select(v => v.Value).ToList();

        Assert.Contains(report.ActivityTitle, sheet1Text);
        Assert.Contains("3", sheet1Values);   // ApprovedCount / RegistrationCount
        Assert.Contains("2", sheet1Values);   // PresentCount
        Assert.Contains("1", sheet1Values);   // AbsentCount
        Assert.Contains("7.5", sheet1Values); // TotalHours

        var sheet2Texts = sheet2Doc.Descendants(ss + "t").Select(t => t.Value).ToList();
        Assert.Contains("Trần Thị Bình", sheet2Texts);
        Assert.Contains("Lê Hoàng Chi", sheet2Texts);

        // Chống CSV/Formula Injection: giá trị bắt đầu bằng '=' phải được prefix nháy đơn "'"
        Assert.Contains("'=cmd|'/C calc'!A0", sheet2Texts);
        Assert.DoesNotContain(sheet2Texts, t => t.StartsWith('='));

        var sheet3Texts = sheet3Doc.Descendants(ss + "t").Select(t => t.Value).ToList();
        var sheet3Values = sheet3Doc.Descendants(ss + "v").Select(v => v.Value).ToList();
        Assert.Contains("Khoa", sheet3Texts);
        Assert.Contains("Lop", sheet3Texts);
        Assert.Contains("Công nghệ thông tin", sheet3Texts);
        Assert.Contains("CNTT-K22", sheet3Texts);
        Assert.Contains("Chua cap nhat", sheet3Texts);
        Assert.Contains("4.0", sheet3Values);
        Assert.Contains("3.5", sheet3Values);
    }
}
