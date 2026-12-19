"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { updateProfile } from "@/app/(portal)/sinh-vien/ho-so/actions";
import type { MyProfile } from "@/types/domain";
import {
  ArrowLeft,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  GraduationCap,
  IdCard,
  Info,
  Mail,
  Pencil,
  Phone,
  User,
  X,
} from "lucide-react";

type ProfileData = {
  fullName: string;
  studentId: string;
  className: string;
  faculty: string;
  phone: string;
  email: string;
};

const initialProfile: ProfileData = {
  fullName: "Nguyễn Minh Hiếu",
  studentId: "SV23001245",
  className: "CNTT23A",
  faculty: "Công nghệ thông tin",
  phone: "0987 654 321",
  email: "minhhieu@dthu.edu.vn",
};

const classOptions = ["CNTT23A", "CNTT23B", "KTPM23A", "KHMT23A"];
const facultyOptions = ["Công nghệ thông tin", "Sư phạm Toán – Tin", "Kinh tế", "Ngoại ngữ"];

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function StudentProfile({
  apiMode = false,
  apiProfile = null,
}: {
  apiMode?: boolean;
  apiProfile?: MyProfile | null;
}) {
  const seed: ProfileData = apiMode && apiProfile
    ? {
        fullName: apiProfile.fullName,
        studentId: apiProfile.studentCode ?? "Chưa cập nhật",
        className: apiProfile.className ?? "CNTT23A",
        faculty: apiProfile.faculty ?? "Công nghệ thông tin",
        phone: apiProfile.phoneNumber ?? "",
        email: apiProfile.email,
      }
    : initialProfile;

  const [saved, setSaved] = useState<ProfileData>(seed);
  const [draft, setDraft] = useState<ProfileData>(seed);
  const [mode, setMode] = useState<"view" | "edit">("edit");
  const [showSavedBanner, setShowSavedBanner] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isPending, startTransition] = useTransition();

  const isDirty =
    draft.fullName !== saved.fullName ||
    draft.className !== saved.className ||
    draft.faculty !== saved.faculty ||
    draft.phone !== saved.phone ||
    draft.email !== saved.email;

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!isDirty) return;
    setSaveError("");
    if (apiMode) {
      const formData = new FormData();
      formData.set("fullName", draft.fullName);
      formData.set("phone", draft.phone);
      formData.set("className", draft.className);
      formData.set("faculty", draft.faculty);
      startTransition(async () => {
        const res = await updateProfile({ error: "", success: "" }, formData);
        if (res.error) {
          setSaveError(res.error);
          return;
        }
        setSaved(draft);
        setShowSavedBanner(true);
      });
      return;
    }
    setSaved(draft);
    setShowSavedBanner(true);
  }

  function handleCancel() {
    setDraft(saved);
    setShowSavedBanner(false);
  }

  return (
    <div className="profile-page">
      <header className="profile-header">
        <div className="profile-title-row">
          <Link href="/sinh-vien/dang-ky" className="profile-mobile-back" aria-label="Quay lại Hoạt động của tôi">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Hồ sơ cá nhân</h1>
          <TitleSparkle />
        </div>
        <span className="profile-accent-bar" aria-hidden="true" />
        <p>Quản lý thông tin cá nhân của bạn trên hệ thống.</p>
      </header>

      <div className="profile-grid">
        <aside className="profile-card profile-summary-card" aria-label="Tóm tắt hồ sơ">
          <div className="profile-cover">
            <Image
              src="/volunteer/tiep-suc-mua-thi.jpg"
              width={640}
              height={220}
              alt="Hoạt động tình nguyện sinh viên"
              priority
            />
          </div>

          <div className="profile-identity">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar-circle" aria-hidden="true">
                <User size={34} />
              </div>
              <span className="profile-avatar-cam" aria-hidden="true">
                <Camera size={12} />
              </span>
            </div>
            <div className="profile-identity-text">
              <h2>{saved.fullName}</h2>
              <p>{saved.studentId}</p>
            </div>
            <span className="profile-role-badge">
              <GraduationCap size={14} aria-hidden="true" />
              Sinh viên
            </span>
          </div>

          <dl className="profile-dl">
            <div>
              <dt>
                <User size={15} aria-hidden="true" />
                Họ và tên
              </dt>
              <dd>{saved.fullName}</dd>
            </div>
            <div>
              <dt>
                <IdCard size={15} aria-hidden="true" />
                Mã sinh viên
              </dt>
              <dd>{saved.studentId}</dd>
            </div>
            <div>
              <dt>
                <GraduationCap size={15} aria-hidden="true" />
                Lớp
              </dt>
              <dd>{saved.className}</dd>
            </div>
            <div>
              <dt>
                <Building2 size={15} aria-hidden="true" />
                Khoa
              </dt>
              <dd>{saved.faculty}</dd>
            </div>
            <div>
              <dt>
                <Phone size={15} aria-hidden="true" />
                Số điện thoại
              </dt>
              <dd>{saved.phone}</dd>
            </div>
            <div>
              <dt>
                <Mail size={15} aria-hidden="true" />
                Email
              </dt>
              <dd>{saved.email}</dd>
            </div>
          </dl>

          <div className="profile-role-note">
            <Info size={16} aria-hidden="true" />
            <p>
              Thông tin vai trò tài khoản (Sinh viên) và đơn vị tổ chức (Đoàn Thanh niên – Hội Sinh viên) được quản trị hệ thống quản lý.
            </p>
          </div>
        </aside>

        <section className="profile-card profile-form-card" aria-label="Cập nhật thông tin">
          <div className="profile-mode-tabs" role="tablist" aria-label="Chế độ hồ sơ">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "view"}
              className={mode === "view" ? "is-active" : undefined}
              onClick={() => setMode("view")}
            >
              <Eye size={16} aria-hidden="true" />
              Xem thông tin
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "edit"}
              className={mode === "edit" ? "is-active" : undefined}
              onClick={() => setMode("edit")}
            >
              <Pencil size={16} aria-hidden="true" />
              Chỉnh sửa
            </button>
          </div>

          {saveError && (
            <p className="notice" role="alert" style={{ marginBottom: 12 }}>
              {saveError}
            </p>
          )}
          {showSavedBanner && (
            <div className="profile-saved-toast" role="status">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>Đã lưu thay đổi thành công!</span>
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => setShowSavedBanner(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="profile-mobile-identity">
            <div className="profile-avatar-wrap">
              <div className="profile-avatar-circle" aria-hidden="true">
                <User size={30} />
              </div>
              <span className="profile-avatar-cam" aria-hidden="true">
                <Camera size={11} />
              </span>
            </div>
            <div>
              <h2>{saved.fullName}</h2>
              <p>{saved.studentId}</p>
              <span className="profile-role-badge">
                <GraduationCap size={13} aria-hidden="true" />
                Sinh viên
              </span>
            </div>
          </div>

          <form onSubmit={handleSave} className="profile-form">
            <div className="profile-form-grid">
              <label className="profile-field">
                <span>
                  Họ và tên <em>*</em>
                </span>
                <input
                  type="text"
                  required
                  disabled={mode === "view"}
                  value={draft.fullName}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, fullName: e.target.value }));
                    setShowSavedBanner(false);
                  }}
                />
              </label>

              <label className="profile-field">
                <span>
                  Số điện thoại <em>*</em>
                </span>
                <input
                  type="tel"
                  required
                  disabled={mode === "view"}
                  value={draft.phone}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, phone: e.target.value }));
                    setShowSavedBanner(false);
                  }}
                />
              </label>

              <label className="profile-field profile-field-full">
                <span>
                  Email <em>*</em>
                </span>
                <input
                  type="email"
                  required
                  disabled={mode === "view"}
                  value={draft.email}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, email: e.target.value }));
                    setShowSavedBanner(false);
                  }}
                />
              </label>

              <label className="profile-field profile-field-student-id">
                <span>Mã sinh viên</span>
                <input type="text" value={saved.studentId} disabled readOnly />
              </label>

              <label className="profile-field">
                <span>
                  Lớp <em>*</em>
                </span>
                <select
                  disabled={mode === "view"}
                  value={draft.className}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, className: e.target.value }));
                    setShowSavedBanner(false);
                  }}
                >
                  {classOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="profile-field">
                <span>
                  Khoa <em>*</em>
                </span>
                <select
                  disabled={mode === "view"}
                  value={draft.faculty}
                  onChange={(e) => {
                    setDraft((prev) => ({ ...prev, faculty: e.target.value }));
                    setShowSavedBanner(false);
                  }}
                >
                  {facultyOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="profile-form-actions">
              <button type="button" className="profile-btn-cancel" onClick={handleCancel}>
                Hủy
              </button>
              <button
                type="submit"
                className="button button-primary profile-btn-save"
                disabled={mode === "view" || !isDirty || isPending}
              >
                <Check size={16} aria-hidden="true" />
                {isPending ? "Đang lưu…" : "Lưu thay đổi"}
              </button>
            </div>

            <p className="profile-dirty-note">
              <Info size={14} aria-hidden="true" />
              {isDirty ? "Bạn có thay đổi chưa lưu." : "Chưa có thay đổi để lưu."}
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
