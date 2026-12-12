import Image from "next/image";
import Link from "next/link";
import type { Activity } from "@/types/domain";

type ActivityEditorProps = { activity?: Activity };

const previewImage: Record<string, string> = {
  "chu-nhat-xanh": "/volunteer/chu-nhat-xanh.jpg",
  "hien-mau": "/volunteer/hien-mau.jpg",
  "tiep-suc": "/volunteer/tiep-suc-mua-thi.jpg",
};

// datetime-local expects wall-clock time rather than an ISO timestamp with an offset.
const localDateTime = (value?: string) => value?.slice(0, 16) ?? "";

export function ActivityEditor({ activity }: ActivityEditorProps) {
  const editing = Boolean(activity);
  return <>
    <header className="page-heading editor-heading">
      <Link className="text-link editor-back" href="/ban-to-chuc/hoat-dong">← Quay lại danh sách</Link>
      <p className="eyebrow">KHÔNG GIAN BAN TỔ CHỨC / BẢN XEM TRƯỚC</p>
      <h1>{editing ? "Chỉnh sửa hoạt động" : "Tạo hoạt động mới"}</h1>
      <p>{editing ? `Xem và điều chỉnh thông tin mẫu của “${activity?.title}”.` : "Phác thảo thông tin cho một hoạt động tình nguyện mới."}</p>
    </header>
    <div className="editor-grid">
      <section className="panel editor-form" aria-labelledby="editor-form-title">
        <div className="editor-section-heading"><span className="editor-step">01 / THÔNG TIN</span><h2 id="editor-form-title">Thông tin hoạt động</h2><p>Những trường dưới đây chỉ dùng để xem trước giao diện.</p></div>
        <div className="editor-fields">
          <div><label htmlFor="editor-title">Tên hoạt động</label><input id="editor-title" type="text" defaultValue={activity?.title} placeholder="Ví dụ: Chủ nhật xanh tại khuôn viên trường" /></div>
          <div className="field-grid">
            <div><label htmlFor="editor-category">Lĩnh vực</label><select id="editor-category" defaultValue={activity?.category ?? ""}><option value="" disabled>Chọn lĩnh vực</option>{["Môi trường", "Cộng đồng", "Giáo dục", "Sức khỏe", "Khác"].map(category => <option key={category} value={category}>{category}</option>)}</select></div>
            <div><label htmlFor="editor-capacity">Số lượng tình nguyện viên</label><input id="editor-capacity" type="number" min="1" defaultValue={activity?.capacity} placeholder="Ví dụ: 50" /></div>
          </div>
          <div><label htmlFor="editor-description">Mô tả hoạt động</label><textarea id="editor-description" rows={5} defaultValue={activity?.description} placeholder="Nêu công việc, đối tượng tham gia và những điều cần chuẩn bị." /></div>
          <div><label htmlFor="editor-location">Địa điểm tập trung</label><input id="editor-location" type="text" defaultValue={activity?.location} placeholder="Ví dụ: Cổng chính của trường" /></div>
          <div className="field-grid">
            <div><label htmlFor="editor-start">Bắt đầu</label><input id="editor-start" type="datetime-local" defaultValue={localDateTime(activity?.startsAt)} /></div>
            <div><label htmlFor="editor-end">Kết thúc</label><input id="editor-end" type="datetime-local" defaultValue={localDateTime(activity?.endsAt)} /></div>
          </div>
          <div className="field-grid">
            <div><label htmlFor="editor-deadline">Hạn đăng ký</label><input id="editor-deadline" type="datetime-local" defaultValue={localDateTime(activity?.registrationDeadline)} /></div>
            <div><label htmlFor="editor-hours">Giờ tình nguyện dự kiến</label><input id="editor-hours" type="number" min="0" step="0.5" defaultValue={activity?.expectedHours} placeholder="Ví dụ: 4" /></div>
          </div>
          {editing && <div><label htmlFor="editor-status">Trạng thái hiện tại</label><select id="editor-status" defaultValue={activity?.status}><option value="open">Đang nhận đăng ký</option><option value="closed">Đã đóng đăng ký</option><option value="completed">Đã kết thúc</option></select></div>}
        </div>
        <div className="editor-actions"><button className="button button-primary" type="button" disabled title="Chưa kết nối chức năng lưu hoạt động">{editing ? "Lưu thay đổi" : "Tạo hoạt động"}</button><Link className="button button-secondary" href="/ban-to-chuc/hoat-dong">Hủy và quay lại</Link></div>
        <p className="form-note" role="status">Bản xem trước chưa kết nối API. Mọi thay đổi trên trang này không được lưu; nút lưu hiện chưa khả dụng. Không nhập thông tin nhạy cảm.</p>
      </section>
      <aside className="panel detail-aside editor-aside" aria-labelledby="editor-preview-title">
        <div className="editor-preview-image"><Image src={activity ? previewImage[activity.id] ?? "/volunteer/banner.jpg" : "/volunteer/banner.jpg"} alt="" width={960} height={600} sizes="(max-width: 960px) 100vw, 360px" /></div>
        <p className="eyebrow">XEM TRƯỚC HOẠT ĐỘNG</p><h2 id="editor-preview-title">{activity?.title ?? "Một hoạt động ý nghĩa bắt đầu từ đây."}</h2>
        <p>{activity?.description ?? "Điền thông tin bên trái để hình dung cấu trúc bài đăng. Đây là bản mẫu giao diện, chưa có chức năng xuất bản."}</p>
        <p className="editor-aside-note">Ảnh minh họa có sẵn • Không hỗ trợ tải ảnh lên</p>
      </aside>
    </div>
  </>;
}
