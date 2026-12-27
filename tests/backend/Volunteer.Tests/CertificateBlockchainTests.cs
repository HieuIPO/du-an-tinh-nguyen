using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Certificates;
using Volunteer.Application.Features.Registrations;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Services;

namespace Volunteer.Tests;

public sealed class CertificateBlockchainTests
{
    [Fact]
    public void SepoliaEncoding_ConvertsGuidAndSha256_ToFixed32Bytes()
    {
        var certId = Guid.Parse("11111111-2222-3333-4444-555566667777");
        var bytes32 = SepoliaCertificateAnchor.ToBytes32(certId);
        Assert.Equal(32, bytes32.Length);
        Assert.Equal("11111111222233334444555566667777" + new string('0', 32), Convert.ToHexString(bytes32).ToLowerInvariant());

        var shaBytes = SepoliaCertificateAnchor.Sha256HexToBytes32("0x" + new string('a', 64));
        Assert.Equal(32, shaBytes.Length);
        Assert.All(shaBytes, b => Assert.Equal((byte)0xaa, b));
    }

    [Fact]
    public async Task AnchorAndVerify_FlowWorks_WithZeroPii_AndIdempotentAnchor()
    {
        var fakeAnchor = new FakeCertificateBlockchainAnchor();
        await using var baseFactory = new VolunteerWebApplicationFactory();
        await using var factory = baseFactory.WithWebHostBuilder(builder =>
            builder.ConfigureTestServices(services =>
            {
                services.RemoveAll<ICertificateBlockchainAnchor>();
                services.AddSingleton<ICertificateBlockchainAnchor>(fakeAnchor);
            }));

        using var organizer = factory.CreateClient();
        using var otherOrganizer = factory.CreateClient();
        using var student = factory.CreateClient();
        await Login(organizer, "btc.doitinhnguyen@volunteer.local", "Organizer@123");
        await Login(otherOrganizer, "btc.congdong@volunteer.local", "Organizer@123");
        await Login(student, "sinhvien.mau@volunteer.local", "Student@123");

        var activityId = DevDataSeeder.SampleOngoingActivityId;
        var regResp = await student.PostAsync($"/api/v1/activities/{activityId}/registrations", null);
        Assert.Equal(HttpStatusCode.Created, regResp.StatusCode);
        var registration = await regResp.Content.ReadFromJsonAsync<RegistrationResponse>();

        Assert.Equal(HttpStatusCode.OK, (await organizer.PatchAsJsonAsync(
            $"/api/v1/registrations/{registration!.Id}/status",
            new UpdateRegistrationStatusRequest("approved", null))).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await organizer.PutAsJsonAsync(
            $"/api/v1/registrations/{registration.Id}/attendance",
            new ManualAttendanceRequest("present", "Xác nhận tham gia đầy đủ"))).StatusCode);

        var clock = (ControllableDateTimeProvider)factory.Services.GetRequiredService<IDateTimeProvider>();
        clock.Advance(TimeSpan.FromHours(3) + TimeSpan.FromMinutes(1));
        Assert.Equal(HttpStatusCode.OK, (await organizer.PostAsync($"/api/v1/activities/{activityId}/finalize", null)).StatusCode);

        var issuedResp = await organizer.PostAsync($"/api/v1/registrations/{registration.Id}/certificate", null);
        Assert.Equal(HttpStatusCode.OK, issuedResp.StatusCode);
        var issued = await issuedResp.Content.ReadFromJsonAsync<CertificateResponse>();
        Assert.NotNull(issued);
        Assert.Equal("NotAnchored", issued!.AnchorStatus);

        // Student and other-unit organizer cannot trigger admin-wallet Sepolia anchoring.
        var studentAnchorResp = await student.PostAsync($"/api/v1/certificates/{issued.Id}/anchor", null);
        Assert.Equal(HttpStatusCode.Forbidden, studentAnchorResp.StatusCode);
        Assert.Equal(0, fakeAnchor.AnchorCalls);

        var otherOrgAnchorResp = await otherOrganizer.PostAsync($"/api/v1/certificates/{issued.Id}/anchor", null);
        Assert.Equal(HttpStatusCode.Forbidden, otherOrgAnchorResp.StatusCode);
        Assert.Equal(0, fakeAnchor.AnchorCalls);

        // Owning organizer can anchor onto Sepolia.
        var anchorResp = await organizer.PostAsync($"/api/v1/certificates/{issued.Id}/anchor", null);
        Assert.Equal(HttpStatusCode.OK, anchorResp.StatusCode);
        var anchored = await anchorResp.Content.ReadFromJsonAsync<CertificateResponse>();
        Assert.NotNull(anchored);
        Assert.Equal("Anchored", anchored!.AnchorStatus);
        Assert.Equal("sepolia", anchored.BlockchainNetwork);
        Assert.False(string.IsNullOrWhiteSpace(anchored.TransactionHash));
        Assert.Equal(1, fakeAnchor.AnchorCalls);

