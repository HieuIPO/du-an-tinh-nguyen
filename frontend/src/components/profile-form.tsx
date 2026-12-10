"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { updateProfile } from "@/app/(portal)/sinh-vien/ho-so/actions";
import type { MyProfile } from "@/types/domain";

function SaveButton() {
  const { pending } = useFormStatus();
  return <button className="button button-primary" disabled={pending}>{pending ? "Đang lưu…" : "Lưu hồ sơ"}</button>;
}

export function ProfileForm({ profile }: { profile: MyProfile }) {
  const [result, action] = useActionState(updateProfile, { error: "", success: "" });
  return <form action={action} className="login-fields">
    <label htmlFor="profile-name">Họ và tên</label><input id="profile-name" name="fullName" defaultValue={profile.fullName} required minLength={2} maxLength={150} autoComplete="name" />
    <label htmlFor="profile-class">Lớp</label><input id="profile-class" name="className" defaultValue={profile.className ?? ""} maxLength={50} />
    <label htmlFor="profile-faculty">Khoa</label><input id="profile-faculty" name="faculty" defaultValue={profile.faculty ?? ""} maxLength={100} />
    <label htmlFor="profile-phone">Số điện thoại</label><input id="profile-phone" name="phoneNumber" defaultValue={profile.phoneNumber ?? ""} inputMode="tel" pattern="[0-9]{9,15}" autoComplete="tel" />
    {result.error && <p role="alert" className="notice">{result.error}</p>}
    {result.success && <p role="status" className="form-note">{result.success}</p>}
    <SaveButton />
  </form>;
}
