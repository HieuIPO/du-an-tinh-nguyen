import Link from "next/link";
import styles from "@/components/attendance.module.css";
import { myHistoryPath } from "@/lib/attendance-contract";
import { eligibleForCertificate } from "@/lib/certificate-contract";
import { CertificateButton } from "./certificate-button";
import {
  attendanceStatusClass,
  attendanceStatusLabel,
  formatDateTimeVi,
  formatHoursVi,
} from "@/lib/attendance-rules";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import type { HistorySummary } from "@/types/domain";

const emptyHistory: HistorySummary = {
  totalConfirmedHours: 0,
  completedActivitiesCount: 0,
  items: [],
};

export default async function StudentHistoryPage() {
  await requireRole("student");
  const demo = isDemoMode();

  let summary: HistorySummary = emptyHistory;
  let loadError = "";

  if (!demo) {
    try {
      summary = await fetchBackendJson<HistorySummary>(
        myHistoryPath(),
        (await getAccessToken()) ?? "",
      );
    } catch (error) {
      loadError =
        error instanceof BackendError && [401, 403].includes(error.status)
          ? error.message
          : "Không thể tải lịch sử tham gia và số giờ tình nguyện lúc này.";
    }
  }

  const presentCount = summary.items.filter((item) => item.attendanceStatus === "present").length;
  const absentCount = summary.items.filter((item) => item.attendanceStatus === "absent").length;

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">LỊCH SỬ TÌNH NGUYỆN</p>
        <h1>Lịch sử tham gia &amp; số giờ xác nhận</h1>
        <p>
          Tổng hợp các hoạt động đã được Ban tổ chức chốt kết quả và ghi nhận số giờ tình nguyện của bạn.
        </p>
      </div>

      {loadError && (
        <section className="panel">
          <p className="notice" role="alert">
            {loadError}
          </p>
        </section>
      )}

      <div className={styles.statsGrid}>
        <article className={styles.statCard}>
          <p className={styles.statLabel}>Tổng giờ đã xác nhận</p>
          <p className={styles.statValue}>{formatHoursVi(summary.totalConfirmedHours)} giờ</p>
          <p className={styles.statHint}>Chỉ tính hoạt động đã chốt kết quả</p>
        </article>
        <article className={styles.statCard}>
          <p className={styles.statLabel}>Hoạt động đã hoàn thành</p>
          <p className={styles.statValue}>{summary.completedActivitiesCount}</p>
          <p className={styles.statHint}>
            {presentCount} có mặt · {absentCount} vắng mặt
          </p>
        </article>
      </div>

      <section className="panel">
        <div className="section-heading">
          <h2>Chi tiết hoạt động đã chốt</h2>
          <span className="pill">{demo ? "Bản xem trước" : `${summary.items.length} hoạt động`}</span>
        </div>
        <p><small>Giấy xác nhận thử nghiệm hệ thống; không phải văn bản chính thức của nhà trường.</small></p>

        {summary.items.length > 0 ? (
          <div className="table-scroll">
            <table>
              <caption className="sr-only">Lịch sử tham gia và số giờ tình nguyện đã xác nhận</caption>
              <thead>
                <tr>
                  <th>Hoạt động</th>
                  <th>Ngày tham gia</th>
                  <th>Kết quả</th>
                  <th>Số giờ</th>
                  <th>Giấy xác nhận</th>
                </tr>
              </thead>
              <tbody>
                {summary.items.map((item) => (
                  <tr key={item.registrationId}>
                    <td>
                      <Link className="text-link" href={`/sinh-vien/hoat-dong/${item.activityId}`}>
                        {item.activityTitle}
                      </Link>
                      <small>{item.category}</small>
                    </td>
                    <td>
                      {formatDateTimeVi(item.startsAt)}
                      <small>Đến {formatDateTimeVi(item.endsAt)}</small>
                    </td>
                    <td>
                      <span className={attendanceStatusClass(item.attendanceStatus)}>
                        {attendanceStatusLabel(item.attendanceStatus)}
                      </span>
                    </td>
                    <td>
                      <strong>{formatHoursVi(item.recordedHours)} giờ</strong>
                    </td>
                    <td>
                      {eligibleForCertificate(demo, item.attendanceStatus, item.recordedHours)
                        ? <CertificateButton registrationId={item.registrationId} />
                        : <span className="muted">Chưa đủ điều kiện</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <span className="empty-symbol" aria-hidden="true">
              ◔
            </span>
            <h2>Chưa có hoạt động nào được chốt giờ</h2>
            <p>
              {demo
                ? "Bản xem trước không lưu lịch sử xác nhận giờ. Chuyển sang DATA_MODE=api khi chạy backend để xem dữ liệu thật."
                : "Hoạt động sẽ xuất hiện tại đây sau khi bạn được duyệt tham gia và Ban tổ chức chốt kết quả."}
            </p>
            <div className={styles.buttonRow} style={{ justifyContent: "center" }}>
              <Link href="/sinh-vien/dang-ky" className="button button-secondary">
                Hoạt động của tôi
              </Link>
              <Link href="/sinh-vien/diem-danh" className="button button-primary">
                Điểm danh QR
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
