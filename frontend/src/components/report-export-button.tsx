"use client";

import { useState } from "react";
import { safeExportFilename } from "@/lib/report-contract";

interface ReportExportButtonProps {
  activityId: string;
  isDemo?: boolean;
  variant?: "primary" | "secondary";
  label?: string;
}

export function ReportExportButton({
  activityId,
  isDemo = false,
  variant = "secondary",
  label = "Xuất Excel (.xlsx)",
}: ReportExportButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function handleExport() {
    if (pending || isDemo) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        `/ban-to-chuc/bao-cao/export?activity=${encodeURIComponent(activityId)}`,
        { method: "GET", credentials: "same-origin" },
      );

      if (response.redirected && response.url) {
        const target = new URL(response.url, window.location.origin);
        if (target.origin === window.location.origin) {
          window.location.assign(target.href);
          return;
        }
        setError("Phiên đăng nhập cần xác thực lại. Vui lòng tải lại trang.");
        return;
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok || !contentType.includes("spreadsheetml.sheet")) {
        let message = "Không thể xuất tệp Excel lúc này.";
        if (contentType.includes("application/json")) {
          const payload = (await response.json().catch(() => null)) as
            | { error?: unknown }
            | null;
          if (typeof payload?.error === "string" && payload.error.trim()) {
            message = payload.error;
          }
        }
        setError(message);
        return;
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        setError("Tệp Excel trả về bị rỗng.");
        return;
      }

      const filename = safeExportFilename(activityId);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setError("Không thể tải tệp Excel. Kiểm tra kết nối mạng và thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: "8px", justifyItems: "start" }}>
      <button
        type="button"
        className={`button button-${variant}`}
        disabled={isDemo || pending}
        onClick={handleExport}
        title={isDemo ? "Bản xem trước mẫu không hỗ trợ xuất tệp Excel thật" : undefined}
      >
        {pending ? "Đang xuất Excel…" : label}
      </button>
      {error && (
        <p role="alert" className="notice" style={{ margin: 0 }}>
          {error}
        </p>
      )}
    </div>
  );
}
