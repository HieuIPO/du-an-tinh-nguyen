using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence.Configurations;

public sealed class ActivityConfiguration : IEntityTypeConfiguration<Activity>
{
    public void Configure(EntityTypeBuilder<Activity> builder)
    {
        builder.ToTable("Activities");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Title)
            .IsRequired()
            .HasMaxLength(200)
            .IsUnicode(true);

        builder.Property(x => x.Description)
            .IsRequired()
            .HasMaxLength(4000)
            .IsUnicode(true);

        builder.Property(x => x.Category)
            .IsRequired()
            .HasMaxLength(100)
            .IsUnicode(true);

        builder.Property(x => x.Location)
            .IsRequired()
            .HasMaxLength(300)
            .IsUnicode(true);

        builder.Property(x => x.SearchText)
            .IsRequired()
            .HasMaxLength(1000)
            .IsUnicode(false);

        builder.Property(x => x.ExpectedHours)
            .HasPrecision(5, 2);

        builder.Property(x => x.Status)
            .IsRequired()
            .HasMaxLength(30)
            .IsUnicode(false)
            .HasConversion(
                v => v.ToStorageCode(),
                v => ActivityStatusExtensions.FromStorageCode(v));

        builder.HasOne(x => x.Organization)
            .WithMany(x => x.Activities)
            .HasForeignKey(x => x.OrganizationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.CreatedByUser)
            .WithMany()
            .HasForeignKey(x => x.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // Các chỉ mục tối ưu tìm kiếm và lọc danh sách hoạt động
        builder.HasIndex(x => new { x.Status, x.StartsAt })
            .HasDatabaseName("IX_Activities_Status_StartsAt");

        builder.HasIndex(x => new { x.Category, x.Status })
            .HasDatabaseName("IX_Activities_Category_Status");

        builder.HasIndex(x => new { x.OrganizationId, x.Status })
            .HasDatabaseName("IX_Activities_OrganizationId_Status");

        builder.HasIndex(x => x.SearchText)
            .HasDatabaseName("IX_Activities_SearchText");
    }
}

public sealed class ActivityRegistrationConfiguration : IEntityTypeConfiguration<ActivityRegistration>
{
    public void Configure(EntityTypeBuilder<ActivityRegistration> builder)
    {
        builder.ToTable("ActivityRegistrations");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Status)
            .IsRequired()
            .HasMaxLength(30)
            .IsUnicode(false)
            .HasConversion(
                v => v.ToStorageCode(),
                v => RegistrationStatusExtensions.FromStorageCode(v));

        builder.Property(x => x.Note)
            .HasMaxLength(500)
            .IsUnicode(true);

        builder.Property(x => x.ReviewNote)
            .HasMaxLength(500)
            .IsUnicode(true);

        builder.Property(x => x.AwardedHours)
            .HasPrecision(5, 2);

        builder.HasOne(x => x.Activity)
            .WithMany(x => x.Registrations)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Student)
            .WithMany(x => x.Registrations)
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.ReviewedByUser)
            .WithMany()
            .HasForeignKey(x => x.ReviewedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        // Chống đăng ký trùng cùng hoạt động cho một sinh viên ở mức CSDL
        builder.HasIndex(x => new { x.ActivityId, x.StudentId })
            .IsUnique()
            .HasDatabaseName("UX_ActivityRegistrations_ActivityId_StudentId");

        builder.HasIndex(x => new { x.StudentId, x.Status })
            .HasDatabaseName("IX_ActivityRegistrations_StudentId_Status");
    }
}
