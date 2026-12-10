"use client";

import Link from "next/link";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useFormStatus } from "react-dom";
import {
  checkInWithQrAction,
  type StudentCheckInState,
} from "@/app/(portal)/sinh-vien/diem-danh/actions";
import {
  attendanceStatusClass,
  attendanceStatusLabel,
  formatDateTimeVi,
  formatQrCameraError,
  parseQrCheckInInput,
} from "@/lib/attendance-rules";
import type { Registration } from "@/types/domain";
import styles from "./attendance.module.css";

interface DetectedBarcode {
  rawValue?: string;
}

interface BarcodeDetectorInstance {
  detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorInstance;
  getSupportedFormats?: () => Promise<string[]>;
}

const initialCheckInState: StudentCheckInState = {
  error: "",
  success: "",
  checkIn: null,
};

const noopSubscribe = () => () => {};

function getCameraSnapshot(): string {
  if (typeof window === "undefined") return "ssr";
  const secure = window.isSecureContext ? "1" : "0";
  const media = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia) ? "1" : "0";
  const detector = "BarcodeDetector" in window ? "1" : "0";
  return `${secure}${media}${detector}`;
}

function getServerCameraSnapshot(): string {
  return "ssr";
}

function SubmitButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="button button-primary" disabled={disabled || pending}>
      {pending ? "Đang xác nhận…" : "Xác nhận điểm danh"}
    </button>
  );
}

