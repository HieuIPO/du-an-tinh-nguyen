using Volunteer.Application.Abstractions;
using Volunteer.Application.Common;
using Volunteer.Domain.Entities;

namespace Volunteer.Application.Features.Profile;

public interface IProfileService
{
    Task<Result<MyProfileResponse>> GetMyProfileAsync(CancellationToken cancellationToken = default);
    Task<Result<MyProfileResponse>> UpdateMyProfileAsync(UpdateMyProfileRequest request, CancellationToken cancellationToken = default);
}

public sealed class ProfileService(
    IUserRepository userRepository,
    IUnitOfWork unitOfWork,
    ICurrentUser currentUser,
    IDateTimeProvider dateTimeProvider) : IProfileService
{
    public async Task<Result<MyProfileResponse>> GetMyProfileAsync(CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<MyProfileResponse>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        var user = await userRepository.GetByIdAsync(currentUser.UserId.Value, includeOrganization: true, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<MyProfileResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hồ sơ.", "Tài khoản không tồn tại hoặc đã bị khóa.");
        }

        return Result<MyProfileResponse>.Success(MapProfile(user));
    }

    public async Task<Result<MyProfileResponse>> UpdateMyProfileAsync(
        UpdateMyProfileRequest request,
        CancellationToken cancellationToken = default)
    {
        if (!currentUser.IsAuthenticated || currentUser.UserId is null)
        {
            return Result<MyProfileResponse>.Failure(ErrorKind.Unauthorized, "Chưa xác thực.", "Vui lòng đăng nhập.");
        }

        var fullName = request.FullName?.Trim() ?? string.Empty;
        if (fullName.Length < 2 || fullName.Length > 150)
        {
            return Result<MyProfileResponse>.Failure(
                ErrorKind.Validation,
                "Họ tên không hợp lệ.",
                "Họ và tên phải có độ dài từ 2 đến 150 ký tự.");
        }

        if (request.ClassName is { Length: > 50 })
        {
            return Result<MyProfileResponse>.Failure(
                ErrorKind.Validation,
                "Lớp không hợp lệ.",
                "Tên lớp tối đa 50 ký tự.");
        }

        if (request.Faculty is { Length: > 100 })
        {
            return Result<MyProfileResponse>.Failure(
                ErrorKind.Validation,
                "Khoa không hợp lệ.",
                "Tên khoa tối đa 100 ký tự.");
        }

        if (!InputValidator.IsValidPhoneNumber(request.PhoneNumber))
        {
            return Result<MyProfileResponse>.Failure(
                ErrorKind.Validation,
                "Số điện thoại không hợp lệ.",
                "Số điện thoại phải gồm 9 đến 15 chữ số.");
        }

        var user = await userRepository.GetByIdAsync(currentUser.UserId.Value, includeOrganization: true, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return Result<MyProfileResponse>.Failure(ErrorKind.NotFound, "Không tìm thấy hồ sơ.", "Tài khoản không tồn tại hoặc đã bị khóa.");
        }

        user.UpdateProfile(
            fullName,
            request.ClassName,
            request.Faculty,
            request.PhoneNumber,
            dateTimeProvider.UtcNow);

        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result<MyProfileResponse>.Success(MapProfile(user));
    }

    private static MyProfileResponse MapProfile(User user) => new(
        user.Id.ToString(),
        user.FullName,
        user.Email,
        user.Role.ToWire(),
        user.StudentCode,
        user.ClassName,
        user.Faculty,
        user.PhoneNumber,
        user.OrganizationId?.ToString(),
        user.Organization?.Name);
}
