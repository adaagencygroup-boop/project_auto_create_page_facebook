/**
 * Validation utilities cho Web Admin
 */

/**
 * Kiểm tra định dạng số điện thoại hợp lệ (SĐT Việt Nam)
 * - Bắt đầu bằng 0 hoặc +84
 * - Tiếp theo là 9 đến 10 chữ số (cho cả di động và máy bàn)
 * - Hỗ trợ các ký tự phân cách thông dụng: khoảng trắng, dấu chấm, dấu gạch ngang, ngoặc đơn
 */
export function isValidPhoneNumber(phone: string): boolean {
  if (!phone || !phone.trim()) return false;
  const cleaned = phone.trim().replace(/[\s.\-()]/g, "");
  const vnPhoneRegex = /^(0|\+84)[235789]\d{8,9}$/;
  return vnPhoneRegex.test(cleaned);
}
