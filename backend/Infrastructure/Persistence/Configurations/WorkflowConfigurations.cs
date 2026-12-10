using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Volunteer.Domain.Entities;

namespace Volunteer.Infrastructure.Persistence.Configurations;

internal sealed class ActivityConfiguration : IEntityTypeConfiguration<Activity>
{
    public void Configure(EntityTypeBuilder<Activity> builder)
    {
        builder.ToTable("Activities");

        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).ValueGeneratedNever();

        builder.Property(a => a.Title).IsRequired().HasMaxLength(200);
        builder.Property(a => a.Description).IsRequired().HasMaxLength(4000);
        builder.Property(a => a.Category).IsRequired().HasMaxLength(100);
        builder.Property(a => a.Location).IsRequired().HasMaxLength(300);
        builder.Property(a => a.SearchText).IsRequired().HasMaxLength(1000).IsUnicode(false);
        builder.Property(a => a.Capacity).IsRequired();
        builder.Property(a => a.ExpectedHours).HasPrecision(5, 2).IsRequired();
        builder.Property(a => a.Status).IsRequired().HasConversion<string>().HasMaxLength(20);

        builder.HasIndex(a => new { a.OrganizationId, a.Status });
        builder.HasIndex(a => new { a.Status, a.StartsAt });
        builder.HasIndex(a => new { a.Category, a.Status });
        builder.HasIndex(a => a.SearchText);

        builder.HasOne(a => a.Organization)
            .WithMany()
            .HasForeignKey(a => a.OrganizationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(a => a.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class ActivityRegistrationConfiguration : IEntityTypeConfiguration<ActivityRegistration>
{
    public void Configure(EntityTypeBuilder<ActivityRegistration> builder)
    {
        builder.ToTable("ActivityRegistrations");

        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).ValueGeneratedNever();

        builder.Property(r => r.Status).IsRequired().HasConversion<string>().HasMaxLength(20);
        builder.Property(r => r.DecisionReason).HasMaxLength(500);
        builder.Property(r => r.AttendanceStatus).IsRequired().HasConversion<string>().HasMaxLength(20);
        builder.Property(r => r.RecordedHours).HasPrecision(5, 2);

        builder.HasIndex(r => new { r.ActivityId, r.StudentId }).IsUnique();
        builder.HasIndex(r => new { r.ActivityId, r.Status });
        builder.HasIndex(r => r.StudentId);

        builder.HasOne(r => r.Activity)
            .WithMany(a => a.Registrations)
            .HasForeignKey(r => r.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.Student)
            .WithMany()
            .HasForeignKey(r => r.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class AttendanceSessionConfiguration : IEntityTypeConfiguration<AttendanceSession>
{
    public void Configure(EntityTypeBuilder<AttendanceSession> builder)
    {
        builder.ToTable("AttendanceSessions");

        builder.HasKey(s => s.Id);
        builder.Property(s => s.Id).ValueGeneratedNever();

        builder.Property(s => s.TokenHash).IsRequired().HasMaxLength(128);

        builder.HasIndex(s => s.TokenHash).IsUnique();
        builder.HasIndex(s => new { s.ActivityId, s.ClosedAt });

        builder.HasOne(s => s.Activity)
            .WithMany(a => a.AttendanceSessions)
            .HasForeignKey(s => s.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class AttendanceAuditLogConfiguration : IEntityTypeConfiguration<AttendanceAuditLog>
{
    public void Configure(EntityTypeBuilder<AttendanceAuditLog> builder)
    {
        builder.ToTable("AttendanceAuditLogs");

        builder.HasKey(l => l.Id);
        builder.Property(l => l.Id).ValueGeneratedNever();

        builder.Property(l => l.PreviousStatus).IsRequired().HasConversion<string>().HasMaxLength(20);
        builder.Property(l => l.NewStatus).IsRequired().HasConversion<string>().HasMaxLength(20);
        builder.Property(l => l.Reason).IsRequired().HasMaxLength(500);

        builder.HasIndex(l => l.RegistrationId);

        builder.HasOne(l => l.Registration)
            .WithMany(r => r.AuditLogs)
            .HasForeignKey(l => l.RegistrationId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
