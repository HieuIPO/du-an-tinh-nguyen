import Link from "next/link";
import { fetchBackendJson } from "@/lib/server/api-client";
import { getAccessToken, requireRole } from "@/lib/server/session";
import { studentManagementLoadError } from "@/lib/student-management-error";
import {
  OrganizerStudents,
  type StudentAccountItem,
  type StudentSummaryStats,
} from "@/components/organizer-students";
import type { PagedResult } from "@/types/domain";

interface StudentManagementListResponse {
  students: PagedResult<StudentAccountItem>;
  summary: StudentSummaryStats;
}

type Query = Record<string, string | string[] | undefined>;

function firstString(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function OrganizerStudentsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  await requireRole("organizer");
  const params = await searchParams;
  const search = firstString(params.q);
  const status = firstString(params.status) || "all";
  const page = Math.max(1, Number.parseInt(firstString(params.page) || "1", 10) || 1);

  const token = (await getAccessToken()) ?? "";
  const qs = new URLSearchParams();
  if (search.trim()) qs.set("q", search.trim());
  if (status && status !== "all") qs.set("status", status);
  qs.set("page", String(page));
  qs.set("pageSize", "20");

  let data: StudentManagementListResponse;
  try {
    data = await fetchBackendJson<StudentManagementListResponse>(`/api/v1/students?${qs.toString()}`, token);
  } catch (error) {
    const retryQuery = qs.toString();
    const retryHref = retryQuery ? `/ban-to-chuc/sinh-vien?${retryQuery}` : "/ban-to-chuc/sinh-vien";
    return (
      <>
        <div className="section-head">
          <div>
            <h1>Quản lý tài khoản sinh viên</h1>
            <p className="muted">Danh sách tài khoản và trạng thái mật khẩu sinh viên.</p>
          </div>
        </div>
        <section className="panel" role="alert" aria-live="assertive">
          <h2>Không tải được danh sách sinh viên</h2>
          <p>{studentManagementLoadError(error)}</p>
          <Link className="button button-secondary" href={retryHref} prefetch={false}>Thử lại</Link>
        </section>
      </>
    );
  }

  return (
    <>
      <OrganizerStudents
        students={data.students}
        summary={data.summary}
        initialSearch={search}
        initialStatus={status}
        isDemo={false}
      />
    </>
  );
}
