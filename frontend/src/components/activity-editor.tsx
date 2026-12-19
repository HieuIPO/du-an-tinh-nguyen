"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Copy, ImagePlus, Trash2, Upload, X } from "lucide-react";
import {
  changeActivityStatus,
  saveActivity,
  type ActivityActionResult,
} from "@/app/(portal)/activity-management-actions";
import {
  allowedActivityTransitions,
  localDateTimeInVietnam,
  vietnamDateTimeToIso,
} from "@/lib/activity-input";
import {
  parseActivityDescription,
  serializeActivityDescription,
} from "@/lib/activity-description";
import { activityStatusLabel } from "@/lib/activity-status";
import type { Activity, ActivityStatus } from "@/types/domain";

type ActivityEditorNotice = {
  type: "success" | "error";
  text: string;
};

type ActivityEditorProps = {
  activity?: Activity;
  template?: Activity;
  apiMode?: boolean;
  initialNotice?: ActivityEditorNotice | null;
};

const MAX_COVER_BYTES = 3 * 1024 * 1024;
const initial: ActivityActionResult = { error: "", success: "" };

const transitionButtonLabels: Record<"open" | "closed" | "cancelled", string> = {
  open: "Mở nhận đăng ký",
  closed: "Đóng đăng ký",
  cancelled: "Hủy hoạt động",
};

function computeAutoEndsAt(startsAtLocal: string, expectedHoursRaw: string): string {
  const isoStart = vietnamDateTimeToIso(startsAtLocal);
  if (!isoStart) return "";
  const parsedHours = Number(expectedHoursRaw);
  const durationHours = Number.isFinite(parsedHours) && parsedHours > 0 ? Math.max(parsedHours, 1) : 4;
  const endMs = new Date(isoStart).getTime() + durationHours * 60 * 60 * 1000;
  return localDateTimeInVietnam(new Date(endMs).toISOString());
}

