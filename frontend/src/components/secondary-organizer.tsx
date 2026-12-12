import { OrganizerAttendance } from "./organizer-attendance";
import { OrganizerFeedback } from "./organizer-feedback";
import { OrganizerNotices } from "./organizer-notices";
import { OrganizerReports } from "./organizer-reports";

export function OrganizerSecondary({ slug }: { slug: string }) {
  switch (slug) {
    case "diem-danh":
      return <OrganizerAttendance />;
    case "bao-cao":
      return <OrganizerReports />;
    case "phan-hoi":
      return <OrganizerFeedback />;
    case "thong-bao":
      return <OrganizerNotices />;
    default:
      return null;
  }
}
