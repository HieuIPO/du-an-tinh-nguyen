using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using Volunteer.Application.Activities;
using Volunteer.Application.Common;
using Volunteer.Infrastructure.Persistence.Seed;

namespace Volunteer.Tests;

public sealed class ActivitiesApiTests
{
    [Fact]
    public async Task GetActivities_And_GetDetail_WhenUnauthenticated_Returns401ProblemDetails()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var listResponse = await client.GetAsync("/api/v1/activities");
        Assert.Equal(HttpStatusCode.Unauthorized, listResponse.StatusCode);

        var problem = await listResponse.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.NotNull(problem);
        Assert.Equal(401, problem.Status);

        var detailResponse = await client.GetAsync($"/api/v1/activities/{VolunteerDbSeeder.ActivityGreenSundayId}");
        Assert.Equal(HttpStatusCode.Unauthorized, detailResponse.StatusCode);
    }

    [Fact]
    public async Task GetActivities_ForStudent_PaginatesCorrectly_AndHidesDraftAndCancelled()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var token = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var page1 = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?page=1&pageSize=2");

        Assert.NotNull(page1);
        Assert.Equal(1, page1.Page);
        Assert.Equal(2, page1.PageSize);
        Assert.Equal(4, page1.Total);
        Assert.Equal(2, page1.Items.Count);
        Assert.All(page1.Items, item => Assert.Contains(item.Status, new[] { "open", "closed", "completed" }));

        var page2 = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?page=2&pageSize=2");

        Assert.NotNull(page2);
        Assert.Equal(2, page2.Page);
        Assert.Equal(4, page2.Total);
        Assert.Equal(2, page2.Items.Count);
        Assert.DoesNotContain(page2.Items, x => page1.Items.Any(p1 => p1.Id == x.Id));
    }

    [Fact]
    public async Task GetActivities_WhenFilterMatchesNothing_ReturnsEmptyItemsAndZeroTotal()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var token = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

        var emptyMatch = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?page=1&pageSize=12&search=khong-co-hoat-dong-nay-999&category=Môi trường");

        Assert.NotNull(emptyMatch);
        Assert.Empty(emptyMatch.Items);
        Assert.Equal(0, emptyMatch.Total);
        Assert.Equal(1, emptyMatch.Page);
        Assert.Equal(12, emptyMatch.PageSize);

        var blankFilterParams = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?page=1&pageSize=12&search=&category=");

        Assert.NotNull(blankFilterParams);
        Assert.Equal(4, blankFilterParams.Total);
    }

    [Fact]
    public async Task GetActivities_VietnameseAccentInsensitiveSearch_And_DraftOwnershipCheck_WorkCorrectly()
    {
        await using var factory = new VolunteerWebApplicationFactory(seedWithVolunteerSeeder: true);
        using var client = factory.CreateClient();

        var studentToken = VolunteerWebApplicationFactory.CreateJwtToken(VolunteerDbSeeder.StudentAnId, "student");
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", studentToken);

        var searchResult = await client.GetFromJsonAsync<PagedResult<ActivitySummaryDto>>(
            "/api/v1/activities?search=chu%20nhat%20xanh");

        Assert.NotNull(searchResult);
        Assert.Single(searchResult.Items);
        Assert.Equal("Chủ nhật xanh — Cùng làm đẹp khuôn viên", searchResult.Items[0].Title);

        // Sinh viên truy cập bản nháp bị từ chối 403
        var studentDraftResp = await client.GetAsync($"/api/v1/activities/{VolunteerDbSeeder.ActivityDraftSpringId}");
        Assert.Equal(HttpStatusCode.Forbidden, studentDraftResp.StatusCode);

        // BTC đơn vị khác truy cập bản nháp cũng bị từ chối 403
        var otherOrgToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerClbId,
            "organizer",
            VolunteerDbSeeder.OrgCommunityClubId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherOrgToken);

        var otherOrgDraftResp = await client.GetAsync($"/api/v1/activities/{VolunteerDbSeeder.ActivityDraftSpringId}");
        Assert.Equal(HttpStatusCode.Forbidden, otherOrgDraftResp.StatusCode);

        // Đúng BTC sở hữu đơn vị được phép xem chi tiết bản nháp
        var ownerToken = VolunteerWebApplicationFactory.CreateJwtToken(
            VolunteerDbSeeder.OrganizerDtnId,
            "organizer",
            VolunteerDbSeeder.OrgVolunteerTeamId);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerToken);

        var ownerDraftDetail = await client.GetFromJsonAsync<ActivityDetailDto>(
            $"/api/v1/activities/{VolunteerDbSeeder.ActivityDraftSpringId}");

        Assert.NotNull(ownerDraftDetail);
        Assert.True(ownerDraftDetail.IsOwnerOrganization);
        Assert.Equal("draft", ownerDraftDetail.Status);
        Assert.Equal("nhap", ownerDraftDetail.BusinessStatus);
    }
}
