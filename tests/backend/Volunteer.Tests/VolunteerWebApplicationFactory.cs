using System.Collections.Concurrent;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Volunteer.Application.Abstractions;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class ControllableDateTimeProvider : IDateTimeProvider
{
    private TimeSpan _offset = TimeSpan.Zero;

    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow.Add(_offset);

    public void Advance(TimeSpan delta) => _offset += delta;
}

public sealed class RecordingNotificationService : INotificationService
{
    public ConcurrentBag<(Guid RecipientUserId, string Title, string Message)> SentNotifications { get; } = [];

    public Task SendAsync(Guid recipientUserId, string title, string message, CancellationToken cancellationToken = default)
    {
        SentNotifications.Add((recipientUserId, title, message));
        return Task.CompletedTask;
    }
}

public sealed class VolunteerWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly string _databaseName = $"VolunteerInMemoryTests_{Guid.NewGuid():N}";

    public ControllableDateTimeProvider Clock { get; } = new();
    public RecordingNotificationService Notifications { get; } = new();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.UseSetting("ConnectionStrings:DefaultConnection", "Server=(localdb)\\MSSQLLocalDB;Database=IgnoredInTest;Trusted_Connection=True;");
        builder.UseSetting("Jwt:Issuer", "Volunteer.WebAPI");
        builder.UseSetting("Jwt:Audience", "Volunteer.Frontend");
        builder.UseSetting("Jwt:SigningKey", "IntegrationTest-SigningKey-Must-Be-Longer-Than-32Bytes!");
        builder.UseSetting("Jwt:AccessTokenMinutes", "30");
        builder.UseSetting("Jwt:RefreshTokenDays", "2");
        builder.UseSetting("SeedDevData", "true");
        builder.UseSetting("RateLimiting:AuthPermitPerMinute", "500");

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
            services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
            services.RemoveAll<ApplicationDbContext>();
            services.RemoveAll<IDateTimeProvider>();
            services.RemoveAll<INotificationService>();

            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName));

            services.AddSingleton<IDateTimeProvider>(Clock);
            services.AddSingleton<INotificationService>(Notifications);
        });
    }
}
