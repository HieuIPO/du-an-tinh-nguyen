using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence.Seed;

public static class VolunteerDbSeeder
{
    public static readonly Guid OrgVolunteerTeamId = Guid.Parse("11111111-1111-1111-1111-111111111101");
    public static readonly Guid OrgCommunityClubId = Guid.Parse("11111111-1111-1111-1111-111111111102");

    public static readonly Guid OrganizerDtnId = Guid.Parse("22222222-2222-2222-2222-222222222201");
    public static readonly Guid OrganizerClbId = Guid.Parse("22222222-2222-2222-2222-222222222202");

    public static readonly Guid StudentAnId = Guid.Parse("33333333-3333-3333-3333-333333333301");
    public static readonly Guid StudentBinhId = Guid.Parse("33333333-3333-3333-3333-333333333302");
    public static readonly Guid StudentChiId = Guid.Parse("33333333-3333-3333-3333-333333333303");

    public static readonly Guid ActivityGreenSundayId = Guid.Parse("44444444-4444-4444-4444-444444444401");
    public static readonly Guid ActivityBloodDonationId = Guid.Parse("44444444-4444-4444-4444-444444444402");
    public static readonly Guid ActivityExamSupportId = Guid.Parse("44444444-4444-4444-4444-444444444403");
    public static readonly Guid ActivityLibrarySupportId = Guid.Parse("44444444-4444-4444-4444-444444444404");
    public static readonly Guid ActivityDraftSpringId = Guid.Parse("44444444-4444-4444-4444-444444444405");
    public static readonly Guid ActivityCancelledParkId = Guid.Parse("44444444-4444-4444-4444-444444444406");

