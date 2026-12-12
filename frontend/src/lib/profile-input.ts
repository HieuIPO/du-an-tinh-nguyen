export interface ProfileUpdate { fullName: string; className: string | null; faculty: string | null; phoneNumber: string | null }

export function profileInput(data: FormData): ProfileUpdate | null {
  const values = ["fullName", "className", "faculty", "phoneNumber"].map(key => data.get(key));
  if (values.some(value => value !== null && typeof value !== "string")) return null;
  const [fullName, className, faculty, phoneNumber] = values.map(value => typeof value === "string" ? value.trim() : "");
  if (fullName.length < 2 || fullName.length > 150 || className.length > 50 || faculty.length > 100 ||
      (phoneNumber !== "" && !/^\d{9,15}$/.test(phoneNumber))) return null;
  return { fullName, className: className || null, faculty: faculty || null, phoneNumber: phoneNumber || null };
}
