"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import { saveActivity, type ActivityActionResult } from "@/app/(portal)/activity-management-actions";
import { localDateTimeInVietnam } from "@/lib/activity-input";
import type { Activity } from "@/types/domain";

type ActivityEditorProps = { activity?: Activity; apiMode?: boolean };

const previewImage: Record<string, string> = {
  "chu-nhat-xanh": "/volunteer/chu-nhat-xanh.jpg",
  "hien-mau": "/volunteer/hien-mau.jpg",
  "tiep-suc": "/volunteer/tiep-suc-mua-thi.jpg",
};

const MAX_COVER_BYTES = 3 * 1024 * 1024;
const initial: ActivityActionResult = { error: "", success: "" };

export function ActivityEditor({ activity, apiMode = false }: ActivityEditorProps) {
  const editing = Boolean(activity);
  const [state, action, pending] = useActionState(saveActivity.bind(null, activity?.id ?? null), initial);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewTitle, setPreviewTitle] = useState(activity?.title ?? "");
  const [previewDesc, setPreviewDesc] = useState(activity?.description ?? "");
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileError, setFileError] = useState<string>("");

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const savedCover = activity?.coverImageUrl ?? (activity ? previewImage[activity.id] ?? "/volunteer/banner.jpg" : "/volunteer/banner.jpg");
  const activePreviewSrc = localPreviewUrl ?? savedCover;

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

  const formFields = (
    <>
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
                <strong>{fileName || (activity?.coverImageUrl ? "Đã có ảnh bìa riêng" : "Chọn ảnh nền từ máy tính")}</strong>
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
            defaultValue={activity?.title}
            onChange={(e) => setPreviewTitle(e.target.value)}
            placeholder="Ví dụ: Chủ nhật xanh tại khuôn viên trường"
          />
        </div>
        <div className="field-grid">
          <div>
            <label htmlFor="editor-category">Lĩnh vực</label>
            <select id="editor-category" name="category" required defaultValue={activity?.category ?? ""}>
              <option value="" disabled>Chọn lĩnh vực</option>
              {["Môi trường", "Cộng đồng", "Giáo dục", "Sức khỏe", "Khác"].map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="editor-capacity">Số lượng tình nguyện viên</label>
            <input id="editor-capacity" name="capacity" type="number" min="1" max="10000" required defaultValue={activity?.capacity} placeholder="Ví dụ: 50" />
          </div>
        </div>
        <div>
          <label htmlFor="editor-description">Mô tả hoạt động</label>
          <textarea
            id="editor-description"
            name="description"
            rows={5}
            maxLength={4000}
            defaultValue={activity?.description}
            onChange={(e) => setPreviewDesc(e.target.value)}
            placeholder="Nêu công việc, đối tượng tham gia và những điều cần chuẩn bị."
          />
        </div>
        <div>
          <label htmlFor="editor-location">Địa điểm tập trung</label>
          <input id="editor-location" name="location" type="text" required maxLength={300} defaultValue={activity?.location} placeholder="Ví dụ: Cổng chính của trường" />
        </div>
        <div className="field-grid">
          <div>
            <label htmlFor="editor-start">Bắt đầu</label>
            <input id="editor-start" name="startsAt" type="datetime-local" required defaultValue={activity ? localDateTimeInVietnam(activity.startsAt) : ""} />
          </div>
          <div>
            <label htmlFor="editor-end">Kết thúc</label>
            <input id="editor-end" name="endsAt" type="datetime-local" required defaultValue={activity ? localDateTimeInVietnam(activity.endsAt) : ""} />
          </div>
        </div>
        <div className="field-grid">
          <div>
            <label htmlFor="editor-deadline">Hạn đăng ký</label>
            <input id="editor-deadline" name="registrationDeadline" type="datetime-local" required defaultValue={activity ? localDateTimeInVietnam(activity.registrationDeadline) : ""} />
          </div>
          <div>
            <label htmlFor="editor-hours">Giờ tình nguyện dự kiến</label>
            <input id="editor-hours" name="expectedHours" type="number" min="0.5" max="999.99" step="0.5" required defaultValue={activity?.expectedHours} placeholder="Ví dụ: 4" />
          </div>
        </div>
        {!editing && (
          <div>
            <label htmlFor="editor-status">Trạng thái khởi tạo</label>
            <select id="editor-status" name="status" defaultValue="open">
              <option value="open">Công bố ngay (Đang nhận đăng ký)</option>
              <option value="draft">Lưu nháp</option>
            </select>
          </div>
        )}
      </div>

      {apiMode && state.error && <p className="notice" role="alert" style={{ marginTop: 12 }}>{state.error}</p>}
      {apiMode && state.success && <p className="form-note" role="status" style={{ marginTop: 12 }}>{state.success}</p>}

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
      <header className="page-heading editor-heading">
        <Link className="text-link editor-back" href="/ban-to-chuc/hoat-dong">← Quay lại danh sách</Link>
        <p className="eyebrow">KHÔNG GIAN BAN TỔ CHỨC {!apiMode && "/ BẢN XEM TRƯỚC"}</p>
        <h1>{editing ? "Chỉnh sửa hoạt động" : "Tạo hoạt động mới"}</h1>
        <p>{editing ? `Xem và điều chỉnh thông tin của “${activity?.title}”.` : "Nhập thông tin cho một hoạt động tình nguyện mới."}</p>
      </header>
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
          <div className="editor-preview-image">
            <Image
              src={activePreviewSrc}
              unoptimized={Boolean(localPreviewUrl || activity?.coverImageUrl)}
              alt="Xem trước ảnh bìa hoạt động"
              width={960}
              height={600}
              sizes="(max-width: 960px) 100vw, 360px"
            />
          </div>
          <p className="eyebrow">XEM TRƯỚC HOẠT ĐỘNG</p>
          <h2 id="editor-preview-title">{previewTitle.trim() || "Một hoạt động ý nghĩa bắt đầu từ đây."}</h2>
          <p>{previewDesc.trim() || "Điền thông tin bên trái để hoàn thiện bài đăng hoạt động."}</p>
          <p className="editor-aside-note">Hỗ trợ tải ảnh nền JPG, PNG, WebP (tối đa 3 MB)</p>
        </aside>
      </div>
    </>
  );
}
