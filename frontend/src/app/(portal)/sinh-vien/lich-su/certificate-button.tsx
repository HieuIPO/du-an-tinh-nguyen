"use client";

import { useState } from "react";
import Link from "next/link";
import {
  certificateDownloadName,
  certificateFileBffPath,
  certificateIssueBffPath,
} from "@/lib/certificate-contract";
import { isValidGuid } from "@/lib/report-contract";

export function CertificateButton({ registrationId, label = "Phiếu xác nhận" }: { registrationId: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [certId, setCertId] = useState<string | null>(null);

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
      const metadata = await issue.json() as { id?: unknown };
      if (typeof metadata.id !== "string" || !isValidGuid(metadata.id))
        throw new Error("Máy chủ trả mã giấy không hợp lệ.");

      setCertId(metadata.id);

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

  return (
    <div style={{ display: "grid", gap: 4 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button type="button" className="button button-secondary button-sm" onClick={download} disabled={busy}
          aria-busy={busy}>
          {busy ? "Đang tải phiếu…" : label}
        </button>
        {certId && (
          <Link
            href={`/xac-minh-chung-nhan?id=${certId}`}
            className="button button-secondary button-sm"
          >
            Xác minh Blockchain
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
