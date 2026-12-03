export type Role = "student" | "organizer";

export function demoEnabled(nodeEnv: string | undefined, mode: string | undefined): boolean {
  return nodeEnv === "development" && mode === "mock";
}
export function parseRole(value: string | undefined): Role | null {
  return value === "student" || value === "organizer" ? value : null;
}
export function homeForRole(role: Role): string {
  return role === "student" ? "/sinh-vien/hoat-dong" : "/ban-to-chuc/tong-quan";
}
export function matchesText(value: string, query: string): boolean {
  const normalize = (text: string) => text.toLocaleLowerCase("vi-VN").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d").trim();
  return normalize(value).includes(normalize(query));
}
export function backendUrl(base: string, path: string): string {
  const root = new URL(base);
  if (!["http:", "https:"].includes(root.protocol) || root.username || root.password || root.search || root.hash || root.pathname !== "/") {
    throw new Error("DOTNET_API_URL phải là HTTP(S) origin không chứa thông tin đăng nhập.");
  }
  const url = new URL(path, root);
  if (!path.startsWith("/api/v1/") || url.origin !== root.origin || !url.pathname.startsWith("/api/v1/") || path.includes("\\")) {
    throw new Error("Đường dẫn backend phải thuộc /api/v1/.");
  }
  return url.toString();
}
