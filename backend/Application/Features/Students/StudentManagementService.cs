using Microsoft.Extensions.Logging;
using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Application.Reports;
using Volunteer.Domain.Entities;
using Volunteer.Domain.Enums;

namespace Volunteer.Application.Features.Students;

public interface IStudentManagementService
{
    Task<Result<StudentManagementListResponse>> GetStudentsAsync(
        string? search,
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default);

    Result<ExportedFileResult> GenerateImportTemplate();

    Task<Result<ImportStudentsResult>> ImportStudentsAsync(
        Stream fileStream,
        string fileName,
        CancellationToken cancellationToken = default);

    Task<Result<SendInitialPasswordsResult>> SendInitialPasswordsAsync(
        SendInitialPasswordsRequest request,
        CancellationToken cancellationToken = default);

    Task<Result<ResetStudentPasswordResult>> ResetStudentPasswordAsync(
        Guid studentId,
        CancellationToken cancellationToken = default);
}

public sealed class StudentManagementService(
    IUserRepository userRepository,
    IRefreshTokenRepository refreshTokenRepository,
    IUnitOfWork unitOfWork,
    IPasswordHasher passwordHasher,
    ITemporaryPasswordGenerator temporaryPasswordGenerator,
    IStudentFileParser studentFileParser,
    IEmailService emailService,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider,
    ILogger<StudentManagementService> logger) : IStudentManagementService
{
    private const string XlsxContentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    public async Task<Result<StudentManagementListResponse>> GetStudentsAsync(
        string? search,
        string? status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var guard = EnsureOrganizer();
        if (!guard.IsSuccess)
        {
            return Result<StudentManagementListResponse>.Failure(guard.Error!.Kind, guard.Error.Title, guard.Error.Detail);
        }

        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var queryResult = await userRepository.GetStudentsPagedAsync(search, status, page, pageSize, cancellationToken);
        var items = queryResult.Paged.Items.Select(u => new StudentAccountItem(
            u.Id.ToString(),
            u.StudentCode ?? string.Empty,
            u.FullName,
            u.Email,
            u.ClassName,
            u.Faculty,
            u.PhoneNumber,
            u.MustChangePassword,
            u.InitialPasswordSentAt,
            u.LastPasswordEmailError,
            ResolvePasswordStatus(u),
            u.CreatedAt)).ToList();

        return Result<StudentManagementListResponse>.Success(new StudentManagementListResponse(
            new PagedResult<StudentAccountItem>(items, queryResult.Paged.Page, queryResult.Paged.PageSize, queryResult.Paged.TotalCount),
            new StudentSummaryStats(
                queryResult.TotalStudents,
                queryResult.UnsentCount,
                queryResult.SentPendingChangeCount,
                queryResult.FailedCount,
                queryResult.ActiveChangedCount)));
    }

    public Result<ExportedFileResult> GenerateImportTemplate()
    {
        var guard = EnsureOrganizer();
        if (!guard.IsSuccess)
        {
            return Result<ExportedFileResult>.Failure(guard.Error!.Kind, guard.Error.Title, guard.Error.Detail);
        }

        var bytes = studentFileParser.GenerateTemplateXlsx();
        return Result<ExportedFileResult>.Success(new ExportedFileResult(
            bytes,
            XlsxContentType,
            "mau-nhap-sinh-vien.xlsx"));
    }

    public async Task<Result<ImportStudentsResult>> ImportStudentsAsync(
        Stream fileStream,
        string fileName,
        CancellationToken cancellationToken = default)
    {
        var guard = EnsureOrganizer();
        if (!guard.IsSuccess)
        {
            return Result<ImportStudentsResult>.Failure(guard.Error!.Kind, guard.Error.Title, guard.Error.Detail);
        }

        if (string.IsNullOrWhiteSpace(fileName))
        {
            return Result<ImportStudentsResult>.Failure(ErrorKind.Validation, "Thiếu tên file.", "Vui lòng chọn file .xlsx hoặc .csv.");
        }

        var parseResult = studentFileParser.Parse(fileStream, fileName);
        if (!string.IsNullOrWhiteSpace(parseResult.ErrorMessage))
        {
            return Result<ImportStudentsResult>.Failure(ErrorKind.Validation, "File không hợp lệ.", parseResult.ErrorMessage);
        }

        var candidateEmails = parseResult.Rows
            .Select(r => r.Email.Trim().ToUpperInvariant())
            .Where(e => !string.IsNullOrEmpty(e))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        var candidateCodes = parseResult.Rows
            .Select(r => r.StudentCode.Trim().ToUpperInvariant())
            .Where(c => !string.IsNullOrEmpty(c))
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        var (existingEmails, existingCodes) = await userRepository.GetExistingStudentKeysAsync(
            candidateEmails,
            candidateCodes,
            cancellationToken);

        var seenEmails = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var seenCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var errors = new List<ImportStudentRowError>();
        var createdUsers = new List<User>();
        var utcNow = dateTimeProvider.UtcNow;

        foreach (var row in parseResult.Rows)
        {
            var code = row.StudentCode.Trim();
            var fullName = row.FullName.Trim();
            var email = row.Email.Trim();

            var validationError = ValidateRow(row, code, fullName, email);
            if (validationError is not null)
            {
                errors.Add(new ImportStudentRowError(row.RowNumber, code, email, validationError));
                continue;
            }

            var normalizedCode = code.ToUpperInvariant();
            var normalizedEmail = email.ToUpperInvariant();

            if (!seenCodes.Add(normalizedCode))
            {
                errors.Add(new ImportStudentRowError(row.RowNumber, code, email, "Mã sinh viên bị trùng ngay trong file tải lên."));
                continue;
            }

            if (!seenEmails.Add(normalizedEmail))
            {
                errors.Add(new ImportStudentRowError(row.RowNumber, code, email, "Email bị trùng ngay trong file tải lên."));
                continue;
            }

            if (existingCodes.Contains(normalizedCode))
            {
                errors.Add(new ImportStudentRowError(row.RowNumber, code, email, "Mã sinh viên đã tồn tại trong hệ thống."));
                continue;
            }

            if (existingEmails.Contains(normalizedEmail))
            {
                errors.Add(new ImportStudentRowError(row.RowNumber, code, email, "Email đã được sử dụng trong hệ thống."));
                continue;
            }

            // Tạo mật khẩu ngẫu nhiên không lộ ra ngoài; khi bấm "Gửi mật khẩu lần đầu" sẽ cấp mật khẩu tạm mới gửi qua email.
            var student = User.CreateStudent(
                fullName,
                email,
                code,
                passwordHash: "pending-hash",
                utcNow,
                mustChangePassword: true);

            student.UpdateProfile(fullName, row.ClassName, row.Faculty, row.PhoneNumber, utcNow);
            var unissuedSecret = temporaryPasswordGenerator.Generate(16);
            student.SetTemporaryPassword(passwordHasher.HashPassword(student, unissuedSecret), utcNow);

            createdUsers.Add(student);
        }

        // Áp dụng cơ chế All-or-Nothing: nếu file có bất kỳ dòng nào trùng MSSV/Email hoặc sai định dạng,
        // hủy toàn bộ lần nhập (không ghi bản ghi nào vào DB) và trả chi tiết từng dòng lỗi.
        if (errors.Count > 0)
        {
            var preview = string.Join(
                "; ",
                errors.Take(5).Select(e =>
                    $"Dòng {e.RowNumber}" +
                    (string.IsNullOrWhiteSpace(e.StudentCode) ? "" : $" ({e.StudentCode})") +
                    $": {e.Reason}"));
            var suffix = errors.Count > 5 ? $" (và {errors.Count - 5} lỗi khác)" : string.Empty;
            return Result<ImportStudentsResult>.Failure(
                ErrorKind.Validation,
                "Danh sách sinh viên có dòng bị trùng hoặc không hợp lệ.",
                $"Đã hủy toàn bộ lần nhập vì phát hiện {errors.Count} dòng lỗi — {preview}{suffix}. Vui lòng chỉnh sửa file và tải lại.");
        }

        foreach (var student in createdUsers)
        {
            await userRepository.AddAsync(student, cancellationToken);
        }

        if (createdUsers.Count > 0)
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return Result<ImportStudentsResult>.Success(new ImportStudentsResult(
            parseResult.Rows.Count,
            createdUsers.Count,
            0,
            []));
    }

    public async Task<Result<SendInitialPasswordsResult>> SendInitialPasswordsAsync(
        SendInitialPasswordsRequest request,
        CancellationToken cancellationToken = default)
    {
        var guard = EnsureOrganizer();
        if (!guard.IsSuccess)
        {
            return Result<SendInitialPasswordsResult>.Failure(guard.Error!.Kind, guard.Error.Title, guard.Error.Detail);
        }

        var mode = request.Mode?.Trim().ToLowerInvariant() ?? string.Empty;
        if (mode is not ("unsent" or "failed" or "selected"))
        {
            return Result<SendInitialPasswordsResult>.Failure(
                ErrorKind.Validation,
                "Chế độ gửi không hợp lệ.",
                "Chế độ gửi phải là unsent, failed hoặc selected.");
        }

        if (mode == "selected" && (request.StudentIds is null || request.StudentIds.Count == 0))
        {
            return Result<SendInitialPasswordsResult>.Failure(
                ErrorKind.Validation,
                "Chưa chọn sinh viên.",
                "Vui lòng chọn ít nhất một sinh viên để gửi mật khẩu lần đầu.");
        }

        if (!emailService.IsConfigured)
        {
            return Result<SendInitialPasswordsResult>.Failure(
                ErrorKind.UnprocessableEntity,
                "Chưa cấu hình máy chủ SMTP.",
                "Hệ thống chưa bật cấu hình gửi email (Smtp:Host) nên không thể gửi mật khẩu qua email.");
        }

        var targets = await userRepository.GetStudentsForInitialPasswordAsync(mode, request.StudentIds, cancellationToken);
        var sentCount = 0;
        var failures = new List<PasswordEmailFailureItem>();

        foreach (var student in targets)
        {
            var tempPassword = temporaryPasswordGenerator.Generate();

            try
            {
                await emailService.SendInitialPasswordEmailAsync(
                    student.Email,
                    student.FullName,
                    student.StudentCode ?? student.Email,
                    tempPassword,
                    cancellationToken);

                var utcNow = dateTimeProvider.UtcNow;
                var hash = passwordHasher.HashPassword(student, tempPassword);
                student.SetTemporaryPassword(hash, utcNow);
                student.MarkPasswordEmailSent(utcNow);
                sentCount++;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Gửi mật khẩu lần đầu thất bại cho sinh viên {StudentCode}", student.StudentCode);
                student.MarkPasswordEmailFailed(ex.Message, dateTimeProvider.UtcNow);
                failures.Add(new PasswordEmailFailureItem(
                    student.Id.ToString(),
                    student.StudentCode ?? string.Empty,
                    student.Email,
                    ex.Message));
            }

            await unitOfWork.SaveChangesAsync(cancellationToken);
        }

        return Result<SendInitialPasswordsResult>.Success(new SendInitialPasswordsResult(
            targets.Count,
            sentCount,
            failures.Count,
            failures));
    }

    public async Task<Result<ResetStudentPasswordResult>> ResetStudentPasswordAsync(
        Guid studentId,
        CancellationToken cancellationToken = default)
    {
        var guard = EnsureOrganizer();
        if (!guard.IsSuccess)
        {
            return Result<ResetStudentPasswordResult>.Failure(guard.Error!.Kind, guard.Error.Title, guard.Error.Detail);
        }

        if (!emailService.IsConfigured)
        {
            return Result<ResetStudentPasswordResult>.Failure(
                ErrorKind.UnprocessableEntity,
                "Chưa cấu hình máy chủ SMTP.",
                "Hệ thống chưa bật cấu hình gửi email (Smtp:Host) nên không thể cấp lại mật khẩu qua email.");
        }

        var student = await userRepository.GetByIdAsync(studentId, includeOrganization: false, cancellationToken);
        if (student is null || student.Role != UserRole.Student || !student.IsActive)
        {
            return Result<ResetStudentPasswordResult>.Failure(
                ErrorKind.NotFound,
                "Không tìm thấy sinh viên.",
                "Không tìm thấy tài khoản sinh viên đang hoạt động.");
        }

        var tempPassword = temporaryPasswordGenerator.Generate();
        try
        {
            await emailService.SendPasswordResetEmailAsync(
                student.Email,
                student.FullName,
                student.StudentCode ?? student.Email,
                tempPassword,
                cancellationToken);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Cấp lại mật khẩu qua email thất bại cho sinh viên {StudentCode}; giữ nguyên mật khẩu hiện tại.", student.StudentCode);
            return Result<ResetStudentPasswordResult>.Success(new ResetStudentPasswordResult(
                student.Id.ToString(),
                student.StudentCode ?? string.Empty,
                student.Email,
                EmailSent: false,
                ex.Message));
        }

        var utcNow = dateTimeProvider.UtcNow;
        var hash = passwordHasher.HashPassword(student, tempPassword);
        student.SetTemporaryPassword(hash, utcNow);
        student.MarkPasswordEmailSent(utcNow);

        var activeTokens = await refreshTokenRepository.GetActiveByUserIdAsync(student.Id, cancellationToken);
        foreach (var token in activeTokens)
        {
            token.Revoke(utcNow, "AdminPasswordReset");
        }

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<ResetStudentPasswordResult>.Success(new ResetStudentPasswordResult(
            student.Id.ToString(),
            student.StudentCode ?? string.Empty,
            student.Email,
            EmailSent: true,
            ErrorMessage: null));
    }

    private Result EnsureOrganizer()
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        if (currentUser.Role != UserRole.Organizer || currentUser.OrganizationId is null)
        {
            return Result.Failure(ErrorKind.Forbidden, "Không có quyền truy cập.", "Chỉ Ban tổ chức mới có quyền quản lý tài khoản sinh viên.");
        }

        return Result.Success();
    }

    private static string? ValidateRow(ParsedStudentRow row, string code, string fullName, string email)
    {
        if (!InputValidator.IsValidStudentCode(code))
        {
            return "Mã sinh viên phải gồm 6 đến 15 ký tự chữ cái hoặc chữ số.";
        }

        if (fullName.Length < 2 || fullName.Length > 150)
        {
            return "Họ và tên phải có độ dài từ 2 đến 150 ký tự.";
        }

        if (!InputValidator.IsValidEmail(email))
        {
            return "Email không đúng định dạng.";
        }

        if (row.ClassName is not null && row.ClassName.Length > 50)
        {
            return "Tên lớp không được vượt quá 50 ký tự.";
        }

        if (row.Faculty is not null && row.Faculty.Length > 100)
        {
            return "Tên khoa không được vượt quá 100 ký tự.";
        }

        if (!InputValidator.IsValidPhoneNumber(row.PhoneNumber))
        {
            return "Số điện thoại không hợp lệ (9–15 chữ số).";
        }

        return null;
    }

    private static string ResolvePasswordStatus(User user)
    {
        if (!user.MustChangePassword)
        {
            return "changed";
        }

        if (!string.IsNullOrWhiteSpace(user.LastPasswordEmailError))
        {
            return "failed";
        }

        return user.InitialPasswordSentAt.HasValue ? "sent" : "unsent";
    }
}
