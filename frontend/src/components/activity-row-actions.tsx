"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { changeActivityStatus } from "@/app/(portal)/activity-management-actions";
import { allowedActivityTransitions } from "@/lib/activity-input";
import type { ActivityStatus } from "@/types/domain";

export function ActivityRowActions({
  activityId,
  status,
  apiMode = false,
}: {
  activityId: string;
  status: ActivityStatus;
  apiMode?: boolean;
}) {
  const router = useRouter();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const canCancel = apiMode && allowedActivityTransitions(status).includes("cancelled");

  function handleCancel() {
    setError("");
    startTransition(async () => {
      const res = await changeActivityStatus(activityId, status, "cancelled", {
        error: "",
        success: "",
      });
      if (res.error) {
        setError(res.error);
        return;
      }
      setConfirmCancel(false);
      router.refresh();
    });
  }

  return (
    <div className="mgmt-row-actions">
      <div className="mgmt-row-links">
        <Link className="mgmt-action-link" href={`/ban-to-chuc/hoat-dong/${activityId}/chinh-sua`}>
          <Pencil size={14} aria-hidden="true" />
          Sửa
        </Link>
        <Link className="mgmt-action-link" href={`/ban-to-chuc/hoat-dong/tao-moi?clone=${activityId}`}>
          <Copy size={14} aria-hidden="true" />
          Tái sử dụng
        </Link>
        {canCancel && !confirmCancel && (
          <button
            type="button"
            className="mgmt-action-link is-danger"
            onClick={() => {
              setError("");
              setConfirmCancel(true);
            }}
            disabled={pending}
          >
            <Trash2 size={14} aria-hidden="true" />
            Hủy
          </button>
        )}
      </div>

      {canCancel && confirmCancel && (
        <div className="mgmt-cancel-confirm">
          <button
            type="button"
            className="mgmt-confirm-btn"
            onClick={handleCancel}
            disabled={pending}
          >
            {pending ? "Đang hủy…" : "Xác nhận hủy"}
          </button>
          <button
            type="button"
            className="mgmt-abort-btn"
            onClick={() => setConfirmCancel(false)}
            disabled={pending}
          >
            Thôi
          </button>
        </div>
      )}

      {error && (
        <p className="mgmt-row-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
