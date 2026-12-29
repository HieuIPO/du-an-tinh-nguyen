using System.Diagnostics;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Features.Attendance;
using Volunteer.Application.Features.Auth;
using Volunteer.Application.Features.Certificates;
using Volunteer.Application.Features.Finalization;
using Volunteer.Application.Features.Profile;
using Volunteer.Application.Features.Registrations;
using Volunteer.Application.Features.Students;
using Volunteer.Infrastructure;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;
using Volunteer.Infrastructure.Security;
using Volunteer.WebAPI.Infrastructure;
using Volunteer.WebAPI.Middleware;
using Volunteer.WebAPI.Services;

// Chế độ probe nội bộ cho HEALTHCHECK trong container không cần cài thêm curl/wget
if (args.Contains("--healthcheck") || args.Contains("--healthcheck-ready"))
{
    var endpoint = args.Contains("--healthcheck-ready") ? "/health/ready" : "/health/live";
    var port = Environment.GetEnvironmentVariable("ASPNETCORE_HTTP_PORTS")?.Split(';').FirstOrDefault() ?? "8080";
    using var httpClient = new HttpClient { Timeout = TimeSpan.FromSeconds(4) };
    try
    {
        using var response = await httpClient.GetAsync($"http://127.0.0.1:{port}{endpoint}");
        return response.IsSuccessStatusCode ? 0 : 1;
    }
    catch
    {
        return 1;
    }
}

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddProblemDetails(options =>
{
    options.CustomizeProblemDetails = context =>
    {
        context.ProblemDetails.Extensions["traceId"] =
            Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
    };
});
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, HttpCurrentUser>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IProfileService, ProfileService>();
builder.Services.AddScoped<IRegistrationService, RegistrationService>();
builder.Services.AddScoped<IAttendanceService, AttendanceService>();
builder.Services.AddScoped<IFinalizationService, FinalizationService>();
builder.Services.AddScoped<ICertificateService, CertificateService>();
builder.Services.AddScoped<IStudentManagementService, StudentManagementService>();

builder.Services.AddInfrastructure(builder.Configuration);

builder.Services
    .AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
    .AddCheck<DatabaseReadinessHealthCheck>("database", tags: ["ready"]);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer();

builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<IOptions<JwtOptions>>((options, jwtOptionsAccessor) =>
    {
        var jwtOptions = jwtOptionsAccessor.Value;
        if (string.IsNullOrWhiteSpace(jwtOptions.SigningKey) || Encoding.UTF8.GetByteCount(jwtOptions.SigningKey) < 32)
        {
            throw new InvalidOperationException("Jwt:SigningKey phải được cấu hình với độ dài tối thiểu 32 byte.");
        }

        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero,
            RoleClaimType = "role",
            NameClaimType = "sub"
        };

        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                if (context.Response.HasStarted)
                {
                    return;
                }

                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status401Unauthorized,
                    Title = "Chưa xác thực.",
                    Detail = "Token không hợp lệ hoặc đã hết hạn."
                };
                problem.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
                await context.Response.WriteAsJsonAsync(problem, context.HttpContext.RequestAborted);
            },
            OnForbidden = async context =>
            {
                if (context.Response.HasStarted)
                {
                    return;
                }

                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status403Forbidden,
                    Title = "Không có quyền truy cập.",
                    Detail = "Tài khoản không đủ quyền thực hiện thao tác này."
                };
                problem.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier;
                await context.Response.WriteAsJsonAsync(problem, context.HttpContext.RequestAborted);
            }
        };
    });

builder.Services.AddAuthorizationBuilder()
    .AddPolicy("StudentOnly", policy => policy.RequireAuthenticatedUser().RequireRole("student"))
    .AddPolicy("OrganizerOnly", policy => policy.RequireAuthenticatedUser().RequireRole("organizer").RequireClaim("organization_id"));

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendClient", policy =>
    {
        if (allowedOrigins.Length > 0)
        {
            policy.WithOrigins(allowedOrigins)
                .AllowAnyHeader()
                .AllowAnyMethod();
        }
    });
});

var authPermitLimit = builder.Configuration.GetValue<int?>("RateLimiting:AuthPermitPerMinute") ?? 60;
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", httpContext =>
    {
        // Phân vùng theo RemoteIpAddress trực tiếp thay vì đọc X-Forwarded-For thô để tránh giả mạo header vượt giới hạn.
        var partitionKey = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey,
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = authPermitLimit,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            });
    });
});

builder.Services.AddControllers();
builder.Services.AddOpenApi();

