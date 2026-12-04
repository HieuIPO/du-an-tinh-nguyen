using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence.Configurations;

public sealed class AttendanceSessionConfiguration : IEntityTypeConfiguration<AttendanceSession>
{
    public void Configure(EntityTypeBuilder<AttendanceSession> builder)
    {
        builder.ToTable("AttendanceSessions");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.QrTokenHash)
            .IsRequired()
            .HasMaxLength(128)
            .IsUnicode(false);

        builder.HasOne(x => x.Activity)
            .WithMany(x => x.AttendanceSessions)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.CreatedByUser)
            .WithMany()
            .HasForeignKey(x => x.CreatedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => x.QrTokenHash)
            .IsUnique()
            .HasDatabaseName("UX_AttendanceSessions_QrTokenHash");
    }
}

public sealed class AttendanceRecordConfiguration : IEntityTypeConfiguration<AttendanceRecord>
{
    public void Configure(EntityTypeBuilder<AttendanceRecord> builder)
    {
        builder.ToTable("AttendanceRecords");
        builder.HasKey(x => x.Id);

        builder.HasOne(x => x.AttendanceSession)
            .WithMany(x => x.AttendanceRecords)
            .HasForeignKey(x => x.AttendanceSessionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Registration)
            .WithOne(x => x.AttendanceRecord)
            .HasForeignKey<AttendanceRecord>(x => x.RegistrationId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Activity)
            .WithMany(x => x.AttendanceRecords)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.ActivityId, x.StudentId })
            .IsUnique()
            .HasDatabaseName("UX_AttendanceRecords_ActivityId_StudentId");
    }
}

public sealed class NotificationConfiguration : IEntityTypeConfiguration<Notification>
{
    public void Configure(EntityTypeBuilder<Notification> builder)
    {
        builder.ToTable("Notifications");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Type)
            .IsRequired()
            .HasMaxLength(40)
            .IsUnicode(false)
            .HasConversion(
                v => v.ToStorageCode(),
                v => NotificationTypeExtensions.FromStorageCode(v));

        builder.Property(x => x.Title)
            .IsRequired()
            .HasMaxLength(200)
            .IsUnicode(true);

        builder.Property(x => x.Message)
            .IsRequired()
            .HasMaxLength(1000)
            .IsUnicode(true);

        builder.HasOne(x => x.RecipientUser)
            .WithMany(x => x.Notifications)
            .HasForeignKey(x => x.RecipientUserId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Activity)
            .WithMany(x => x.Notifications)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasIndex(x => new { x.RecipientUserId, x.IsRead, x.CreatedAt })
            .HasDatabaseName("IX_Notifications_RecipientUserId_IsRead_CreatedAt");
    }
}

public sealed class ActivityFeedbackConfiguration : IEntityTypeConfiguration<ActivityFeedback>
{
    public void Configure(EntityTypeBuilder<ActivityFeedback> builder)
    {
        builder.ToTable("ActivityFeedbacks");
        builder.HasKey(x => x.Id);

        builder.Property(x => x.Comment)
            .IsRequired()
            .HasMaxLength(1000)
            .IsUnicode(true);

        builder.Property(x => x.OrganizerReply)
            .HasMaxLength(1000)
            .IsUnicode(true);

        builder.HasOne(x => x.Activity)
            .WithMany(x => x.Feedbacks)
            .HasForeignKey(x => x.ActivityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Student)
            .WithMany()
            .HasForeignKey(x => x.StudentId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.RepliedByUser)
            .WithMany()
            .HasForeignKey(x => x.RepliedByUserId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasIndex(x => new { x.ActivityId, x.StudentId })
            .IsUnique()
            .HasDatabaseName("UX_ActivityFeedbacks_ActivityId_StudentId");
    }
}
