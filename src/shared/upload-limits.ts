/**
 * Đồng bộ với mobile: ChatRealTime-V2/src/lib/upload-limits.ts
 * (và backend `UPLOAD_LIMITS` trong src/common/storage/upload-policy.ts).
 */
export const UPLOAD_LIMIT_MB = {
  avatar: 5,
  groupAvatar: 5,
  commentImage: 8,
  image: 10,
  file: 10,
  video: 15,
} as const;

export const megabytes = (mb: number) => mb * 1024 * 1024;

/** Đọc file thành base64 (không có tiền tố data:). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = () => reject(reader.error || new Error("Không đọc được tệp"));
    reader.readAsDataURL(file);
  });
}

/** Kiểm tra kích thước theo loại; trả thông báo lỗi hoặc null. */
export function checkUploadSize(file: File, kind: keyof typeof UPLOAD_LIMIT_MB): string | null {
  const limit = file.type.startsWith("video/") ? UPLOAD_LIMIT_MB.video : UPLOAD_LIMIT_MB[kind];
  return file.size > megabytes(limit) ? `Tệp quá lớn (tối đa ${limit}MB).` : null;
}
