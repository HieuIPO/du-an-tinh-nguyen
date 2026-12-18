"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { checkInWithQrAction, type StudentCheckInState } from "@/app/(portal)/sinh-vien/diem-danh/actions";
import { formatDateTimeVi, formatQrCameraError } from "@/lib/attendance-rules";
import { dateLabel, timeLabel } from "@/lib/ui-format";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Camera,
  CameraOff,
  Check,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Info,
  MapPin,
  QrCode,
} from "lucide-react";

export interface ApprovedCheckInActivity {
  id: string;
  title: string;
  organizationName: string;
  location: string;
  startsAt: string;
  endsAt: string;
  status: string;
  coverImageUrl: string | null;
  attendanceStatus: "unmarked" | "present" | "absent";
  checkedInAt: string | null;
}

type BarcodeDetectorResult = { rawValue?: string };
type BarcodeDetectorInstance = { detect: (source: HTMLVideoElement) => Promise<BarcodeDetectorResult[]> };
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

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
  approvedActivities?: ApprovedCheckInActivity[];
  defaultActivityId?: string;
}) {
  const router = useRouter();
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [showHelp, setShowHelp] = useState(false);

  const initialSelection = useMemo(() => {
    if (defaultActivityId && approvedActivities.some((a) => a.id === defaultActivityId)) {
      return defaultActivityId;
    }
    return approvedActivities[0]?.id ?? "";
  }, [approvedActivities, defaultActivityId]);

  const [selectedActivityId, setSelectedActivityId] = useState(initialSelection);
  const [qrInput, setQrInput] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const initialCheckIn: StudentCheckInState = { error: "", success: "", checkIn: null };
  const [checkInState, checkInAction, checkInPending] = useActionState(checkInWithQrAction, initialCheckIn);

  const selected = useMemo(
    () => approvedActivities.find((a) => a.id === selectedActivityId) ?? approvedActivities[0] ?? null,
    [approvedActivities, selectedActivityId],
  );

  const justCheckedInThis = Boolean(
    selected && checkInState.checkIn && checkInState.checkIn.activityId.toLowerCase() === selected.id.toLowerCase(),
  );
  const isAlreadyPresent = Boolean(selected && (selected.attendanceStatus === "present" || justCheckedInThis));
  const checkedInTimestamp = justCheckedInThis
    ? checkInState.checkIn?.checkedInAt ?? null
    : selected?.checkedInAt ?? null;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  async function startCamera() {
    setCameraError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setCameraError("Trình duyệt không hỗ trợ truy cập camera. Vui lòng nhập mã 6 số từ Ban tổ chức.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      const name = err instanceof Error ? err.name : undefined;
      setCameraError(formatQrCameraError(name));
      stopCamera();
    }
  }

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);

    const Detector = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Detector) {
      queueMicrotask(() => setDetectorSupported(false));
      return;
    }
    queueMicrotask(() => setDetectorSupported(true));
    const detector = new Detector({ formats: ["qr_code"] });
    let cancelled = false;
    const timer = window.setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      try {
        const codes = await detector.detect(videoRef.current);
        const raw = codes.find((item) => typeof item.rawValue === "string" && item.rawValue.trim())?.rawValue?.trim();
        if (raw) {
          cancelled = true;
          stopCamera();
          setQrInput(raw);
          window.setTimeout(() => formRef.current?.requestSubmit(), 0);
        }
      } catch {
        // Bỏ qua lỗi frame đơn lẻ khi quét liên tục.
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [cameraActive, stopCamera]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (checkInState.checkIn) {
      router.refresh();
    }
  }, [checkInState.checkIn, router]);

  const timeWindow = selected
    ? `${dateLabel(selected.startsAt)} • ${timeLabel(selected.startsAt)} – ${timeLabel(selected.endsAt)}`
    : "Chưa có hoạt động được duyệt";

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
        <p>Quét mã QR hoặc nhập mã 6 số tại địa điểm hoạt động để ghi nhận bạn đã tham gia.</p>
      </header>

      <div className="qr-grid">
        <section className="qr-card qr-info-card" aria-label="Thông tin hoạt động">
          {selected ? (
            <>
              <div className="qr-activity-top">
                <Image
                  src={selected.coverImageUrl || "/volunteer/banner.jpg"}
                  unoptimized={Boolean(selected.coverImageUrl)}
                  width={128}
                  height={104}
                  alt={selected.title}
                />
                <div>
                  <h2>{selected.title}</h2>
                  <p className="qr-org-line">
                    <span>{selected.organizationName}</span>
                    <CheckCircle2 size={15} aria-hidden="true" />
                  </p>
                </div>
              </div>

              <div className="qr-meta-list">
                <div className="qr-meta-item">
                  <CalendarDays size={17} aria-hidden="true" />
                  <div>
                    <span>Thời gian điểm danh</span>
                    <strong>{timeWindow}</strong>
                  </div>
                </div>
                <div className="qr-meta-item">
                  <MapPin size={17} aria-hidden="true" />
                  <div>
                    <span>Địa điểm</span>
                    <strong>{selected.location}</strong>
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
                    <span>Đã được Ban tổ chức duyệt tham gia</span>
                  </li>
                  <li>
                    <Check size={14} aria-hidden="true" />
                    <span>Phiên điểm danh đang mở và còn hạn</span>
                  </li>
                  <li>
                    <Check size={14} aria-hidden="true" />
                    <span>Quét mã QR hoặc nhập mã 6 số từ Ban tổ chức</span>
                  </li>
                </ul>
              </div>
            </>
          ) : (
            <div className="qr-status-box">
              <QrCode size={36} aria-hidden="true" />
              <strong>Chưa có hoạt động đủ điều kiện điểm danh</strong>
              <p>Bạn cần đăng ký và được Ban tổ chức duyệt tham gia trước khi điểm danh.</p>
              <Link className="button button-primary" href="/sinh-vien/hoat-dong">
                Khám phá hoạt động
              </Link>
            </div>
          )}
        </section>

        <section className="qr-card qr-scanner-card" aria-label="Khung quét mã QR">
          <div className={`qr-viewport${cameraActive && !isAlreadyPresent ? " is-dark" : ""}`}>
            {isAlreadyPresent ? (
              <div className="qr-status-box is-success">
                <CheckCircle2 size={38} aria-hidden="true" />
                <strong>{justCheckedInThis ? "Điểm danh thành công!" : "Bạn đã điểm danh có mặt"}</strong>
                <p>
                  Đã ghi nhận tham gia hoạt động <strong>{selected?.title}</strong>
                  {checkedInTimestamp ? ` lúc ${formatDateTimeVi(checkedInTimestamp)}.` : "."}
                </p>
              </div>
            ) : cameraActive ? (
              <>
                <video ref={videoRef} className="qr-video" autoPlay playsInline muted />
                <div className="qr-reticle" aria-hidden="true">
                  <span className="qr-corner tl" />
                  <span className="qr-corner tr" />
                  <span className="qr-corner bl" />
                  <span className="qr-corner br" />
                  <span className="qr-scanline" />
                </div>
                <p className="qr-viewport-caption">
                  {detectorSupported
                    ? "Đưa mã QR vào khung để tự động quét"
                    : "Trình duyệt chưa hỗ trợ tự đọc QR qua camera — vui lòng nhập mã 6 số bên phải."}
                </p>
              </>
            ) : checkInState.error ? (
              <div className="qr-status-box is-warning">
                <AlertTriangle size={36} aria-hidden="true" />
                <strong>Chưa thể điểm danh</strong>
                <p>{checkInState.error}</p>
              </div>
            ) : (
              <div className="qr-status-box">
                <QrCode size={36} aria-hidden="true" />
                <strong>Sẵn sàng điểm danh</strong>
                <p>Bấm &ldquo;Bật camera quét QR&rdquo; hoặc nhập trực tiếp mã 6 số từ Ban tổ chức ở khung bên phải.</p>
              </div>
            )}
          </div>
        </section>

        <aside className="qr-card qr-camera-card" aria-label="Điểm danh và camera">
          <div className={`qr-camera-banner${cameraActive ? " is-granted" : ""}`}>
            {cameraActive ? "Camera đang bật" : "Camera đang tắt"}
          </div>

          <div className="qr-camera-body">
            <div className={`qr-camera-icon${cameraActive ? " is-granted" : ""}`} aria-hidden="true">
              {cameraActive ? <Camera size={32} /> : <CameraOff size={32} />}
            </div>
            <h3>{cameraActive ? "Đang bật camera" : "Nhập mã 6 số hoặc bật camera"}</h3>
            <p>
              {cameraActive
                ? "Hướng camera về phía mã QR do Ban tổ chức hiển thị."
                : "Bạn có thể nhập nhanh mã 6 số điểm danh hoặc bật camera để quét mã QR."}
            </p>
          </div>

          <div className="qr-camera-actions">
            {apiMode && (
              <form ref={formRef} action={checkInAction} className="auth-fields" style={{ marginBottom: 8 }}>
                {approvedActivities.length > 0 && (
                  <select
                    name="activityId"
                    aria-label="Chọn hoạt động điểm danh"
                    value={selected?.id ?? ""}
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
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Nhập mã 6 số điểm danh từ Ban tổ chức..."
                  aria-label="Mã điểm danh 6 số"
                  disabled={!selected || isAlreadyPresent}
                  required
                />
                <button
                  type="submit"
                  className="button button-primary full-width"
                  disabled={checkInPending || !selected || isAlreadyPresent}
                >
                  {checkInPending ? "Đang xác nhận…" : isAlreadyPresent ? "Đã điểm danh" : "Gửi mã điểm danh"}
                </button>
                {checkInState.error && (
                  <div className="editor-feedback-banner is-error" role="alert">
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span>{checkInState.error}</span>
                  </div>
                )}
                {checkInState.success && (
                  <div className="editor-feedback-banner is-success" role="status">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{checkInState.success}</span>
                  </div>
                )}
              </form>
            )}

            <button
              type="button"
              className="button button-secondary full-width"
              disabled={!selected || isAlreadyPresent}
              onClick={() => (cameraActive ? stopCamera() : void startCamera())}
            >
              <Camera size={16} aria-hidden="true" />
              {cameraActive ? "Tắt camera" : "Bật camera quét QR"}
            </button>

            {cameraError && (
              <p className="notice" role="alert">
                {cameraError}
              </p>
            )}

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
