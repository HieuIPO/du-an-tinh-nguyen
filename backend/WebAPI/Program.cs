using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.IdentityModel.Tokens;
using Volunteer.Infrastructure;
using Volunteer.Infrastructure.Persistence;
using Volunteer.Infrastructure.Persistence.Seed;
using Volunteer.WebAPI.Infrastructure;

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

builder.Services.AddControllers();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services
    .AddHealthChecks()
    .AddCheck("self", () => HealthCheckResult.Healthy(), tags: ["live"])
    .AddCheck<DatabaseReadinessHealthCheck>("database", tags: ["ready"]);

var jwtSection = builder.Configuration.GetSection("Jwt");
var signingKey = jwtSection["SigningKey"];
if (string.IsNullOrWhiteSpace(signingKey) || Encoding.UTF8.GetByteCount(signingKey) < 32)
{
    if (builder.Environment.IsProduction())
    {
        throw new InvalidOperationException("Bắt buộc cấu hình biến môi trường Jwt__SigningKey tối thiểu 32 byte khi chạy Production.");
    }

    signingKey = "dev-local-fallback-key-do-not-use-in-production-32bytes!";
}

var issuer = jwtSection["Issuer"] ?? "Volunteer.WebAPI";
var audience = jwtSection["Audience"] ?? "Volunteer.Client";

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = issuer,
            ValidateAudience = true,
            ValidAudience = audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(signingKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = "sub",
            RoleClaimType = "role"
        };

        options.Events = new JwtBearerEvents
        {
            OnChallenge = async context =>
            {
                context.HandleResponse();
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status401Unauthorized,
                    Title = "Chưa đăng nhập hoặc phiên xác thực không hợp lệ.",
                    Detail = "Vui lòng đăng nhập để xem và tìm kiếm hoạt động tình nguyện."
                };
                problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
                await context.Response.WriteAsJsonAsync(problem);
            },
            OnForbidden = async context =>
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status403Forbidden,
                    Title = "Không có quyền truy cập tài nguyên.",
                    Detail = "Tài khoản hiện tại không đủ quyền thực hiện thao tác này."
                };
                problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
                await context.Response.WriteAsJsonAsync(problem);
            }
        };
    });

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseExceptionHandler();
app.UseAuthentication();
app.UseAuthorization();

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

if (app.Configuration.GetValue<bool>("Database:AutoMigrateAndSeed"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<VolunteerDbContext>();
    if (db.Database.IsRelational())
    {
        await db.Database.MigrateAsync();
    }
    else
    {
        await db.Database.EnsureCreatedAsync();
    }

    await VolunteerDbSeeder.SeedAsync(db);
}

app.Run();
return 0;

public partial class Program;
