using System.Net.Mail;
using System.Text.RegularExpressions;

namespace Volunteer.Application.Common;

internal static partial class InputValidator
{
    [GeneratedRegex("^[A-Za-z0-9]{6,15}$")]
    private static partial Regex StudentCodeRegex();

    [GeneratedRegex("^\\+?[0-9]{9,15}$")]
    private static partial Regex PhoneRegex();

    public static bool IsValidEmail(string? email)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return false;
        }

        var trimmed = email.Trim();
        if (trimmed.Length > 256)
        {
            return false;
        }

        try
        {
            var address = new MailAddress(trimmed);
            return address.Address == trimmed && address.Host.Contains('.', StringComparison.Ordinal);
        }
        catch (FormatException)
        {
            return false;
        }
    }

    public static bool IsValidStudentCode(string? studentCode)
        => !string.IsNullOrWhiteSpace(studentCode) && StudentCodeRegex().IsMatch(studentCode.Trim());

    public static bool IsValidPhoneNumber(string? phone)
        => string.IsNullOrWhiteSpace(phone) || PhoneRegex().IsMatch(phone.Trim());
}
