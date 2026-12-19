"use client";

import { useState } from "react";
import Link from "next/link";
import { certificateVerifyBffPath, normalizeSha256Hex } from "@/lib/certificate-contract";
import { isValidGuid } from "@/lib/report-contract";

interface VerifyResponse {
  certificateId: string;
  version: number;
  expectedSha256: string;
  providedSha256Matches: boolean | null;
  issuedAt: string;
  anchorStatus: string;
  isAnchoredOnChain: boolean;
  isValidOnChain: boolean;
  blockchainNetwork: string | null;
  contractAddress: string | null;
  transactionHash: string | null;
  blockNumber: number | null;
  anchorSigner: string | null;
  anchoredAt: string | null;
}

async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function CertificateVerifier({ initialId = "" }: { initialId?: string }) {
  const [certificateId, setCertificateId] = useState(initialId);
  const [sha256, setSha256] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<VerifyResponse | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setFileName(file.name);
    try {
      const hex = await computeFileSha256(file);
      setSha256(hex);
    } catch {
      setError("Không thể băm SHA-256 từ tệp đã chọn.");
    }
  }

  async function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setResult(null);

    const trimmedId = certificateId.trim();
    if (!isValidGuid(trimmedId)) {
      setError("Vui lòng nhập đúng Mã giấy xác nhận (UUID/GUID).");
      return;
    }

    let normalizedSha: string | undefined;
    if (sha256.trim()) {
      const parsed = normalizeSha256Hex(sha256);
      if (!parsed) {
        setError("Mã SHA-256 phải gồm đúng 64 ký tự hex (tùy chọn 0x ở đầu).");
        return;
      }
      normalizedSha = parsed;
    }

    setBusy(true);
    try {
      const res = await fetch(certificateVerifyBffPath(trimmedId, normalizedSha), {
        method: "GET",
        cache: "no-store",
        redirect: "error",
      });
      const payload = (await res.json().catch(() => null)) as (VerifyResponse & { error?: string }) | null;
      if (!res.ok) {
        setError(payload?.error || "Không thể xác minh giấy xác nhận.");
        return;
      }
      setResult(payload);
    } catch {
      setError("Không thể kết nối máy chủ xác minh lúc này.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel" style={{ maxWidth: 760, margin: "0 auto", padding: "24px", display: "grid", gap: 18 }}>
      <div>
        <h1 style={{ margin: "0 0 6px" }}>Xác minh Giấy xác nhận Blockchain</h1>
        <p style={{ margin: 0, color: "var(--text-secondary)" }}>
          Đối chiếu tính toàn vẹn của phiếu xác nhận PDF bằng <strong>Mã giấy (UUID)</strong> và{" "}
          <strong>SHA-256</strong> trên mạng <strong>Ethereum Sepolia</strong> (tính băm ngay trên trình duyệt, không
          tải file PDF lên mạng).
        </p>
      </div>

      <form onSubmit={handleVerify} style={{ display: "grid", gap: 14 }}>
        <label style={{ display: "grid", gap: 6 }}>
          <span>Mã giấy xác nhận (Certificate ID)</span>
          <input
            type="text"
            className="input"
            value={certificateId}
            onChange={(e) => setCertificateId(e.target.value)}
            placeholder="Ví dụ: 3fa85f64-5717-4562-b3fc-2c963f66afa6"
            required
          />
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span>Chọn file PDF để tự tính SHA-256 trên máy (tùy chọn)</span>
          <input type="file" accept="application/pdf,.pdf" onChange={handleFileChange} />
          {fileName && <small style={{ color: "var(--text-secondary)" }}>Đã chọn: {fileName}</small>}
        </label>

        <label style={{ display: "grid", gap: 6 }}>
          <span>Hoặc nhập trực tiếp mã SHA-256 (64 ký tự hex)</span>
          <input
            type="text"
            className="input"
            value={sha256}
            onChange={(e) => setSha256(e.target.value)}
            placeholder="Để trống nếu chỉ tra cứu trạng thái neo Blockchain của mã giấy"
          />
        </label>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button type="submit" className="button button-primary" disabled={busy}>
            {busy ? "Đang đối chiếu…" : "Kiểm tra xác thực"}
          </button>
          <Link href="/dang-nhap" className="button button-secondary">
            Quay lại đăng nhập
          </Link>
        </div>
      </form>

      {error && (
        <div role="alert" style={{ padding: "12px 14px", borderRadius: 8, background: "#fef2f2", color: "#991b1b" }}>
          {error}
        </div>
      )}

      {result && (
        <section
          aria-live="polite"
          style={{
            padding: "16px",
            borderRadius: 10,
            border: "1px solid var(--border)",
            background: "var(--surface-muted, #f8fafc)",
            display: "grid",
            gap: 8,
          }}
        >
          <h2 style={{ margin: 0, fontSize: 17 }}>
            {result.providedSha256Matches === false
              ? "❌ Cảnh báo: File PDF / SHA-256 KHÔNG khớp bản gốc"
              : result.isAnchoredOnChain && result.isValidOnChain
                ? "✅ Hợp lệ & Đã xác thực trên Ethereum Sepolia"
                : result.providedSha256Matches === true
                  ? "✅ Khớp SHA-256 trong hệ thống (chưa neo Sepolia)"
                  : "ℹ️ Tìm thấy hồ sơ giấy xác nhận (0 PII)"}
          </h2>
          <div>
            <strong>Certificate ID:</strong> <code>{result.certificateId}</code> (Phiên bản v{result.version})
          </div>
          <div>
            <strong>SHA-256 gốc:</strong> <code style={{ wordBreak: "break-all" }}>{result.expectedSha256}</code>
          </div>
          <div>
            <strong>Trạng thái Blockchain:</strong>{" "}
            {result.isAnchoredOnChain ? (
              <span>
                Đã neo trên <strong>{result.blockchainNetwork || "sepolia"}</strong>{" "}
                {result.isValidOnChain ? "(Khớp On-Chain)" : "(Không khớp On-Chain)"}
              </span>
            ) : (
              <span>{result.anchorStatus === "Anchored" ? "Đã ghi nhận DB (node chưa đối chiếu)" : "Chưa neo On-Chain"}</span>
            )}
          </div>
          {result.transactionHash && (
            <div>
              <strong>TxHash:</strong>{" "}
              <a
                href={`https://sepolia.etherscan.io/tx/${result.transactionHash}`}
                target="_blank"
                rel="noreferrer"
                style={{ wordBreak: "break-all" }}
              >
                {result.transactionHash}
              </a>
            </div>
          )}
          {result.blockNumber ? (
            <div>
              <strong>Block:</strong> #{result.blockNumber}
            </div>
          ) : null}
          {result.contractAddress && (
            <div>
              <strong>Contract:</strong> <code style={{ wordBreak: "break-all" }}>{result.contractAddress}</code>
            </div>
          )}
          {result.anchorSigner && (
            <div>
              <strong>Ví ký (Admin):</strong> <code style={{ wordBreak: "break-all" }}>{result.anchorSigner}</code>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
