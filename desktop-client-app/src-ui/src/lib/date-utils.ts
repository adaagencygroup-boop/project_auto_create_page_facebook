/**
 * date-utils.ts
 * Tiện ích xử lý và chuẩn hóa thời gian theo múi giờ Việt Nam (UTC+7 / Asia/Ho_Chi_Minh).
 * Đảm bảo tính toán và hiển thị chính xác trên toàn bộ giao diện Desktop Client.
 */

export const VIETNAM_TIMEZONE = "Asia/Ho_Chi_Minh";

/**
 * Chuyển đổi an toàn chuỗi ngày giờ từ Backend thành đối tượng Date.
 * Hỗ trợ chuỗi ISO có timezone (+07:00, Z) và cả chuỗi legacy không có timezone (naive UTC từ SQLite).
 */
export function parseToVietnamDate(dateStr?: string | null): Date | null {
  if (!dateStr || typeof dateStr !== "string") return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  // Kiểm tra chuỗi đã có offset múi giờ hay chưa (Z, +07:00, -05:00...)
  const hasTimezone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(trimmed);
  // Nếu chưa có timezone, DB SQLite lưu theo UTC naive nên ta thêm hậu tố Z
  const normalized = hasTimezone ? trimmed : `${trimmed.replace(" ", "T")}Z`;

  const date = new Date(normalized);
  return isNaN(date.getTime()) ? null : date;
}

export interface FormattedVietnamDateTime {
  time: string; // "22:38" (24h)
  timeWithSeconds: string; // "22:38:15" (24h)
  date: string; // "29/09/2026"
  full: string; // "22:38:15 - 29/09/2026"
}

/**
 * Định dạng thời gian chuẩn Việt Nam theo phong cách 24h và ngày DD/MM/YYYY.
 */
export function formatVietnamDateTime(dateStr?: string | null): FormattedVietnamDateTime {
  const defaultRes: FormattedVietnamDateTime = {
    time: "--:--",
    timeWithSeconds: "--:--:--",
    date: "--/--/----",
    full: "--",
  };

  const d = parseToVietnamDate(dateStr);
  if (!d) return defaultRes;

  try {
    const dateFormatted = d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });

    const time = d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: VIETNAM_TIMEZONE,
    });

    const timeWithSeconds = d.toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: VIETNAM_TIMEZONE,
    });

    return {
      time,
      timeWithSeconds,
      date: dateFormatted,
      full: `${timeWithSeconds} - ${dateFormatted}`,
    };
  } catch {
    return defaultRes;
  }
}

/**
 * Lấy chuỗi giờ Việt Nam dạng HH:mm:ss hoặc HH:mm (24 giờ).
 */
export function formatVietnamTime(dateStr?: string | null, includeSeconds = true): string {
  const formatted = formatVietnamDateTime(dateStr);
  return includeSeconds ? formatted.timeWithSeconds : formatted.time;
}

/**
 * Kiểm tra xem một mốc thời gian có cùng ngày với ngày so sánh (mặc định là Hôm nay)
 * theo đúng lịch Việt Nam (UTC+7 / Asia/Ho_Chi_Minh).
 */
export function isSameDayVietnam(dateStr?: string | null, compareDate: Date = new Date()): boolean {
  const d = parseToVietnamDate(dateStr);
  if (!d) return false;

  try {
    const itemDay = d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });
    const compareDay = compareDate.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: VIETNAM_TIMEZONE,
    });
    return itemDay === compareDay;
  } catch {
    return false;
  }
}

/**
 * Kiểm tra xem một mốc thời gian có nằm trong khoảng N ngày gần nhất hay không.
 */
export function isWithinDaysVietnam(
  dateStr?: string | null,
  days: number = 7,
  compareDate: Date = new Date()
): boolean {
  const d = parseToVietnamDate(dateStr);
  if (!d) return false;

  const thresholdMs = compareDate.getTime() - days * 24 * 3600 * 1000;
  return d.getTime() >= thresholdMs;
}
