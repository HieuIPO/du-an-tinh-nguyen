"use client";

import { useEffect, useRef, useState } from "react";
import { certificateDownloadName, certificateFileBffPath, certificateIssueBffPath } from "@/lib/certificate-contract";
import { isValidGuid } from "@/lib/report-contract";

export function CertificateButton({ registrationId }: { registrationId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const objectUrls = useRef<string[]>([]);
  useEffect(() => () => { for (const url of objectUrls.current) URL.revokeObjectURL(url); }, []);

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
      const file = await fetch(certificateFileBffPath(metadata.id), {
        credentials: "same-origin", cache: "no-store", redirect: "error",
      });
      if (!file.ok) throw new Error(await readSafeError(file));
      if (file.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/pdf")
        throw new Error("Máy chủ không trả PDF hợp lệ.");
      const blob = await file.blob();
      if (blob.size < 4 || blob.size > 5 * 1024 * 1024)
        throw new Error("Kích thước PDF không hợp lệ.");
      const url = URL.createObjectURL(blob);
      objectUrls.current.push(url);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = certificateDownloadName(metadata.id);
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
        objectUrls.current = objectUrls.current.filter((item) => item !== url);
      }, 60_000);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Không thể tải giấy lúc này.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="button button-secondary" onClick={download} disabled={busy}
      aria-busy={busy}>
      {busy ? "Đang tạo giấy..." : "Tải giấy xác nhận thử nghiệm"}
    </button>
    {error && <small role="alert">{error}</small>}
  </>;
}

async function readSafeError(response: Response): Promise<string> {
  if (response.status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang hoặc đăng nhập lại.";
  const data = await response.json().catch(() => null) as { error?: unknown } | null;
  return typeof data?.error === "string" && data.error.length <= 200
    ? data.error : "Không thể tải giấy lúc này. Vui lòng thử lại.";
}
