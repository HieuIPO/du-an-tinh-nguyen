using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Features.Certificates;

public sealed record CertificateResponse(string Id, string RegistrationId, int Version, string Sha256, DateTimeOffset IssuedAt);
public sealed record CertificateFile(string Id, byte[] Content);

public sealed record CertificateSnapshot(
    Guid Id, string StudentName, string StudentCode, string ActivityTitle, string OrganizationName,
    DateTimeOffset StartsAt, DateTimeOffset EndsAt, DateTimeOffset FinalizedAt,
    decimal RecordedHours, DateTimeOffset IssuedAt);

public interface ICertificatePdfRenderer
{
    byte[] Render(CertificateSnapshot snapshot);
}

public interface ICertificateRepository
{
    Task<ParticipationCertificate?> GetByRegistrationAsync(Guid registrationId, int version, CancellationToken cancellationToken);
    Task<Dictionary<Guid, Guid>> GetCertificateIdsByRegistrationIdsAsync(IEnumerable<Guid> registrationIds, CancellationToken cancellationToken);
    Task<Guid?> GetRegistrationIdByCertificateIdAsync(Guid certificateId, CancellationToken cancellationToken);
    Task<ParticipationCertificate?> GetByIdAsync(Guid certificateId, CancellationToken cancellationToken);
    Task AddAsync(ParticipationCertificate certificate, CancellationToken cancellationToken);
}

public interface ICertificateService
{
    Task<Result<CertificateResponse>> IssueAsync(Guid registrationId, CancellationToken cancellationToken = default);
    Task<Result<CertificateFile>> DownloadAsync(Guid certificateId, CancellationToken cancellationToken = default);
}

