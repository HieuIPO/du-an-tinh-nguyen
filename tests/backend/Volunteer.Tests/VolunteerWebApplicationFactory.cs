using System.Collections.Concurrent;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Volunteer.Application.Abstractions;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class ControllableDateTimeProvider : IDateTimeProvider
{
    private TimeSpan _offset = TimeSpan.Zero;
    private DateTimeOffset? _frozenAt;

    public DateTimeOffset UtcNow => _frozenAt ?? DateTimeOffset.UtcNow.Add(_offset);

    public void Advance(TimeSpan delta) => _offset += delta;

    public void FreezeAt(DateTimeOffset instant) => _frozenAt = instant;
}

public sealed class RecordingNotificationService : INotificationService
{
    private int _singleSendCalls;
    private int _sendBatchCalls;

    public int SingleSendCalls => _singleSendCalls;
    public int SendBatchCalls => _sendBatchCalls;

    public ConcurrentBag<(Guid RecipientUserId, string Title, string Message)> SentNotifications { get; } = [];

    public Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default)
    {
        Interlocked.Increment(ref _singleSendCalls);
        SentNotifications.Add((recipientUserId, title, message));
        return Task.CompletedTask;
    }

    public Task SendBatchAsync(
        IReadOnlyCollection<NotificationDispatchItem> messages,
        CancellationToken cancellationToken = default)
    {
        Interlocked.Increment(ref _sendBatchCalls);
        foreach (var item in messages)
        {
            SentNotifications.Add((item.RecipientUserId, item.Title, item.Message));
        }

        return Task.CompletedTask;
    }
}

public sealed class VolunteerWebApplicationFactory(
    bool seedWithVolunteerSeeder = false,
    bool useRealNotifications = false) : WebApplicationFactory<Program>
{
    public const string TestIssuer = "Volunteer.WebAPI";
    public const string TestAudience = "Volunteer.Frontend";
    public const string TestSigningKey = "IntegrationTest-SigningKey-Must-Be-Longer-Than-32Bytes!";

    private readonly string _databaseName = $"VolunteerInMemoryTests_{Guid.NewGuid():N}";

    public ControllableDateTimeProvider Clock { get; } = new();
    public RecordingNotificationService Notifications { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=IgnoredInTest;Trusted_Connection=True;");
        builder.UseSetting("Jwt:Issuer", TestIssuer);
        builder.UseSetting("Jwt:Audience", TestAudience);
        builder.UseSetting("Jwt:SigningKey", TestSigningKey);
        builder.UseSetting("Jwt:AccessTokenMinutes", "30");
        builder.UseSetting("Jwt:RefreshTokenDays", "2");
        builder.UseSetting("SeedDevData", seedWithVolunteerSeeder ? "false" : "true");
        builder.UseSetting("Database:AutoMigrateAndSeed", seedWithVolunteerSeeder ? "true" : "false");
        builder.UseSetting("RateLimiting:AuthPermitPerMinute", "500");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
            services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
            services.RemoveAll<ApplicationDbContext>();
            services.RemoveAll<IDateTimeProvider>();

            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName));

            services.AddSingleton<IDateTimeProvider>(Clock);

            if (!useRealNotifications)
            {
                services.RemoveAll<INotificationService>();
                services.AddSingleton<INotificationService>(Notifications);
            }
        });
    }

    public static string CreateJwtToken(Guid userId, string role, Guid? organizationId = null)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new("role", role)
        };

        if (organizationId.HasValue)
        {
            claims.Add(new("organization_id", organizationId.Value.ToString()));
        }

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSigningKey)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: TestIssuer,
            audience: TestAudience,
            claims: claims,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddHours(1),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
