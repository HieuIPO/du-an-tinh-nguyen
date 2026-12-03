import type { Module } from "@/lib/navigation";

export function ModulePlaceholder({ module }: { module: Module }) {
  return <><div className="page-heading"><p className="eyebrow">KHÔNG GIAN CỦA BẠN</p><h1>{module.label}</h1><p>{module.description}</p></div>
    <section className="panel"><div className="section-heading"><h2>{module.label}</h2><span className="pill">Bản xem trước</span></div>
      <div className="table-scroll"><table><caption className="sr-only">Khung dữ liệu {module.label}</caption><thead><tr>{module.fields.map(f => <th key={f}>{f}</th>)}</tr></thead><tbody><tr><td colSpan={module.fields.length}><div className="empty-state"><span className="empty-symbol" aria-hidden="true">＋</span><h3>Khu vực đã sẵn sàng</h3><p>Đây là khung trình bày. Dữ liệu và thao tác của mục này sẽ được bổ sung ở bước tiếp theo.</p></div></td></tr></tbody></table></div>
    </section></>;
}