    public static async Task SeedAsync(VolunteerDbContext dbContext, CancellationToken cancellationToken = default)
    {
        if (await dbContext.Organizations.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = new DateTimeOffset(2026, 12, 4, 8, 0, 0, TimeSpan.FromHours(7));

        var organizations = new[]
        {
            new Organization
            {
                Id = OrgVolunteerTeamId,
                Code = "DTN-SV",
                Name = "Đội tình nguyện sinh viên",
                Description = "Đơn vị nòng cốt triển khai hoạt động môi trường và hỗ trợ sinh viên toàn trường.",
                CreatedAt = now
            },
            new Organization
            {
                Id = OrgCommunityClubId,
                Code = "CLB-CD",
                Name = "Câu lạc bộ vì cộng đồng",
                Description = "Câu lạc bộ thiện nguyện, hiến máu nhân đạo và đồng hành cùng cộng đồng.",
                CreatedAt = now
            }
        };

        var users = new[]
        {
            new User
            {
                Id = OrganizerDtnId,
                Email = "btc.dtn@uni.edu.vn",
                PasswordHash = HashPasswordPbkdf2("Btc@123456"),
                FullName = "Nguyễn Hoàng Nam (BTC Đội TN)",
                PhoneNumber = "0901000101",
                Role = UserRole.Organizer,
                OrganizationId = OrgVolunteerTeamId,
                IsActive = true,
                CreatedAt = now
            },
            new User
            {
                Id = OrganizerClbId,
                Email = "btc.clb@uni.edu.vn",
                PasswordHash = HashPasswordPbkdf2("Btc@123456"),
                FullName = "Phạm Minh Thư (BTC CLB Cộng đồng)",
                PhoneNumber = "0901000102",
                Role = UserRole.Organizer,
                OrganizationId = OrgCommunityClubId,
                IsActive = true,
                CreatedAt = now
            },
            new User
            {
                Id = StudentAnId,
                Email = "sv.an@student.uni.edu.vn",
                PasswordHash = HashPasswordPbkdf2("Sv@123456"),
                FullName = "Nguyễn Văn An",
                StudentCode = "22110001",
                PhoneNumber = "0912000201",
                Role = UserRole.Student,
                IsActive = true,
                CreatedAt = now
            },
            new User
            {
                Id = StudentBinhId,
                Email = "sv.binh@student.uni.edu.vn",
                PasswordHash = HashPasswordPbkdf2("Sv@123456"),
                FullName = "Trần Thị Bình",
                StudentCode = "22110002",
                PhoneNumber = "0912000202",
                Role = UserRole.Student,
                IsActive = true,
                CreatedAt = now
            },
            new User
            {
                Id = StudentChiId,
                Email = "sv.chi@student.uni.edu.vn",
                PasswordHash = HashPasswordPbkdf2("Sv@123456"),
                FullName = "Lê Hoàng Chi",
                StudentCode = "22110003",
                PhoneNumber = "0912000203",
                Role = UserRole.Student,
                IsActive = true,
                CreatedAt = now
            }
        };

        var activities = new[]
        {
            new Activity
            {
                Id = ActivityGreenSundayId,
                OrganizationId = OrgVolunteerTeamId,
                CreatedByUserId = OrganizerDtnId,
                Title = "Chủ nhật xanh — Cùng làm đẹp khuôn viên",
                Category = "Môi trường",
                Description = "Cùng thu gom rác, phân loại vật liệu tái chế và chăm sóc mảng xanh tại khuôn viên trường.",
                Location = "Khuôn viên trường, cổng chính",
                StartsAt = new DateTimeOffset(2026, 12, 13, 7, 0, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2026, 12, 13, 11, 0, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2026, 12, 12, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 60,
                ApprovedCount = 1,
                ExpectedHours = 4.0m,
                Status = ActivityStatus.Open,
                CreatedAt = now
            },
            new Activity
            {
                Id = ActivityBloodDonationId,
                OrganizationId = OrgCommunityClubId,
                CreatedByUserId = OrganizerClbId,
                Title = "Ngày hội hiến máu — Một giọt máu, nhiều hy vọng",
                Category = "Cộng đồng",
                Description = "Hỗ trợ hướng dẫn, tiếp đón và điều phối người tham gia ngày hội hiến máu tình nguyện.",
                Location = "Sảnh nhà đa năng",
                StartsAt = new DateTimeOffset(2026, 12, 17, 7, 30, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2026, 12, 17, 11, 30, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2026, 12, 16, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 40,
                ApprovedCount = 0,
                ExpectedHours = 4.0m,
                Status = ActivityStatus.Open,
                CreatedAt = now
            },
            new Activity
            {
                Id = ActivityExamSupportId,
                OrganizationId = OrgVolunteerTeamId,
                CreatedByUserId = OrganizerDtnId,
                Title = "Tiếp sức mùa thi — Đồng hành cùng thí sinh",
                Category = "Giáo dục",
                Description = "Hỗ trợ chỉ đường, cấp phát nước uống và hướng dẫn tại các điểm đón tiếp thí sinh.",
                Location = "Điểm hỗ trợ sinh viên",
                StartsAt = new DateTimeOffset(2026, 12, 20, 7, 0, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2026, 12, 20, 12, 0, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2026, 12, 19, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 30,
                ApprovedCount = 30,
                ExpectedHours = 5.0m,
                Status = ActivityStatus.Closed,
                CreatedAt = now
            },
            new Activity
            {
                Id = ActivityLibrarySupportId,
                OrganizationId = OrgCommunityClubId,
                CreatedByUserId = OrganizerClbId,
                Title = "Sắp xếp tủ sách cộng đồng học kỳ I",
                Category = "Giáo dục",
                Description = "Phân loại giáo trình quyên góp, dán nhãn mã sách và bàn giao cho thư viện sinh viên.",
                Location = "Thư viện trung tâm tầng 2",
                StartsAt = new DateTimeOffset(2026, 11, 22, 8, 0, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2026, 11, 22, 11, 30, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2026, 11, 20, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 25,
                ApprovedCount = 1,
                ExpectedHours = 3.5m,
                Status = ActivityStatus.Completed,
                FinalizedAt = new DateTimeOffset(2026, 11, 23, 9, 0, 0, TimeSpan.FromHours(7)),
                CreatedAt = now.AddDays(-20)
            },
            new Activity
            {
                Id = ActivityDraftSpringId,
                OrganizationId = OrgVolunteerTeamId,
                CreatedByUserId = OrganizerDtnId,
                Title = "Xuân tình nguyện 2027 — Bản kế hoạch nháp",
                Category = "Cộng đồng",
                Description = "Hoạt động đang ở trạng thái nháp để Ban tổ chức hoàn thiện nội dung trước khi công bố.",
                Location = "Hội trường khu A",
                StartsAt = new DateTimeOffset(2027, 1, 15, 7, 30, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2027, 1, 15, 16, 30, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2027, 1, 10, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 80,
                ApprovedCount = 0,
                ExpectedHours = 8.0m,
                Status = ActivityStatus.Draft,
                CreatedAt = now
            },
            new Activity
            {
                Id = ActivityCancelledParkId,
                OrganizationId = OrgCommunityClubId,
                CreatedByUserId = OrganizerClbId,
                Title = "Trồng cây khu đô thị mới (Đã hủy do thời tiết)",
                Category = "Môi trường",
                Description = "Hoạt động tạm hủy do mưa bão kéo dài, sẽ dời sang đợt kế tiếp.",
                Location = "Công viên trung tâm",
                StartsAt = new DateTimeOffset(2026, 12, 8, 7, 0, 0, TimeSpan.FromHours(7)),
                EndsAt = new DateTimeOffset(2026, 12, 8, 11, 0, 0, TimeSpan.FromHours(7)),
                RegistrationDeadline = new DateTimeOffset(2026, 12, 6, 17, 0, 0, TimeSpan.FromHours(7)),
                Capacity = 50,
                ApprovedCount = 0,
                ExpectedHours = 4.0m,
                Status = ActivityStatus.Cancelled,
                CreatedAt = now
            }
        };

        foreach (var activity in activities)
        {
            activity.RebuildSearchText();
        }

        var registrations = new[]
        {
            new ActivityRegistration
            {
                Id = Guid.Parse("55555555-5555-5555-5555-555555555501"),
                ActivityId = ActivityGreenSundayId,
                StudentId = StudentAnId,
                Status = RegistrationStatus.Approved,
                Note = "Em có kinh nghiệm phân loại rác tại khoa.",
                ReviewNote = "Đã duyệt tham gia đội cổng chính.",
                ReviewedByUserId = OrganizerDtnId,
                ReviewedAt = now.AddHours(1),
                RegisteredAt = now
            },
            new ActivityRegistration
            {
                Id = Guid.Parse("55555555-5555-5555-5555-555555555502"),
                ActivityId = ActivityLibrarySupportId,
                StudentId = StudentBinhId,
                Status = RegistrationStatus.Approved,
                ReviewedByUserId = OrganizerClbId,
                ReviewedAt = now.AddDays(-18),
                AwardedHours = 3.5m,
                IsCompleted = true,
                RegisteredAt = now.AddDays(-19)
            }
        };

        var attendanceSessionId = Guid.Parse("66666666-6666-6666-6666-666666666601");
        var attendanceSession = new AttendanceSession
        {
            Id = attendanceSessionId,
            ActivityId = ActivityLibrarySupportId,
            CreatedByUserId = OrganizerClbId,
            QrTokenHash = "SEED-QR-HASH-LIBRARY-SUPPORT-2026",
            ExpiresAt = new DateTimeOffset(2026, 11, 22, 9, 0, 0, TimeSpan.FromHours(7)),
            IsActive = false,
            CreatedAt = new DateTimeOffset(2026, 11, 22, 7, 50, 0, TimeSpan.FromHours(7))
        };

        var attendanceRecord = new AttendanceRecord
        {
            Id = Guid.Parse("77777777-7777-7777-7777-777777777701"),
            AttendanceSessionId = attendanceSessionId,
            RegistrationId = Guid.Parse("55555555-5555-5555-5555-555555555502"),
            ActivityId = ActivityLibrarySupportId,
            StudentId = StudentBinhId,
            CheckedInAt = new DateTimeOffset(2026, 11, 22, 8, 5, 0, TimeSpan.FromHours(7))
        };

        dbContext.Organizations.AddRange(organizations);
        dbContext.Users.AddRange(users);
        dbContext.Activities.AddRange(activities);
        dbContext.ActivityRegistrations.AddRange(registrations);
        dbContext.AttendanceSessions.Add(attendanceSession);
        dbContext.AttendanceRecords.Add(attendanceRecord);

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public static string HashPasswordPbkdf2(string plainPassword)
    {
        const int iterations = 100_000;
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(
            plainPassword,
            salt,
            iterations,
            HashAlgorithmName.SHA256,
            32);

        return $"PBKDF2-SHA256${iterations}${Convert.ToBase64String(salt)}${Convert.ToBase64String(hash)}";
    }
}
