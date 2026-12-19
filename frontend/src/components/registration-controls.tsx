"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { changeRegistration, registerForActivity, type WorkflowResult } from "@/app/(portal)/workflow-actions";

const initial: WorkflowResult = { error: "", success: "" };

function Submit({ children, fullWidth = true }: { children: React.ReactNode; fullWidth?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`button button-primary${fullWidth ? " full-width" : ""}`}
      disabled={pending}
    >
      {pending ? "Đang xử lý…" : children}
    </button>
  );
}

function Result({ state }: { state: WorkflowResult }) {
  return (
    <>
      {state.error && (
        <p className="notice" role="alert">
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="form-note" role="status">
          {state.success}
        </p>
      )}
    </>
  );
}

export function ActivityRegisterButton({
  activityId,
  submitLabel = "Đăng ký tham gia",
}: {
  activityId: string;
  submitLabel?: string;
}) {
  const [state, action] = useActionState(registerForActivity.bind(null, activityId), initial);
  return (
    <form action={action}>
      {!state.success && <Submit>{submitLabel}</Submit>}
      <Result state={state} />
    </form>
  );
}

export function RegistrationDecision({
  registrationId,
  status,
  label,
  requireReason = false,
}: {
  registrationId: string;
  status: "cancelled" | "approved" | "rejected";
  label: string;
  requireReason?: boolean;
}) {
  const [state, action] = useActionState(changeRegistration.bind(null, registrationId, status), initial);
  const [confirming, setConfirming] = useState(false);

  if (status === "cancelled" && !confirming) {
    return (
      <div className="decision-form">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => setConfirming(true)}
        >
          {label}
        </button>
        <Result state={state} />
      </div>
    );
  }

  return (
    <form action={action} className="decision-form">
      {status === "rejected" && (
        <>
          <label htmlFor={`reason-${registrationId}`}>Lý do từ chối</label>
          <input id={`reason-${registrationId}`} name="reason" minLength={3} maxLength={500} required />
        </>
      )}
      {status === "cancelled" && (
        <>
          {requireReason ? (
            <>
              <label htmlFor={`cancel-reason-${registrationId}`}>Lý do hủy đơn đã duyệt</label>
              <textarea
                id={`cancel-reason-${registrationId}`}
                name="reason"
                rows={2}
                minLength={5}
                maxLength={500}
                required
                placeholder="Nhập lý do hủy (tối thiểu 5 ký tự)..."
              />
              <small className="form-note" style={{ marginTop: 0 }}>
                Đơn đã duyệt chỉ hủy được khi hoạt động đang mở và còn cách giờ bắt đầu ít nhất 24 giờ.
              </small>
            </>
          ) : (
            <p className="form-note" style={{ marginTop: 0 }}>
              Bạn chắc chắn muốn hủy đăng ký này?
            </p>
          )}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Submit fullWidth={false}>Xác nhận hủy</Submit>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setConfirming(false)}
            >
              Giữ lại
            </button>
          </div>
        </>
      )}
      {status !== "cancelled" && <Submit fullWidth={false}>{label}</Submit>}
      <Result state={state} />
    </form>
  );
}