public sealed class CertificateService(
    IRegistrationRepository registrations, IActivityRepository activities,
    ICertificateRepository certificates, IActivityTransactionRunner transactionRunner,
    IUnitOfWork unitOfWork, ICertificatePdfRenderer renderer,
    INotificationService notifications,
    ICurrentUser currentUser, IDateTimeProvider clock) : ICertificateService
{
    public async Task<Result<CertificateResponse>> IssueAsync(Guid registrationId, CancellationToken cancellationToken = default)
    {
        if (registrationId == Guid.Empty)
            return Result<CertificateResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Mã đơn không hợp lệ.");
        var activityId = await registrations.GetActivityIdByIdAsync(registrationId, cancellationToken);
        if (activityId is null)
            return Result<CertificateResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");

        return await transactionRunner.ExecuteWithActivityLockAsync(activityId.Value, async ct =>
        {
            // The transaction runner does not lock the SQL row by itself; explicitly acquire UPDLOCK.
            var locked = await activities.GetByIdForUpdateAsync(activityId.Value, ct);
            if (locked is null)
                return Result<CertificateResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hoạt động.", "Hoạt động không tồn tại.");
            var registration = await registrations.GetByIdAsync(registrationId, includeActivityAndStudent: true, ct);
            if (registration is null)
                return Result<CertificateResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
            var authorization = AuthorizeIssuer(registration);
            if (!authorization.IsSuccess)
                return Result<CertificateResponse>.Failure(authorization.Error!.Kind, authorization.Error.Title, authorization.Error.Detail);

            var existing = await certificates.GetByRegistrationAsync(registrationId, 1, ct);
            if (existing is not null)
                return Result<CertificateResponse>.Success(Map(existing));

            var activity = registration.Activity;
            if (activity.Status != ActivityStatus.Completed || activity.FinalizedAt is null ||
                registration.Status != RegistrationStatus.Approved ||
                registration.AttendanceStatus != AttendanceStatus.Present || registration.RecordedHours is not > 0m)
                return Result<CertificateResponse>.Failure(ErrorKind.UnprocessableEntity, "Chưa đủ điều kiện cấp giấy.",
                    "Cần hoạt động đã chốt, đăng ký được duyệt, có mặt và số giờ được ghi nhận lớn hơn 0.");

            var withOrganization = await activities.GetByIdAsync(activity.Id, includeOrganization: true, ct);
            if (withOrganization?.Organization is null || string.IsNullOrWhiteSpace(registration.Student.StudentCode))
                return Result<CertificateResponse>.Failure(ErrorKind.UnprocessableEntity, "Thiếu thông tin cấp giấy.", "Không tìm thấy đơn vị hoặc mã sinh viên.");
            var snapshot = new CertificateSnapshot(Guid.NewGuid(), registration.Student.FullName,
                registration.Student.StudentCode, activity.Title, withOrganization.Organization.Name,
                activity.StartsAt, activity.EndsAt, activity.FinalizedAt.Value, registration.RecordedHours.Value, clock.UtcNow);
            var pdf = renderer.Render(snapshot);
            if (pdf.Length is < 1 or > ParticipationCertificate.MaximumPdfBytes)
                return Result<CertificateResponse>.Failure(ErrorKind.UnprocessableEntity, "PDF vượt giới hạn.", "Giấy xác nhận phải nhỏ hơn 5 MiB.");
            var certificate = ParticipationCertificate.Issue(registrationId, snapshot.StudentName,
                snapshot.StudentCode, snapshot.ActivityTitle, snapshot.OrganizationName, snapshot.StartsAt,
                snapshot.EndsAt, snapshot.FinalizedAt, snapshot.RecordedHours, snapshot.IssuedAt,
                snapshot.Id, pdf);
            await certificates.AddAsync(certificate, ct);
            await unitOfWork.SaveChangesAsync(ct);
            await notifications.SendBatchAsync([new NotificationDispatchItem(
                registration.StudentId,
                activity.Id,
                NotificationType.General,
                "Đã cấp giấy xác nhận tham gia",
                $"Ban tổ chức đã cấp giấy xác nhận cho hoạt động \"{activity.Title}\". Bạn có thể tải file PDF tại mục Lịch sử & số giờ.")], ct);
            return Result<CertificateResponse>.Success(Map(certificate));
        }, cancellationToken);
    }

    public async Task<Result<CertificateFile>> DownloadAsync(Guid certificateId, CancellationToken cancellationToken = default)
    {
        var registrationId = await certificates.GetRegistrationIdByCertificateIdAsync(certificateId, cancellationToken);
        if (registrationId is null)
            return Result<CertificateFile>.Failure(ErrorKind.NotFound, "Không tìm thấy giấy xác nhận.", "Mã giấy không tồn tại.");
        var registration = await registrations.GetByIdAsync(registrationId.Value, includeActivityAndStudent: true, cancellationToken);
        if (registration is null)
            return Result<CertificateFile>.Failure(ErrorKind.NotFound, "Không tìm thấy đơn đăng ký.", "Đơn đăng ký không tồn tại.");
        var authorization = Authorize(registration);
        if (!authorization.IsSuccess)
            return Result<CertificateFile>.Failure(authorization.Error!.Kind, authorization.Error.Title, authorization.Error.Detail);
        var certificate = await certificates.GetByIdAsync(certificateId, cancellationToken);
        if (certificate is null)
            return Result<CertificateFile>.Failure(ErrorKind.NotFound, "Không tìm thấy giấy xác nhận.", "Mã giấy không tồn tại.");
        return Result<CertificateFile>.Success(new CertificateFile(certificate.Id.ToString(), certificate.PdfBytes));
    }

    private Result AuthorizeIssuer(ActivityRegistration registration)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        if (currentUser.Role == UserRole.Organizer && currentUser.OrganizationId == registration.Activity.OrganizationId)
            return Result.Success();
        return Result.Failure(ErrorKind.Forbidden, "Không có quyền cấp giấy.", "Chỉ Ban tổ chức đơn vị mới có quyền cấp giấy xác nhận cho sinh viên.");
    }

    private Result Authorize(ActivityRegistration registration)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        if (currentUser.Role == UserRole.Student && currentUser.UserId == registration.StudentId)
            return Result.Success();
        if (currentUser.Role == UserRole.Organizer && currentUser.OrganizationId == registration.Activity.OrganizationId)
            return Result.Success();
        return Result.Failure(ErrorKind.Forbidden, "Không có quyền.", "Giấy xác nhận không thuộc tài khoản hoặc đơn vị của bạn.");
    }

    private static CertificateResponse Map(ParticipationCertificate certificate) => new(
        certificate.Id.ToString(), certificate.RegistrationId.ToString(), certificate.Version,
        certificate.Sha256, certificate.IssuedAt);
}
