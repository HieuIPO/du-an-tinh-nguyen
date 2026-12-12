"use client";

import { useActionState } from "react";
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
}: {
  registrationId: string;
  status: "cancelled" | "approved" | "rejected";
  label: string;
}) {
  const [state, action] = useActionState(changeRegistration.bind(null, registrationId, status), initial);
  return (
    <form action={action} className="decision-form">
      {status === "rejected" && (
        <>
          <label htmlFor={`reason-${registrationId}`}>Lý do từ chối</label>
          <input id={`reason-${registrationId}`} name="reason" minLength={3} maxLength={500} required />
        </>
      )}
      <Submit fullWidth={false}>{label}</Submit>
      <Result state={state} />
    </form>
  );
}
