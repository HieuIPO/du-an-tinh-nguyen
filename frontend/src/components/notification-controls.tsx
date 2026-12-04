"use client";

import { useActionState } from "react";
import { markAllNoticesRead, markNoticeRead, type NoticeResult } from "@/app/(portal)/notification-actions";

const initial: NoticeResult = { error: "", success: "" };

export function MarkNoticeRead({ id }: { id: string }) {
  const [result, action, pending] = useActionState(markNoticeRead.bind(null, id), initial);
  return <form action={action}><button className="button button-secondary" disabled={pending}>{pending ? "Đang lưu…" : "Đánh dấu đã đọc"}</button>{result.error && <p role="alert" className="notice">{result.error}</p>}{result.success && <p role="status">{result.success}</p>}</form>;
}

export function MarkAllNoticesRead() {
  const [result, action, pending] = useActionState(markAllNoticesRead, initial);
  return <form action={action}><button className="button button-secondary" disabled={pending}>{pending ? "Đang lưu…" : "Đánh dấu tất cả đã đọc"}</button>{result.error && <p role="alert" className="notice">{result.error}</p>}{result.success && <p role="status">{result.success}</p>}</form>;
}
