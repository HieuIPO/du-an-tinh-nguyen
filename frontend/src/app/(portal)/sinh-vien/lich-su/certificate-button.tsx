"use client";

import { useState } from "react";
import Link from "next/link";
import {
  certificateAnchorBffPath,
  certificateDownloadName,
  certificateFileBffPath,
  certificateIssueBffPath,
} from "@/lib/certificate-contract";
import { isValidGuid } from "@/lib/report-contract";

interface CertificateMeta {
  id: string;
  sha256?: string;
  anchorStatus?: string;
  transactionHash?: string | null;
}

export function CertificateButton({ registrationId, label = "Phiếu xác nhận" }: { registrationId: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [anchoring, setAnchoring] = useState(false);
  const [error, setError] = useState("");
  const [meta, setMeta] = useState<CertificateMeta | null>(null);

  async function download() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!isValidGuid(registrationId)) throw new Error("Mã đơn đăng ký không hợp lệ.");
      const issue = await fetch(certificateIssueBffPath(registrationId), {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      if (!issue.ok) throw new Error(await readSafeError(issue));
      const metadata = await issue.json() as {
        id?: unknown;
        sha256?: unknown;
        anchorStatus?: unknown;
        transactionHash?: unknown;
      };
      if (typeof metadata.id !== "string" || !isValidGuid(metadata.id))
        throw new Error("Máy chủ trả mã giấy không hợp lệ.");

      setMeta({
        id: metadata.id,
        sha256: typeof metadata.sha256 === "string" ? metadata.sha256 : undefined,
        anchorStatus: typeof metadata.anchorStatus === "string" ? metadata.anchorStatus : undefined,
        transactionHash: typeof metadata.transactionHash === "string" ? metadata.transactionHash : null,
      });

      const anchor = document.createElement("a");
      anchor.href = certificateFileBffPath(metadata.id);
      anchor.download = certificateDownloadName(metadata.id);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tải giấy lúc này.");
    } finally {
      setBusy(false);
    }
  }

  async function anchorToSepolia() {
    if (!meta?.id || anchoring) return;
    setAnchoring(true);
    setError("");
    try {
      const res = await fetch(certificateAnchorBffPath(meta.id), {
        method: "POST", credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      if (!res.ok) throw new Error(await readSafeError(res));
      const updated = await res.json() as { anchorStatus?: unknown; transactionHash?: unknown };
      setMeta((prev) =>
        prev
          ? {
              ...prev,
              anchorStatus: typeof updated.anchorStatus === "string" ? updated.anchorStatus : "Anchored",
              transactionHash: typeof updated.transactionHash === "string" ? updated.transactionHash : prev.transactionHash,
            }
          : prev,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể neo Blockchain lúc này.");
    } finally {
      setAnchoring(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="button button-secondary button-sm" onClick={download} disabled={busy}
          aria-busy={busy}>
          {busy ? "Đang tạo phiếu…" : label}
        </button>
        {meta?.id && meta.anchorStatus !== "Anchored" && (
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={anchorToSepolia}
            disabled={anchoring}
          >
            {anchoring ? "Đang neo Sepolia…" : "Neo Sepolia"}
          </button>
        )}
        {meta?.id && (
          <Link
            href={`/xac-minh-chung-nhan?id=${meta.id}`}
            className="button button-secondary button-sm"
          >
            {meta.anchorStatus === "Anchored" ? "Đã neo · Xác minh" : "Xác minh"}
          </Link>
        )}
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

async function readSafeError(response: Response): Promise<string> {
  if (response.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang hoặc đăng nhập lại.";
  const data = await response.json().catch(() => null) as { error?: unknown } | null;
  return typeof data?.error === "string" && data.error.length <= 200
    ? data.error : "Không thể tải giấy lúc này. Vui lòng thử lại.";
}
