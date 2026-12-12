using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Infrastructure.Persistence;

/// <summary>
/// Tạo dữ liệu mẫu chỉ phục vụ môi trường phát triển/kiểm thử (1 Sinh viên + 2 Ban tổ chức thuộc 2 đơn vị + hoạt động mẫu).
/// Không dùng làm migration chính thức (migration do Huy phụ trách).
/// </summary>
public static class DevDataSeeder
{
    public static readonly Guid DoiTinhNguyenOrgId = Guid.Parse("11111111-1111-1111-1111-111111111101");
    public static readonly Guid ClbCongDongOrgId = Guid.Parse("11111111-1111-1111-1111-111111111102");
    public static readonly Guid SampleOpenActivityId = Guid.Parse("22222222-2222-2222-2222-222222222201");
    public static readonly Guid SampleSecondOrgActivityId = Guid.Parse("22222222-2222-2222-2222-222222222202");
    public static readonly Guid SampleOngoingActivityId = Guid.Parse("22222222-2222-2222-2222-222222222203");

    public static async Task SeedDevelopmentAsync(
        ApplicationDbContext dbContext,
        IPasswordHasher passwordHasher,
        IDateTimeProvider dateTimeProvider,
        CancellationToken cancellationToken = default)
    {
        await dbContext.Database.EnsureCreatedAsync(cancellationToken);

        var now = dateTimeProvider.UtcNow;

        if (!await dbContext.Organizations.AnyAsync(cancellationToken))
        {
            var org1 = Organization.Create(
                "DTNSV",
                "Đội tình nguyện sinh viên",
                "Đơn vị tổ chức các hoạt động tình nguyện cấp trường (dữ liệu mẫu Dev).",
                now,
                DoiTinhNguyenOrgId);

            var org2 = Organization.Create(
                "CLBVCD",
                "Câu lạc bộ vì cộng đồng",
                "Câu lạc bộ tình nguyện xã hội và hiến máu (dữ liệu mẫu Dev).",
                now,
                ClbCongDongOrgId);

            await dbContext.Organizations.AddRangeAsync([org1, org2], cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        if (!await dbContext.Users.AnyAsync(cancellationToken))
        {
            var student = User.CreateStudent(
                "Nguyễn Văn An",
                "sinhvien.mau@volunteer.local",
                "SV20260001",
                "pending-hash",
                now);
            student.UpdateProfile("Nguyễn Văn An", "CNTT2026A", "Công nghệ Thông tin", "0901234567", now);
            student.ChangePassword(passwordHasher.HashPassword(student, "Student@123"), now);

            var orgUser1 = User.CreateOrganizer(
                "Trần Thị Bình",
                "btc.doitinhnguyen@volunteer.local",
                DoiTinhNguyenOrgId,
                "pending-hash",
                now);
            orgUser1.ChangePassword(passwordHasher.HashPassword(orgUser1, "Organizer@123"), now);

            var orgUser2 = User.CreateOrganizer(
                "Lê Minh Châu",
                "btc.congdong@volunteer.local",
                ClbCongDongOrgId,
                "pending-hash",
                now);
            orgUser2.ChangePassword(passwordHasher.HashPassword(orgUser2, "Organizer@123"), now);

            await dbContext.Users.AddRangeAsync([student, orgUser1, orgUser2], cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);
        }

        if (!await dbContext.Activities.AnyAsync(cancellationToken))
        {
            var activity1 = Activity.Create(
                DoiTinhNguyenOrgId,
                "Chủ nhật xanh — Cùng làm đẹp khuôn viên",
                "Cùng thu gom rác, phân loại vật liệu và chăm sóc mảng xanh trong khuôn viên trường.",
                "Môi trường",
                "Khuôn viên trường, cổng chính",
                now.AddDays(5),
                now.AddDays(5).AddHours(4),
                now.AddDays(4),
                capacity: 60,
                expectedHours: 4m,
                ActivityStatus.Open,
                now,
                SampleOpenActivityId);

            var activity2 = Activity.Create(
                ClbCongDongOrgId,
                "Ngày hội hiến máu — Một giọt máu, nhiều hy vọng",
                "Hỗ trợ hướng dẫn, tiếp đón và điều phối người tham gia ngày hội hiến máu.",
                "Cộng đồng",
                "Sảnh nhà đa năng",
                now.AddDays(10),
                now.AddDays(10).AddHours(4),
                now.AddDays(9),
                capacity: 40,
                expectedHours: 4m,
                ActivityStatus.Open,
                now,
                SampleSecondOrgActivityId);

            var activity3 = Activity.Create(
                DoiTinhNguyenOrgId,
                "Chiến dịch vệ sinh giảng đường (Đang diễn ra mẫu)",
                "Hoạt động đang diễn ra dùng để kiểm thử luồng điểm danh QR và chốt giờ.",
                "Môi trường",
                "Khu giảng đường A",
                now.AddHours(-1),
                now.AddHours(3),
                now.AddHours(2),
                capacity: 30,
                expectedHours: 3m,
                ActivityStatus.Open,
                now,
                SampleOngoingActivityId);

            await dbContext.Activities.AddRangeAsync([activity1, activity2, activity3], cancellationToken);
            await dbContext.SaveChangesAsync(cancellationToken);
        }
    }
}
