import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock3, MapPin, UsersRound, CheckSquare, Info, Gift, ClipboardList } from "lucide-react";
import { loadStudentActivityDetail } from "@/lib/server/activities";
import { BackendError } from "@/lib/server/api-client";
import { isDemoMode } from "@/lib/server/session";
import { evaluateActivityRegistrationState } from "@/lib/workflow-path";
import { ActivityImage, Category, Capacity } from "@/components/ui";
import { ActivityRegisterButton } from "@/components/registration-controls";
import { DEFAULT_ACTIVITY_SECTIONS, parseActivityDescription } from "@/lib/activity-description";
import { dateLabel, timeLabel } from "@/lib/ui-format";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const demo = isDemoMode();
  if (!demo && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  let detail;
  try {
    detail = await loadStudentActivityDetail(id);
  } catch (error) {
    if (error instanceof BackendError && error.status === 404) notFound();
    if (error instanceof BackendError && error.status === 403) {
      return (
        <div className="detail-page">
          <Link className="back-link" href="/sinh-vien/dang-ky">
            <ArrowLeft size={17} />
            Quay lại hoạt động của tôi
          </Link>
          <section className="detail-note" role="status">
            <h2>
              <Info size={22} />
              Hoạt động hiện không khả dụng
            </h2>
            <p>
              Hoạt động này chưa được công bố hoặc bạn không có quyền xem chi tiết tại thời điểm hiện tại.
            </p>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginTop: "16px" }}>
              <Link className="button button-primary" href="/sinh-vien/dang-ky">
                Quay lại hoạt động của tôi
              </Link>
              <Link className="button button-secondary" href="/sinh-vien/hoat-dong">
                Khám phá hoạt động khác
              </Link>
            </div>
          </section>
        </div>
      );
    }
    throw error;
  }
  const a = detail.activity;
  if (!a) notFound();

  const registrationUi = evaluateActivityRegistrationState({
    activity: a,
    registration: detail.registration,
    isDemo: demo,
    nowMs: detail.serverNowMs,
  });

  const parsedDescription = parseActivityDescription(a.description);
  const taskItems = parsedDescription.hasStructuredSections
    ? parsedDescription.tasks
    : DEFAULT_ACTIVITY_SECTIONS.tasks;
  const benefitItems = parsedDescription.hasStructuredSections
    ? parsedDescription.benefits
    : DEFAULT_ACTIVITY_SECTIONS.benefits;
  const noteItems = parsedDescription.hasStructuredSections
    ? parsedDescription.notes
    : DEFAULT_ACTIVITY_SECTIONS.notes;

  const cancelReason = a.cancelReason?.trim() || "";
  const cancelledRegistrationReason =
    detail.registration?.status === "cancelled"
      ? detail.registration.decisionReason?.trim() || ""
      : "";

  return <div className="detail-page"><Link className="back-link" href="/sinh-vien/hoat-dong"><ArrowLeft size={17} />Quay lại danh sách hoạt động</Link>
    <div className="detail-grid"><article className="detail-primary"><div className="detail-title"><Category name={a.category} /><h1>{a.title}</h1><p><UsersRound size={18} />{a.organizationName}</p></div>
      {a.status === "cancelled" && (
        <section className="detail-note" role="status">
          <h2><Info size={22} />Hoạt động đã bị hủy</h2>
          <p>Hoạt động này đã bị Ban tổ chức hủy.</p>
          {cancelReason && <p>Lý do hủy: {cancelReason}</p>}
        </section>
      )}
      <ActivityImage activity={a} className="detail-cover" priority />
      <section className="detail-section"><h2><ClipboardList size={22} />Giới thiệu</h2><p>{parsedDescription.summary || a.description}</p></section>
      {taskItems.length > 0 && (
        <section className="detail-section"><h2><CheckSquare size={22} />Nội dung công việc</h2><ul>{taskItems.map((item, idx) => <li key={idx}>{item}</li>)}</ul></section>
      )}
      {benefitItems.length > 0 && (
        <section className="detail-section"><h2><Gift size={22} />Quyền lợi khi tham gia</h2><ul>{benefitItems.map((item, idx) => <li key={idx}>{item}</li>)}</ul></section>
      )}
      {noteItems.length > 0 && (
        <section className="detail-note"><h2><Info size={22} />Lưu ý</h2><ul>{noteItems.map((item, idx) => <li key={idx}>{item}</li>)}</ul></section>
      )}
    </article><aside className="detail-aside"><div className="detail-aside-heading"><CalendarDays size={23} /><h2>Đăng ký tham gia</h2></div><dl className="detail-facts"><div><dt><CalendarDays size={20} />Thời gian bắt đầu</dt><dd>{dateLabel(a.startsAt)} · {timeLabel(a.startsAt)}</dd></div><div><dt><CalendarDays size={20} />Thời gian kết thúc</dt><dd>{dateLabel(a.endsAt)} · {timeLabel(a.endsAt)}</dd></div><div><dt><MapPin size={20} />Địa điểm</dt><dd>{a.location}</dd></div><div><dt><CalendarDays size={20} />Hạn đăng ký</dt><dd>{dateLabel(a.registrationDeadline)} · {timeLabel(a.registrationDeadline)}</dd></div><div><dt><Clock3 size={20} />Số giờ dự kiến</dt><dd>{a.expectedHours} giờ</dd></div><div><dt><UsersRound size={20} />Sinh viên đã duyệt</dt><dd>{a.approvedCount} / {a.capacity} sinh viên</dd></div></dl><Capacity activity={a} />
      {registrationUi.kind === "can_register" ? (
        <ActivityRegisterButton activityId={a.id} submitLabel={registrationUi.submitLabel} />
      ) : registrationUi.kind === "registered" ? (
        <div className="form-stack">
          <p role="status">Trạng thái đăng ký của bạn: <strong>{registrationUi.statusLabel}</strong></p>
          <p className="form-note">{registrationUi.message}</p>
          {registrationUi.decisionReason && <p className="form-note">Ghi chú từ Ban tổ chức: {registrationUi.decisionReason}</p>}
          <Link className="button button-secondary full-width" href="/sinh-vien/dang-ky">Xem đơn đăng ký của tôi</Link>
        </div>
      ) : (
        <div className="form-stack">
          {detail.registration?.status === "cancelled" && (
            <>
              <p role="status">Trạng thái đăng ký của bạn: <strong>Đã hủy</strong></p>
              {cancelledRegistrationReason && (
                <p className="form-note">Lý do / ghi chú: {cancelledRegistrationReason}</p>
              )}
            </>
          )}
          <button className="button button-primary full-width" disabled>Đăng ký tham gia</button>
          <p className="demo-note"><Info size={17} />{registrationUi.message}</p>
          {detail.registration?.status === "cancelled" && (
            <Link className="button button-secondary full-width" href="/sinh-vien/dang-ky">Xem đơn đăng ký của tôi</Link>
          )}
        </div>
      )}
    </aside></div>
  </div>;
}
