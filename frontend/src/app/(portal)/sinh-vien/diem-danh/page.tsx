import Link from "next/link";
import { AttendanceStudentCheckIn } from "@/components/attendance-student-checkin";
import { myRegistrationsPath } from "@/lib/attendance-contract";
import { isValidGuid } from "@/lib/attendance-rules";
import { BackendError, fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, isDemoMode, requireRole } from "@/lib/server/session";
import type { Registration } from "@/types/domain";

export default async function StudentCheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ activity?: string }>;
}) {
  await requireRole("student");
  const demo = isDemoMode();
  const params = await searchParams;
  const requestedActivity = typeof params.activity === "string" && isValidGuid(params.activity) ? params.activity : "";

  let registrations: Registration[] = [];
  let loadError = "";

  if (!demo) {
    try {
      registrations = await fetchBackendJson<Registration[]>(
        myRegistrationsPath(),
        (await getAccessToken()) ?? "",
      );
    } catch (error) {
      loadError =
        error instanceof BackendError && [401, 403].includes(error.status)
          ? error.message
          : "Không thể tải danh sách hoạt động đã duyệt lúc này.";
    }
  }

  const approvedRegistrations = registrations.filter((reg) => reg.status === "approved");
  const pendingCount = registrations.filter((reg) => reg.status === "pending").length;

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">ĐIỂM DANH SINH VIÊN</p>
        <h1>Điểm danh QR tại hoạt động</h1>
        <p>
          Quét mã QR hoặc nhập mã phiên do Ban tổ chức cung cấp sau khi đơn đăng ký của bạn đã được duyệt.
        </p>
      </div>

      {loadError ? (
        <section className="panel">
          <p className="notice" role="alert">
            {loadError}
          </p>
          <Link href="/sinh-vien/dang-ky" className="button button-secondary">
            Quay lại hoạt động của tôi
          </Link>
        </section>
      ) : (
        <AttendanceStudentCheckIn
          approvedRegistrations={approvedRegistrations}
          pendingCount={pendingCount}
          initialActivityId={requestedActivity}
          isDemoMode={demo}
        />
      )}
    </>
  );
}
