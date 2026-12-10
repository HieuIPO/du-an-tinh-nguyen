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

    public Task<Guid?> GetRegistrationIdByCertificateIdAsync(Guid certificateId, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates.AsNoTracking()
            .Where(x => x.Id == certificateId)
            .Select(x => (Guid?)x.RegistrationId)
            .FirstOrDefaultAsync(cancellationToken);

    public Task<ParticipationCertificate?> GetByIdAsync(Guid certificateId, CancellationToken cancellationToken)
        => dbContext.ParticipationCertificates.AsNoTracking()
            .FirstOrDefaultAsync(x => x.Id == certificateId, cancellationToken);

    public async Task AddAsync(ParticipationCertificate certificate, CancellationToken cancellationToken)
        => await dbContext.ParticipationCertificates.AddAsync(certificate, cancellationToken);
}