        // Idempotent second call: must not send another blockchain transaction.
        var anchorResp2 = await organizer.PostAsync($"/api/v1/certificates/{issued.Id}/anchor", null);
        Assert.Equal(HttpStatusCode.OK, anchorResp2.StatusCode);
        Assert.Equal(1, fakeAnchor.AnchorCalls);

        // Registration list & student history persist CertificateAnchorStatus = Anchored across reloads.
        var regsAfterAnchor = await organizer.GetFromJsonAsync<List<RegistrationResponse>>($"/api/v1/activities/{activityId}/registrations");
        var regRow = Assert.Single(regsAfterAnchor!, r => r.Id == registration.Id);
        Assert.Equal(issued.Id, regRow.CertificateId);
        Assert.Equal("Anchored", regRow.CertificateAnchorStatus);

        var studentHistory = await student.GetFromJsonAsync<StudentHistorySummaryResponse>("/api/v1/me/history");
        var histRow = Assert.Single(studentHistory!.Items, i => i.RegistrationId == registration.Id);
        Assert.Equal("Anchored", histRow.CertificateAnchorStatus);
        Assert.True(histRow.ExpectedHours > 0m);

        // Anonymous public verification: verifies id + sha256 without leaking PII.
        using var anonClient = factory.CreateClient();
        var verifyResp = await anonClient.GetAsync($"/api/v1/certificates/{issued.Id}/verify?sha256={anchored.Sha256}");
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);
        var rawJson = await verifyResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("sinhvien.mau@volunteer.local", rawJson);
        Assert.DoesNotContain("SV2026", rawJson);

        var verified = await verifyResp.Content.ReadFromJsonAsync<CertificateVerificationResponse>();
        Assert.NotNull(verified);
        Assert.True(verified!.ProvidedSha256Matches);
        Assert.True(verified.IsAnchoredOnChain);
        Assert.True(verified.IsValidOnChain);

        // Tampered hash must fail match.
        var badSha = new string('0', 64);
        var badResp = await anonClient.GetAsync($"/api/v1/certificates/{issued.Id}/verify?sha256={badSha}");
        Assert.Equal(HttpStatusCode.OK, badResp.StatusCode);
        var badVerified = await badResp.Content.ReadFromJsonAsync<CertificateVerificationResponse>();
        Assert.NotNull(badVerified);
        Assert.False(badVerified!.ProvidedSha256Matches);
        Assert.False(badVerified.IsValidOnChain);

        // Malformed sha256 -> 400.
        var invalidResp = await anonClient.GetAsync($"/api/v1/certificates/{issued.Id}/verify?sha256=not-hex");
        Assert.Equal(HttpStatusCode.BadRequest, invalidResp.StatusCode);
    }

    private static async Task Login(HttpClient client, string email, string password)
    {
        var response = await client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        response.EnsureSuccessStatusCode();
        var token = await response.Content.ReadFromJsonAsync<AuthTokensResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token!.AccessToken);
    }

    private sealed class FakeCertificateBlockchainAnchor : ICertificateBlockchainAnchor
    {
        private readonly ConcurrentDictionary<string, (string Sha256, int Version, string TxHash, long BlockNumber, DateTimeOffset AnchoredAt)> _store = new();
        public int AnchorCalls;

        public bool IsEnabled => true;

        public Task<BlockchainAnchorResult> AnchorAsync(Guid certificateId, string sha256Hex, int version, CancellationToken cancellationToken)
        {
            Interlocked.Increment(ref AnchorCalls);
            var txHash = "0x" + new string('f', 64);
            var block = 7123456L;
            var at = DateTimeOffset.UtcNow;
            _store[certificateId.ToString("N")] = (sha256Hex, version, txHash, block, at);
            return Task.FromResult(new BlockchainAnchorResult(
                "sepolia",
                "0x1234567890123456789012345678901234567890",
                txHash,
                block,
                "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
                at));
        }

        public Task<BlockchainVerifyResult> VerifyAsync(Guid certificateId, string sha256Hex, CancellationToken cancellationToken)
        {
            if (!_store.TryGetValue(certificateId.ToString("N"), out var entry))
                return Task.FromResult(new BlockchainVerifyResult(false, false, 0, null, null));

            var matches = string.Equals(entry.Sha256, sha256Hex, StringComparison.OrdinalIgnoreCase);
            return Task.FromResult(new BlockchainVerifyResult(
                true,
                matches,
                entry.Version,
                "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
                entry.AnchoredAt));
        }
    }
}
