using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Activities;
using Volunteer.Application.Feedbacks;
using Volunteer.Application.Features.Certificates;
using Volunteer.Application.Notifications;
using Volunteer.Application.Reports;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Repositories;
using Volunteer.Infrastructure.Security;
using Volunteer.Infrastructure.Services;

namespace Volunteer.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException("Chưa cấu hình ConnectionStrings:DefaultConnection.");
        }

        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .Validate(
                o => !string.IsNullOrWhiteSpace(o.SigningKey)
                    && Encoding.UTF8.GetByteCount(o.SigningKey) >= 32
                    && o.AccessTokenMinutes > 0
                    && o.RefreshTokenDays > 0,
                "Cấu hình Jwt không hợp lệ (SigningKey tối thiểu 32 byte, thời hạn token > 0).")
            .ValidateOnStart();

        services.AddOptions<SmtpOptions>()
            .Bind(configuration.GetSection(SmtpOptions.SectionName));

        services.AddOptions<BlockchainOptions>()
            .Bind(configuration.GetSection(BlockchainOptions.SectionName));

        services.AddDbContext<ApplicationDbContext>(options =>
            options.UseSqlServer(connectionString, sqlOptions =>
            {
                sqlOptions.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName);
                sqlOptions.EnableRetryOnFailure(
                    maxRetryCount: 5,
                    maxRetryDelay: TimeSpan.FromSeconds(10),
                    errorNumbersToAdd: null);
            }));

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IActivityRepository, ActivityRepository>();
        services.AddScoped<IRegistrationRepository, RegistrationRepository>();
        services.AddScoped<IAttendanceSessionRepository, AttendanceSessionRepository>();
        services.AddScoped<IAttendanceAuditRepository, AttendanceAuditRepository>();
        services.AddScoped<IUnitOfWork, UnitOfWork>();
        services.AddScoped<IActivityTransactionRunner, ActivityTransactionRunner>();
        services.AddScoped<ICertificateRepository, CertificateRepository>();
        services.AddSingleton<ICertificatePdfRenderer, CertificatePdfRenderer>();
        services.AddSingleton<ICertificateBlockchainAnchor, SepoliaCertificateAnchor>();

        services.AddSingleton<IDateTimeProvider, SystemDateTimeProvider>();
        services.AddSingleton<IPasswordHasher, AspNetPasswordHasher>();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();
        services.AddSingleton<ITemporaryPasswordGenerator, TemporaryPasswordGenerator>();
        services.AddSingleton<IStudentFileParser, StudentFileParser>();
        services.AddScoped<IEmailService, SmtpEmailService>();

        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<INotificationInboxService, NotificationService>();
        services.AddScoped<IActivityQueryService, ActivityQueryService>();
        services.AddScoped<IActivityManagementService, ActivityManagementService>();
        services.AddScoped<IActivityDeletionService, ActivityDeletionService>();
        services.AddScoped<IFeedbackService, FeedbackService>();
        services.AddScoped<IReportQueryService, ReportQueryService>();
        services.AddScoped<IActivityExportService, ActivityExportService>();

        return services;
    }
}
