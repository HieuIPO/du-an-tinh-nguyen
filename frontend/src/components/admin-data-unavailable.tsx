export function AdminDataUnavailable({ title }: { title: string }) {
  return <section className="panel" style={{ padding: "28px 24px" }} role="status">
    <h1>{title}</h1>
    <p>Cần kết nối cơ sở dữ liệu để xem dữ liệu của đơn vị. Không hiển thị dữ liệu mẫu.</p>
  </section>;
}