export function ActivityEditor({ activity, template, apiMode = false, initialNotice = null }: ActivityEditorProps) {
  const router = useRouter();
  const editing = Boolean(activity);
  const seed = activity ?? template;
  const [state, action, pending] = useActionState(saveActivity.bind(null, activity?.id ?? null), initial);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const parsedSeed = useMemo(
    () => parseActivityDescription(seed?.description ?? ""),
    [seed?.description],
  );
  const [previewTitle, setPreviewTitle] = useState(seed?.title ?? "");
  const [summaryText, setSummaryText] = useState(parsedSeed.summary);
  const [tasksText, setTasksText] = useState(parsedSeed.tasks.join("\n"));
  const [benefitsText, setBenefitsText] = useState(parsedSeed.benefits.join("\n"));
  const [notesText, setNotesText] = useState(parsedSeed.notes.join("\n"));
  const serializedDescription = useMemo(
    () =>
      serializeActivityDescription({
        summary: summaryText,
        tasksText,
        benefitsText,
        notesText,
      }),
    [summaryText, tasksText, benefitsText, notesText],
  );
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  const [startsAtValue, setStartsAtValue] = useState(
    activity ? localDateTimeInVietnam(activity.startsAt) : "",
  );
  const [expectedHoursValue, setExpectedHoursValue] = useState(
    seed?.expectedHours ? String(seed.expectedHours) : "4",
  );
  const computedEndsAt = useMemo(
    () => computeAutoEndsAt(startsAtValue, expectedHoursValue),
    [startsAtValue, expectedHoursValue],
  );

  const [statusError, setStatusError] = useState("");
  const [statusSuccess, setStatusSuccess] = useState("");
  const [statusPending, startStatusTransition] = useTransition();
  const [selectedEditStatus, setSelectedEditStatus] = useState<ActivityStatus>(activity?.status ?? "open");
  const [formCancelReason, setFormCancelReason] = useState("");
  const [showBarCancelBox, setShowBarCancelBox] = useState(false);
  const [barCancelReason, setBarCancelReason] = useState("");

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const activeNotice = useMemo(() => {
    if (state.error) {
      return { key: `err-${state.timestamp ?? state.error}`, type: "error" as const, text: state.error };
    }
    if (state.success) {
      return { key: `ok-${state.timestamp ?? state.success}`, type: "success" as const, text: state.success };
    }
    if (initialNotice) {
      return { key: `init-${initialNotice.type}-${initialNotice.text}`, type: initialNotice.type, text: initialNotice.text };
    }
    return null;
  }, [state.error, state.success, state.timestamp, initialNotice]);

  const visibleNotice = activeNotice && dismissedKey !== activeNotice.key ? activeNotice : null;

  useEffect(() => {
    if (!initialNotice || typeof window === "undefined") return;
    if (window.location.search.includes("created=")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [initialNotice]);

  useEffect(() => {
    if (!visibleNotice || visibleNotice.type !== "success") return;
    const timer = window.setTimeout(() => setDismissedKey(visibleNotice.key), 6000);
    return () => window.clearTimeout(timer);
  }, [visibleNotice]);

  const activePreviewSrc = localPreviewUrl ?? seed?.coverImageUrl ?? null;

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    setFileError("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFileError("Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_COVER_BYTES) {
      setFileError("Ảnh bìa vượt quá 3 MB. Vui lòng chọn ảnh nhỏ hơn.");
      event.target.value = "";
      return;
    }
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
  }

  function clearSelectedFile() {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setLocalPreviewUrl(null);
    setFileName("");
    setFileError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleStatusTransition(target: "open" | "closed" | "cancelled") {
    if (!activity) return;
    if (target === "cancelled" && !showBarCancelBox) {
      setStatusError("");
      setStatusSuccess("");
      setShowBarCancelBox(true);
      return;
    }
    if (target === "cancelled" && barCancelReason.trim().length < 5) {
      setStatusError("Vui lòng nhập lý do hủy hoạt động (ít nhất 5 ký tự).");
      return;
    }
    setStatusError("");
    setStatusSuccess("");
    startStatusTransition(async () => {
      const res = await changeActivityStatus(
        activity.id,
        activity.status,
        target as ActivityStatus,
        { error: "", success: "" },
        target === "cancelled" ? barCancelReason.trim() : "",
      );
      if (res.error) {
        setStatusError(res.error);
        return;
      }
      setShowBarCancelBox(false);
      setBarCancelReason("");
      setStatusSuccess(res.success);
      router.refresh();
    });
  }

  const transitions = editing && activity ? allowedActivityTransitions(activity.status) : [];
  const isTerminalStatus =
    editing && activity && (activity.status === "completed" || activity.status === "cancelled");

  const formFields = (
    <>
      {!editing && template && (
        <div className="editor-clone-banner" role="status">
          <Copy size={16} aria-hidden="true" />
          <span>
            Đang tái sử dụng mẫu từ <strong>“{template.title}”</strong>. Vui lòng chọn ngày bắt đầu và hạn đăng ký mới.
          </span>
        </div>
      )}

      <div className="editor-fields">
        <div>
          <label htmlFor="editor-cover">Ảnh bìa hoạt động</label>
          <div className="editor-upload-box">
            <input
              ref={fileInputRef}
              id="editor-cover"
              name="coverImage"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={!apiMode}
              onChange={handleFileChange}
            />
            <div className="editor-upload-info">
              <span className="editor-upload-icon" aria-hidden="true">
                <ImagePlus size={20} />
              </span>
              <div>
                <strong>{fileName || (seed?.coverImageUrl ? "Đã có ảnh bìa riêng" : "Chọn ảnh nền từ máy tính")}</strong>
                <small>Hỗ trợ JPG, PNG, WebP · Tối đa 3 MB</small>
              </div>
            </div>
            <div className="editor-upload-btns">
              <button
                type="button"
                className="button button-secondary button-sm"
                disabled={!apiMode}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} aria-hidden="true" />
                {fileName ? "Đổi ảnh" : "Tải ảnh lên"}
              </button>
              {fileName && (
                <button
                  type="button"
                  className="button button-text button-sm"
                  onClick={clearSelectedFile}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Bỏ chọn
                </button>
              )}
            </div>
          </div>
          {fileError && <p className="notice" role="alert" style={{ marginTop: 8 }}>{fileError}</p>}
        </div>

        <div>
          <label htmlFor="editor-title">Tên hoạt động</label>
          <input
            id="editor-title"
            name="title"
            type="text"
            required
            minLength={3}
            maxLength={200}
            defaultValue={seed?.title}
            onChange={(e) => setPreviewTitle(e.target.value)}
            placeholder="Ví dụ: Chủ nhật xanh tại khuôn viên trường"
          />
        </div>
        <div className="field-grid">
          <div>
            <label htmlFor="editor-category">Lĩnh vực</label>
            <select id="editor-category" name="category" required defaultValue={seed?.category ?? ""}>
              <option value="" disabled>Chọn lĩnh vực</option>
              {["Môi trường", "Cộng đồng", "Giáo dục", "Sức khỏe", "Khác"].map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="editor-capacity">Số lượng tình nguyện viên</label>
            <input
              id="editor-capacity"
              name="capacity"
              type="number"
              min="1"
              max="10000"
              required
              defaultValue={seed?.capacity}
              placeholder="Ví dụ: 50"
            />
          </div>
        </div>
        <input type="hidden" name="description" value={serializedDescription} />

        <div>
          <label htmlFor="editor-summary">Giới thiệu chung</label>
          <textarea
            id="editor-summary"
            rows={4}
            value={summaryText}
            onChange={(e) => setSummaryText(e.target.value)}
            placeholder="Nêu mục tiêu, ý nghĩa và bối cảnh tổng quan của hoạt động."
          />
        </div>
        <div>
          <label htmlFor="editor-tasks">Nội dung công việc</label>
          <textarea
            id="editor-tasks"
            rows={3}
            value={tasksText}
            onChange={(e) => setTasksText(e.target.value)}
            placeholder={"Mỗi dòng một đầu việc. Ví dụ:\nHướng dẫn và tiếp đón sinh viên\nHỗ trợ điều phối tại khu vực tổ chức"}
          />
          <small className="editor-field-hint">Mỗi dòng sẽ hiển thị thành một gạch đầu dòng ở mục Nội dung công việc.</small>
        </div>
        <div className="field-grid">
          <div>
            <label htmlFor="editor-benefits">Quyền lợi khi tham gia</label>
            <textarea
              id="editor-benefits"
              rows={3}
              value={benefitsText}
              onChange={(e) => setBenefitsText(e.target.value)}
              placeholder={"Mỗi dòng một quyền lợi. Ví dụ:\nGhi nhận giờ tình nguyện\nCấp giấy chứng nhận tham gia"}
            />
          </div>
          <div>
            <label htmlFor="editor-notes">Lưu ý</label>
            <textarea
              id="editor-notes"
              rows={3}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder={"Mỗi dòng một lưu ý. Ví dụ:\nMặc trang phục gọn gàng\nCó mặt trước giờ bắt đầu 15 phút"}
            />
          </div>
        </div>
        <small className="editor-field-hint" style={{ marginTop: -8 }}>
          Tổng độ dài mô tả: {serializedDescription.length} / 4000 ký tự. Nếu để trống 3 mục chi tiết, hệ thống giữ nội dung hướng dẫn mặc định.
        </small>
        <div>
          <label htmlFor="editor-location">Địa điểm tập trung</label>
          <input
            id="editor-location"
            name="location"
            type="text"
            required
            maxLength={300}
            defaultValue={seed?.location}
            placeholder="Ví dụ: Cổng chính của trường"
          />
        </div>

        <input type="hidden" name="endsAt" value={computedEndsAt} />

        <div className="field-grid">
          <div>
            <label htmlFor="editor-start">Bắt đầu</label>
            <input
              id="editor-start"
              name="startsAt"
              type="datetime-local"
              required
              value={startsAtValue}
              onChange={(e) => setStartsAtValue(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="editor-deadline">Hạn đăng ký</label>
            <input
              id="editor-deadline"
              name="registrationDeadline"
              type="datetime-local"
              required
              defaultValue={activity ? localDateTimeInVietnam(activity.registrationDeadline) : ""}
            />
          </div>
        </div>
        <div>
          <label htmlFor="editor-hours">Giờ tình nguyện dự kiến</label>
          <input
            id="editor-hours"
            name="expectedHours"
            type="number"
            min="0.5"
            max="999.99"
            step="0.5"
            required
            value={expectedHoursValue}
            onChange={(e) => setExpectedHoursValue(e.target.value)}
            placeholder="Ví dụ: 4"
          />
          <small className="editor-field-hint">
            Thời gian kết thúc được tự động ước tính theo số giờ dự kiến; Ban tổ chức sẽ kết thúc &amp; chốt kết quả chính thức tại mục Điểm danh &amp; kết quả.
          </small>
        </div>

        {!editing ? (
          <div>
            <label htmlFor="editor-status">Trạng thái khởi tạo</label>
            <select id="editor-status" name="status" defaultValue="open">
              <option value="open">Công bố ngay (Đang nhận đăng ký)</option>
              <option value="draft">Lưu nháp</option>
            </select>
          </div>
        ) : (
          activity && !isTerminalStatus && (
            <div style={{ display: "grid", gap: 10 }}>
              <input type="hidden" name="currentStatus" value={activity.status} />
              <div>
                <label htmlFor="editor-status">Trạng thái hoạt động</label>
                <select
                  id="editor-status"
                  name="status"
                  value={selectedEditStatus}
                  onChange={(e) => setSelectedEditStatus(e.target.value as ActivityStatus)}
                >
                  <option value={activity.status}>{activityStatusLabel(activity.status)}</option>
                  {transitions.map((target) => (
                    <option key={target} value={target}>
                      {transitionButtonLabels[target]}
                    </option>
                  ))}
                </select>
              </div>
              {selectedEditStatus === "cancelled" && (
                <div>
                  <label htmlFor="editor-cancel-reason">Lý do hủy hoạt động</label>
                  <textarea
                    id="editor-cancel-reason"
                    name="cancelReason"
                    rows={2}
                    required
                    minLength={5}
                    maxLength={500}
                    value={formCancelReason}
                    onChange={(e) => setFormCancelReason(e.target.value)}
                    placeholder="Ví dụ: Hoãn do thời tiết mưa bão hoặc thay đổi kế hoạch đơn vị..."
                  />
                </div>
              )}
            </div>
          )
        )}
      </div>

      {apiMode && state.error && (
        <div className="editor-feedback-banner is-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{state.error}</span>
        </div>
      )}
      {apiMode && state.success && (
        <div className="editor-feedback-banner is-success" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{state.success}</span>
        </div>
      )}

      <div className="editor-actions">
        {apiMode ? (
          <button className="button button-primary" type="submit" disabled={pending}>
            {pending ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Tạo hoạt động"}
          </button>
        ) : (
          <button className="button button-primary" type="button" disabled title="Chưa kết nối chức năng lưu hoạt động">
            {editing ? "Lưu thay đổi" : "Tạo hoạt động"}
          </button>
        )}
        <Link className="button button-secondary" href="/ban-to-chuc/hoat-dong">Hủy và quay lại</Link>
      </div>
      {!apiMode && (
        <p className="form-note" role="status">
          Bản xem trước chưa kết nối API. Mọi thay đổi trên trang này không được lưu; nút lưu hiện chưa khả dụng. Không nhập thông tin nhạy cảm.
        </p>
      )}
    </>
  );

  return (
    <>
      {visibleNotice && (
        <div
          className={`editor-toast ${visibleNotice.type === "error" ? "is-error" : "is-success"}`}
          role={visibleNotice.type === "error" ? "alert" : "status"}
          aria-live={visibleNotice.type === "error" ? "assertive" : "polite"}
        >
          {visibleNotice.type === "error" ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
          <span>{visibleNotice.text}</span>
          <button type="button" aria-label="Đóng thông báo" onClick={() => setDismissedKey(visibleNotice.key)}>
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <header className="page-heading editor-heading">
        <Link className="text-link editor-back" href="/ban-to-chuc/hoat-dong">← Quay lại danh sách</Link>
        <p className="eyebrow">KHÔNG GIAN BAN TỔ CHỨC {!apiMode && "/ BẢN XEM TRƯỚC"}</p>
        <h1>{editing ? "Chỉnh sửa hoạt động" : template ? "Tạo hoạt động từ mẫu" : "Tạo hoạt động mới"}</h1>
        <p>
          {editing
            ? `Xem và điều chỉnh thông tin của “${activity?.title}”.`
            : template
              ? `Tái sử dụng nội dung từ “${template.title}” cho đợt tổ chức mới.`
              : "Nhập thông tin cho một hoạt động tình nguyện mới."}
        </p>
      </header>

      {editing && apiMode && activity && (
        <section className="panel editor-status-bar" aria-label="Quản lý trạng thái hoạt động">
          <div className="editor-status-summary">
            <span className="editor-status-label">Trạng thái hiện tại:</span>
            <strong className={`editor-status-pill is-${activity.status}`}>
              {activityStatusLabel(activity.status)}
            </strong>
          </div>

          {transitions.length > 0 && (
            <div className="editor-status-actions">
              {transitions.map((target) => (
                <button
                  key={target}
                  type="button"
                  className={
                    target === "cancelled"
                      ? "button button-secondary button-sm is-danger"
                      : "button button-secondary button-sm"
                  }
                  disabled={statusPending}
                  onClick={() => handleStatusTransition(target)}
                >
                  {statusPending ? "Đang xử lý…" : transitionButtonLabels[target]}
                </button>
              ))}
            </div>
          )}

          {showBarCancelBox && (
            <div className="editor-bar-cancel">
              <label htmlFor="bar-cancel-reason">Lý do hủy hoạt động</label>
              <textarea
                id="bar-cancel-reason"
                rows={2}
                maxLength={500}
                value={barCancelReason}
                onChange={(e) => setBarCancelReason(e.target.value)}
                placeholder="Nhập lý do hủy (ít nhất 5 ký tự)..."
              />
              <div className="editor-status-actions">
                <button
                  type="button"
                  className="button button-primary button-sm"
                  style={{ background: "#c93434", borderColor: "#c93434" }}
                  disabled={statusPending}
                  onClick={() => handleStatusTransition("cancelled")}
                >
                  {statusPending ? "Đang hủy…" : "Xác nhận hủy"}
                </button>
                <button
                  type="button"
                  className="button button-secondary button-sm"
                  disabled={statusPending}
                  onClick={() => {
                    setShowBarCancelBox(false);
                    setStatusError("");
                  }}
                >
                  Đóng
                </button>
              </div>
            </div>
          )}

          {isTerminalStatus && (
            <div className="editor-terminal-note">
              <p>
                Hoạt động đã ở trạng thái <strong>{activityStatusLabel(activity.status)}</strong>
                {activity.status === "cancelled" && activity.cancelReason
                  ? ` (Lý do: ${activity.cancelReason})`
                  : ""}
                {" "}nên việc sửa ngày tổ chức sẽ không tự mở lại đăng ký. Nếu muốn tổ chức lại cho năm/đợt mới, hãy dùng mẫu này để tạo hoạt động mới.
              </p>
              <Link
                className="button button-primary button-sm"
                href={`/ban-to-chuc/hoat-dong/tao-moi?clone=${activity.id}`}
              >
                <Copy size={14} aria-hidden="true" />
                Tái sử dụng làm hoạt động mới
              </Link>
            </div>
          )}

          {statusError && <p className="notice" role="alert">{statusError}</p>}
          {statusSuccess && <p className="form-note" role="status">{statusSuccess}</p>}
        </section>
      )}

      <div className="editor-grid">
        <section className="panel editor-form" aria-labelledby="editor-form-title">
          <div className="editor-section-heading">
            <span className="editor-step">01 / THÔNG TIN</span>
            <h2 id="editor-form-title">Thông tin hoạt động</h2>
            <p>{apiMode ? "Cập nhật thông tin chính xác trước khi lưu lên hệ thống." : "Những trường dưới đây chỉ dùng để xem trước giao diện."}</p>
          </div>
          {apiMode ? <form action={action}>{formFields}</form> : formFields}
        </section>
        <aside className="panel detail-aside editor-aside" aria-labelledby="editor-preview-title">
          {activePreviewSrc && (
            <div className="editor-preview-image">
              <Image
                src={activePreviewSrc}
                unoptimized
                alt="Xem trước ảnh bìa hoạt động"
                width={960}
                height={600}
                sizes="(max-width: 960px) 100vw, 360px"
              />
            </div>
          )}
          <p className="eyebrow">XEM TRƯỚC HOẠT ĐỘNG</p>
          <h2 id="editor-preview-title">{previewTitle.trim() || "Một hoạt động ý nghĩa bắt đầu từ đây."}</h2>
          <p>{summaryText.trim() || "Điền thông tin bên trái để hoàn thiện bài đăng hoạt động."}</p>
          <p className="editor-aside-note">Hỗ trợ tải ảnh nền JPG, PNG, WebP (tối đa 3 MB)</p>
        </aside>
      </div>
    </>
  );
}
