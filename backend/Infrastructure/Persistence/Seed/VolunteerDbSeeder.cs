using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Abstractions;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Security;
using Volunteer.Infrastructure.Services;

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

    public static Task SeedAsync(ApplicationDbContext dbContext, CancellationToken cancellationToken = default)
        => SeedAsync(dbContext, new AspNetPasswordHasher(), new SystemDateTimeProvider(), cancellationToken);

    public static async Task SeedAsync(
        ApplicationDbContext dbContext,
        IPasswordHasher passwordHasher,
        IDateTimeProvider dateTimeProvider,
        CancellationToken cancellationToken = default)
    {
        if (await dbContext.Organizations.AnyAsync(cancellationToken))
        {
            return;
        }

        var now = new DateTimeOffset(2026, 12, 4, 8, 0, 0, TimeSpan.FromHours(7));

        var orgDtn = Organization.Create(
            "DTN-SV",
            "Đội tình nguyện sinh viên",
            "Đơn vị nòng cốt triển khai hoạt động môi trường và hỗ trợ sinh viên toàn trường.",
            now,
            OrgVolunteerTeamId);

        var orgClb = Organization.Create(
            "CLB-CD",
            "Câu lạc bộ vì cộng đồng",
            "Câu lạc bộ thiện nguyện, hiến máu nhân đạo và đồng hành cùng cộng đồng.",
            now,
            OrgCommunityClubId);

        var btcDtn = User.CreateOrganizer("Nguyễn Hoàng Nam (BTC Đội TN)", "btc.dtn@uni.edu.vn", OrgVolunteerTeamId, "pending", now, OrganizerDtnId);
        btcDtn.UpdateProfile("Nguyễn Hoàng Nam (BTC Đội TN)", null, null, "0901000101", now);
        btcDtn.ChangePassword(passwordHasher.HashPassword(btcDtn, "Btc@123456"), now);

        var btcClb = User.CreateOrganizer("Phạm Minh Thư (BTC CLB Cộng đồng)", "btc.clb@uni.edu.vn", OrgCommunityClubId, "pending", now, OrganizerClbId);
        btcClb.UpdateProfile("Phạm Minh Thư (BTC CLB Cộng đồng)", null, null, "0901000102", now);
        btcClb.ChangePassword(passwordHasher.HashPassword(btcClb, "Btc@123456"), now);

        var svAn = User.CreateStudent("Nguyễn Văn An", "sv.an@student.uni.edu.vn", "22110001", "pending", now, StudentAnId);
        svAn.UpdateProfile("Nguyễn Văn An", null, null, "0912000201", now);
        svAn.ChangePassword(passwordHasher.HashPassword(svAn, "Sv@123456"), now);

        var svBinh = User.CreateStudent("Trần Thị Bình", "sv.binh@student.uni.edu.vn", "22110002", "pending", now, StudentBinhId);
        svBinh.UpdateProfile("Trần Thị Bình", null, null, "0912000202", now);
        svBinh.ChangePassword(passwordHasher.HashPassword(svBinh, "Sv@123456"), now);

        var svChi = User.CreateStudent("Lê Hoàng Chi", "sv.chi@student.uni.edu.vn", "22110003", "pending", now, StudentChiId);
        svChi.UpdateProfile("Lê Hoàng Chi", null, null, "0912000203", now);
        svChi.ChangePassword(passwordHasher.HashPassword(svChi, "Sv@123456"), now);

        var activity1 = Activity.Create(
            OrgVolunteerTeamId,
            "Chủ nhật xanh — Cùng làm đẹp khuôn viên",
            "Cùng thu gom rác, phân loại vật liệu tái chế và chăm sóc mảng xanh tại khuôn viên trường.",
            "Môi trường",
            "Khuôn viên trường, cổng chính",
            new DateTimeOffset(2026, 12, 13, 7, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 13, 11, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 12, 17, 0, 0, TimeSpan.FromHours(7)),
            60,
            4.0m,
            ActivityStatus.Open,
            now,
            ActivityGreenSundayId,
            OrganizerDtnId);

        var activity2 = Activity.Create(
            OrgCommunityClubId,
            "Ngày hội hiến máu — Một giọt máu, nhiều hy vọng",
            "Hỗ trợ hướng dẫn, tiếp đón và điều phối người tham gia ngày hội hiến máu tình nguyện.",
            "Cộng đồng",
            "Sảnh nhà đa năng",
            new DateTimeOffset(2026, 12, 17, 7, 30, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 17, 11, 30, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 16, 17, 0, 0, TimeSpan.FromHours(7)),
            40,
            4.0m,
            ActivityStatus.Open,
            now,
            ActivityBloodDonationId,
            OrganizerClbId);

        var activity3 = Activity.Create(
            OrgVolunteerTeamId,
            "Tiếp sức mùa thi — Đồng hành cùng thí sinh",
            "Hỗ trợ chỉ đường, cấp phát nước uống và hướng dẫn tại các điểm đón tiếp thí sinh.",
            "Giáo dục",
            "Điểm hỗ trợ sinh viên",
            new DateTimeOffset(2026, 12, 20, 7, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 20, 12, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 19, 17, 0, 0, TimeSpan.FromHours(7)),
            30,
            5.0m,
            ActivityStatus.Closed,
            now,
            ActivityExamSupportId,
            OrganizerDtnId);

        var activity4 = Activity.Create(
            OrgCommunityClubId,
            "Sắp xếp tủ sách cộng đồng học kỳ I",
            "Phân loại giáo trình quyên góp, dán nhãn mã sách và bàn giao cho thư viện sinh viên.",
            "Giáo dục",
            "Thư viện trung tâm tầng 2",
            new DateTimeOffset(2026, 11, 22, 8, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 11, 22, 11, 30, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 11, 20, 17, 0, 0, TimeSpan.FromHours(7)),
            25,
            3.5m,
            ActivityStatus.Open,
            now.AddDays(-20),
            ActivityLibrarySupportId,
            OrganizerClbId);
        activity4.MarkCompleted(OrganizerClbId, new DateTimeOffset(2026, 11, 23, 9, 0, 0, TimeSpan.FromHours(7)));

        var activity5 = Activity.Create(
            OrgVolunteerTeamId,
            "Xuân tình nguyện 2027 — Bản kế hoạch nháp",
            "Hoạt động đang ở trạng thái nháp để Ban tổ chức hoàn thiện nội dung trước khi công bố.",
            "Cộng đồng",
            "Hội trường khu A",
            new DateTimeOffset(2027, 1, 15, 7, 30, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2027, 1, 15, 16, 30, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2027, 1, 10, 17, 0, 0, TimeSpan.FromHours(7)),
            80,
            8.0m,
            ActivityStatus.Draft,
            now,
            ActivityDraftSpringId,
            OrganizerDtnId);

        var activity6 = Activity.Create(
            OrgCommunityClubId,
            "Trồng cây khu đô thị mới (Đã hủy do thời tiết)",
            "Hoạt động tạm hủy do mưa bão kéo dài, sẽ dời sang đợt kế tiếp.",
            "Môi trường",
            "Công viên trung tâm",
            new DateTimeOffset(2026, 12, 8, 7, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 8, 11, 0, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 12, 6, 17, 0, 0, TimeSpan.FromHours(7)),
            50,
            4.0m,
            ActivityStatus.Cancelled,
            now,
            ActivityCancelledParkId,
            OrganizerClbId);

        var regAn = ActivityRegistration.CreatePending(ActivityGreenSundayId, StudentAnId, now);
        regAn.Approve(OrganizerDtnId, "Đã duyệt tham gia đội cổng chính.", now.AddHours(1));

        var regBinh = ActivityRegistration.CreatePending(ActivityLibrarySupportId, StudentBinhId, now.AddDays(-19));
        regBinh.Approve(OrganizerClbId, null, now.AddDays(-18));
        regBinh.MarkPresentByQr(new DateTimeOffset(2026, 11, 22, 8, 5, 0, TimeSpan.FromHours(7)));
        regBinh.FinalizeAttendanceAndHours(3.5m, null, new DateTimeOffset(2026, 11, 23, 9, 0, 0, TimeSpan.FromHours(7)));

        var session = AttendanceSession.Open(
            ActivityLibrarySupportId,
            OrganizerClbId,
            "SEED-QR-HASH-LIBRARY-SUPPORT-2026",
            new DateTimeOffset(2026, 11, 22, 7, 50, 0, TimeSpan.FromHours(7)),
            new DateTimeOffset(2026, 11, 22, 9, 0, 0, TimeSpan.FromHours(7)));
        session.Close(OrganizerClbId, new DateTimeOffset(2026, 11, 22, 9, 0, 0, TimeSpan.FromHours(7)));

        dbContext.Organizations.AddRange(orgDtn, orgClb);
        dbContext.Users.AddRange(btcDtn, btcClb, svAn, svBinh, svChi);
        dbContext.Activities.AddRange(activity1, activity2, activity3, activity4, activity5, activity6);
        dbContext.ActivityRegistrations.AddRange(regAn, regBinh);
        dbContext.AttendanceSessions.Add(session);

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
