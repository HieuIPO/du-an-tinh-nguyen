using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Students;

namespace Volunteer.Tests;

public sealed class StudentManagementAndAuthFlowTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task ImportCsv_BulkSendInitialPasswords_MustChangePasswordEnforcement_AndChangePasswordFlow()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();

        // 1. Đăng nhập Ban tổ chức bằng email
        var orgLoginResp = await orgClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest("btc.doitinhnguyen@volunteer.local", "Organizer@123"));
        Assert.Equal(HttpStatusCode.OK, orgLoginResp.StatusCode);
        var orgTokens = await orgLoginResp.Content.ReadFromJsonAsync<AuthTokensResponse>(JsonOptions);
        orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens!.AccessToken);

        // 2. Tải file mẫu .xlsx
        var templateResp = await orgClient.GetAsync("/api/v1/students/import-template");
        Assert.Equal(HttpStatusCode.OK, templateResp.StatusCode);
        var templateBytes = await templateResp.Content.ReadAsByteArrayAsync();
        Assert.True(templateBytes.Length > 100);

        // 3a. Import file CSV có dòng trùng MSSV + dòng sai email -> All-or-Nothing phải từ chối 400 và không tạo tài khoản nào
        var invalidCsv = """
            MaSinhVien,HoTen,Email,Lop,Khoa,SoDienThoai
            23110001,Nguyễn Văn Hùng,hung.23110001@student.uni.edu.vn,CNTT23A,Công nghệ Thông tin,0912345678
            23110002,Trần Thị Mai,mai.23110002@student.uni.edu.vn,QTKD23B,Quản trị Kinh doanh,0987654321
            23110001,Trùng MSSV,dup.23110001@student.uni.edu.vn,CNTT23A,CNTT,
            23110003,Sai Email,khong-hop-le,CNTT23A,CNTT,
            """;

        using (var invalidForm = new MultipartFormDataContent())
        {
            var invalidContent = new ByteArrayContent(Encoding.UTF8.GetBytes(invalidCsv));
            invalidContent.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
            invalidForm.Add(invalidContent, "file", "danh-sach-loi.csv");

            var rejectedResp = await orgClient.PostAsync("/api/v1/students/import", invalidForm);
            Assert.Equal(HttpStatusCode.BadRequest, rejectedResp.StatusCode);
            var problemBody = await rejectedResp.Content.ReadAsStringAsync();
            Assert.Contains("23110001", problemBody);
        }

        // 3b. Import file CSV sạch gồm 2 dòng hợp lệ -> thành công 200
        var validCsv = """
            MaSinhVien,HoTen,Email,Lop,Khoa,SoDienThoai
            23110001,Nguyễn Văn Hùng,hung.23110001@student.uni.edu.vn,CNTT23A,Công nghệ Thông tin,0912345678
            23110002,Trần Thị Mai,mai.23110002@student.uni.edu.vn,QTKD23B,Quản trị Kinh doanh,0987654321
            """;

        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(Encoding.UTF8.GetBytes(validCsv));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("text/csv");
        form.Add(fileContent, "file", "danh-sach.csv");

        var importResp = await orgClient.PostAsync("/api/v1/students/import", form);
        Assert.Equal(HttpStatusCode.OK, importResp.StatusCode);
        var importResult = await importResp.Content.ReadFromJsonAsync<ImportStudentsResult>(JsonOptions);
        Assert.NotNull(importResult);
        Assert.Equal(2, importResult.TotalRows);
        Assert.Equal(2, importResult.CreatedCount);
        Assert.Equal(0, importResult.FailedCount);

        // 4. Giả lập 1 email gửi lỗi và 1 email gửi thành công khi gửi hàng loạt lần đầu
        factory.Emails.ShouldFailForEmail = email => email.Contains("mai.23110002", StringComparison.OrdinalIgnoreCase);

        var sendResp = await orgClient.PostAsJsonAsync("/api/v1/students/send-initial-passwords", new SendInitialPasswordsRequest("unsent"));
        Assert.Equal(HttpStatusCode.OK, sendResp.StatusCode);
        var sendResult = await sendResp.Content.ReadFromJsonAsync<SendInitialPasswordsResult>(JsonOptions);
        Assert.NotNull(sendResult);
        Assert.Equal(2, sendResult.TotalTargeted);
        Assert.Equal(1, sendResult.SentCount);
        Assert.Equal(1, sendResult.FailedCount);

        var hungEmail = Assert.Single(factory.Emails.SentEmails, e => e.ToEmail == "hung.23110001@student.uni.edu.vn");
        Assert.Equal("initial", hungEmail.Kind);
        Assert.Equal("23110001", hungEmail.LoginIdentifier);

        // 5. Gửi lại cho dòng lỗi sau khi khắc phục SMTP
        factory.Emails.ShouldFailForEmail = null;
        var retryResp = await orgClient.PostAsJsonAsync("/api/v1/students/send-initial-passwords", new SendInitialPasswordsRequest("failed"));
        Assert.Equal(HttpStatusCode.OK, retryResp.StatusCode);
        var retryResult = await retryResp.Content.ReadFromJsonAsync<SendInitialPasswordsResult>(JsonOptions);
        Assert.NotNull(retryResult);
        Assert.Equal(1, retryResult.TotalTargeted);
        Assert.Equal(1, retryResult.SentCount);
        Assert.Equal(0, retryResult.FailedCount);

        // 6. Sinh viên đăng nhập bằng Mã sinh viên + mật khẩu tạm -> MustChangePassword = true
        using var studentClient = factory.CreateClient();
        var svLoginResp = await studentClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest("23110001", hungEmail.TemporaryPassword));
        Assert.Equal(HttpStatusCode.OK, svLoginResp.StatusCode);
        var svTokens = await svLoginResp.Content.ReadFromJsonAsync<AuthTokensResponse>(JsonOptions);
        Assert.NotNull(svTokens);
        Assert.True(svTokens.MustChangePassword);

        studentClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", svTokens.AccessToken);

        // 7. Khi chưa đổi mật khẩu, gọi API nghiệp vụ phải bị chặn 403
        var blockedActivitiesResp = await studentClient.GetAsync("/api/v1/activities");
        Assert.Equal(HttpStatusCode.Forbidden, blockedActivitiesResp.StatusCode);

        // 8. Đổi mật khẩu lần đầu -> trả token mới với MustChangePassword = false và mở khóa API
        var changeResp = await studentClient.PostAsJsonAsync("/api/v1/auth/change-password",
            new ChangePasswordRequest(hungEmail.TemporaryPassword, "MatKhauMoi@2026"));
        Assert.Equal(HttpStatusCode.OK, changeResp.StatusCode);
        var freshTokens = await changeResp.Content.ReadFromJsonAsync<AuthTokensResponse>(JsonOptions);
        Assert.NotNull(freshTokens);
        Assert.False(freshTokens.MustChangePassword);

        studentClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", freshTokens.AccessToken);
        var allowedActivitiesResp = await studentClient.GetAsync("/api/v1/activities");
        Assert.Equal(HttpStatusCode.OK, allowedActivitiesResp.StatusCode);

        // 9. Sinh viên đã đổi mật khẩu thì gửi hàng loạt "unsent" không làm ghi đè mật khẩu
        var secondBulkResp = await orgClient.PostAsJsonAsync("/api/v1/students/send-initial-passwords", new SendInitialPasswordsRequest("unsent"));
        var secondBulk = await secondBulkResp.Content.ReadFromJsonAsync<SendInitialPasswordsResult>(JsonOptions);
        Assert.NotNull(secondBulk);
        Assert.Equal(0, secondBulk.TotalTargeted);
    }

    [Fact]
    public async Task ImportXlsxTemplate_And_ForgotAndAdminResetPasswordFlows_WorkEndToEnd()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var orgClient = factory.CreateClient();

        var orgLoginResp = await orgClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest("btc.doitinhnguyen@volunteer.local", "Organizer@123"));
        var orgTokens = await orgLoginResp.Content.ReadFromJsonAsync<AuthTokensResponse>(JsonOptions);
        orgClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens!.AccessToken);

        // 1. Dùng chính file mẫu .xlsx tải về để upload import
        var templateBytes = await orgClient.GetByteArrayAsync("/api/v1/students/import-template");
        using var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(templateBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        form.Add(fileContent, "file", "mau-nhap-sinh-vien.xlsx");

        var importResp = await orgClient.PostAsync("/api/v1/students/import", form);
        Assert.Equal(HttpStatusCode.OK, importResp.StatusCode);
        var importResult = await importResp.Content.ReadFromJsonAsync<ImportStudentsResult>(JsonOptions);
        Assert.NotNull(importResult);
        Assert.Equal(2, importResult.CreatedCount);
        Assert.Equal(0, importResult.FailedCount);

        // 2. Lấy danh sách sinh viên có phân trang & thống kê
        var listResp = await orgClient.GetAsync("/api/v1/students?q=22110101");
        Assert.Equal(HttpStatusCode.OK, listResp.StatusCode);
        var list = await listResp.Content.ReadFromJsonAsync<StudentManagementListResponse>(JsonOptions);
        Assert.NotNull(list);
        var targetStudent = Assert.Single(list.Students.Items);
        Assert.Equal("22110101", targetStudent.StudentCode);
        Assert.Equal("unsent", targetStudent.PasswordStatus);

        // 3. Admin cấp lại mật khẩu cho sinh viên
        var adminResetResp = await orgClient.PostAsync($"/api/v1/students/{targetStudent.Id}/reset-password", null);
        Assert.Equal(HttpStatusCode.OK, adminResetResp.StatusCode);
        var adminReset = await adminResetResp.Content.ReadFromJsonAsync<ResetStudentPasswordResult>(JsonOptions);
        Assert.NotNull(adminReset);
        Assert.True(adminReset.EmailSent);

        var resetEmail1 = Assert.Single(factory.Emails.SentEmails, e => e.ToEmail == targetStudent.Email);
        Assert.Equal("reset", resetEmail1.Kind);

        // 4. Sinh viên tự thao tác Quên mật khẩu bằng MSSV
        using var anonClient = factory.CreateClient();
        var forgotResp = await anonClient.PostAsJsonAsync("/api/v1/auth/forgot-password", new ForgotPasswordRequest("22110101"));
        Assert.Equal(HttpStatusCode.OK, forgotResp.StatusCode);

        var resetEmails = factory.Emails.SentEmails.Where(e => e.ToEmail == targetStudent.Email).ToList();
        Assert.Equal(2, resetEmails.Count);
        var latestTempPassword = resetEmails.Last().TemporaryPassword;

        // Đăng nhập bằng mật khẩu mới từ Forgot Password
        var loginResp = await anonClient.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest("22110101", latestTempPassword));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = await loginResp.Content.ReadFromJsonAsync<AuthTokensResponse>(JsonOptions);
        Assert.True(tokens!.MustChangePassword);
    }
}
