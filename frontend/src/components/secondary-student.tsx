import { StudentHistory } from "./student-history";
import { StudentNotifications } from "./student-notifications";
import { StudentProfile } from "./student-profile";
import { StudentQrAttendance } from "./student-qr";

export function StudentSecondary({ slug }: { slug: string }) {
  switch (slug) {
    case "diem-danh":
      return <StudentQrAttendance />;
    case "lich-su":
      return <StudentHistory />;
    case "thong-bao":
      return <StudentNotifications />;
    case "ho-so":
      return <StudentProfile />;
    default:
      return null;
  }
}
