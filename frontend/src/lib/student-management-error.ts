import { BackendError } from "./api-response.ts";

export function studentManagementLoadError(error: unknown): string {
  if (error instanceof BackendError && error.status === 404) {
    return "API quản lý sinh viên chưa được triển khai trên máy chủ. Hãy cập nhật backend rồi thử lại.";
  }

  return "Chưa tải được danh sách sinh viên. Hãy thử tải lại sau.";
}