export function AttendanceStudentCheckIn({
  approvedRegistrations,
  pendingCount,
  initialActivityId,
  isDemoMode,
}: {
  approvedRegistrations: Registration[];
  pendingCount: number;
  initialActivityId: string;
  isDemoMode: boolean;
}) {
  const [selectedActivityId, setSelectedActivityId] = useState<string>(() => {
    if (initialActivityId && approvedRegistrations.some((r) => r.activityId === initialActivityId)) {
      return initialActivityId;
    }
    const unmarked = approvedRegistrations.find((r) => r.attendanceStatus === "unmarked");
    return unmarked?.activityId ?? approvedRegistrations[0]?.activityId ?? "";
  });

  const [clientError, setClientError] = useState("");
  const [cameraStatus, setCameraStatus] = useState<"idle" | "starting" | "scanning" | "error">("idle");
  const [cameraMessage, setCameraMessage] = useState("");
  const [isTransitionPending, startTransition] = useTransition();
  const [actionState, formAction] = useActionState(checkInWithQrAction, initialCheckInState);

  const capabilities = useSyncExternalStore(noopSubscribe, getCameraSnapshot, getServerCameraSnapshot);
  const isSecureContextReady = capabilities[0] === "1";
  const hasMediaDevices = capabilities[1] === "1";
  const hasBarcodeDetector = capabilities[2] === "1";

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const scanningRef = useRef(false);
  const mountedRef = useRef(true);
  const submitLockRef = useRef(false);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (mountedRef.current) {
      setCameraStatus((prev) => (prev === "scanning" || prev === "starting" ? "idle" : prev));
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const handleHidden = () => {
      if (document.hidden) stopCamera();
    };
    window.addEventListener("pagehide", stopCamera);
    document.addEventListener("visibilitychange", handleHidden);

    return () => {
      mountedRef.current = false;
      window.removeEventListener("pagehide", stopCamera);
      document.removeEventListener("visibilitychange", handleHidden);
      stopCamera();
    };
  }, [stopCamera]);

  const submitScannedPayload = useCallback(
    (rawValue: string) => {
      const parsed = parseQrCheckInInput(rawValue, selectedActivityId);
      if (!parsed.ok) {
        stopCamera();
        setCameraStatus("error");
        setCameraMessage(parsed.error);
        return;
      }

      if (submitLockRef.current) return;
      submitLockRef.current = true;
      stopCamera();
      setClientError("");
      setCameraStatus("idle");
      setCameraMessage("Đã nhận mã QR từ camera và đang gửi xác nhận điểm danh.");

      if (parsed.source === "payload" && approvedRegistrations.some((r) => r.activityId === parsed.activityId)) {
        setSelectedActivityId(parsed.activityId);
      }

      const payload = new FormData();
      payload.set("activityId", parsed.activityId);
      payload.set("qrToken", parsed.qrToken);

      startTransition(() => {
        formAction(payload);
        submitLockRef.current = false;
      });
    },
    [approvedRegistrations, formAction, selectedActivityId, stopCamera],
  );

  async function handleStartCamera() {
    setClientError("");
    if (isDemoMode) {
      setCameraStatus("error");
      setCameraMessage("Bản mẫu đang tắt gửi điểm danh. Chuyển sang DATA_MODE=api để điểm danh thật.");
      return;
    }

    if (typeof window === "undefined" || !window.isSecureContext) {
      setCameraStatus("error");
      setCameraMessage("Camera chỉ hoạt động qua HTTPS (hoặc localhost). Hãy dùng khung nhập mã QR thủ công bên dưới.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("error");
      setCameraMessage("Trình duyệt không hỗ trợ truy cập camera. Hãy dùng khung nhập mã QR thủ công.");
      return;
    }

    const DetectorCtor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
    if (!DetectorCtor) {
      setCameraStatus("error");
      setCameraMessage("Trình duyệt hiện tại chưa hỗ trợ API BarcodeDetector để giải mã QR. Vui lòng nhập mã QR thủ công.");
      return;
    }

    if (typeof DetectorCtor.getSupportedFormats === "function") {
      try {
        const supported = await DetectorCtor.getSupportedFormats();
        if (!supported.includes("qr_code")) {
          setCameraStatus("error");
          setCameraMessage("Thiết bị chưa hỗ trợ giải mã định dạng QR qua BarcodeDetector. Vui lòng nhập mã QR thủ công.");
          return;
        }
      } catch {
        setCameraStatus("error");
        setCameraMessage("Không thể kiểm tra hỗ trợ BarcodeDetector của trình duyệt. Vui lòng nhập mã QR thủ công.");
        return;
      }
    }

    stopCamera();
    submitLockRef.current = false;
    setCameraStatus("starting");
    setCameraMessage("Đang xin quyền truy cập camera…");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });

      if (!mountedRef.current) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }

      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }

      video.srcObject = stream;
      await video.play();

      const detector = new DetectorCtor({ formats: ["qr_code"] });
      scanningRef.current = true;
      setCameraStatus("scanning");
      setCameraMessage("Đang mở camera. Đưa mã QR điểm danh của Ban tổ chức vào khung hình.");

      const pollFrame = async () => {
        if (!scanningRef.current || !videoRef.current) return;
        try {
          if (videoRef.current.readyState >= 2) {
            const codes = await detector.detect(videoRef.current);
            const firstValue = codes.find((item) => typeof item.rawValue === "string" && item.rawValue.trim())?.rawValue;
            if (firstValue) {
              submitScannedPayload(firstValue);
              return;
            }
          }
        } catch {
          stopCamera();
          if (mountedRef.current) {
            setCameraStatus("error");
            setCameraMessage("Không thể giải mã khung hình từ camera. Bạn hãy chuyển sang nhập mã QR thủ công.");
          }
          return;
        }
        if (scanningRef.current) {
          timerRef.current = window.setTimeout(() => {
            void pollFrame();
          }, 260);
        }
      };

      timerRef.current = window.setTimeout(() => {
        void pollFrame();
      }, 250);
    } catch (error) {
      stopCamera();
      const errorName = error instanceof DOMException || error instanceof Error ? error.name : undefined;
      if (mountedRef.current) {
        setCameraStatus("error");
        setCameraMessage(formatQrCameraError(errorName));
      }
    }
  }

  function handleManualSubmit(event: React.FormEvent<HTMLFormElement>) {
    setClientError("");
    if (isDemoMode) {
      event.preventDefault();
      setClientError("Bản mẫu không ghi dữ liệu điểm danh.");
      return;
    }

    const rawToken = new FormData(event.currentTarget).get("qrToken");
    const parsed = parseQrCheckInInput(typeof rawToken === "string" ? rawToken : "", selectedActivityId);
    if (!parsed.ok) {
      event.preventDefault();
      setClientError(parsed.error);
      return;
    }
  }

  const selectedRegistration = approvedRegistrations.find((r) => r.activityId === selectedActivityId) ?? null;
  const activeError = clientError || actionState.error;
  const cameraDisabledByCapability =
    capabilities !== "ssr" && (!isSecureContextReady || !hasMediaDevices || !hasBarcodeDetector);

  return (
    <>
      <section className="panel">
        <div className="section-heading">
          <h2>1. Chọn hoạt động đã được duyệt</h2>
          <span className="pill">{approvedRegistrations.length} hoạt động đủ điều kiện</span>
        </div>

        {approvedRegistrations.length > 0 ? (
          <>
            <label htmlFor="checkin-activity">Hoạt động điểm danh</label>
            <select
              id="checkin-activity"
              value={selectedActivityId}
              onChange={(event) => {
                setSelectedActivityId(event.target.value);
                setClientError("");
              }}
            >
              {approvedRegistrations.map((reg) => (
                <option key={reg.id} value={reg.activityId}>
                  {reg.activityTitle} — {attendanceStatusLabel(reg.attendanceStatus)}
                </option>
              ))}
            </select>

            {selectedRegistration && (
              <dl className="detail-meta">
                <dt>Trạng thái hiện tại</dt>
                <dd>
                  <span className={attendanceStatusClass(selectedRegistration.attendanceStatus)}>
                    {attendanceStatusLabel(selectedRegistration.attendanceStatus)}
                  </span>
                </dd>
                <dt>Thời điểm vào</dt>
                <dd>
                  {selectedRegistration.checkedInAt
                    ? formatDateTimeVi(selectedRegistration.checkedInAt)
                    : "Chưa ghi nhận"}
                </dd>
              </dl>
            )}
          </>
        ) : (
          <div className="empty-state">
            <h2>Chưa có hoạt động được duyệt để điểm danh</h2>
            <p>
              {isDemoMode
                ? "Bản xem trước không lưu đơn đăng ký đã duyệt. Chuyển sang DATA_MODE=api để điểm danh thật."
                : pendingCount > 0
                  ? `Bạn đang có ${pendingCount} đơn chờ Ban tổ chức duyệt. Chỉ sinh viên đã được duyệt mới có thể điểm danh.`
                  : "Hãy đăng ký tham gia một hoạt động và chờ Ban tổ chức duyệt trước khi điểm danh."}
            </p>
            <Link href="/sinh-vien/dang-ky" className="button button-secondary">
              Xem hoạt động của tôi
            </Link>
          </div>
        )}
      </section>

      <div className={styles.twoColGrid}>
        <section className="panel">
          <div className="section-heading">
            <h2>2. Quét mã QR bằng camera</h2>
            <span className="pill">
              {cameraStatus === "scanning"
                ? "Đang bật camera"
                : capabilities !== "ssr" && !hasBarcodeDetector
                  ? "Cần nhập thủ công"
                  : "Theo thao tác bấm"}
            </span>
          </div>

          <div className={styles.scannerBox}>
            <video
              ref={videoRef}
              playsInline
              muted
              className={cameraStatus === "scanning" ? styles.scannerVideo : styles.scannerVideoHidden}
            />
            {cameraStatus === "scanning" ? (
              <div className={styles.scannerGuide} aria-hidden="true" />
            ) : (
              <div className={styles.scannerPlaceholder}>
                <p>
                  Camera chỉ bật khi bạn bấm nút bên dưới và cấp quyền trình duyệt. Mã QR hợp lệ sẽ được gửi trực tiếp
                  qua máy chủ BFF.
                </p>
              </div>
            )}
          </div>

          <div className={styles.buttonRow}>
            {cameraStatus !== "scanning" ? (
              <button
                type="button"
                className="button button-primary"
                disabled={
                  isDemoMode ||
                  approvedRegistrations.length === 0 ||
                  cameraStatus === "starting" ||
                  isTransitionPending ||
                  cameraDisabledByCapability
                }
                onClick={() => void handleStartCamera()}
              >
                {cameraStatus === "starting" ? "Đang bật camera…" : "Bật camera quét QR"}
              </button>
            ) : (
              <button type="button" className="button button-secondary" onClick={stopCamera}>
                Tắt camera
              </button>
            )}
          </div>

          {capabilities !== "ssr" && !isSecureContextReady && (
            <p className="notice" role="status">
              Kết nối hiện tại không dùng HTTPS (hoặc localhost), trình duyệt sẽ chặn camera. Hãy dùng khung nhập mã QR
              thủ công bên cạnh.
            </p>
          )}

          {capabilities !== "ssr" && isSecureContextReady && (!hasMediaDevices || !hasBarcodeDetector) && (
            <p className="form-note" role="status">
              Trình duyệt này chưa hỗ trợ quét QR trực tiếp bằng BarcodeDetector. Bạn hãy dùng khung nhập mã QR thủ
              công bên cạnh.
            </p>
          )}

          {cameraMessage && (
            <p className={cameraStatus === "error" ? "notice" : "form-note"} role={cameraStatus === "error" ? "alert" : "status"}>
              {cameraMessage}
            </p>
          )}
        </section>

        <section className="panel">
          <div className="section-heading">
            <h2>3. Nhập mã QR thủ công</h2>
            <span className="pill">Dự phòng xác thực</span>
          </div>

          <form action={formAction} onSubmit={handleManualSubmit} className="login-fields">
            <input type="hidden" name="activityId" value={selectedActivityId} />

            <div>
              <label htmlFor="manual-qr-token">Mã QR điểm danh (hoặc chuỗi vqr1 từ Ban tổ chức)</label>
              <input
                key={actionState.checkIn?.checkedInAt ?? "ready"}
                id="manual-qr-token"
                name="qrToken"
                type="text"
                defaultValue=""
                onChange={() => {
                  if (clientError) setClientError("");
                }}
                placeholder="Dán mã QR từ Ban tổ chức…"
                autoComplete="off"
                spellCheck={false}
                minLength={16}
                maxLength={1024}
                required
                disabled={isDemoMode || approvedRegistrations.length === 0}
              />
            </div>

            <p className="form-note">
              Hỗ trợ dán mã token trực tiếp (kèm hoạt động đã chọn) hoặc chuỗi QR đầy đủ. Token chỉ được gửi lên máy
              chủ BFF và không lưu trên trình duyệt.
            </p>

            <SubmitButton disabled={isDemoMode || approvedRegistrations.length === 0 || isTransitionPending} />

            {activeError && (
              <p className="notice" role="alert">
                {activeError}
              </p>
            )}

            {actionState.success && actionState.checkIn && (
              <div className={styles.successBanner} role="status">
                <strong>{actionState.success}</strong>
                <span>
                  Trạng thái: {attendanceStatusLabel(actionState.checkIn.attendanceStatus)} · Lúc{" "}
                  {formatDateTimeVi(actionState.checkIn.checkedInAt)}
                  {actionState.checkIn.alreadyCheckedIn ? " (đã ghi nhận trước đó)" : ""}
                </span>
              </div>
            )}
          </form>
        </section>
      </div>
    </>
  );
}
