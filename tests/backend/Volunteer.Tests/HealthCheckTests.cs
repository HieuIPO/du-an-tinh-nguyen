using System.Net;
using Xunit;

namespace Volunteer.Tests;

public sealed class HealthCheckTests
{
    [Fact]
    public async Task HealthEndpoints_AllowAnonymous_AndReturn200Healthy()
    {
        await using var factory = new VolunteerWebApplicationFactory();
        using var client = factory.CreateClient();

        var liveResponse = await client.GetAsync("/health/live");
        Assert.Equal(HttpStatusCode.OK, liveResponse.StatusCode);
        Assert.Equal("Healthy", await liveResponse.Content.ReadAsStringAsync());

        var readyResponse = await client.GetAsync("/health/ready");
        Assert.Equal(HttpStatusCode.OK, readyResponse.StatusCode);
        Assert.Equal("Healthy", await readyResponse.Content.ReadAsStringAsync());

        var overallResponse = await client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, overallResponse.StatusCode);
    }
}
