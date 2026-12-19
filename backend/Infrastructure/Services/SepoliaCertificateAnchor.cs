using System.Numerics;
using Microsoft.Extensions.Options;
using Nethereum.ABI.FunctionEncoding.Attributes;
using Nethereum.Contracts;
using Nethereum.Web3;
using Nethereum.Web3.Accounts;
using Volunteer.Application.Features.Certificates;

namespace Volunteer.Infrastructure.Services;

public sealed class BlockchainOptions
{
    public const string SectionName = "Blockchain";
    public string Mode { get; set; } = "Disabled";
    public string Network { get; set; } = "sepolia";
    public long ChainId { get; set; } = 11155111;
    public string RpcUrl { get; set; } = "https://ethereum-sepolia-rpc.publicnode.com";
    public string PrivateKey { get; set; } = string.Empty;
    public string ContractAddress { get; set; } = string.Empty;
}

internal sealed class SepoliaCertificateAnchor(IOptions<BlockchainOptions> options) : ICertificateBlockchainAnchor
{
    private readonly BlockchainOptions _options = options.Value;

    public bool IsEnabled =>
        string.Equals(_options.Mode, "Sepolia", StringComparison.OrdinalIgnoreCase) &&
        !string.IsNullOrWhiteSpace(_options.RpcUrl) &&
        !string.IsNullOrWhiteSpace(_options.PrivateKey) &&
        !string.IsNullOrWhiteSpace(_options.ContractAddress);

    public async Task<BlockchainAnchorResult> AnchorAsync(
        Guid certificateId,
        string sha256Hex,
        int version,
        CancellationToken cancellationToken)
    {
        if (!IsEnabled)
        {
            throw new InvalidOperationException("Chưa bật cấu hình Blockchain Sepolia.");
        }

        var certBytes = ToBytes32(certificateId);
        var hashBytes = Sha256HexToBytes32(sha256Hex);

        var account = new Account(_options.PrivateKey.Trim(), new BigInteger(_options.ChainId));
        var web3 = new Web3(account, _options.RpcUrl.Trim());

        // Anti-drain 0-gas check: verify whether this certificateId is already anchored on-chain.
        var getHandler = web3.Eth.GetContractQueryHandler<GetCertificateFunction>();
        var existing = await getHandler.QueryDeserializingToObjectAsync<CertificateAnchorOutput>(
            new GetCertificateFunction { CertificateId = certBytes },
            _options.ContractAddress.Trim());

        if (existing is not null && existing.AnchoredAt > 0)
        {
            var existingHex = Convert.ToHexString(existing.Sha256Hash).ToLowerInvariant();
            if (!string.Equals(existingHex, sha256Hex.Trim().ToLowerInvariant(), StringComparison.Ordinal))
            {
                throw new InvalidOperationException("Giấy xác nhận đã được neo trên blockchain với mã SHA-256 khác.");
            }

            return new BlockchainAnchorResult(
                _options.Network,
                _options.ContractAddress.Trim(),
                "on-chain-existing",
                0,
                existing.Signer,
                DateTimeOffset.FromUnixTimeSeconds((long)existing.AnchoredAt));
        }

        var anchorHandler = web3.Eth.GetContractTransactionHandler<AnchorCertificateFunction>();
        var receipt = await anchorHandler.SendRequestAndWaitForReceiptAsync(
            _options.ContractAddress.Trim(),
            new AnchorCertificateFunction
            {
                CertificateId = certBytes,
                Sha256Hash = hashBytes,
                Version = (uint)version
            },
            cancellationToken);

        var verifyHandler = web3.Eth.GetContractQueryHandler<VerifyCertificateFunction>();
        var verified = await verifyHandler.QueryDeserializingToObjectAsync<VerifyCertificateOutput>(
            new VerifyCertificateFunction { CertificateId = certBytes, Sha256Hash = hashBytes },
            _options.ContractAddress.Trim());

        var anchoredAt = verified is not null && verified.AnchoredAt > 0
            ? DateTimeOffset.FromUnixTimeSeconds((long)verified.AnchoredAt)
            : DateTimeOffset.UtcNow;

        return new BlockchainAnchorResult(
            _options.Network,
            _options.ContractAddress.Trim(),
            receipt.TransactionHash,
            (long)receipt.BlockNumber.Value,
            account.Address,
            anchoredAt);
    }

