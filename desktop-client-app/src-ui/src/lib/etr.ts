/**
 * etr.ts
 * Thuật toán tính Thời gian Dự kiến Hoàn tất (ETR - Estimated Time Remaining)
 * Áp dụng mô hình 2 Pha Thích ứng (2-Phase Adaptive ETR):
 *  - Phase 1 (doneCount === 0): Ước lượng sớm thông minh (Early Adaptive Estimation)
 *    dựa trên số luồng song song, tiến độ % của luồng đang xử lý và benchmark chuẩn.
 *  - Phase 2 (doneCount >= 1): Định luật Little's Law / Queue Throughput chuẩn xác,
 *    không bị lỗi chia trùng lặp số luồng (double-division bug).
 */

export interface CalculateEtrParams {
  successCount: number;
  failedCount: number;
  totalCount: number;
  elapsedSeconds: number;
  isProcessEnded: boolean;
  activeThreadsCount: number;
  maxThreads: number;
  maxRunningPercent?: number;
}

/**
 * Định dạng số giây thành chuỗi thời gian HH:MM:SS hoặc MM:SS
 */
export function formatDuration(totalSec: number): string {
  if (isNaN(totalSec) || totalSec < 0) totalSec = 0;
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = Math.floor(totalSec % 60);
  if (h > 0) {
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Tính toán thời gian dự kiến còn lại của mẻ tạo Fanpage.
 */
export function calculateEstimatedTimeRemaining({
  successCount,
  failedCount,
  totalCount,
  elapsedSeconds,
  isProcessEnded,
  activeThreadsCount,
  maxThreads,
  maxRunningPercent = 0,
}: CalculateEtrParams): string | null {
  if (isProcessEnded || totalCount <= 0) return null;
  const doneCount = successCount + failedCount;
  const remainingTasks = totalCount - doneCount;
  if (remainingTasks <= 0) return "Sắp hoàn tất";

  const effectiveThreads = Math.max(1, activeThreadsCount || maxThreads || 1);

  // Phase 1: Khi chưa có task nào hoàn tất (doneCount === 0)
  if (doneCount === 0) {
    // Trong 2 giây đầu tiên, đợi các luồng bắt đầu khởi tạo
    if (elapsedSeconds < 3) return "Đang tính...";

    // Benchmark tiêu chuẩn cho 1 Page (Mở Browser + Gemini AI + Avatar/Cover + Form + Delay): ~85s
    let singleTaskDuration = 85;

    // Nếu luồng đang chạy có tiến độ khả dĩ (>= 15%) sau ít nhất 8s:
    if (maxRunningPercent >= 15 && elapsedSeconds >= 8) {
      const observedPace = elapsedSeconds / (maxRunningPercent / 100);
      singleTaskDuration = Math.min(180, Math.max(45, observedPace));
    }

    const batches = Math.ceil(totalCount / effectiveThreads);
    const estimatedTotalSec = batches * singleTaskDuration;
    const remainingSec = Math.max(10, Math.round(estimatedTotalSec - elapsedSeconds));
    return `~${formatDuration(remainingSec)}`;
  }

  // Phase 2: Đã có ít nhất 1 task hoàn tất (doneCount >= 1)
  // Little's Law Throughput: throughput = doneCount / elapsedSeconds
  // Khi doneCount < effectiveThreads: luồng còn lại đang chạy dở, dùng divisor = max(doneCount, effectiveThreads)
  // để tránh việc 1 page đầu tiên xong làm phóng đại thời gian của cả mẻ
  const divisor = Math.max(doneCount, effectiveThreads);
  const remainingSec = Math.max(10, Math.round((remainingTasks * elapsedSeconds) / divisor));
  return `~${formatDuration(remainingSec)}`;
}
