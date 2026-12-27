using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Volunteer.Application.Abstractions;

namespace Volunteer.Infrastructure.Services;

public sealed class SmtpOptions
{
    public const string SectionName = "Smtp";

    public string Host { get; init; } = string.Empty;
    public int Port { get; init; } = 587;
    public bool EnableSsl { get; init; } = true;
    public string Username { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
    public string FromEmail { get; init; } = string.Empty;
    public string FromName { get; init; } = "Cổng Tình Nguyện Sinh Viên";
    public string AppLoginUrl { get; init; } = "http://localhost:3000/dang-nhap";
}

internal sealed class SmtpEmailService(
    IOptions<SmtpOptions> options,
    IHostEnvironment environment,
    ILogger<SmtpEmailService> logger) : IEmailService
{
    private readonly SmtpOptions _options = options.Value;

    public bool IsConfigured =>
        (!string.IsNullOrWhiteSpace(_options.Host) &&
         (!string.IsNullOrWhiteSpace(_options.FromEmail) || !string.IsNullOrWhiteSpace(_options.Username)))
        || environment.IsDevelopment()
        || environment.IsEnvironment("Testing");

    public Task SendInitialPasswordEmailAsync(
        string toEmail,
        string fullName,
        string studentCode,
        string temporaryPassword,
        CancellationToken cancellationToken = default)
    {
        var subject = "[Cổng Tình Nguyện] Thông tin tài khoản & mật khẩu đăng nhập lần đầu";
        var encodedName = WebUtility.HtmlEncode(fullName);
        var encodedCode = WebUtility.HtmlEncode(studentCode);
        var encodedPassword = WebUtility.HtmlEncode(temporaryPassword);
        var encodedLoginUrl = WebUtility.HtmlEncode(_options.AppLoginUrl);

        var htmlBody = $"""
            <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
              <h2 style="color: #166534;">Cổng Hoạt Động Tình Nguyện Sinh Viên</h2>
              <p>Xin chào <strong>{encodedName}</strong>,</p>
              <p>Tài khoản sinh viên của bạn đã được Ban tổ chức tạo trên hệ thống. Vui lòng sử dụng thông tin dưới đây để đăng nhập lần đầu:</p>
              <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Mã số sinh viên (Tên đăng nhập):</strong> <code>{encodedCode}</code></p>
                <p style="margin: 4px 0;"><strong>Mật khẩu tạm lần đầu:</strong> <code>{encodedPassword}</code></p>
              </div>
              <p>Khi đăng nhập lần đầu, hệ thống sẽ yêu cầu bạn <strong>đổi mật khẩu mới</strong> để bảo mật tài khoản.</p>
              <p><a href="{encodedLoginUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: bold;">Đăng nhập ngay</a></p>
              <p style="font-size: 13px; color: #6b7280;">Nếu bạn không yêu cầu hoặc gặp khó khăn khi đăng nhập, vui lòng liên hệ Ban tổ chức.</p>
            </div>
            """;

        return SendAsync(toEmail, subject, htmlBody, studentCode, temporaryPassword, cancellationToken);
    }

    public Task SendPasswordResetEmailAsync(
        string toEmail,
        string fullName,
        string loginIdentifier,
        string temporaryPassword,
        CancellationToken cancellationToken = default)
    {
        var subject = "[Cổng Tình Nguyện] Cấp lại mật khẩu đăng nhập tạm thời";
        var encodedName = WebUtility.HtmlEncode(fullName);
        var encodedId = WebUtility.HtmlEncode(loginIdentifier);
        var encodedPassword = WebUtility.HtmlEncode(temporaryPassword);
        var encodedLoginUrl = WebUtility.HtmlEncode(_options.AppLoginUrl);

        var htmlBody = $"""
            <div style="font-family: Arial, Helvetica, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px;">
              <h2 style="color: #166534;">Cấp lại mật khẩu đăng nhập</h2>
              <p>Xin chào <strong>{encodedName}</strong>,</p>
              <p>Hệ thống vừa cấp lại mật khẩu tạm thời cho tài khoản của bạn:</p>
              <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 14px 18px; margin: 16px 0;">
                <p style="margin: 4px 0;"><strong>Tên đăng nhập:</strong> <code>{encodedId}</code></p>
                <p style="margin: 4px 0;"><strong>Mật khẩu tạm mới:</strong> <code>{encodedPassword}</code></p>
              </div>
              <p>Vui lòng đăng nhập và <strong>đổi mật khẩu mới</strong> ngay sau khi vào hệ thống.</p>
              <p><a href="{encodedLoginUrl}" style="display: inline-block; background: #16a34a; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-weight: bold;">Đăng nhập ngay</a></p>
              <p style="font-size: 13px; color: #6b7280;">Nếu bạn không thực hiện yêu cầu này, hãy đổi mật khẩu ngay hoặc báo cho Ban tổ chức.</p>
            </div>
            """;

        return SendAsync(toEmail, subject, htmlBody, loginIdentifier, temporaryPassword, cancellationToken);
    }

    private async Task SendAsync(
        string toEmail,
        string subject,
        string htmlBody,
        string loginIdentifier,
        string temporaryPassword,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_options.Host))
        {
            if (environment.IsDevelopment() || environment.IsEnvironment("Testing"))
            {
                logger.LogInformation(
                    "[DEV EMAIL FALLBACK] To={Email} | Subject={Subject} | Login={Login} | TempPassword={TempPassword}",
                    toEmail,
                    subject,
                    loginIdentifier,
                    temporaryPassword);
                return;
            }

            throw new InvalidOperationException("Chưa cấu hình máy chủ SMTP (Smtp:Host) để gửi email.");
        }

        var fromEmail = string.IsNullOrWhiteSpace(_options.FromEmail) ? _options.Username : _options.FromEmail;
        if (string.IsNullOrWhiteSpace(fromEmail))
        {
            throw new InvalidOperationException("Chưa cấu hình địa chỉ email người gửi (Smtp:FromEmail hoặc Smtp:Username).");
        }

        using var message = new MailMessage
        {
            From = new MailAddress(fromEmail.Trim(), _options.FromName, Encoding.UTF8),
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = htmlBody,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = true
        };
        message.To.Add(new MailAddress(toEmail.Trim()));

        using var client = new SmtpClient(_options.Host.Trim(), _options.Port)
        {
            EnableSsl = _options.EnableSsl,
            DeliveryMethod = SmtpDeliveryMethod.Network,
            UseDefaultCredentials = false,
            Timeout = 15_000
        };

        if (!string.IsNullOrWhiteSpace(_options.Username))
        {
            client.Credentials = new NetworkCredential(_options.Username.Trim(), _options.Password);
        }

        await client.SendMailAsync(message, cancellationToken);
    }
}