    public async Task<BlockchainVerifyResult> VerifyAsync(
        Guid certificateId,
        string sha256Hex,
        CancellationToken cancellationToken)
    {
        if (!IsEnabled)
        {
            return new BlockchainVerifyResult(false, false, 0, null, null);
        }

        var web3 = new Web3(_options.RpcUrl.Trim());
        var certBytes = ToBytes32(certificateId);
        var hashBytes = Sha256HexToBytes32(sha256Hex);

        var getHandler = web3.Eth.GetContractQueryHandler<GetCertificateFunction>();
        var anchor = await getHandler.QueryDeserializingToObjectAsync<CertificateAnchorOutput>(
            new GetCertificateFunction { CertificateId = certBytes },
            _options.ContractAddress.Trim());

        if (anchor is null || anchor.AnchoredAt == 0)
        {
            return new BlockchainVerifyResult(false, false, 0, null, null);
        }

        var onChainHex = Convert.ToHexString(anchor.Sha256Hash).ToLowerInvariant();
        var matches = string.Equals(onChainHex, sha256Hex.Trim().ToLowerInvariant(), StringComparison.Ordinal);

        return new BlockchainVerifyResult(
            IsAnchoredOnChain: true,
            IsValid: matches,
            Version: (int)anchor.Version,
            Signer: anchor.Signer,
            AnchoredAt: DateTimeOffset.FromUnixTimeSeconds((long)anchor.AnchoredAt));
    }

    internal static byte[] ToBytes32(Guid certificateId)
    {
        var result = new byte[32];
        certificateId.TryWriteBytes(result.AsSpan(0, 16), bigEndian: true, out _);
        return result;
    }

    internal static byte[] Sha256HexToBytes32(string sha256Hex)
    {
        var clean = sha256Hex.Trim();
        if (clean.StartsWith("0x", StringComparison.OrdinalIgnoreCase))
            clean = clean[2..];
        var bytes = Convert.FromHexString(clean);
        if (bytes.Length != 32)
            throw new ArgumentException("SHA-256 phải có đúng 32 byte.");
        return bytes;
    }

    [Function("anchorCertificate")]
    private sealed class AnchorCertificateFunction : FunctionMessage
    {
        [Parameter("bytes32", "certificateId", 1)]
        public byte[] CertificateId { get; set; } = [];

        [Parameter("bytes32", "sha256Hash", 2)]
        public byte[] Sha256Hash { get; set; } = [];

        [Parameter("uint32", "version", 3)]
        public uint Version { get; set; }
    }

    [Function("getCertificate", typeof(CertificateAnchorOutput))]
    private sealed class GetCertificateFunction : FunctionMessage
    {
        [Parameter("bytes32", "certificateId", 1)]
        public byte[] CertificateId { get; set; } = [];
    }

    [FunctionOutput]
    private sealed class CertificateAnchorOutput : IFunctionOutputDTO
    {
        [Parameter("bytes32", "certificateId", 1)]
        public byte[] CertificateId { get; set; } = [];

        [Parameter("bytes32", "sha256Hash", 2)]
        public byte[] Sha256Hash { get; set; } = [];

        [Parameter("uint32", "version", 3)]
        public uint Version { get; set; }

        [Parameter("address", "signer", 4)]
        public string Signer { get; set; } = string.Empty;

        [Parameter("uint256", "anchoredAt", 5)]
        public BigInteger AnchoredAt { get; set; }
    }

    [Function("verifyCertificate", typeof(VerifyCertificateOutput))]
    private sealed class VerifyCertificateFunction : FunctionMessage
    {
        [Parameter("bytes32", "certificateId", 1)]
        public byte[] CertificateId { get; set; } = [];

        [Parameter("bytes32", "sha256Hash", 2)]
        public byte[] Sha256Hash { get; set; } = [];
    }

    [FunctionOutput]
    private sealed class VerifyCertificateOutput : IFunctionOutputDTO
    {
        [Parameter("bool", "isValid", 1)]
        public bool IsValid { get; set; }

        [Parameter("uint32", "version", 2)]
        public uint Version { get; set; }

        [Parameter("address", "signer", 3)]
        public string Signer { get; set; } = string.Empty;

        [Parameter("uint256", "anchoredAt", 4)]
        public BigInteger AnchoredAt { get; set; }
    }
}
