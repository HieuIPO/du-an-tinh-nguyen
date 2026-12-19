using System.Security.Cryptography;
using Volunteer.Domain.Common;

namespace Volunteer.Domain.Entities;

/// <summary>An issued, immutable test certificate. Corrected records require a separate version.</summary>
public sealed class ParticipationCertificate : BaseEntity
{
    public const int MaximumPdfBytes = 5 * 1024 * 1024;
    public Guid RegistrationId { get; private set; }
    public ActivityRegistration Registration { get; private set; } = null!;
    public int Version { get; private set; }
    public string StudentName { get; private set; } = string.Empty;
    public string StudentCode { get; private set; } = string.Empty;
    public string ActivityTitle { get; private set; } = string.Empty;
    public string OrganizationName { get; private set; } = string.Empty;
    public DateTimeOffset StartsAt { get; private set; }
    public DateTimeOffset EndsAt { get; private set; }
    public DateTimeOffset FinalizedAt { get; private set; }
    public DateTimeOffset IssuedAt { get; private set; }
    public decimal RecordedHours { get; private set; }
    public string Sha256 { get; private set; } = string.Empty;
    public string AnchorStatus { get; private set; } = "NotAnchored";
    public string? BlockchainNetwork { get; private set; }
    public string? ContractAddress { get; private set; }
    public string? TransactionHash { get; private set; }
    public long? BlockNumber { get; private set; }
    public string? AnchorSigner { get; private set; }
    public DateTimeOffset? AnchoredAt { get; private set; }
    private byte[] _pdfBytes = [];
    public byte[] PdfBytes => (byte[])_pdfBytes.Clone();

    private ParticipationCertificate() { }

    public static ParticipationCertificate Issue(
        Guid registrationId, string studentName, string studentCode, string activityTitle,
        string organizationName, DateTimeOffset startsAt, DateTimeOffset endsAt,
        DateTimeOffset finalizedAt, decimal recordedHours, DateTimeOffset issuedAt,
        Guid id, byte[] pdfBytes)
    {
        ArgumentNullException.ThrowIfNull(pdfBytes);
        if (id == Guid.Empty || registrationId == Guid.Empty || recordedHours <= 0 ||
            string.IsNullOrWhiteSpace(studentName) || string.IsNullOrWhiteSpace(studentCode) ||
            string.IsNullOrWhiteSpace(activityTitle) || string.IsNullOrWhiteSpace(organizationName) ||
            studentName.Length > 200 || studentCode.Length > 50 || activityTitle.Length > 200 ||
            organizationName.Length > 200 || pdfBytes.Length is < 1 or > MaximumPdfBytes ||
            !pdfBytes.AsSpan().StartsWith("%PDF"u8))
            throw new ArgumentException("Dữ liệu giấy xác nhận không hợp lệ.");
        return new ParticipationCertificate
        {
            Id = id, RegistrationId = registrationId, Version = 1,
            StudentName = studentName, StudentCode = studentCode,
            ActivityTitle = activityTitle, OrganizationName = organizationName,
            StartsAt = startsAt, EndsAt = endsAt, FinalizedAt = finalizedAt,
            IssuedAt = issuedAt, CreatedAt = issuedAt, UpdatedAt = issuedAt,
            RecordedHours = recordedHours,
            _pdfBytes = (byte[])pdfBytes.Clone(),
            Sha256 = Convert.ToHexString(SHA256.HashData(pdfBytes)).ToLowerInvariant(),
            AnchorStatus = "NotAnchored"
        };
    }

    public void MarkAnchored(
        string network,
        string contractAddress,
        string transactionHash,
        long blockNumber,
        string signer,
        DateTimeOffset anchoredAt)
    {
        if (string.IsNullOrWhiteSpace(network) ||
            string.IsNullOrWhiteSpace(contractAddress) ||
            string.IsNullOrWhiteSpace(transactionHash) ||
            string.IsNullOrWhiteSpace(signer) ||
            blockNumber <= 0)
            throw new ArgumentException("Thông tin giao dịch blockchain không hợp lệ.");

        BlockchainNetwork = network.Trim();
        ContractAddress = contractAddress.Trim();
        TransactionHash = transactionHash.Trim();
        BlockNumber = blockNumber;
        AnchorSigner = signer.Trim();
        AnchoredAt = anchoredAt;
        AnchorStatus = "Anchored";
        UpdatedAt = anchoredAt;
    }

    public void MarkAnchorFailed(DateTimeOffset failedAt)
    {
        if (AnchorStatus == "Anchored")
            return;
        AnchorStatus = "Failed";
        UpdatedAt = failedAt;
    }
}