var app = builder.Build();

if (args.Contains("--seed-if-empty") || args.Contains("--migrate-and-seed"))
{
    await using var scope = app.Services.CreateAsyncScope();
    var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
    if (args.Contains("--migrate-and-seed") && dbContext.Database.IsRelational())
    {
        app.Logger.LogInformation("Applying EF Core migrations (--migrate-and-seed)...");
        await dbContext.Database.MigrateAsync();
    }

    if (await dbContext.Organizations.AnyAsync())
    {
        app.Logger.LogInformation("Database already contains seeded organizations; skipping VolunteerDbSeeder.");
    }
    else
    {
        app.Logger.LogInformation("Seeding initial organizations and demo accounts...");
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var dateTimeProvider = scope.ServiceProvider.GetRequiredService<IDateTimeProvider>();
        await VolunteerDbSeeder.SeedAsync(dbContext, passwordHasher, dateTimeProvider);
        app.Logger.LogInformation("Initial VolunteerDbSeeder completed.");
    }

    return 0;
}

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

if (!app.Environment.IsProduction())
{
    var autoMigrateAndSeed = app.Configuration.GetValue<bool>("Database:AutoMigrateAndSeed");
    var seedDevData = (app.Environment.IsDevelopment() || app.Environment.IsEnvironment("Testing"))
        && app.Configuration.GetValue<bool>("SeedDevData");

    if (autoMigrateAndSeed && seedDevData)
    {
        app.Logger.LogWarning(
            "Both Database:AutoMigrateAndSeed and SeedDevData are enabled; Database:AutoMigrateAndSeed (VolunteerDbSeeder) takes precedence.");
    }

    if (autoMigrateAndSeed)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        if (dbContext.Database.IsRelational())
        {
            if (dbContext.Database.GetMigrations().Any())
            {
                await dbContext.Database.MigrateAsync();
            }
            else
            {
                await dbContext.Database.EnsureCreatedAsync();
            }
        }
        else
        {
            await dbContext.Database.EnsureCreatedAsync();
        }

        if (await dbContext.Organizations.AnyAsync())
        {
            app.Logger.LogInformation(
                "Database already contains seeded organizations; skipping VolunteerDbSeeder.");
        }
        else
        {
            var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
            var dateTimeProvider = scope.ServiceProvider.GetRequiredService<IDateTimeProvider>();
            await VolunteerDbSeeder.SeedAsync(dbContext, passwordHasher, dateTimeProvider);
        }
    }
    else if (seedDevData)
    {
        await using var scope = app.Services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var dateTimeProvider = scope.ServiceProvider.GetRequiredService<IDateTimeProvider>();
        await DevDataSeeder.SeedDevelopmentAsync(dbContext, passwordHasher, dateTimeProvider);
    }
}

var runningInContainer = string.Equals(
    Environment.GetEnvironmentVariable("DOTNET_RUNNING_IN_CONTAINER"),
    "true",
    StringComparison.OrdinalIgnoreCase);

if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment("Testing") && !runningInContainer)
{
    app.UseHttpsRedirection();
}

app.UseCors("FrontendClient");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated == true
        && string.Equals(context.User.FindFirst("must_change_password")?.Value, "true", StringComparison.OrdinalIgnoreCase))
    {
        var path = context.Request.Path.Value ?? string.Empty;
        var allowed = path.Equals("/api/v1/auth/change-password", StringComparison.OrdinalIgnoreCase)
            || path.Equals("/api/v1/auth/me", StringComparison.OrdinalIgnoreCase)
            || path.Equals("/api/v1/auth/logout", StringComparison.OrdinalIgnoreCase)
            || path.Equals("/api/v1/auth/refresh", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/health", StringComparison.OrdinalIgnoreCase);

        if (!allowed)
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            var problem = new ProblemDetails
            {
                Status = StatusCodes.Status403Forbidden,
                Title = "Cần đổi mật khẩu lần đầu.",
                Detail = "Bạn phải đổi mật khẩu tạm trước khi sử dụng hệ thống."
            };
            problem.Extensions["traceId"] = Activity.Current?.Id ?? context.TraceIdentifier;
            await context.Response.WriteAsJsonAsync(problem, context.RequestAborted);
            return;
        }
    }

    await next();
});

app.MapHealthChecks("/health/live", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("live")
}).AllowAnonymous();

app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
}).AllowAnonymous();

app.MapHealthChecks("/health").AllowAnonymous();

app.MapControllers();

await app.RunAsync();
return 0;

public partial class Program;
