using System.Security.Cryptography;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Features.Registrations;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Features.Attendance;

public interface IAttendanceService
{
    Task<Result<AttendanceSessionOpenedResponse>> OpenSessionAsync(Guid activityId, OpenAttendanceSessionRequest request, CancellationToken cancellationToken = default);
    Task<Result<AttendanceSessionSummaryResponse>> CloseSessionAsync(Guid sessionId, CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<AttendanceSessionSummaryResponse>>> GetActivitySessionsAsync(Guid activityId, CancellationToken cancellationToken = default);
    Task<Result<QrCheckInResponse>> CheckInByQrAsync(QrCheckInRequest request, CancellationToken cancellationToken = default);
    Task<Result<RegistrationResponse>> SetManualAttendanceAsync(Guid registrationId, ManualAttendanceRequest request, CancellationToken cancellationToken = default);
    Task<Result<IReadOnlyList<AttendanceAuditLogResponse>>> GetAuditHistoryAsync(Guid registrationId, CancellationToken cancellationToken = default);
}

public sealed class AttendanceService(
    IActivityRepository activityRepository,
    IRegistrationRepository registrationRepository,
    IAttendanceSessionRepository sessionRepository,
    IAttendanceAuditRepository auditRepository,
    IUnitOfWork unitOfWork,
    IActivityTransactionRunner transactionRunner,
    IJwtTokenService tokenHelper,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IAttendanceService
{
    private const int DefaultDurationMinutes = 15;
    private const int MaxDurationMinutes = 240;
    private const int MinReasonLength = 3;
    private const int MaxReasonLength = 500;

    public async Task<Result<AttendanceSessionOpenedResponse>> OpenSessionAsync(
        Guid activityId,
        OpenAttendanceSessionRequest request,
        CancellationToken cancellationToken = default)
    {
        var durationMinutes = request.DurationMinutes ?? DefaultDurationMinutes;
        if (durationMinutes < 1 || durationMinutes > MaxDurationMinutes)
        {
            return Result<AttendanceSessionOpenedResponse>.Failure(
                ErrorKind.Validation,
                "Thời lượng phiên QR không hợp lệ.",
                $"Thời lượng hiệu lực của phiên QR phải từ 1 đến {MaxDurationMinutes} phút.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            if (activity is null)
            {
                return Result<AttendanceSessionOpenedResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
            }

            var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
            if (!ownership.IsSuccess)
            {
                return Result<AttendanceSessionOpenedResponse>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled or ActivityStatus.Draft)
            {
                return Result<AttendanceSessionOpenedResponse>.Failure(
                    ErrorKind.Conflict,
                    "Không thể mở phiên QR.",
                    "Chỉ có thể mở phiên điểm danh QR cho hoạt động chưa kết thúc hoặc chưa hủy.");
            }

            var utcNow = dateTimeProvider.UtcNow;
            var unclosedSessions = await sessionRepository.GetUnclosedByActivityIdAsync(activityId, ct);
            foreach (var oldSession in unclosedSessions)
            {
                oldSession.Close(currentUser.UserId!.Value, utcNow);
            }

            var generated = await GenerateUniqueSixDigitTokenAsync(ct);
            if (generated is null)
            {
                return Result<AttendanceSessionOpenedResponse>.Failure(
                    ErrorKind.Conflict,
                    "Không thể tạo mã điểm danh.",
                    "Không thể cấp mã điểm danh 6 chữ số duy nhất lúc này. Vui lòng thử lại.");
            }

            var (rawQrToken, tokenHash) = generated.Value;
            var expiresAt = utcNow.AddMinutes(durationMinutes);

            var session = AttendanceSession.Open(activityId, currentUser.UserId!.Value, tokenHash, utcNow, expiresAt);
            await sessionRepository.AddAsync(session, ct);
            await unitOfWork.SaveChangesAsync(ct);

            return Result<AttendanceSessionOpenedResponse>.Success(new AttendanceSessionOpenedResponse(
                session.Id.ToString(),
                activityId.ToString(),
                rawQrToken,
                session.OpenedAt,
                session.ExpiresAt,
                IsOpen: true));
        }, cancellationToken);
    }

    public async Task<Result<AttendanceSessionSummaryResponse>> CloseSessionAsync(Guid sessionId, CancellationToken cancellationToken = default)
    {
        var activityId = await sessionRepository.GetActivityIdByIdAsync(sessionId, cancellationToken);
        if (!activityId.HasValue)
        {
            return Result<AttendanceSessionSummaryResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy phiên QR.", "Phiên điểm danh QR không tồn tại.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId.Value, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId.Value, ct);
            var session = await sessionRepository.GetByIdAsync(sessionId, includeActivity: false, ct);
            if (activity is null || session is null)
            {
                return Result<AttendanceSessionSummaryResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy phiên QR.", "Phiên điểm danh QR không tồn tại.");
            }

            var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
            if (!ownership.IsSuccess)
            {
                return Result<AttendanceSessionSummaryResponse>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
            }

            var utcNow = dateTimeProvider.UtcNow;
            if (session.ClosedAt is null)
            {
                session.Close(currentUser.UserId!.Value, utcNow);
                await unitOfWork.SaveChangesAsync(ct);
            }

            return Result<AttendanceSessionSummaryResponse>.Success(new AttendanceSessionSummaryResponse(
                session.Id.ToString(),
                session.ActivityId.ToString(),
                session.OpenedAt,
                session.ExpiresAt,
                session.ClosedAt,
                session.IsOpen(utcNow)));
        }, cancellationToken);
    }

