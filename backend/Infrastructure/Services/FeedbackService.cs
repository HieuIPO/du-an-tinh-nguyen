using Microsoft.EntityFrameworkCore;
using Volunteer.Application.Common;
using Volunteer.Application.Feedbacks;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;
using Volunteer.Infrastructure.Persistence;

namespace Volunteer.Infrastructure.Services;

public sealed class FeedbackService(
    VolunteerDbContext dbContext,
    TimeProvider timeProvider) : IFeedbackService
{
    private const int MaxPageSize = 50;
    private const int MaxCommentLength = 1000;

    public async Task<FeedbackDto> SubmitFeedbackAsync(
        Guid activityId,
        CreateFeedbackRequest request,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
        if (currentUser.Role != UserRole.Student)
        {
            throw new ForbiddenAppException("Chỉ tài khoản sinh viên mới được phép gửi phản hồi hoạt động.");
        }

        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        if (request is null)
        {
            throw new ValidationAppException("Dữ liệu phản hồi không được để trống.");
        }

        if (request.Rating is < 1 or > 5)
        {
            throw new ValidationAppException("Điểm đánh giá phải là số nguyên từ 1 đến 5.");
        }

        if (string.IsNullOrWhiteSpace(request.Comment))
        {
            throw new ValidationAppException("Nội dung phản hồi không được để trống.");
        }

        var cleanComment = request.Comment.Trim();
        if (cleanComment.Length > MaxCommentLength)
        {
            throw new ValidationAppException($"Nội dung phản hồi không được vượt quá {MaxCommentLength} ký tự.");
        }

        var activity = await dbContext.Activities
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken);

        if (activity is null)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        // Điều kiện 1: Hoạt động bắt buộc đã kết thúc và chốt giờ
        if (activity.Status != ActivityStatus.Completed || activity.FinalizedAt is null)
        {
            throw new ValidationAppException("Chỉ được gửi phản hồi sau khi hoạt động đã kết thúc và chốt giờ.");
        }

        // Điều kiện 2: Sinh viên phải có đăng ký đã duyệt VÀ có mặt điểm danh QR tại hoạt động
        var hasApprovedRegistration = await dbContext.ActivityRegistrations
            .AsNoTracking()
            .AnyAsync(r => r.ActivityId == activityId
                && r.StudentId == currentUser.UserId
                && r.Status == RegistrationStatus.Approved, cancellationToken);

        var hasAttendance = hasApprovedRegistration && await dbContext.AttendanceRecords
            .AsNoTracking()
            .AnyAsync(ar => ar.ActivityId == activityId
                && ar.StudentId == currentUser.UserId, cancellationToken);

        if (!hasAttendance)
        {
            throw new ForbiddenAppException("Chỉ sinh viên đã được duyệt và có mặt điểm danh tại hoạt động mới được gửi phản hồi.");
        }

        // Điều kiện 3: Mỗi sinh viên tối đa 1 phản hồi / hoạt động (kiểm tra trước + khóa duy nhất ở DB)
        var alreadySubmitted = await dbContext.ActivityFeedbacks
            .AsNoTracking()
            .AnyAsync(f => f.ActivityId == activityId && f.StudentId == currentUser.UserId, cancellationToken);

        if (alreadySubmitted)
        {
            throw new ConflictAppException("Mỗi sinh viên chỉ được gửi một phản hồi cho mỗi hoạt động.");
        }

        var student = await dbContext.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == currentUser.UserId, cancellationToken)
            ?? throw new NotFoundAppException("Không tìm thấy tài khoản sinh viên.");

        var feedback = new ActivityFeedback
        {
            Id = Guid.NewGuid(),
            ActivityId = activityId,
            StudentId = currentUser.UserId,
            Rating = request.Rating,
            Comment = cleanComment,
            CreatedAt = timeProvider.GetUtcNow()
        };

        dbContext.ActivityFeedbacks.Add(feedback);

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            var existsAfterRace = await dbContext.ActivityFeedbacks
                .AsNoTracking()
                .AnyAsync(f => f.ActivityId == activityId && f.StudentId == currentUser.UserId, cancellationToken);

            if (existsAfterRace)
            {
                throw new ConflictAppException("Mỗi sinh viên chỉ được gửi một phản hồi cho mỗi hoạt động.");
            }

            throw;
        }

        return new FeedbackDto(
            Id: feedback.Id.ToString(),
            ActivityId: activity.Id.ToString(),
            ActivityTitle: activity.Title,
            StudentId: student.Id.ToString(),
            StudentName: student.FullName,
            Rating: feedback.Rating,
            Comment: feedback.Comment,
            CreatedAt: feedback.CreatedAt);
    }

    public async Task<PagedResult<FeedbackDto>> GetActivityFeedbacksAsync(
        Guid activityId,
        int page,
        int pageSize,
        CurrentUserContext currentUser,
        CancellationToken cancellationToken = default)
    {
        if (activityId == Guid.Empty)
        {
            throw new ValidationAppException("Mã hoạt động không hợp lệ.");
        }

        if (page < 1)
        {
            throw new ValidationAppException("Tham số page phải lớn hơn hoặc bằng 1.");
        }

        if (pageSize is < 1 or > MaxPageSize)
        {
            throw new ValidationAppException($"Tham số pageSize phải nằm trong khoảng từ 1 đến {MaxPageSize}.");
        }

        var activity = await dbContext.Activities
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == activityId, cancellationToken);

        if (activity is null)
        {
            throw new NotFoundAppException("Không tìm thấy hoạt động yêu cầu.");
        }

        var query = dbContext.ActivityFeedbacks
            .AsNoTracking()
            .Include(f => f.Student)
            .Where(f => f.ActivityId == activityId);

        if (currentUser.Role == UserRole.Organizer)
        {
            if (!currentUser.OrganizationId.HasValue || currentUser.OrganizationId.Value != activity.OrganizationId)
            {
                throw new ForbiddenAppException("Ban tổ chức chỉ được xem phản hồi của hoạt động thuộc đơn vị mình.");
            }
        }
        else if (currentUser.Role == UserRole.Student)
        {
            query = query.Where(f => f.StudentId == currentUser.UserId);
        }

        var total = await query.CountAsync(cancellationToken);

        var entities = await query
            .OrderByDescending(f => f.CreatedAt)
            .ThenByDescending(f => f.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = entities
            .Select(f => new FeedbackDto(
                Id: f.Id.ToString(),
                ActivityId: activity.Id.ToString(),
                ActivityTitle: activity.Title,
                StudentId: f.StudentId.ToString(),
                StudentName: f.Student.FullName,
                Rating: f.Rating,
                Comment: f.Comment,
                CreatedAt: f.CreatedAt))
            .ToList();

        return new PagedResult<FeedbackDto>(
            Items: items,
            Page: page,
            PageSize: pageSize,
            Total: total);
    }
}
