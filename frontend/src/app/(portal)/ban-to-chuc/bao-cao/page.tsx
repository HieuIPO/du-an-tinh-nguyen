import Link from "next/link";
import { ReportSummary } from "@/components/report-summary";
import {
  getOrganizerActivityReport,
  getOrganizerReportOverview,
} from "@/lib/server/report-service";

export default async function OrganizerReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string | string[] }>;
}) {
  const params = await searchParams;
  const selected =
    typeof params.activity === "string" && params.activity.trim()
      ? params.activity.trim()
      : "";

  const overview = await getOrganizerReportOverview();
  const detail = selected && !overview.error
    ? await getOrganizerActivityReport(selected)
    : { report: null, error: "" };

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">BAN TỔ CHỨC</p>
        <h1>Báo cáo &amp; xuất Excel</h1>
        <p>Theo dõi số liệu đăng ký, tham gia, số giờ chốt và tải danh sách .xlsx theo từng hoạt động.</p>
      </div>

      {overview.error || !overview.report ? (
        <section className="panel">
          <p role="alert" className="notice" style={{ marginBottom: "16px" }}>
            {overview.error || "Không thể tải báo cáo đơn vị."}
          </p>
          <div className="decision-actions">
            <Link className="button button-primary" href="/ban-to-chuc/bao-cao">
              Tải lại báo cáo
            </Link>
            <Link className="button button-secondary" href="/ban-to-chuc/hoat-dong">
              Quản lý hoạt động
            </Link>
          </div>
        </section>
      ) : (
        <ReportSummary
          report={overview.report}
          selectedReport={detail.report}
          selectedError={detail.error}
          isDemo={overview.isDemo}
        />
      )}
    </>
  );
}