    public async Task<Result<IReadOnlyList<AttendanceSessionSummaryResponse>>> GetActivitySessionsAsync(
        Guid activityId,
        CancellationToken cancellationToken = default)
    {
        var activity = await activityRepository.GetByIdAsync(activityId, includeOrganization: false, cancellationToken);
        if (activity is null)
        {
            return Result<IReadOnlyList<AttendanceSessionSummaryResponse>>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
        }

        var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
        if (!ownership.IsSuccess)
        {
            return Result<IReadOnlyList<AttendanceSessionSummaryResponse>>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
        }

        var utcNow = dateTimeProvider.UtcNow;
        var sessions = await sessionRepository.GetByActivityIdAsync(activityId, cancellationToken);
        var mapped = sessions
            .Select(s => new AttendanceSessionSummaryResponse(
                s.Id.ToString(),
                s.ActivityId.ToString(),
                s.OpenedAt,
                s.ExpiresAt,
                s.ClosedAt,
                s.IsOpen(utcNow)))
            .ToList();

        return Result<IReadOnlyList<AttendanceSessionSummaryResponse>>.Success(mapped);
    }

    public async Task<Result<QrCheckInResponse>> CheckInByQrAsync(QrCheckInRequest request, CancellationToken cancellationToken = default)
    {
        var studentGuard = OwnershipGuard.EnsureStudent(currentUser);
        if (!studentGuard.IsSuccess)
        {
            return Result<QrCheckInResponse>.Failure(studentGuard.Error!.Kind, studentGuard.Error.Title, studentGuard.Error.Detail);
        }

        if (!Guid.TryParse(request.ActivityId, out var activityId) || activityId == Guid.Empty)
        {
            return Result<QrCheckInResponse>.Failure(ErrorKind.Validation, "Mã hoạt động không hợp lệ.", "ActivityId không đúng định dạng.");
        }

        if (string.IsNullOrWhiteSpace(request.QrToken))
        {
            return Result<QrCheckInResponse>.Failure(ErrorKind.Validation, "Thiếu mã QR.", "Vui lòng cung cấp mã QR điểm danh.");
        }

        var tokenHash = tokenHelper.HashRefreshToken(request.QrToken.Trim());
        var tokenActivityId = await sessionRepository.GetActivityIdByTokenHashAsync(tokenHash, cancellationToken);
        if (tokenActivityId != activityId)
        {
            return Result<QrCheckInResponse>.Failure(
                ErrorKind.Validation,
                "Mã QR không hợp lệ.",
                "Mã QR không tồn tại hoặc không thuộc hoạt động này.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId, ct);
            var session = await sessionRepository.GetByTokenHashAsync(tokenHash, ct);
            if (activity is null || session is null || session.ActivityId != activityId)
            {
                return Result<QrCheckInResponse>.Failure(
                    ErrorKind.Validation,
                    "Mã QR không hợp lệ.",
                    "Mã QR không tồn tại hoặc không thuộc hoạt động này.");
            }

            var utcNow = dateTimeProvider.UtcNow;
            if (!session.IsOpen(utcNow))
            {
                return Result<QrCheckInResponse>.Failure(
                    ErrorKind.Conflict,
                    "Phiên QR đã đóng hoặc hết hạn.",
                    "Phiên điểm danh QR không còn hiệu lực.");
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled)
            {
                return Result<QrCheckInResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động đã kết thúc.",
                    "Không thể điểm danh khi hoạt động đã chốt kết quả hoặc đã hủy.");
            }

            var registration = await registrationRepository.GetByActivityAndStudentAsync(activityId, studentGuard.Value, ct);
            if (registration is null || registration.Status != RegistrationStatus.Approved)
            {
                return Result<QrCheckInResponse>.Failure(
                    ErrorKind.Forbidden,
                    "Chưa được duyệt tham gia.",
                    "Chỉ sinh viên đã được Ban tổ chức duyệt tham gia hoạt động mới có thể điểm danh.");
            }

            if (registration.AttendanceStatus == AttendanceStatus.Present)
            {
                return Result<QrCheckInResponse>.Success(new QrCheckInResponse(
                    registration.Id.ToString(),
                    activityId.ToString(),
                    registration.AttendanceStatus.ToWire(),
                    registration.CheckedInAt ?? utcNow,
                    AlreadyCheckedIn: true,
                    "Bạn đã điểm danh có mặt trước đó."));
            }

            registration.MarkPresentByQr(utcNow);
            await unitOfWork.SaveChangesAsync(ct);

            return Result<QrCheckInResponse>.Success(new QrCheckInResponse(
                registration.Id.ToString(),
                activityId.ToString(),
                registration.AttendanceStatus.ToWire(),
                registration.CheckedInAt!.Value,
                AlreadyCheckedIn: false,
                "Điểm danh QR thành công."));
        }, cancellationToken);
    }

    public async Task<Result<RegistrationResponse>> SetManualAttendanceAsync(
        Guid registrationId,
        ManualAttendanceRequest request,
        CancellationToken cancellationToken = default)
    {
        var normalizedStatus = request.Status?.Trim().ToLowerInvariant();
        if (normalizedStatus is not ("present" or "absent"))
        {
            return Result<RegistrationResponse>.Failure(
                ErrorKind.Validation,
                "Trạng thái điểm danh không hợp lệ.",
                "Điểm danh thủ công chỉ nhận giá trị present hoặc absent.");
        }

        var reason = request.Reason?.Trim() ?? string.Empty;
        if (reason.Length < MinReasonLength || reason.Length > MaxReasonLength)
        {
            return Result<RegistrationResponse>.Failure(
                ErrorKind.Validation,
                "Thiếu lý do chỉnh sửa điểm danh.",
                $"Bắt buộc nhập lý do từ {MinReasonLength} đến {MaxReasonLength} ký tự khi điểm danh/sửa thủ công.");
        }

        var activityId = await registrationRepository.GetActivityIdByIdAsync(registrationId, cancellationToken);
        if (!activityId.HasValue)
        {
            return Result<RegistrationResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
        }

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId.Value, async ct =>
        {
            var activity = await activityRepository.GetByIdForUpdateAsync(activityId.Value, ct);
            var registration = await registrationRepository.GetByIdAsync(registrationId, includeActivityAndStudent: true, ct);
            if (activity is null || registration is null)
            {
                return Result<RegistrationResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
            }

            var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, activity.OrganizationId);
            if (!ownership.IsSuccess)
            {
                return Result<RegistrationResponse>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
            }

            if (activity.Status is ActivityStatus.Completed or ActivityStatus.Cancelled)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Conflict,
                    "Hoạt động đã chốt kết quả.",
                    "Không thể chỉnh sửa điểm danh sau khi hoạt động đã chốt hoặc đã hủy.");
            }

            if (registration.Status != RegistrationStatus.Approved)
            {
                return Result<RegistrationResponse>.Failure(
                    ErrorKind.Conflict,
                    "Đơn chưa được duyệt.",
                    "Chỉ có thể điểm danh cho sinh viên có đơn đăng ký ở trạng thái đã duyệt.");
            }

            var targetStatus = normalizedStatus == "present" ? AttendanceStatus.Present : AttendanceStatus.Absent;
            var utcNow = dateTimeProvider.UtcNow;
            var previousStatus = registration.SetManualAttendance(targetStatus, utcNow);

            var auditLog = AttendanceAuditLog.Record(
                registration.Id,
                activity.Id,
                registration.StudentId,
                currentUser.UserId!.Value,
                previousStatus,
                targetStatus,
                reason,
                utcNow);

            await auditRepository.AddAsync(auditLog, ct);
            await unitOfWork.SaveChangesAsync(ct);

            return Result<RegistrationResponse>.Success(new RegistrationResponse(
                registration.Id.ToString(),
                registration.ActivityId.ToString(),
                activity.Title,
                registration.StudentId.ToString(),
                registration.Student.FullName,
                registration.Student.StudentCode,
                registration.Status.ToWire(),
                registration.DecisionReason,
                registration.AttendanceStatus.ToWire(),
                registration.CheckedInAt,
                registration.RecordedHours,
                registration.CreatedAt,
                registration.UpdatedAt));
        }, cancellationToken);
    }

    public async Task<Result<IReadOnlyList<AttendanceAuditLogResponse>>> GetAuditHistoryAsync(
        Guid registrationId,
        CancellationToken cancellationToken = default)
    {
        var registration = await registrationRepository.GetByIdAsync(registrationId, includeActivityAndStudent: true, cancellationToken);
        if (registration is null)
        {
            return Result<IReadOnlyList<AttendanceAuditLogResponse>>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
        }

        var ownership = OwnershipGuard.EnsureOrganizerOwnsResource(currentUser, registration.Activity.OrganizationId);
        if (!ownership.IsSuccess)
        {
            return Result<IReadOnlyList<AttendanceAuditLogResponse>>.Failure(ownership.Error!.Kind, ownership.Error.Title, ownership.Error.Detail);
        }

        var logs = await auditRepository.GetByRegistrationIdAsync(registrationId, cancellationToken);
        var mapped = logs.Select(l => new AttendanceAuditLogResponse(
            l.Id.ToString(),
            l.RegistrationId.ToString(),
            l.PreviousStatus.ToWire(),
            l.NewStatus.ToWire(),
            l.Reason,
            l.ChangedByUserId.ToString(),
            l.ChangedAt)).ToList();

        return Result<IReadOnlyList<AttendanceAuditLogResponse>>.Success(mapped);
    }

    private async Task<(string RawToken, string TokenHash)?> GenerateUniqueSixDigitTokenAsync(CancellationToken ct)
    {
        for (var attempt = 0; attempt < 20; attempt++)
        {
            var code = RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");
            var hash = tokenHelper.HashRefreshToken(code);
            if (await sessionRepository.GetActivityIdByTokenHashAsync(hash, ct) is null)
            {
                return (code, hash);
            }
        }

        return null;
    }
}
