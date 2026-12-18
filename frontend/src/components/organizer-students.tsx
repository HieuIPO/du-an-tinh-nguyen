"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, Download, Eye, FileWarning, GraduationCap, KeyRound, Mail, RefreshCw, Search, Upload, UsersRound, X } from "lucide-react";
import { resetStudentPasswordAction, sendInitialPasswordsAction, type SendInitialPasswordsResult } from "@/app/(portal)/ban-to-chuc/sinh-vien/actions";
import type { PagedResult } from "@/types/domain";
import styles from "./organizer-students.module.css";

export interface StudentAccountItem {
  id: string;
  studentCode: string;
  fullName: string;
  email: string;
  className: string | null;
  faculty: string | null;
  phoneNumber: string | null;
  mustChangePassword: boolean;
  initialPasswordSentAt: string | null;
  lastPasswordEmailError: string | null;
  passwordStatus: "unsent" | "sent" | "failed" | "changed";
  createdAt: string;
}
export interface StudentSummaryStats {
  totalStudents: number;
  unsentCount: number;
  sentPendingChangeCount: number;
  failedCount: number;
  activeChangedCount: number;
}
interface ImportRowError { rowNumber: number; studentCode: string; email: string; reason: string }
interface ImportStudentsResult { totalRows: number; createdCount: number; failedCount: number; errors: ImportRowError[] }
interface Props {
  students: PagedResult<StudentAccountItem>;
  summary: StudentSummaryStats;
  initialSearch: string;
  initialStatus: string;
  isDemo: boolean;
}

function statusBadge(status: StudentAccountItem["passwordStatus"]) {
  const labels = { unsent: "Chưa gửi mật khẩu", sent: "Đã gửi · Chờ đổi", failed: "Gửi email lỗi", changed: "Đã đổi mật khẩu" };
  return <span className={`${styles.status} ${styles[status]}`}>{labels[status]}</span>;
}
function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
function initials(name: string) {
  return name.trim().split(/\s+/).slice(-2).map(part => part[0] || "").join("").toUpperCase();
}

