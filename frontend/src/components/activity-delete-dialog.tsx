"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteActivityConfirmed, previewActivityDeletion } from "@/app/(portal)/activity-management-actions";
import { canConfirmDeletion, type ActivityDeletionCheck } from "@/lib/activity-deletion";
import type { ActivityStatus } from "@/types/domain";

const counts: ReadonlyArray<[keyof ActivityDeletionCheck, string]> = [
  ["registrationCount", "Đăng ký"], ["sessionCount", "Phiên điểm danh QR"],
  ["auditCount", "Nhật ký"], ["feedbackCount", "Phản hồi"],
  ["notificationCount", "Thông báo"], ["recordedHoursCount", "Giờ đã ghi nhận"],
];
export function ActivityDeleteDialog({ id, status, onClose }: { id: string; status: ActivityStatus; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const router = useRouter();
  const [check, setCheck] = useState<ActivityDeletionCheck | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    let active = true;
    previewActivityDeletion(id).then((result) => {
      if (!active) return;
      setCheck(result.check);
      setError(result.error);
      setLoading(false);
    }).catch(() => {
      if (active) { setError("Không thể kiểm tra điều kiện xóa."); setLoading(false); }
    });
    return () => { active = false; dialog?.close(); };
  }, [id]);
  async function refreshPreview() {
    setLoading(true); setCheck(null);
    try { const result = await previewActivityDeletion(id); setCheck(result.check); setError(result.error); }
    catch { setError("Không thể kiểm tra điều kiện xóa."); }
    finally { setLoading(false); }
  }
  async function confirm() {
    if (busyRef.current || !canConfirmDeletion(check, status) || loading) return;
    busyRef.current = true;
    setPending(true); setError("");
    try {
      const result = await deleteActivityConfirmed(id, status);
      if (result.deleted) {
        setDeleted(true); setCheck(null); setWarning(result.cleanupWarning); router.refresh();
      } else {
        if (result.conflict) {
          await refreshPreview();
          setError(result.error);
        } else setError(result.error);
      }
    } catch { setError("Không thể xóa hoạt động. Vui lòng thử lại."); }
    finally { busyRef.current = false; setPending(false); }
  }
  return <dialog ref={dialogRef} className="activity-delete-dialog" aria-labelledby={`delete-title-${id}`} onCancel={(event) => { if (pending) event.preventDefault(); else onClose(); }} onClose={onClose}>
    <h2 id={`delete-title-${id}`}>Xóa hoạt động vĩnh viễn?</h2>
    {deleted ? <><p role="status">Đã xóa hoạt động khỏi hệ thống.</p>{warning && <p role="alert">{warning} Hoạt động đã được xóa thành công.</p>}</> : <>
      <p>Thao tác này không thể hoàn tác. Chỉ bản nháp hoặc hoạt động đã hủy, không có dữ liệu liên quan, mới có thể xóa.</p>
      {loading ? <p role="status" aria-live="polite">Đang kiểm tra dữ liệu liên quan…</p> : check && <>
        <p><strong>{check.title}</strong></p>
        <dl className="activity-delete-counts">{counts.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{check[key] as number}</dd></div>)}</dl>
        {check.blockers.length > 0 && <><h3>Lý do không thể xóa</h3><ul>{check.blockers.map((blocker, index) => <li key={index}>{blocker}</li>)}</ul></>}
        {!canConfirmDeletion(check, status) && check.blockers.length === 0 && <p>Hoạt động hiện không đủ điều kiện xóa.</p>}
      </>}
      {error && <p role="alert">{error}</p>}
    </>}
    <div className="activity-delete-buttons">
      {!deleted && <button type="button" className="button button-danger" disabled={loading || pending || !canConfirmDeletion(check, status)} onClick={confirm}>{pending ? "Đang xóa…" : "Xác nhận xóa vĩnh viễn"}</button>}
      <button type="button" className="button" disabled={pending} onClick={onClose}>{deleted ? "Đóng" : "Giữ hoạt động"}</button>
    </div>
  </dialog>;
}
