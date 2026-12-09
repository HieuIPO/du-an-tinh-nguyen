using Microsoft.Extensions.Options;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Security;

namespace Volunteer.Tests;

public sealed class AuthAndOwnershipUnitTests
{
    private sealed class StubCurrentUser(bool isAuth, Guid? userId, UserRole? role, Guid? orgId) : ICurrentUser
    {
        public bool IsAuthenticated { get; } = isAuth;
        public Guid? UserId { get; } = userId;
        public UserRole? Role { get; } = role;
        public Guid? OrganizationId { get; } = orgId;
    }

    [Fact]
    public void OwnershipGuard_UnauthenticatedUser_ReturnsUnauthorized()
    {
        var currentUser = new StubCurrentUser(false, null, null, null);
        var result = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, Guid.NewGuid());

        Assert.False(result.IsSuccess);
        Assert.Equal(ErrorKind.Unauthorized, result.Error!.Kind);
    }

    [Fact]
    public void OwnershipGuard_StudentRole_ReturnsForbidden()
    {
        var currentUser = new StubCurrentUser(true, Guid.NewGuid(), UserRole.Student, null);
        var result = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, Guid.NewGuid());

        Assert.False(result.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, result.Error!.Kind);
    }

    [Fact]
    public void OwnershipGuard_OrganizerFromDifferentOrganization_ReturnsForbidden()
    {
        var orgA = Guid.NewGuid();
        var orgB = Guid.NewGuid();
        var currentUser = new StubCurrentUser(true, Guid.NewGuid(), UserRole.Organizer, orgA);

        var result = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, orgB);

        Assert.False(result.IsSuccess);
        Assert.Equal(ErrorKind.Forbidden, result.Error!.Kind);
    }

    [Fact]
    public void OwnershipGuard_OrganizerOwningOrganization_ReturnsSuccess()
    {
        var orgA = Guid.NewGuid();
        var currentUser = new StubCurrentUser(true, Guid.NewGuid(), UserRole.Organizer, orgA);

        var result = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, orgA);

        Assert.True(result.IsSuccess);
    }

    [Fact]
    public void JwtTokenService_Generates30MinuteAccessToken_And2DayRefreshLifetime()
    {
        var options = Options.Create(new JwtOptions
        {
            Issuer = "Volunteer.WebAPI",
            Audience = "Volunteer.Frontend",
            SigningKey = "Test-Signing-Key-With-At-Least-32-Bytes-Length!",
            AccessTokenMinutes = 30,
            RefreshTokenDays = 2
        });

        var service = new JwtTokenService(options);
        var now = new DateTimeOffset(2026, 12, 4, 3, 0, 0, TimeSpan.Zero);
        var orgId = Guid.NewGuid();
        var organizer = User.CreateOrganizer("BTC Test", "btc@test.local", orgId, "hash", now);

        var accessToken = service.GenerateAccessToken(organizer, now);

        Assert.False(string.IsNullOrWhiteSpace(accessToken.Token));
        Assert.Equal(now.AddMinutes(30), accessToken.ExpiresAt);
        Assert.Equal(TimeSpan.FromDays(2), service.RefreshTokenLifetime);

        var refresh1 = service.GenerateRefreshTokenValue();
        var refresh2 = service.GenerateRefreshTokenValue();
        Assert.NotEqual(refresh1, refresh2);
        Assert.Equal(service.HashRefreshToken(refresh1), service.HashRefreshToken(refresh1));
    }
}
