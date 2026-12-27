using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.AspNetCore.TestHost;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Registrations;
using Volunteer.Application.Features.Profile;
using Volunteer.Application.Features.Certificates;
using Volunteer.Domain.Entities;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Repositories;
using Volunteer.Infrastructure.Services;

namespace Volunteer.Tests;

public sealed class CertificateApiTests
{
    [Fact]
    public async Task UnauthorizedStudent_DoesNotLoadFullCertificateBlob()
    {
        var reads = new FullBlobReads();
        await using var baseFactory = new VolunteerWebApplicationFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<ICertificateRepository>();
                services.AddScoped<ICertificateRepository>(sp => new CountingCertificateRepository(
                    new CertificateRepository(sp.GetRequiredService<ApplicationDbContext>()), reads));
            }));
        using var organizer = factory.CreateClient();
        using var student = factory.CreateClient();
        using var otherStudent = factory.CreateClient();
        await Login(organizer, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await Login(student, "sinhvien.mau@volunteer.local", "Student@123");
        await baseFactory.SeedStudentAsync("SV Khác", "SVCERTDENIED", "denied@example.edu.vn", "Password123");
        await Login(otherStudent, "denied@example.edu.vn", "Password123");
        var activity = DevDataSeeder.SampleOngoingActivityId;
        var registrationResponse = await student.PostAsync($"/api/v1/activities/{activity}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, registrationResponse.StatusCode);
        var registration = await registrationResponse.Content.ReadFromJsonAsync<RegistrationResponse>();
        Assert.Equal(HttpStatusCode.OK, (await organizer.PatchAsJsonAsync($"/api/v1/registrations/{registration!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PutAsJsonAsync($"/api/v1/registrations/{registration.Id}/attendance",
            new ManualAttendanceRequest("present", "Xác nhận thực tế"))).StatusCode);
        // This child factory uses its own test clock, resolve it from DI rather than mutating parent factory.
        var clock = (ControllableDateTimeProvider)factory.Services.GetRequiredService<Volunteer.Application.Abstractions.IDateTimeProvider>();
        clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
        Assert.Equal(HttpStatusCode.OK, (await organizer.PostAsync($"/api/v1/activities/{activity}/finalize", null)).StatusCode);
        var issued = await organizer.PostAsync($"/api/v1/registrations/{registration.Id}/certificate", null);
        Assert.Equal(HttpStatusCode.OK, issued.StatusCode);
        var certificate = await issued.Content.ReadFromJsonAsync<CertificateResponse>();
        Assert.Equal(HttpStatusCode.Forbidden, (await otherStudent.GetAsync($"/api/v1/certificates/{certificate!.Id}/file")).StatusCode);
        Assert.Equal(0, reads.Count);
        Assert.Equal(HttpStatusCode.OK, (await student.GetAsync($"/api/v1/certificates/{certificate.Id}/file")).StatusCode);
        Assert.Equal(1, reads.Count);
    }

    private sealed class FullBlobReads { public int Count; }
    private sealed class CountingCertificateRepository(ICertificateRepository inner, FullBlobReads counter) : ICertificateRepository
    {
        public Task<Dictionary<Guid, Guid>> GetCertificateIdsByRegistrationIdsAsync(IEnumerable<Guid> ids, CancellationToken cancellationToken)
            => inner.GetCertificateIdsByRegistrationIdsAsync(ids, cancellationToken);
        public Task<Dictionary<Guid, CertificateRegistrationSummary>> GetSummariesByRegistrationIdsAsync(IEnumerable<Guid> ids, CancellationToken cancellationToken)
            => inner.GetSummariesByRegistrationIdsAsync(ids, cancellationToken);
        public Task<Guid?> GetRegistrationIdByCertificateIdAsync(Guid id, CancellationToken cancellationToken)
            => inner.GetRegistrationIdByCertificateIdAsync(id, cancellationToken);
        public Task<ParticipationCertificate?> GetByRegistrationAsync(Guid id, int version, CancellationToken cancellationToken)
            => inner.GetByRegistrationAsync(id, version, cancellationToken);
        public Task<ParticipationCertificate?> GetByIdAsync(Guid id, CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref counter.Count);
            return inner.GetByIdAsync(id, cancellationToken);
        }
        public Task<ParticipationCertificate?> GetTrackedByIdAsync(Guid id, CancellationToken cancellationToken)
            => inner.GetTrackedByIdAsync(id, cancellationToken);
        public Task AddAsync(ParticipationCertificate certificate, CancellationToken cancellationToken)
            => inner.AddAsync(certificate, cancellationToken);
    }

    [Fact]
    public void AdministrativePreview_RendersFictionalVietnameseCertificate()
    {
        var now = new DateTimeOffset(2026, 12, 10, 8, 0, 0, TimeSpan.FromHours(7));
        var snapshot = new CertificateSnapshot(
            Guid.Parse("9d33efb6-b567-4c78-9a88-799e682bdb1e"),
            "Nguyễn Minh An", "SV20260001", "Ngày hội làm sạch khuôn viên và trồng cây xanh",
            "Đội Tình nguyện Sinh viên", now, now.AddHours(4), now.AddHours(5), 4m, now.AddDays(1));
        var bytes = new CertificatePdfRenderer().Render(snapshot);
        Assert.True(bytes.AsSpan().StartsWith("%PDF"u8));
        Assert.InRange(bytes.Length, 1000, ParticipationCertificate.MaximumPdfBytes);
        var destination = Environment.GetEnvironmentVariable("VOLUNTEER_CERT_PREVIEW_PATH");
        if (!string.IsNullOrWhiteSpace(destination)) File.WriteAllBytes(destination, bytes);
    }

    [Fact]
    public void SyntheticVietnamesePdf_RendersLongFields()
    {
        var now = new DateTimeOffset(2026, 12, 10, 10, 0, 0, TimeSpan.Zero);
        var name = "Đặng Nguyễn Thị Ánh Dương " + new string('ă', 200 - "Đặng Nguyễn Thị Ánh Dương ".Length);
        var activity = "Chiến dịch tình nguyện chăm sóc môi trường " + new string('ư', 200 - "Chiến dịch tình nguyện chăm sóc môi trường ".Length);
        var organization = "Đơn vị hỗ trợ cộng đồng " + new string('ơ', 200 - "Đơn vị hỗ trợ cộng đồng ".Length);
        var code = "SV" + new string('X', 48);
        Assert.Equal(200, name.Length);
        Assert.Equal(200, activity.Length);
        Assert.Equal(200, organization.Length);
        Assert.Equal(50, code.Length);
        var snapshot = new CertificateSnapshot(Guid.NewGuid(), name, code, activity, organization,
            now, now.AddHours(3), now.AddHours(4), 3.5m, now.AddHours(5));
        var bytes = new CertificatePdfRenderer().Render(snapshot);
        Assert.True(bytes.AsSpan().StartsWith("%PDF"u8));
        Assert.InRange(bytes.Length, 1000, ParticipationCertificate.MaximumPdfBytes);
        var destination = Environment.GetEnvironmentVariable("VOLUNTEER_CERT_SAMPLE_PATH");
        if (!string.IsNullOrWhiteSpace(destination)) File.WriteAllBytes(destination, bytes);
    }

    [Fact]
    public void IssueEntity_RejectsNullOrNonPdfContent()
    {
        var now = DateTimeOffset.UtcNow;
        void Issue(byte[] bytes) => ParticipationCertificate.Issue(Guid.NewGuid(), "Tên", "SV001",
            "Hoạt động", "Đơn vị", now, now.AddHours(1), now, 1m, now, Guid.NewGuid(), bytes);
        Assert.Throws<ArgumentNullException>(() => Issue(null!));
        Assert.Throws<ArgumentException>(() => Issue("not a pdf"u8.ToArray()));
        Assert.Throws<ArgumentException>(() => Issue(new byte[ParticipationCertificate.MaximumPdfBytes + 1]));
    }

    [Fact]
    public void IssuedEntity_DefensivelyCopiesPdfOnInputAndOutput()
    {
        var pdf = "%PDF-1.7"u8.ToArray();
        var now = DateTimeOffset.UtcNow;
        var certificate = ParticipationCertificate.Issue(Guid.NewGuid(), "Nguyễn Văn An", "SV001",
            "Tình nguyện", "Đội tình nguyện", now, now.AddHours(2), now, 2m, now,
            Guid.NewGuid(), pdf);
        var hash = certificate.Sha256;
        pdf[0] = 0;
        var read = certificate.PdfBytes;
        read[1] = 0;
        Assert.Equal("%PDF-1.7"u8.ToArray(), certificate.PdfBytes);
        Assert.Equal(hash, certificate.Sha256);
    }

    [Fact]
    public async Task OnlyFinalizedApprovedPresentPositiveHours_CanIssue_AndRepeatKeepsExactPdf()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var organizer = factory.CreateClient();
        using var student = factory.CreateClient();
        using var otherStudent = factory.CreateClient();
        using var otherOrganizer = factory.CreateClient();
        await Login(organizer, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await Login(otherOrganizer, "btc.congdong@volunteer.local", "Organizer@123");
        await Login(student, "sinhvien.mau@volunteer.local", "Student@123");
        await factory.SeedStudentAsync("SV Khác", "SVTESTCERT02", "othercert@example.edu.vn", "Password123");
        await Login(otherStudent, "othercert@example.edu.vn", "Password123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;
        var registration = await (await student.PostAsync($"/api/v1/activities/{activityId}/registrations", null))
            .Content.ReadFromJsonAsync<RegistrationResponse>();
        var path = $"/api/v1/registrations/{registration!.Id}/certificate";
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().PostAsync(path, null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await organizer.PostAsync($"/api/v1/registrations/{Guid.NewGuid()}/certificate", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await student.PostAsync(path, null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await organizer.PostAsync(path, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherStudent.PostAsync(path, null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherOrganizer.PostAsync(path, null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PatchAsJsonAsync($"/api/v1/registrations/{registration.Id}/status", new UpdateRegistrationStatusRequest("approved", null))).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await organizer.PostAsync(path, null)).StatusCode);
        factory.Clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
        Assert.Equal(HttpStatusCode.OK, (await organizer.PutAsJsonAsync($"/api/v1/registrations/{registration.Id}/attendance", new ManualAttendanceRequest("present", "Xác nhận thực tế"))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PostAsync($"/api/v1/activities/{activityId}/finalize", null)).StatusCode);

        // Sinh viên không được tự cấp phiếu -> 403 Forbidden.
        Assert.Equal(HttpStatusCode.Forbidden, (await student.PostAsync(path, null)).StatusCode);

        var firstResponse = await organizer.PostAsync(path, null);
        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
        var first = await firstResponse.Content.ReadFromJsonAsync<CertificateResponse>();
        Assert.NotNull(first);
        Assert.Equal(1, first.Version);

        var history = await student.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        Assert.Equal(first.Id, history!.Items.Single().CertificateId);
        var regList = await organizer.GetFromJsonAsync<IReadOnlyList<RegistrationResponse>>($"/api/v1/activities/{activityId}/registrations");
        Assert.Equal(first.Id, regList!.Single(x => x.Id == registration.Id).CertificateId);

        var filePath = $"/api/v1/certificates/{first.Id}/file";
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync(filePath)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await student.GetAsync($"/api/v1/certificates/{Guid.NewGuid()}/file")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await student.GetAsync($"/api/v1/certificates/{Guid.Empty}/file")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherStudent.GetAsync(filePath)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await otherOrganizer.GetAsync(filePath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.GetAsync(filePath)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PostAsync(path, null)).StatusCode);
        var download = await student.GetAsync(filePath);
        Assert.Equal(HttpStatusCode.OK, download.StatusCode);
        Assert.Equal("application/pdf", download.Content.Headers.ContentType?.MediaType);
        Assert.Contains("no-store", download.Headers.CacheControl?.ToString());
        var original = await download.Content.ReadAsByteArrayAsync();
        Assert.True(original.AsSpan().StartsWith("%PDF"u8));
        Assert.Equal(first.Sha256, Convert.ToHexString(SHA256.HashData(original)).ToLowerInvariant());

        // Changing the student's profile does not alter the issued snapshot or original bytes.
        Assert.Equal(HttpStatusCode.OK, (await student.PatchAsJsonAsync("/api/v1/me/profile",
            new UpdateMyProfileRequest("Tên Sau Khi Cấp", null, null, null))).StatusCode);
        var again = await (await organizer.PostAsync(path, null)).Content.ReadAsByteArrayAsync();
        var againMeta = await (await organizer.PostAsync(path, null)).Content.ReadFromJsonAsync<CertificateResponse>();
        Assert.Equal(first.Id, againMeta!.Id);
        Assert.Equal(first.Sha256, againMeta.Sha256);
        Assert.Equal(original, await (await student.GetAsync(filePath)).Content.ReadAsByteArrayAsync());
        var parallel = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => organizer.PostAsync(path, null)));
        foreach (var response in parallel)
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Equal(first.Id, (await response.Content.ReadFromJsonAsync<CertificateResponse>())!.Id);
        }
        await using var scope = factory.Services.CreateAsyncScope();
        var stored = await scope.ServiceProvider.GetRequiredService<ApplicationDbContext>()
            .ParticipationCertificates.FindAsync(Guid.Parse(first.Id));
        Assert.NotNull(stored);
        Assert.Equal("Nguyễn Văn An", stored.StudentName);
    }

    [Fact]
    public async Task FinalizedAbsentAndPresentZeroHours_AreNotEligible()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var organizer = factory.CreateClient();
        using var student = factory.CreateClient();
        using var absent = factory.CreateClient();
        await Login(organizer, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await Login(student, "sinhvien.mau@volunteer.local", "Student@123");
        await factory.SeedStudentAsync("SV Vắng", "SVTESTCERT03", "absentcert@example.edu.vn", "Password123");
        await Login(absent, "absentcert@example.edu.vn", "Password123");
        var id = DevDataSeeder.SampleOngoingActivityId;
        var zero = await (await student.PostAsync($"/api/v1/activities/{id}/registrations", null)).Content.ReadFromJsonAsync<RegistrationResponse>();
        var missing = await (await absent.PostAsync($"/api/v1/activities/{id}/registrations", null)).Content.ReadFromJsonAsync<RegistrationResponse>();
        foreach (var registration in new[] { zero!, missing! })
            Assert.Equal(HttpStatusCode.OK, (await organizer.PatchAsJsonAsync($"/api/v1/registrations/{registration.Id}/status", new UpdateRegistrationStatusRequest("approved", null))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PutAsJsonAsync($"/api/v1/registrations/{zero!.Id}/attendance", new ManualAttendanceRequest("present", "Xác nhận thực tế"))).StatusCode);
        factory.Clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
        var finalized = await organizer.PostAsJsonAsync($"/api/v1/activities/{id}/finalize", new { studentHours = new[] { new { registrationId = zero.Id, hours = 0m } } });
        Assert.Equal(HttpStatusCode.OK, finalized.StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await organizer.PostAsync($"/api/v1/registrations/{zero.Id}/certificate", null)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await organizer.PostAsync($"/api/v1/registrations/{missing!.Id}/certificate", null)).StatusCode);
    }

    private static async Task Login(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        response.EnsureSuccessStatusCode();
        var token = await response.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token!.AccessToken);
    }

    private sealed record CertificateResponse(string Id, int Version, string Sha256);
}
