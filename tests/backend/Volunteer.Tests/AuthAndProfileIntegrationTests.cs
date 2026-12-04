using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Profile;

namespace Volunteer.Tests;

public sealed class AuthAndProfileIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task RegisterStudent_ValidRequest_Returns201WithoutTokens_AndDuplicateReturns409()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var request = new RegisterStudentRequest(
            "Nguyễn Trung Hậu",
            "SV20269999",
            "hau.sv@example.edu.vn",
            "MatKhau123");

        var createResponse = await client.PostAsJsonAsync("/api/v1/auth/register", request);
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);

        var bodyJson = await createResponse.Content.ReadAsStringAsync();
        Assert.DoesNotContain("accessToken", bodyJson, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("refreshToken", bodyJson, StringComparison.OrdinalIgnoreCase);

        var createdUser = JsonSerializer.Deserialize<RegisteredUserResponse>(bodyJson, JsonOptions);
        Assert.NotNull(createdUser);
        Assert.Equal("student", createdUser.Role);
        Assert.Equal("SV20269999", createdUser.StudentCode);

        var duplicateEmailResponse = await client.PostAsJsonAsync("/api/v1/auth/register",
            request with { StudentCode = "SV20268888", Email = "HAU.SV@EXAMPLE.EDU.VN" });
        Assert.Equal(HttpStatusCode.Conflict, duplicateEmailResponse.StatusCode);

        var duplicateCodeResponse = await client.PostAsJsonAsync("/api/v1/auth/register",
            request with { StudentCode = "sv20269999", Email = "other.sv@example.edu.vn" });
        Assert.Equal(HttpStatusCode.Conflict, duplicateCodeResponse.StatusCode);
    }

    [Fact]
    public async Task RegisterStudent_InvalidFields_Returns400ProblemDetails()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var invalidCodeResponse = await client.PostAsJsonAsync("/api/v1/auth/register",
            new RegisterStudentRequest("Sinh Vien", "SV-01", "valid@example.edu.vn", "Password123"));
        Assert.Equal(HttpStatusCode.BadRequest, invalidCodeResponse.StatusCode);

        var shortPasswordResponse = await client.PostAsJsonAsync("/api/v1/auth/register",
            new RegisterStudentRequest("Sinh Vien", "SV202601", "valid2@example.edu.vn", "1234567"));
        Assert.Equal(HttpStatusCode.BadRequest, shortPasswordResponse.StatusCode);
    }

    [Fact]
    public async Task Login_AndMe_ReturnsVerifiedIdentityForStudentAndOrganizer()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var studentTokens = await LoginAsync(client, "sinhvien.mau@volunteer.local", "Student@123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentTokens.AccessToken);

        var studentMe = await client.GetFromJsonAsync<AuthMeResponse>("/api/v1/auth/me");
        Assert.NotNull(studentMe);
        Assert.Equal("student", studentMe.Role);
        Assert.Null(studentMe.OrganizationId);

        var orgTokens = await LoginAsync(client, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", orgTokens.AccessToken);

        var orgMe = await client.GetFromJsonAsync<AuthMeResponse>("/api/v1/auth/me");
        Assert.NotNull(orgMe);
        Assert.Equal("organizer", orgMe.Role);
        Assert.False(string.IsNullOrWhiteSpace(orgMe.OrganizationId));
        Assert.Equal("Đội tình nguyện sinh viên", orgMe.OrganizationName);
    }

    [Fact]
    public async Task Login_WrongPassword_Returns401WithTraceId()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var response = await client.PostAsJsonAsync("/api/v1/auth/login",
            new LoginRequest("sinhvien.mau@volunteer.local", "WrongPassword!"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        Assert.Contains("traceId", json);
    }

    [Fact]
    public async Task Refresh_RotatesToken_AndReuseRevokesEntireTokenFamily()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var initial = await LoginAsync(client, "sinhvien.mau@volunteer.local", "Student@123");

        var refresh1Response = await client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest(initial.RefreshToken));
        Assert.Equal(HttpStatusCode.OK, refresh1Response.StatusCode);
        var rotated = await refresh1Response.Content.ReadFromJsonAsync<AuthTokensResponse>();
        Assert.NotNull(rotated);
        Assert.NotEqual(initial.RefreshToken, rotated.RefreshToken);

        // Reuse token cũ -> bị từ chối và thu hồi toàn bộ chuỗi family.
        var reuseResponse = await client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest(initial.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, reuseResponse.StatusCode);

        // Token mới nhất trong cùng family cũng bị thu hồi theo.
        var compromisedFollowUp = await client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest(rotated.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, compromisedFollowUp.StatusCode);
    }

    [Fact]
    public async Task Logout_RevokesOwnToken_AndRejectsOtherUserTokenWith403()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var studentTokens = await LoginAsync(client, "sinhvien.mau@volunteer.local", "Student@123");
        var orgTokens = await LoginAsync(client, "btc.doitinhnguyen@volunteer.local", "Organizer@123");

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentTokens.AccessToken);

        // Không được thu hồi refresh token của người khác.
        var hijackLogout = await client.PostAsJsonAsync("/api/v1/auth/logout",
            new LogoutRequest(orgTokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Forbidden, hijackLogout.StatusCode);

        // Tự logout token của mình -> 204 và sau đó không refresh lại được nữa.
        var ownLogout = await client.PostAsJsonAsync("/api/v1/auth/logout",
            new LogoutRequest(studentTokens.RefreshToken));
        Assert.Equal(HttpStatusCode.NoContent, ownLogout.StatusCode);

        var refreshAfterLogout = await client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest(studentTokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, refreshAfterLogout.StatusCode);
    }

    [Fact]
    public async Task ChangePassword_RevokesExistingRefreshTokens_AndRequiresNewPassword()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        await client.PostAsJsonAsync("/api/v1/auth/register",
            new RegisterStudentRequest("Trần Văn Bảo", "SV20267777", "bao.sv@example.edu.vn", "OldPass123"));

        var tokens = await LoginAsync(client, "bao.sv@example.edu.vn", "OldPass123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        var changeResponse = await client.PostAsJsonAsync("/api/v1/auth/change-password",
            new ChangePasswordRequest("OldPass123", "NewPass456"));
        Assert.Equal(HttpStatusCode.NoContent, changeResponse.StatusCode);

        // Refresh token cũ phải bị thu hồi ngay sau khi đổi mật khẩu.
        var refreshAfterChange = await client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest(tokens.RefreshToken));
        Assert.Equal(HttpStatusCode.Unauthorized, refreshAfterChange.StatusCode);

        // Mật khẩu cũ không đăng nhập được nữa, mật khẩu mới đăng nhập thành công.
        var oldLogin = await client.PostAsJsonAsync("/api/v1/auth/login",
            new LoginRequest("bao.sv@example.edu.vn", "OldPass123"));
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);

        var newTokens = await LoginAsync(client, "bao.sv@example.edu.vn", "NewPass456");
        Assert.False(string.IsNullOrWhiteSpace(newTokens.AccessToken));
    }

    [Fact]
    public async Task Profile_RequiresAuth_AndUpdatesOnlyAllowedFields()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var unauthResponse = await client.GetAsync("/api/v1/me/profile");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthResponse.StatusCode);

        var tokens = await LoginAsync(client, "sinhvien.mau@volunteer.local", "Student@123");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        var profile = await client.GetFromJsonAsync<MyProfileResponse>("/api/v1/me/profile");
        Assert.NotNull(profile);
        Assert.Equal("SV20260001", profile.StudentCode);

        // Thử chèn role="organizer" trong payload PATCH để kiểm chứng không cho leo thang quyền.
        var maliciousJson = """
            {
              "fullName": "Nguyễn Văn An Updated",
              "className": "CNTT2026B",
              "faculty": "Kỹ thuật Phần mềm",
              "phoneNumber": "0912345678",
              "role": "organizer",
              "studentCode": "HACKED999"
            }
            """;
        using var content = new StringContent(maliciousJson, Encoding.UTF8, "application/json");
        var patchResponse = await client.PatchAsync("/api/v1/me/profile", content);
        Assert.Equal(HttpStatusCode.OK, patchResponse.StatusCode);

        var updated = await patchResponse.Content.ReadFromJsonAsync<MyProfileResponse>();
        Assert.NotNull(updated);
        Assert.Equal("Nguyễn Văn An Updated", updated.FullName);
        Assert.Equal("CNTT2026B", updated.ClassName);
        Assert.Equal("Kỹ thuật Phần mềm", updated.Faculty);
        Assert.Equal("0912345678", updated.PhoneNumber);
        Assert.Equal("student", updated.Role);
        Assert.Equal("SV20260001", updated.StudentCode);
    }

    private static async Task<AuthTokensResponse> LoginAsync(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        response.EnsureSuccessStatusCode();
        var tokens = await response.Content.ReadFromJsonAsync<AuthTokensResponse>();
        Assert.NotNull(tokens);
        return tokens;
    }
}
