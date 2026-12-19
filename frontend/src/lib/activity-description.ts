export interface ActivityDescriptionSections {
  summary: string;
  tasks: string[];
  benefits: string[];
  notes: string[];
}

export const DEFAULT_ACTIVITY_SECTIONS: Omit<ActivityDescriptionSections, "summary"> = {
  tasks: [
    "Tham gia các công việc theo hướng dẫn của Ban tổ chức.",
    "Hỗ trợ chuẩn bị và giữ gìn khu vực diễn ra hoạt động.",
    "Phối hợp cùng các tình nguyện viên khác trong quá trình tham gia.",
  ],
  benefits: [
    "Được ghi nhận số giờ tình nguyện sau khi Ban tổ chức xác nhận.",
    "Góp phần tạo nên những thay đổi tích cực cho cộng đồng.",
  ],
  notes: [
    "Chuẩn bị trang phục phù hợp và mang theo bình nước cá nhân.",
    "Đến đúng giờ, theo dõi thông tin từ Ban tổ chức trước khi tham gia.",
  ],
};

const SECTION_MARKERS = {
  tasks: "[Nội dung công việc]",
  benefits: "[Quyền lợi khi tham gia]",
  notes: "[Lưu ý]",
} as const;

type SectionKey = keyof typeof SECTION_MARKERS;

const MARKER_TO_KEY = new Map<string, SectionKey>([
  [SECTION_MARKERS.tasks.toLowerCase(), "tasks"],
  [SECTION_MARKERS.benefits.toLowerCase(), "benefits"],
  [SECTION_MARKERS.notes.toLowerCase(), "notes"],
]);

function normalizeLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-•*]|\d+\.)\s+/, "").trim())
    .filter(Boolean);
}

export function parseActivityDescription(
  raw: string,
): ActivityDescriptionSections & { hasStructuredSections: boolean } {
  const text = (raw ?? "").trim();
  if (!text) {
    return {
      summary: "",
      tasks: [],
      benefits: [],
      notes: [],
      hasStructuredSections: false,
    };
  }

  const lines = text.split(/\r?\n/);
  const summaryLines: string[] = [];
  const buckets: Record<SectionKey, string[]> = {
    tasks: [],
    benefits: [],
    notes: [],
  };

  let currentSection: SectionKey | null = null;
  let hasStructuredSections = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const matchedKey = MARKER_TO_KEY.get(trimmed.toLowerCase());
    if (matchedKey) {
      currentSection = matchedKey;
      hasStructuredSections = true;
      continue;
    }

    if (currentSection === null) {
      summaryLines.push(line);
    } else {
      const cleaned = line.replace(/^\s*(?:[-•*]|\d+\.)\s+/, "").trim();
      if (cleaned) {
        buckets[currentSection].push(cleaned);
      }
    }
  }

  return {
    summary: summaryLines.join("\n").trim(),
    tasks: buckets.tasks,
    benefits: buckets.benefits,
    notes: buckets.notes,
    hasStructuredSections,
  };
}

export function serializeActivityDescription(input: {
  summary: string;
  tasksText: string;
  benefitsText: string;
  notesText: string;
}): string {
  const summary = input.summary.trim();
  const tasks = normalizeLines(input.tasksText);
  const benefits = normalizeLines(input.benefitsText);
  const notes = normalizeLines(input.notesText);

  const blocks: string[] = [];
  if (summary) blocks.push(summary);

  if (tasks.length > 0) {
    blocks.push(`${SECTION_MARKERS.tasks}\n${tasks.map((item) => `- ${item}`).join("\n")}`);
  }
  if (benefits.length > 0) {
    blocks.push(`${SECTION_MARKERS.benefits}\n${benefits.map((item) => `- ${item}`).join("\n")}`);
  }
  if (notes.length > 0) {
    blocks.push(`${SECTION_MARKERS.notes}\n${notes.map((item) => `- ${item}`).join("\n")}`);
  }

  return blocks.join("\n\n").trim();
}

export function activitySummary(raw: string): string {
  return parseActivityDescription(raw).summary;
}
