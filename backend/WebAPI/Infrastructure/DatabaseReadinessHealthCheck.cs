using Microsoft.Extensions.Diagnostics.HealthChecks;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.WebAPI.Infrastructure;

public sealed class DatabaseReadinessHealthCheck(ApplicationDbContext dbContext) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(
        HealthCheckContext context,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var canConnect = await dbContext.Database.CanConnectAsync(cancellationToken);
            return canConnect
                ? HealthCheckResult.Healthy("Kết nối cơ sở dữ liệu sẵn sàng.")
                : HealthCheckResult.Unhealthy("Không thể kết nối cơ sở dữ liệu.");
        }
        catch (Exception)
        {
            return HealthCheckResult.Unhealthy("Kiểm tra kết nối cơ sở dữ liệu thất bại.");
        }
    }
}
