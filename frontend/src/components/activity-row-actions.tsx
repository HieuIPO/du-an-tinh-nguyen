"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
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
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const canCancel = apiMode && allowedActivityTransitions(status).includes("cancelled");

  useEffect(() => {
    if (!open) return;

    function handleMouseDown(event: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setOpen(false);
        setConfirmCancel(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirmCancel(false);
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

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
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <div className="mgmt-menu-wrap" ref={wrapRef}>
      <button
        type="button"
        className="mgmt-dots-btn"
        aria-label="Mở menu thao tác"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setError("");
          setConfirmCancel(false);
          setOpen((prev) => !prev);
        }}
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>

      {open && (
        <div className="mgmt-dropdown" role="menu">
          <Link
            className="mgmt-dropdown-item"
            role="menuitem"
            href={`/ban-to-chuc/hoat-dong/${activityId}/chinh-sua`}
            onClick={() => setOpen(false)}
          >
            <Pencil size={14} aria-hidden="true" />
            Chỉnh sửa
          </Link>
          <Link
            className="mgmt-dropdown-item"
            role="menuitem"
            href={`/ban-to-chuc/hoat-dong/tao-moi?clone=${activityId}`}
            onClick={() => setOpen(false)}
          >
            <Copy size={14} aria-hidden="true" />
            Tái sử dụng
          </Link>

          {canCancel && (
            <>
              <div className="mgmt-dropdown-divider" role="separator" />
              {!confirmCancel ? (
                <button
                  type="button"
                  role="menuitem"
                  className="mgmt-dropdown-item is-danger"
                  disabled={pending}
                  onClick={() => {
                    setError("");
                    setConfirmCancel(true);
                  }}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Hủy hoạt động
                </button>
              ) : (
                <div className="mgmt-dropdown-confirm">
                  <span>Xác nhận hủy hoạt động?</span>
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
                </div>
              )}
            </>
          )}

          {error && (
            <p className="mgmt-row-error" role="alert" style={{ padding: "4px 10px 6px" }}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
