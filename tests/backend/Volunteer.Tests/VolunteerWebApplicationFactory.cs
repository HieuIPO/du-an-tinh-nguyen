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
using Volunteer.Domain.Entities;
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

public sealed record RecordedEmail(string Kind, string ToEmail, string FullName, string LoginIdentifier, string TemporaryPassword);

public sealed class RecordingEmailService : IEmailService
{
    public bool IsConfigured { get; set; } = true;
    public ConcurrentQueue<RecordedEmail> SentEmails { get; } = [];
    public Func<string, bool>? ShouldFailForEmail { get; set; }

    public Task SendInitialPasswordEmailAsync(
        string toEmail,
        string fullName,
        string studentCode,
        string temporaryPassword,
        CancellationToken cancellationToken = default)
    {
        if (ShouldFailForEmail?.Invoke(toEmail) == true)
        {
            throw new InvalidOperationException("Simulated SMTP failure.");
        }

        SentEmails.Enqueue(new RecordedEmail("initial", toEmail, fullName, studentCode, temporaryPassword));
        return Task.CompletedTask;
    }

    public Task SendPasswordResetEmailAsync(
        string toEmail,
        string fullName,
        string loginIdentifier,
        string temporaryPassword,
        CancellationToken cancellationToken = default)
    {
        if (ShouldFailForEmail?.Invoke(toEmail) == true)
        {
            throw new InvalidOperationException("Simulated SMTP failure.");
        }

        SentEmails.Enqueue(new RecordedEmail("reset", toEmail, fullName, loginIdentifier, temporaryPassword));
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
    public RecordingEmailService Emails { get; } = new();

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

            services.RemoveAll<IEmailService>();
            services.AddSingleton<IEmailService>(Emails);
        });
    }

    public async Task<User> SeedStudentAsync(
        string fullName,
        string studentCode,
        string email,
        string password,
        bool mustChangePassword = false)
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var now = Clock.UtcNow;

        var student = User.CreateStudent(fullName, email, studentCode, "pending", now, mustChangePassword: mustChangePassword);
        var hash = hasher.HashPassword(student, password);
        if (mustChangePassword)
        {
            student.SetTemporaryPassword(hash, now);
        }
        else
        {
            student.CompletePasswordChange(hash, now);
        }

        await db.Users.AddAsync(student);
        await db.SaveChangesAsync();
        return student;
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
