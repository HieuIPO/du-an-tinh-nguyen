using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Volunteer.Domain.Entities;

namespace Volunteer.Infrastructure.Persistence.Configurations;

internal sealed class CertificateConfiguration : IEntityTypeConfiguration<ParticipationCertificate>
{
    public void Configure(EntityTypeBuilder<ParticipationCertificate> builder)
    {
        builder.ToTable("ParticipationCertificates", table => table.HasCheckConstraint(
            "CK_ParticipationCertificates_PdfSize", "DATALENGTH([PdfBytes]) BETWEEN 1 AND 5242880"));
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).ValueGeneratedNever();
        builder.HasIndex(x => new { x.RegistrationId, x.Version }).IsUnique();
        builder.Property(x => x.Version).IsRequired();
        builder.Property(x => x.StudentName).HasMaxLength(200).IsRequired();
        builder.Property(x => x.StudentCode).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ActivityTitle).HasMaxLength(200).IsRequired();
        builder.Property(x => x.OrganizationName).HasMaxLength(200).IsRequired();
        builder.Property(x => x.RecordedHours).HasPrecision(5, 2).IsRequired();
        builder.Property(x => x.Sha256).IsUnicode(false).HasMaxLength(64).IsRequired();
        builder.Property(x => x.PdfBytes).HasField("_pdfBytes").UsePropertyAccessMode(PropertyAccessMode.Field)
            .HasColumnType("varbinary(max)").IsRequired();
        builder.HasOne(x => x.Registration).WithMany().HasForeignKey(x => x.RegistrationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
