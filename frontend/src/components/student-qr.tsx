"use client";

import { useActionState, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { checkInWithQrAction, type StudentCheckInState } from "@/app/(portal)/sinh-vien/diem-danh/actions";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  HelpCircle,
  Info,
  MapPin,
  QrCode,
} from "lucide-react";

type ScanState = "not_open" | "ready" | "success" | "expired" | "checked_in";

const scanTabs: { id: ScanState; label: string }[] = [
  { id: "not_open", label: "Chưa mở phiên" },
  { id: "ready", label: "Sẵn sàng quét" },
  { id: "success", label: "Thành công" },
  { id: "expired", label: "Mã hết hạn" },
  { id: "checked_in", label: "Đã điểm danh" },
];

function TitleSparkle() {
  return (
    <svg className="title-sparkle" width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9L8 4" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 12L15 7" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 16L19 14" stroke="#3aa84b" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function StudentQrAttendance({
  apiMode = false,
  approvedActivities = [],
  defaultActivityId = "",
}: {
  apiMode?: boolean;
  approvedActivities?: { id: string; title: string }[];
  defaultActivityId?: string;
}) {
  const [scanState, setScanState] = useState<ScanState>("ready");
  const [cameraGranted, setCameraGranted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState(
    defaultActivityId || approvedActivities[0]?.id || "",
  );
  const initialCheckIn: StudentCheckInState = { error: "", success: "", checkIn: null };
  const [checkInState, checkInAction, checkInPending] = useActionState(checkInWithQrAction, initialCheckIn);

  return (
    <div className="qr-page">
      <header className="qr-header">
        <div className="qr-title-row">
          <Link href="/sinh-vien/dang-ky" className="qr-back" aria-label="Quay lại Hoạt động của tôi">
            <ArrowLeft size={20} aria-hidden="true" />
          </Link>
          <h1>Điểm danh QR</h1>
          <TitleSparkle />
        </div>
        <p>Quét mã QR tại địa điểm hoạt động để ghi nhận bạn đã tham gia.</p>
      </header>

      <div className="qr-grid">
        <section className="qr-card qr-info-card" aria-label="Thông tin hoạt động">
          <div className="qr-activity-top">
            <Image src="/volunteer/banner.jpg" width={128} height={104} alt="Trồng cây vì cộng đồng" />
            <div>
              <h2>Trồng cây vì cộng đồng</h2>
              <p className="qr-org-line">
                <span>Đoàn Trường Đại học Đồng Tháp</span>
                <CheckCircle2 size={15} aria-hidden="true" />
              </p>
            </div>
          </div>

          <div className="qr-meta-list">
            <div className="qr-meta-item">
              <CalendarDays size={17} aria-hidden="true" />
              <div>
                <span>Thời gian điểm danh</span>
                <strong>CN, 16/03/2025 • 07:00 – 11:00</strong>
              </div>
            </div>
            <div className="qr-meta-item">
              <MapPin size={17} aria-hidden="true" />
              <div>
                <span>Địa điểm</span>
                <strong>Khuôn viên Trường Đại học Đồng Tháp</strong>
              </div>
            </div>
          </div>

          <div className="qr-conditions">
            <div className="qr-conditions-head">
              <CheckCircle2 size={17} aria-hidden="true" />
              <strong>Điều kiện điểm danh</strong>
              <ChevronDown size={16} className="qr-conditions-chevron" aria-hidden="true" />
            </div>
            <ul>
              <li>
                <Check size={14} aria-hidden="true" />
                <span>Trong khung thời gian: 07:00 – 11:00</span>
              </li>
              <li>
                <Check size={14} aria-hidden="true" />
                <span>Có mặt tại địa điểm hoạt động</span>
              </li>
              <li>
                <Check size={14} aria-hidden="true" />
                <span>Quét mã QR do Ban Tổ chức cung cấp</span>
              </li>
            </ul>
          </div>
        </section>

        <section className="qr-card qr-scanner-card" aria-label="Khung quét mã QR">
          <div className="qr-state-tabs" role="tablist" aria-label="Trạng thái điểm danh">
            {scanTabs.map((tab) => {
              const isActive = scanState === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={isActive ? "is-active" : undefined}
                  onClick={() => setScanState(tab.id)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className={`qr-viewport${scanState === "ready" ? " is-dark" : ""}`}>
            {scanState === "ready" && (
              <>
                <div className="qr-reticle" aria-hidden="true">
                  <span className="qr-corner tl" />
                  <span className="qr-corner tr" />
                  <span className="qr-corner bl" />
                  <span className="qr-corner br" />
                  <span className="qr-scanline" />
                </div>
                <p className="qr-viewport-caption">Đưa mã QR vào khung để quét</p>
              </>
            )}

            {scanState === "not_open" && (
              <div className="qr-status-box">
                <Clock3 size={36} aria-hidden="true" />
                <strong>Chưa mở phiên điểm danh</strong>
                <p>Ban Tổ chức sẽ mở mã QR khi bắt đầu khung giờ 07:00 – 11:00.</p>
              </div>
            )}

            {scanState === "success" && (
              <div className="qr-status-box is-success">
                <CheckCircle2 size={38} aria-hidden="true" />
                <strong>Điểm danh thành công!</strong>
                <p>Bạn đã được ghi nhận có mặt tại hoạt động Trồng cây vì cộng đồng.</p>
              </div>
            )}

            {scanState === "expired" && (
              <div className="qr-status-box is-warning">
                <AlertTriangle size={36} aria-hidden="true" />
                <strong>Mã QR đã hết hạn</strong>
                <p>Vui lòng quét lại mã QR mới nhất từ Ban Tổ chức tại điểm hẹn.</p>
              </div>
            )}

            {scanState === "checked_in" && (
              <div className="qr-status-box is-success">
                <QrCode size={36} aria-hidden="true" />
                <strong>Bạn đã điểm danh trước đó</strong>
                <p>Hệ thống đã ghi nhận lượt tham gia hợp lệ cho hoạt động này.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="qr-card qr-camera-card" aria-label="Quyền truy cập camera">
          <div className={`qr-camera-banner${cameraGranted ? " is-granted" : ""}`}>
            {cameraGranted ? "Đã cấp quyền camera" : "Chưa cấp quyền camera"}
          </div>

          <div className="qr-camera-body">
            <div className={`qr-camera-icon${cameraGranted ? " is-granted" : ""}`} aria-hidden="true">
              {cameraGranted ? <Camera size={32} /> : <CameraOff size={32} />}
            </div>
            <h3>{cameraGranted ? "Camera đã sẵn sàng" : "Chưa có quyền truy cập camera"}</h3>
            <p>
              {cameraGranted
                ? "Camera mẫu đang ở chế độ mô phỏng. Bạn có thể đưa mã QR vào khung để thử quét."
                : "Vui lòng cho phép truy cập camera để quét mã QR điểm danh."}
            </p>
          </div>

          <div className="qr-camera-actions">
            {apiMode && (
              <form action={checkInAction} className="auth-fields" style={{ marginBottom: 8 }}>
                {approvedActivities.length > 0 && (
                  <select
                    name="activityId"
                    aria-label="Chọn hoạt động điểm danh"
                    value={selectedActivityId}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                  >
                    {approvedActivities.map((act) => (
                      <option key={act.id} value={act.id}>
                        {act.title}
                      </option>
                    ))}
                  </select>
                )}
                <input
                  type="text"
                  name="qrToken"
                  placeholder="Nhập mã phiên QR từ Ban tổ chức..."
                  aria-label="Mã phiên QR"
                  required
                />
                <button type="submit" className="button button-primary full-width" disabled={checkInPending}>
                  {checkInPending ? "Đang xác nhận…" : "Gửi mã điểm danh"}
                </button>
                {checkInState.error && (
                  <p className="notice" role="alert">
                    {checkInState.error}
                  </p>
                )}
                {checkInState.success && (
                  <p className="form-note" role="status">
                    {checkInState.success}
                  </p>
                )}
              </form>
            )}
            <button
              type="button"
              className="button button-primary full-width"
              onClick={() => setCameraGranted((prev) => !prev)}
            >
              <Camera size={16} aria-hidden="true" />
              {cameraGranted ? "Tắt quyền camera mẫu" : "Cho phép truy cập"}
            </button>
            <button
              type="button"
              className="qr-help-btn"
              onClick={() => setShowHelp((prev) => !prev)}
            >
              <HelpCircle size={15} aria-hidden="true" />
              Hướng dẫn cấp quyền
            </button>
          </div>

          {showHelp && (
            <p className="qr-help-note">
              Mở cài đặt trình duyệt → Quyền riêng tư &amp; bảo mật → Camera → Chọn &ldquo;Cho phép&rdquo; cho trang web này.
            </p>
          )}
        </aside>
      </div>

      {scanState === "success" && (
        <div className="qr-mobile-success" role="status">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>Điểm danh thành công!</strong>
            <span>Bạn đã được ghi nhận có mặt tại hoạt động.</span>
          </div>
        </div>
      )}

      <div className="qr-notice-bar" role="note">
        <Info size={18} aria-hidden="true" />
        <div>
          <p>Điểm danh thành công chỉ ghi nhận bạn đã có mặt tại hoạt động.</p>
          <p>Số giờ tình nguyện sẽ được Ban Tổ chức xem xét và xác nhận sau.</p>
        </div>
      </div>
    </div>
  );
}
