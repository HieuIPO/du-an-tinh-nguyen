using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Features.Certificates;
using Volunteer.Domain.Entities;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Persistence.Repositories;

internal sealed class CertificateRepository(ApplicationDbContext dbContext) : ICertificateRepository
{
    public Task<ParticipationCertificate?> GetByRegistrationAsync(Guid registrationId, int version, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.RegistrationId == registrationId && x.Version == version, cancellationToken);

    public async Task<Dictionary<Guid, Guid>> GetCertificateIdsByRegistrationIdsAsync(
        IEnumerable<Guid> registrationIds,
        CancellationToken cancellationToken)
    {
        var ids = registrationIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return new Dictionary<Guid, Guid>();
        }

        return await dbContext.ParticipationCertificates.AsNoTracking()
            .Where(x => x.Version == 1 && ids.Contains(x.RegistrationId))
            .Select(x => new { x.RegistrationId, x.Id })
            .ToDictionaryAsync(x => x.RegistrationId, x => x.Id, cancellationToken);
    }

    public async Task<Dictionary<Guid, CertificateRegistrationSummary>> GetSummariesByRegistrationIdsAsync(
        IEnumerable<Guid> registrationIds,
        CancellationToken cancellationToken)
    {
        var ids = registrationIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return new Dictionary<Guid, CertificateRegistrationSummary>();
        }

        return await dbContext.ParticipationCertificates.AsNoTracking()
            .Where(x => x.Version == 1 && ids.Contains(x.RegistrationId))
            .Select(x => new { x.RegistrationId, x.Id, x.AnchorStatus })
            .ToDictionaryAsync(
                x => x.RegistrationId,
                x => new CertificateRegistrationSummary(x.Id, x.AnchorStatus),
                cancellationToken);
    }

    public Task<Guid?> GetRegistrationIdByCertificateIdAsync(Guid certificateId, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates.AsNoTracking()
            .Where(x => x.Id == certificateId)
            .Select(x => (Guid?)x.RegistrationId)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<ParticipationCertificate?> GetByIdAsync(Guid certificateId, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == certificateId, cancellationToken);

    public Task<ParticipationCertificate?> GetTrackedByIdAsync(Guid certificateId, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates
            .FirstOrDefaultAsync(x => x.Id == certificateId, cancellationToken);

    public async Task AddAsync(ParticipationCertificate certificate, CancellationToken cancellationToken)
        => await dbContext.ParticipationCertificates.AddAsync(certificate, cancellationToken);
}
