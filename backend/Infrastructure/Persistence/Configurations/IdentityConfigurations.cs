using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence.Configurations;

public sealed class OrganizationConfiguration : IEntityTypeConfiguration<Organization>
{
    public void Configure(EntityTypeBuilder<Organization> builder)
    {
        builder.ToTable("Organizations");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Code)
            .IsRequired()
            .HasMaxLength(50)
            .IsUnicode(false);

        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(200)
            .IsUnicode(true);

        builder.Property(x => x.Description)
            .HasMaxLength(500)
            .IsUnicode(true);

        builder.HasIndex(x => x.Code)
            .IsUnique()
            .HasDatabaseName("UX_Organizations_Code");
    }
}

public sealed class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("Users");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Email)
            .IsRequired()
            .HasMaxLength(256)
            .IsUnicode(false);

        builder.Property(x => x.PasswordHash)
            .IsRequired()
            .HasMaxLength(512)
            .IsUnicode(false);

        builder.Property(x => x.FullName)
            .IsRequired()
            .HasMaxLength(150)
            .IsUnicode(true);

        builder.Property(x => x.StudentCode)
            .HasMaxLength(30)
            .IsUnicode(false);

        builder.Property(x => x.PhoneNumber)
            .HasMaxLength(20)
            .IsUnicode(false);

        builder.Property(x => x.Role)
            .IsRequired()
            .HasMaxLength(20)
            .IsUnicode(false)
            .HasConversion(
                v => v.ToWireValue(),
                v => v == UserRoleExtensions.OrganizerWire ? UserRole.Organizer : UserRole.Student);

        builder.HasOne(x => x.Organization)
            .WithMany(x => x.Members)
            .HasForeignKey(x => x.OrganizationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.Email)
            .IsUnique()
            .HasDatabaseName("UX_Users_Email");

        builder.HasIndex(x => x.StudentCode)
            .IsUnique()
            .HasFilter("[StudentCode] IS NOT NULL")
            .HasDatabaseName("UX_Users_StudentCode");

        builder.HasIndex(x => x.OrganizationId)
            .HasDatabaseName("IX_Users_OrganizationId");
    }
}

public sealed class RefreshTokenConfiguration : IEntityTypeConfiguration<RefreshToken>
{
    public void Configure(EntityTypeBuilder<RefreshToken> builder)
    {
        builder.ToTable("RefreshTokens");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.TokenHash)
            .IsRequired()
            .HasMaxLength(256)
            .IsUnicode(false);

        builder.HasOne(x => x.User)
            .WithMany(x => x.RefreshTokens)
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasIndex(x => x.TokenHash)
            .IsUnique()
            .HasDatabaseName("UX_RefreshTokens_TokenHash");
    }
}