export function OrganizerStudents({ students, summary, initialSearch, initialStatus, isDemo }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState(initialStatus);
  const [showImport, setShowImport] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState<ImportStudentsResult | null>(null);
  const [bulkResult, setBulkResult] = useState<SendInitialPasswordsResult | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [resettingId, setResettingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(true);
  const selectedStudent = detailOpen ? (students.items.find(sv => sv.id === selectedId) ?? (selectedId === null ? students.items[0] : undefined)) : undefined;

  function applyFilters(nextSearch: string, nextStatus: string, nextPage = 1) {
    const params = new URLSearchParams();
    if (nextSearch.trim()) params.set("q", nextSearch.trim());
    if (nextStatus && nextStatus !== "all") params.set("status", nextStatus);
    if (nextPage > 1) params.set("page", String(nextPage));
    router.push(params.size ? `/ban-to-chuc/sinh-vien?${params}` : "/ban-to-chuc/sinh-vien");
  }
  async function handleImportSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isDemo) { setImportError("Bản mẫu không hỗ trợ nhập file."); return; }
    if (!selectedFile) { setImportError("Vui lòng chọn file .xlsx hoặc .csv để tải lên."); return; }
    setImporting(true);
    setImportError("");
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const response = await fetch("/ban-to-chuc/sinh-vien/import", { method: "POST", body: formData });
      const payload = (await response.json()) as ImportStudentsResult & { error?: string };
      if (!response.ok) { setImportError(payload.error || "Không thể nhập danh sách sinh viên."); return; }
      setImportResult(payload);
      setSelectedFile(null);
      router.refresh();
    } catch { setImportError("Lỗi kết nối khi tải file lên máy chủ."); }
    finally { setImporting(false); }
  }
  function handleBulkSend(mode: "unsent" | "failed") {
    const count = mode === "unsent" ? summary.unsentCount : summary.failedCount;
    if (!count || !window.confirm(mode === "unsent" ? `Gửi email mật khẩu tạm lần đầu cho ${count} sinh viên chưa gửi?` : `Gửi lại email mật khẩu tạm cho ${count} sinh viên bị lỗi trước đó?`)) return;
    setActionError(""); setActionMessage(""); setBulkResult(null);
    startTransition(async () => {
      const res = await sendInitialPasswordsAction(mode);
      if (!res.ok) { setActionError(res.error); return; }
      setBulkResult(res.data);
      router.refresh();
    });
  }
  function handleResetOne(student: StudentAccountItem) {
    if (!window.confirm(`Cấp lại mật khẩu tạm mới và gửi tới ${student.email} (${student.studentCode})?`)) return;
    setActionError(""); setActionMessage(""); setResettingId(student.id);
    startTransition(async () => {
      const res = await resetStudentPasswordAction(student.id);
      setResettingId(null);
      if (!res.ok) { setActionError(res.error); return; }
      if (res.data.emailSent) setActionMessage(`Đã cấp lại mật khẩu mới và gửi email tới ${res.data.email} (${res.data.studentCode}).`);
      else setActionError(`Đã đặt mật khẩu mới cho ${res.data.studentCode}, nhưng gửi email thất bại: ${res.data.errorMessage || "Lỗi SMTP"}.`);
      router.refresh();
    });
  }
  const totalPages = Math.max(1, Math.ceil(students.totalCount / Math.max(1, students.pageSize)));

  return <div className={styles.page}>
    <div className={styles.heading}>
      <div><h1>Quản lý sinh viên <span className={styles.spark} aria-hidden="true">✳</span></h1><p>Quản lý danh sách tài khoản sinh viên tham gia hoạt động tình nguyện.</p></div>
      <div className={styles.headingActions}>
        <a className={styles.outlineButton} href="/ban-to-chuc/sinh-vien/template"><Download size={16} aria-hidden="true" /> Tải file mẫu</a>
        <button type="button" className={styles.primaryButton} aria-expanded={showImport} aria-controls="student-import" onClick={() => setShowImport(value => !value)}><Upload size={16} aria-hidden="true" /> Nhập danh sách</button>
      </div>
    </div>

    {(showImport || importError || importResult) && <section id="student-import" className={styles.importPanel} aria-label="Nhập danh sách sinh viên">
      <div className={styles.panelTitle}><div><h2>Nhập sinh viên từ Excel / CSV</h2><p>File gồm các cột: MaSinhVien, HoTen, Email, Lop, Khoa, SoDienThoai. Tối đa 5 MB.</p></div><button className={styles.iconButton} type="button" aria-label="Đóng nhập danh sách" onClick={() => { setShowImport(false); setImportError(""); setImportResult(null); }}><X size={18} /></button></div>
      <form className={styles.importForm} onSubmit={handleImportSubmit}>
        <input aria-label="Chọn file danh sách sinh viên" type="file" accept=".xlsx,.csv" onChange={event => setSelectedFile(event.target.files?.[0] ?? null)} />
        <button type="submit" className={styles.primaryButton} disabled={importing || isDemo}><Upload size={15} aria-hidden="true" /> {importing ? "Đang nhập…" : "Xác nhận nhập"}</button>
      </form>
      {importError && <p className={styles.error} role="alert">{importError}</p>}
      {importResult && <div className={styles.result} role="status"><strong>Đã xử lý {importResult.totalRows} dòng:</strong> tạo mới {importResult.createdCount}, lỗi {importResult.failedCount}.
        {importResult.errors.length > 0 && <div className={styles.errorList}><table><thead><tr><th>Dòng</th><th>Mã SV</th><th>Email</th><th>Lý do</th></tr></thead><tbody>{importResult.errors.map((row, index) => <tr key={`${row.rowNumber}-${index}`}><td>{row.rowNumber}</td><td>{row.studentCode || "—"}</td><td>{row.email || "—"}</td><td>{row.reason}</td></tr>)}</tbody></table></div>}
      </div>}
    </section>}

    <form className={styles.filters} onSubmit={event => { event.preventDefault(); applyFilters(search, status); }}>
      <label className={styles.search}><Search size={17} aria-hidden="true" /><span className={styles.srOnly}>Tìm sinh viên</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tìm theo họ tên, mã sinh viên, email…" /></label>
      <label className={styles.selectWrap}><span className={styles.srOnly}>Trạng thái tài khoản</span><select value={status} onChange={event => { setStatus(event.target.value); applyFilters(search, event.target.value); }}><option value="all">Trạng thái tài khoản</option><option value="unsent">Chưa gửi mật khẩu</option><option value="sent">Đã gửi · Chờ đổi</option><option value="failed">Gửi email lỗi</option><option value="changed">Đã đổi mật khẩu</option></select></label>
      <button type="submit" className={styles.outlineButton}>Tìm kiếm</button>
      <button type="button" className={styles.resetButton} onClick={() => { setSearch(""); setStatus("all"); applyFilters("", "all"); router.refresh(); }}><RefreshCw size={16} aria-hidden="true" /> Làm mới</button>
    </form>

    <div className={styles.stats} aria-label="Thống kê tài khoản sinh viên">
      <div className={styles.stat}><span className={`${styles.statIcon} ${styles.green}`}><UsersRound size={22} /></span><span>Tổng sinh viên<strong>{summary.totalStudents.toLocaleString("vi-VN")}</strong></span></div>
      <div className={styles.stat}><span className={`${styles.statIcon} ${styles.mint}`}><CheckCircle2 size={22} /></span><span>Đã đổi mật khẩu<strong>{summary.activeChangedCount.toLocaleString("vi-VN")}</strong></span></div>
      <div className={styles.stat}><span className={`${styles.statIcon} ${styles.amber}`}><GraduationCap size={22} /></span><span>Chưa gửi mật khẩu<strong>{summary.unsentCount.toLocaleString("vi-VN")}</strong></span></div>
      <div className={styles.stat}><span className={`${styles.statIcon} ${styles.red}`}><FileWarning size={22} /></span><span>Gửi email lỗi<strong>{summary.failedCount.toLocaleString("vi-VN")}</strong></span></div>
    </div>

    <div className={`${styles.content} ${!selectedStudent ? styles.noDetail : ""}`}>
      <section className={styles.list} aria-label="Danh sách sinh viên"><div className={styles.tableScroll}><table className={styles.table}>
        <thead><tr><th>Họ tên</th><th>Mã sinh viên</th><th>Lớp / Khoa</th><th>Email</th><th>Trạng thái tài khoản</th><th>Thao tác</th></tr></thead>
        <tbody>{students.items.length === 0 ? <tr><td colSpan={6} className={styles.empty}>Chưa có sinh viên phù hợp điều kiện tìm kiếm.</td></tr> : students.items.map(sv => <tr key={sv.id} className={selectedStudent?.id === sv.id ? styles.selectedRow : ""}>
          <td><div className={styles.person}><span className={styles.miniAvatar} aria-hidden="true">{initials(sv.fullName)}</span><strong>{sv.fullName}</strong></div></td>
          <td className={styles.code}>{sv.studentCode}</td><td><strong>{sv.className || "—"}</strong><small>{sv.faculty || "—"}</small></td><td className={styles.email}>{sv.email}</td><td>{statusBadge(sv.passwordStatus)}</td>
          <td><div className={styles.rowActions}><button type="button" className={styles.iconButton} aria-label={`Xem chi tiết ${sv.fullName}`} onClick={() => { setSelectedId(sv.id); setDetailOpen(true); }}><Eye size={17} /></button><button type="button" className={styles.iconButton} aria-label={`Cấp lại mật khẩu cho ${sv.fullName}`} disabled={isPending || isDemo} onClick={() => handleResetOne(sv)}><KeyRound size={17} /></button></div></td>
        </tr>)}</tbody>
      </table></div></section>
      {selectedStudent && <aside className={styles.detail} aria-label={`Chi tiết sinh viên ${selectedStudent.fullName}`}><div className={styles.detailHead}><h2>Chi tiết sinh viên</h2><button type="button" className={styles.iconButton} aria-label="Đóng chi tiết" onClick={() => setDetailOpen(false)}><X size={18} /></button></div>
        <div className={styles.profile}><span className={styles.largeAvatar} aria-hidden="true">{initials(selectedStudent.fullName)}</span><h3>{selectedStudent.fullName}</h3>{statusBadge(selectedStudent.passwordStatus)}</div>
        <dl className={styles.details}><div><dt>Mã sinh viên</dt><dd>{selectedStudent.studentCode}</dd></div><div><dt>Lớp</dt><dd>{selectedStudent.className || "—"}</dd></div><div><dt>Khoa</dt><dd>{selectedStudent.faculty || "—"}</dd></div><div><dt>Email</dt><dd className={styles.break}>{selectedStudent.email}</dd></div><div><dt>Số điện thoại</dt><dd>{selectedStudent.phoneNumber || "—"}</dd></div><div><dt>Email mật khẩu gần nhất</dt><dd>{formatDateTime(selectedStudent.initialPasswordSentAt)}</dd></div><div><dt>Ngày tạo tài khoản</dt><dd>{formatDateTime(selectedStudent.createdAt)}</dd></div></dl>
        {selectedStudent.lastPasswordEmailError && <p className={styles.error} role="alert"><CircleAlert size={15} aria-hidden="true" /> {selectedStudent.lastPasswordEmailError}</p>}
        <button type="button" className={styles.primaryButton} disabled={isPending || isDemo} onClick={() => handleResetOne(selectedStudent)}><KeyRound size={16} aria-hidden="true" />{resettingId === selectedStudent.id ? "Đang gửi…" : "Cấp lại mật khẩu"}</button>
      </aside>}
    </div>

    <div className={styles.footer}><div className={styles.bulkActions}><span className={styles.footerHint}><Mail size={16} aria-hidden="true" /> Mật khẩu tạm qua email</span><button type="button" className={styles.outlineButton} disabled={isPending || isDemo || summary.unsentCount === 0} onClick={() => handleBulkSend("unsent")}>Gửi lần đầu ({summary.unsentCount})</button>{summary.failedCount > 0 && <button type="button" className={styles.retryButton} disabled={isPending || isDemo} onClick={() => handleBulkSend("failed")}>Gửi lại lỗi ({summary.failedCount})</button>}</div>
      <div className={styles.pagination}><span>Hiển thị {students.items.length} / {students.totalCount} · Trang {students.page}/{totalPages}</span><button type="button" aria-label="Trang trước" disabled={students.page <= 1} onClick={() => applyFilters(search, status, students.page - 1)}>‹</button><button type="button" aria-label="Trang sau" disabled={students.page >= totalPages} onClick={() => applyFilters(search, status, students.page + 1)}>›</button></div>
    </div>
    {actionError && <p className={styles.error} role="alert">{actionError}</p>}{actionMessage && <p className={styles.success} role="status">{actionMessage}</p>}{bulkResult && <p className={styles.success} role="status">Đã xử lý {bulkResult.totalTargeted} tài khoản: gửi thành công {bulkResult.sentCount}, thất bại {bulkResult.failedCount}.</p>}
  </div>;
}
