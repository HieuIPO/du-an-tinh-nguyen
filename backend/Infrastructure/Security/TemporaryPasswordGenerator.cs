using System.Security.Cryptography;
using Volunteer.Application.Abstractions;

namespace Volunteer.Infrastructure.Security;

internal sealed class TemporaryPasswordGenerator : ITemporaryPasswordGenerator
{
    private const string Upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    private const string Lower = "abcdefghijkmnopqrstuvwxyz";
    private const string Digits = "23456789";
    private const string AllChars = Upper + Lower + Digits;

    public string Generate(int length = 10)
    {
        if (length < 8)
        {
            length = 8;
        }

        var buffer = new char[length];
        buffer[0] = PickChar(Upper);
        buffer[1] = PickChar(Lower);
        buffer[2] = PickChar(Digits);

        for (var i = 3; i < length; i++)
        {
            buffer[i] = PickChar(AllChars);
        }

        // Fisher-Yates shuffle with CSPRNG
        for (var i = length - 1; i > 0; i--)
        {
            var j = RandomNumberGenerator.GetInt32(i + 1);
            (buffer[i], buffer[j]) = (buffer[j], buffer[i]);
        }

        return new string(buffer);
    }

    private static char PickChar(string alphabet)
        => alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
}
