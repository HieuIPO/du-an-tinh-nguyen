import { ProfileForm } from "@/components/profile-form";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import type { MyProfile } from "@/types/domain";

export default async function ProfilePage() {
  const user = await requireRole("student");
  const profile = isDemoMode() ? null : await fetchBackendJson<MyProfile>("/api/v1/me/profile", (await getAccessToken()) ?? "");
  return <><div className="page-heading"><p className="eyebrow">TÀI KHOẢN CỦA TÔI</p><h1>Hồ sơ cá nhân</h1><p>Thông tin gắn với tài khoản sinh viên của bạn.</p></div>
    <section className="panel"><h2>Thông tin sinh viên</h2>{profile ? <><dl className="detail-meta"><dt>Email</dt><dd>{profile.email}</dd><dt>Mã sinh viên</dt><dd>{profile.studentCode ?? "Chưa cập nhật"}</dd></dl><ProfileForm profile={profile} /></> : <><p>{user.fullName} — dữ liệu xem trước.</p><p className="form-note">Bản mẫu không ghi hồ sơ. Chuyển sang DATA_MODE=api khi backend đã chạy để sử dụng.</p></>}</section></>;
}
