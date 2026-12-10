"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  submitFeedback,
  type FeedbackActionResult,
} from "@/app/(portal)/sinh-vien/phan-hoi/actions";

const initial: FeedbackActionResult = { error: "", success: "" };

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button className="button button-primary" disabled={pending}>
      {pending ? "Đang gửi phản hồi…" : "Gửi phản hồi"}
    </button>
  );
}

export function FeedbackForm({
  activityId,
  activityTitle,
}: {
  activityId: string;
  activityTitle: string;
}) {
  const [state, action] = useActionState(submitFeedback.bind(null, activityId), initial);
  const [commentLength, setCommentLength] = useState(0);

  if (state.success) {
    return (
      <p role="status" className="form-note" style={{ marginBottom: 0 }}>
        {state.success}
      </p>
    );
  }

  return (
    <form action={action} className="login-fields" style={{ marginTop: "12px" }}>
      <p className="sr-only">Biểu mẫu phản hồi cho hoạt động {activityTitle}</p>
      <div>
        <label htmlFor={`rating-${activityId}`}>Đánh giá chất lượng tổ chức</label>
        <select id={`rating-${activityId}`} name="rating" defaultValue="5" required>
          <option value="5">5 sao — Rất hài lòng</option>
          <option value="4">4 sao — Hài lòng</option>
          <option value="3">3 sao — Bình thường</option>
          <option value="2">2 sao — Chưa hài lòng</option>
          <option value="1">1 sao — Cần cải thiện nhiều</option>
        </select>
      </div>
      <div>
        <label htmlFor={`comment-${activityId}`}>Góp ý cho Ban tổ chức</label>
        <textarea
          id={`comment-${activityId}`}
          name="comment"
          rows={4}
          minLength={1}
          maxLength={1000}
          required
          onChange={(event) => setCommentLength(event.currentTarget.value.trim().length)}
          placeholder="Chia sẻ trải nghiệm, công tác điều phối hoặc đề xuất cải thiện cho các hoạt động tiếp theo…"
          style={{
            display: "block",
            width: "100%",
            padding: "10px 12px",
            border: "1px solid #bdcbd2",
            borderRadius: "8px",
            background: "#fff",
            color: "var(--ink)",
            font: "inherit",
            resize: "vertical",
          }}
        />
        <small style={{ marginTop: "6px" }}>{commentLength}/1000 ký tự</small>
      </div>
      {state.error && (
        <p role="alert" className="notice" style={{ margin: 0 }}>
          {state.error}
        </p>
      )}
      <div>
        <SubmitButton />
      </div>
    </form>
  );
}
