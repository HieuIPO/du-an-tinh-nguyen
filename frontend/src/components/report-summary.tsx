import Link from "next/link";
import { StatusBadge } from "@/components/activity";
import { ReportExportButton } from "@/components/report-export-button";
import {
  attendanceRateLabel,
  formatHours,
  type ActivityReport,
  type OrganizationReport,
} from "@/lib/report-contract";

interface ReportSummaryProps {
  report: OrganizationReport;
  selectedReport: ActivityReport | null;
  selectedError: string;
  isDemo: boolean;
}

export function ReportSummary({
  report,
  selectedReport,
  selectedError,
  isDemo,
}: ReportSummaryProps) {
  const stats = [
    { label: "Hoạt động", value: String(report.totalActivities), hint: report.organizationName },
    { label: "Tổng đăng ký", value: String(report.registrationCount), hint: "Không tính đơn đã hủy" },
    { label: "Đã duyệt", value: String(report.approvedCount), hint: "Sinh viên được tham gia" },
    {
      label: "Có mặt",
      value: String(report.presentCount),
      hint: `Tỉ lệ: ${attendanceRateLabel(report.presentCount, report.approvedCount)}`,
    },
    { label: "Vắng mặt", value: String(report.absentCount), hint: "Theo điểm danh & chốt giờ" },
    { label: "Tổng giờ đã chốt", value: `${formatHours(report.totalHours)} giờ`, hint: "Tính trên hoạt động đã chốt" },
  ];

  return (
    <>
      <section
        aria-label="Thống kê tổng hợp đơn vị"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "16px",
          marginBottom: "24px",
        }}
      >
        {stats.map((stat) => (
          <article className="panel" key={stat.label} style={{ marginBottom: 0 }}>
            <p className="eyebrow" style={{ marginBottom: "8px" }}>
              {stat.label.toLocaleUpperCase("vi-VN")}
            </p>
            <p style={{ fontSize: "24px", fontWeight: 700, marginBottom: "6px", lineHeight: 1.2 }}>
              {stat.value}
            </p>
            <small>{stat.hint}</small>
          </article>
        ))}
      </section>

      {selectedError && (
        <section className="panel" aria-live="polite">
          <p role="alert" className="notice" style={{ marginBottom: "12px" }}>
            {selectedError}
          </p>
          <Link className="text-link" href="/ban-to-chuc/bao-cao">
            ← Quay lại danh sách báo cáo đơn vị
          </Link>
        </section>
      )}

      {selectedReport && (
        <section className="panel" aria-labelledby="selected-report-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow" style={{ marginBottom: "6px" }}>
                CHI TIẾT BÁO CÁO HOẠT ĐỘNG
              </p>
              <h2 id="selected-report-title">{selectedReport.activityTitle}</h2>
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
              <StatusBadge status={selectedReport.status} />
              <span className="pill">
                {selectedReport.isFinalized ? "Đã chốt giờ" : "Chưa chốt giờ"}
              </span>
            </div>
          </div>

          <dl className="detail-meta">
            <dt>Đơn vị</dt>
            <dd>{selectedReport.organizationName}</dd>
            <dt>Tổng đăng ký</dt>
            <dd>{selectedReport.registrationCount} sinh viên</dd>
            <dt>Đã duyệt</dt>
            <dd>{selectedReport.approvedCount} sinh viên</dd>
            <dt>Có mặt</dt>
            <dd>
              {selectedReport.presentCount} sinh viên (
              {attendanceRateLabel(selectedReport.presentCount, selectedReport.approvedCount)})
            </dd>
            <dt>Vắng mặt</dt>
            <dd>{selectedReport.absentCount} sinh viên</dd>
            <dt>Tổng giờ ghi nhận</dt>
            <dd>
              {selectedReport.isFinalized
                ? `${formatHours(selectedReport.totalHours)} giờ`
                : "0 giờ (chưa chốt giờ)"}
            </dd>
          </dl>

          <div className="decision-actions">
            <ReportExportButton
              activityId={selectedReport.activityId}
              isDemo={isDemo}
              variant="primary"
              label="Xuất báo cáo Excel (.xlsx)"
            />
            <Link
              className="button button-secondary"
              href={`/ban-to-chuc/phan-hoi?activity=${encodeURIComponent(selectedReport.activityId)}`}
            >
              Xem phản hồi sinh viên
            </Link>
            <Link className="button button-text" href="/ban-to-chuc/bao-cao">
              Đóng chi tiết
            </Link>
          </div>
        </section>
      )}

      <section className="panel">
        <div className="section-heading">
          <h2>Báo cáo theo từng hoạt động</h2>
          <span className="pill">
            {isDemo ? "Dữ liệu mẫu" : `${report.totalActivities} hoạt động`}
          </span>
        </div>

        {report.activities.length === 0 ? (
          <div className="empty-state">
            <span className="empty-symbol" aria-hidden="true">
              ≡
            </span>
            <h3>Chưa có hoạt động để thống kê</h3>
            <p>
              Tạo và mở hoạt động của đơn vị để theo dõi đăng ký, điểm danh và xuất báo cáo Excel.
            </p>
            <Link className="button button-secondary" href="/ban-to-chuc/hoat-dong">
              Đến Quản lý hoạt động
            </Link>
          </div>
        ) : (
          <div className="table-scroll">
            <table>
              <caption className="sr-only">Bảng thống kê hoạt động của đơn vị</caption>
              <thead>
                <tr>
                  <th>Hoạt động</th>
                  <th>Trạng thái</th>
                  <th>Đăng ký / Duyệt</th>
                  <th>Có mặt / Vắng</th>
                  <th>Tổng giờ</th>
                  <th>Xuất Excel &amp; Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {report.activities.map((item) => (
                  <tr key={item.activityId}>
                    <td>
                      <Link
                        className="text-link"
                        href={`/ban-to-chuc/bao-cao?activity=${encodeURIComponent(item.activityId)}`}
                      >
                        {item.activityTitle}
                      </Link>
                      <small>{item.isFinalized ? "Đã chốt giờ" : "Chưa chốt giờ"}</small>
                    </td>
                    <td>
                      <StatusBadge status={item.status} />
                    </td>
                    <td>
                      {item.registrationCount} / {item.approvedCount}
                    </td>
                    <td>
                      {item.presentCount} / {item.absentCount}
                    </td>
                    <td>{item.isFinalized ? `${formatHours(item.totalHours)} giờ` : "Chưa chốt"}</td>
                    <td>
                      <div style={{ display: "grid", gap: "8px", justifyItems: "start" }}>
                        <ReportExportButton
                          activityId={item.activityId}
                          isDemo={isDemo}
                          variant="secondary"
                          label="Xuất Excel"
                        />
                        <Link
                          className="text-link"
                          href={`/ban-to-chuc/phan-hoi?activity=${encodeURIComponent(item.activityId)}`}
                        >
                          Phản hồi
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {isDemo && (
          <p className="form-note panel-note">
            Bản xem trước mẫu hiển thị số liệu minh họa và không hỗ trợ tải tệp Excel thật. Chuyển
            sang DATA_MODE=api khi backend hoạt động để xuất báo cáo .xlsx.
          </p>
        )}
      </section>
    </>
  );
}
