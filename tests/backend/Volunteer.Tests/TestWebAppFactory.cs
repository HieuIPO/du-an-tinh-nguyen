using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Tests;

public sealed class TestWebAppFactory : WebApplicationFactory<Program>
{
    public const string SigningKey = "test-only-jwt-signing-key-at-least-32-characters-long!";
    public const string Issuer = "Volunteer.WebAPI";
    public const string Audience = "Volunteer.Client";

    private readonly string _databaseName = $"VolunteerTests_{Guid.NewGuid():N}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, configBuilder) =>
        {
            configBuilder.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = string.Empty,
                ["Jwt:SigningKey"] = SigningKey,
                ["Jwt:Issuer"] = Issuer,
                ["Jwt:Audience"] = Audience,
                ["Database:AutoMigrateAndSeed"] = "true"
            });
        });

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<VolunteerDbContext>>();
            services.AddDbContext<VolunteerDbContext>(options =>
                options.UseInMemoryDatabase(_databaseName));
        });
    }

    public static string CreateJwtToken(Guid userId, string role, Guid? organizationId = null)
    {
        var claims = new List<Claim>
        {
            new("sub", userId.ToString()),
            new("role", role)
        };

        if (organizationId.HasValue)
        {
            claims.Add(new Claim("organizationId", organizationId.Value.ToString()));
        }

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(SigningKey)),
            SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: Issuer,
            audience: Audience,
            claims: claims,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddHours(1),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
