"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { localApi, Account, CreatePageItem } from "@/lib/api_client";
import { useLocalSSE, LogMessage } from "@/hooks/useLocalSSE";
import {
  Pause,
  Play,
  Square,
  Power,
  CheckCircle2,
  AlertTriangle,
  RotateCw,
  Clock,
  ExternalLink,
  Layers,
  Terminal,
  Trash2,
  ArrowLeft,
  ShieldCheck,
  XCircle,
  Info,
  Sparkles,
  Download,
  Copy,
  Check,
  Search,
  Filter,
  Volume2,
  VolumeX,
  Bell,
  BellOff,
  FileSpreadsheet,
  AlertCircle,
  HelpCircle,
  Eye,
  X,
  ChevronRight,
} from "lucide-react";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Alert";
import { parseToVietnamDate } from "@/lib/date-utils";
import { calculateEstimatedTimeRemaining, formatDuration } from "@/lib/etr";
import { getVietnameseErrorMessage } from "@/app/(dashboard)/history/_components/HistoryTable";

export interface RunningTaskItem {
  uid: string;
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
  loop_round?: number;
  status: "pending" | "running" | "completed" | "failed";
  page_url?: string;
  step?: string;
  subStage?: string;
  percent?: number;
  threadIdx?: number;
  errorMessage?: string;
}

interface Props {
  pages: CreatePageItem[];
  accounts: Account[];
  maxThreads: number;
  startTime?: number;
  batchId?: string;
  onBackToSetup: (isEnded?: boolean, count?: number) => void;
  onStopAll: () => Promise<void>;
  onRetryFailed?: (failedTasks: RunningTaskItem[]) => void | Promise<void>;
}

export default function CreatorRunningView({
  pages,
  accounts,
  maxThreads,
  startTime,
  batchId,
  onBackToSetup,
  onStopAll,
  onRetryFailed,
}: Props) {
  const toast = useToast();
  const { logs, connected, clearLogs } = useLocalSSE(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [backendEnded, setBackendEnded] = useState(false);
  const isStoppedRef = useRef(false); // Ref để tránh stale closure trong SSE effect
  const [stopping, setStopping] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const lastProcessedLogIndexRef = useRef(0);
  const [autoScroll, setAutoScroll] = useState(true);

  // States for Product-grade optimizations: Timer, Filters, Search, Export, Modals, Audio
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_elapsed_seconds");
        if (saved !== null && !isNaN(Number(saved)) && Number(saved) > 0) return Number(saved);
        const savedStart =
          Number(localStorage.getItem("pageforge_creator_start_time")) ||
          Number(sessionStorage.getItem("pageforge_creator_start_time"));
        if (savedStart && savedStart > 0) {
          return Math.max(0, Math.floor((Date.now() - savedStart) / 1000));
        }
      } catch {}
    }
    if (startTime && startTime > 0) {
      return Math.max(0, Math.floor((Date.now() - startTime) / 1000));
    }
    return 0;
  });
  const [selectedErrorTask, setSelectedErrorTask] = useState<RunningTaskItem | null>(null);
  const [tableFilter, setTableFilter] = useState<"all" | "running" | "completed" | "failed" | "pending">("all");
  const [tableSearch, setTableSearch] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_sound_enabled");
        if (saved !== null) return saved === "true";
      } catch {}
    }
    return true;
  });
  const [notifyEnabled, setNotifyEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_notify_enabled");
        if (saved !== null) return saved === "true";
      } catch {}
    }
    return true;
  });
  const hasPlayedFinishedSoundRef = useRef(false);
  const wasActivelyRunningRef = useRef(false);

  // Map UID to account details for quick lookup
  const accountMap = useMemo(() => {
    const map = new Map<string, Account>();
    accounts.forEach((a) => map.set(a.uid, a));
    return map;
  }, [accounts]);

  // Initial task items state from pages or cached storage
  const [taskList, setTaskList] = useState<RunningTaskItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached =
          localStorage.getItem("pageforge_creator_task_list") ||
          sessionStorage.getItem("pageforge_creator_task_list");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length === pages.length) {
            const matches = parsed.every(
              (p: RunningTaskItem, idx: number) =>
                p.page_name === pages[idx].page_name && p.uid === pages[idx].uid
            );
            if (matches) return parsed;
          }
        }
      } catch (e) {}
    }
    return pages.map((p, idx) => ({
      ...p,
      status: "pending",
      percent: 0,
      step: "Chờ đến lượt xử lý...",
      subStage: "Hàng đợi",
    }));
  });

  // Track active threads currently executing
  const [activeThreads, setActiveThreads] = useState<
    Array<{
      threadNum: number;
      uid: string;
      page_name: string;
      proxy: string;
      accountName: string;
      step: string;
      subStage: string;
      percent: number;
    }>
  >([]);

  const mountTimeRef = useRef(
    startTime ||
      (typeof window !== "undefined"
        ? Number(localStorage.getItem("pageforge_creator_start_time")) ||
          Number(sessionStorage.getItem("pageforge_creator_start_time")) ||
          Date.now()
        : Date.now())
  );

  const currentBatchId = useMemo(() => {
    if (batchId) return batchId;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("pageforge_creator_current_batch_id");
      if (stored) return stored;
    }
    return `batch_${mountTimeRef.current}`;
  }, [batchId]);

  const isBatchAlreadyNotified = (bId: string): boolean => {
    if (typeof window === "undefined") return true;
    try {
      const notifiedId = localStorage.getItem("pageforge_notified_batch_id");
      return notifiedId === bId;
    } catch {
      return false;
    }
  };

  const markBatchAsNotified = (bId: string) => {
    if (typeof window === "undefined") return;
    try {
      localStorage.setItem("pageforge_notified_batch_id", bId);
    } catch {}
  };

  // Check on mount if any task is actively running
  useEffect(() => {
    const hasRunningTasks = taskList.some((t) => t.status === "running");
    if (hasRunningTasks) {
      wasActivelyRunningRef.current = true;
    }
  }, []);

  // Update wasActivelyRunningRef whenever tasks change state to running
  useEffect(() => {
    if (taskList.some((t) => t.status === "running")) {
      wasActivelyRunningRef.current = true;
    }
  }, [taskList]);

  // Sync initial paused/stopped status from backend
  useEffect(() => {
    localApi
      .getTaskStatus()
      .then((status) => {
        if (status) {
          if (status.paused !== undefined) setIsPaused(Boolean(status.paused));
          if (status.running) {
            wasActivelyRunningRef.current = true;
            setIsStopped(false);
            isStoppedRef.current = false;
          } else if (status.stopped) {
            // Chỉ coi là dừng nếu không phải một đợt vừa mới bấm chạy trong vài giây gần đây
            const isRecentLaunch =
              mountTimeRef.current && Date.now() - mountTimeRef.current < 15000;
            if (!isRecentLaunch) {
              setIsStopped(true);
              isStoppedRef.current = true;
            }
          }
          if (status.start_time && (!mountTimeRef.current || mountTimeRef.current === 0)) {
            mountTimeRef.current = status.start_time;
          }
        }
      })
      .catch(() => {});
  }, []);

  // Giữ isStoppedRef đồng bộ với state isStopped để SSE effect không bị stale closure
  useEffect(() => {
    isStoppedRef.current = isStopped;
  }, [isStopped]);

  // Save taskList to storage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const serialized = JSON.stringify(taskList);
        sessionStorage.setItem("pageforge_creator_task_list", serialized);
        localStorage.setItem("pageforge_creator_task_list", serialized);
      } catch (e) {}
    }
  }, [taskList]);

  // Auto-scroll terminal when logs arrive
  useEffect(() => {
    if (autoScroll) {
      terminalEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [logs, autoScroll]);

  // Parse logs in realtime to update task statuses and active threads
  useEffect(() => {
    if (logs.length === 0) {
      lastProcessedLogIndexRef.current = 0;
      return;
    }

    // Reset index nếu mảng logs bị xóa/làm sạch
    if (logs.length < lastProcessedLogIndexRef.current) {
      lastProcessedLogIndexRef.current = 0;
    }

    const unhandledLogs = logs.slice(lastProcessedLogIndexRef.current);
    if (unhandledLogs.length === 0) return;
    lastProcessedLogIndexRef.current = logs.length;

    // Quét toàn bộ log mới để phát hiện trạng thái pause/stop
    for (const logItem of unhandledLogs) {
      const msg = logItem.message;
      if (msg.includes("ĐÃ TẠM DỪNG TIẾN TRÌNH")) {
        setIsPaused(true);
      } else if (msg.includes("ĐÃ TIẾP TỤC CHẠY TIẾN TRÌNH")) {
        setIsPaused(false);
      }

      if (
        msg.includes("TẤT CẢ TÁC VỤ ĐÃ ĐƯỢC DỪNG HOÀN TOÀN") ||
        msg.includes("Tiến trình đã dừng hoàn toàn") ||
        msg.includes("ĐÃ NHẬN LỆNH DỪNG KHẨN CẤP")
      ) {
        setIsStopped(true);
        isStoppedRef.current = true;
      } else if (msg.includes("Hoàn tất tất cả tác vụ tạo Page")) {
        // Hoàn tất tự nhiên thành công, đảm bảo cờ dừng là false
        setIsStopped(false);
        isStoppedRef.current = false;
      }
    }

    // Cập nhật trạng thái từng task theo từng log một cách tuần tự (không bỏ sót log)
    setTaskList((prev) => {
      let currentList = [...prev];
      let anyChanged = false;

      for (const logItem of unhandledLogs) {
        const msg = logItem.message;
        const extra = logItem.extra || {};

        // 0. Bắt tín hiệu hoàn tất toàn cục từ Backend (hoặc dừng khẩn cấp)
        if (
          extra.action === "all_finished" ||
          msg.includes("🏁 Hoàn tất") ||
          msg.includes("TẤT CẢ TÁC VỤ TẠO PAGE ĐÃ ĐƯỢC DỪNG")
        ) {
          setBackendEnded(true);
          const isStopSignal = Boolean(extra.stopped || msg.includes("DỪNG HOÀN TOÀN"));
          if (isStopSignal) {
            setIsStopped(true);
            isStoppedRef.current = true;
          }
          if (extra.finished_time) {
            try {
              let completionTimestamp = extra.finished_time;
              const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
              let prevPagesCount = currentList.length;
              if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed?.batchId === currentBatchId && parsed?.timestamp) {
                  completionTimestamp = parsed.timestamp;
                }
                if (parsed?.pagesCount) prevPagesCount = parsed.pagesCount;
              }
              localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify({
                batchId: currentBatchId,
                pagesCount: prevPagesCount,
                timestamp: completionTimestamp,
              }));
            } catch (e) {}
          }
          for (let i = 0; i < currentList.length; i++) {
            if (currentList[i].status === "pending" || currentList[i].status === "running") {
              currentList[i] = {
                ...currentList[i],
                status: "failed" as const,
                subStage: "Đã hủy",
                percent: 100,
                step: isStopSignal
                  ? "Tiến trình bị dừng khẩn cấp"
                  : "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước",
                errorMessage: isStopSignal
                  ? "Tiến trình bị dừng khẩn cấp"
                  : (extra.reason || "Bị hủy do tài khoản phụ trách gặp lỗi hoặc tiến trình đã dừng"),
              };
              anyChanged = true;
            }
          }
        }

        // Trích xuất UID
        let matchedUid = extra.uid || logItem.uid;
        if (!matchedUid) {
          const match = msg.match(/\[(\d{10,25})\]/);
          if (match) matchedUid = match[1];
        }

        // Trích xuất Page Name để tránh UID collision khi 1 nick tạo nhiều page
        let matchedPageName = extra.page_name || extra.pageName;
        if (!matchedPageName) {
          const pMatch = msg.match(/(?:page|Page)[:\s]+'([^']+)'/);
          if (pMatch) matchedPageName = pMatch[1];
        }

        if (matchedUid || matchedPageName) {
          // Tìm index của task cần cập nhật:
          let targetIndex = -1;

          // 1. Ưu tiên khớp chính xác cả UID và Tên Page
          if (matchedUid && matchedPageName) {
            targetIndex = currentList.findIndex(
              (t) => t.uid === matchedUid && t.page_name === matchedPageName
            );
          }

          // 1b. Hàng đợi động: Nếu page này chưa có UID hoặc được bốc bởi nick khác, tìm theo Tên Page
          if (targetIndex === -1 && matchedPageName) {
            targetIndex = currentList.findIndex(
              (t) => t.page_name === matchedPageName && t.status !== "completed"
            );
            if (targetIndex !== -1 && matchedUid) {
              currentList[targetIndex] = {
                ...currentList[targetIndex],
                uid: matchedUid,
                loop_round: extra.loop_round || currentList[targetIndex].loop_round,
              };
              anyChanged = true;
            }
          }

          // 2. Nếu log không mang tên page: tìm page đang "running" của nick này
          if (targetIndex === -1 && matchedUid) {
            targetIndex = currentList.findIndex(
              (t) => t.uid === matchedUid && t.status === "running"
            );
          }

          // 3. Nếu chưa có page nào running: tìm page "pending" đầu tiên của nick này
          if (targetIndex === -1 && matchedUid) {
            targetIndex = currentList.findIndex(
              (t) => t.uid === matchedUid && t.status === "pending"
            );
          }

          if (targetIndex !== -1) {
            const t = currentList[targetIndex];

            // ⛔ Nếu tiến trình đã bị dừng khẩn cấp và task đã failed → không ghi đè lại
            if (isStoppedRef.current && t.status === "failed") {
              continue;
            }

            let updatedTask = { ...t };
            let taskChanged = false;

            // Priority 1: Structured extra actions from local engine
            if (extra.action === "claim") {
              if (!isStoppedRef.current) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  uid: matchedUid,
                  loop_round: extra.loop_round || updatedTask.loop_round,
                  status: "running" as const,
                  step: `Đã bốc bởi nick ${matchedUid}, bắt đầu xử lý...`,
                  subStage: "Khởi tạo môi trường",
                  percent: 5,
                };
              }
            } else if (extra.action === "step") {
              if (!isStoppedRef.current) {
                taskChanged = true;
                const cleanPageUrl =
                  extra.page_url && !extra.page_url.includes("pages/creation")
                    ? extra.page_url
                    : updatedTask.page_url;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: extra.step || updatedTask.step,
                  subStage: extra.subStage || updatedTask.subStage,
                  percent: extra.percent !== undefined ? extra.percent : updatedTask.percent,
                  page_url: cleanPageUrl,
                };
              }
            } else if (extra.action === "completed") {
              taskChanged = true;
              const cleanPageUrl =
                extra.page_url && !extra.page_url.includes("pages/creation")
                  ? extra.page_url
                  : updatedTask.page_url && !updatedTask.page_url.includes("pages/creation")
                  ? updatedTask.page_url
                  : undefined;
              updatedTask = {
                ...updatedTask,
                status: "completed" as const,
                step: "Hoàn tất tạo Page thành công",
                subStage: "Thành công",
                percent: 100,
                page_url: cleanPageUrl,
              };
            } else if (extra.action === "failed") {
              taskChanged = true;
              const errStr = extra.error || extra.reason || msg || "";
              updatedTask = {
                ...updatedTask,
                status: "failed" as const,
                step: msg,
                subStage: errStr.includes("hủy") ? "Đã hủy" : "Lỗi thực thi",
                percent: 100,
                errorMessage: errStr,
              };
            } else if (!isStoppedRef.current) {
              // Priority 2: Fallback text message parsing
              if (msg.includes("Bắt đầu xử lý page:")) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: "Bước 1/5: Khởi tạo dữ liệu & kết nối tài khoản",
                  subStage: "Khởi tạo môi trường",
                  percent: 15,
                };
              } else if (msg.includes("Đang gọi Gemini AI") || msg.includes("Gemini AI")) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: "Bước 2/5: Gemini AI đang sinh nội dung Bio & Prompt",
                  subStage: "Sinh nội dung AI",
                  percent: 35,
                };
              } else if (msg.includes("bộ nhận diện thương hiệu AI") || msg.includes("Avatar Emblem")) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: "Bước 3/5: Tải & Tối ưu Avatar, Cover Banner Spintax AI",
                  subStage: "Media Branding AI",
                  percent: 55,
                };
              } else if (msg.includes("Tạo Page") || msg.includes("Mở Chrome") || msg.includes("trình duyệt")) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: "Bước 4/5: Mở Chromium & Điền Form Page",
                  subStage: "Đang ghi đè Bio",
                  percent: 75,
                };
              } else if (msg.includes("cấp quyền Admin") || msg.includes("Phân quyền Admin")) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "running" as const,
                  step: "Bước 5/5: Phân quyền Quản trị viên Full Control",
                  subStage: "Final Handshake",
                  percent: 90,
                };
              } else if (
                msg.includes("Status: FAILED") ||
                msg.includes("Tạo page thất bại") ||
                msg.includes("Lỗi nghiêm trọng") ||
                msg.includes("thất bại") ||
                logItem.type === "error"
              ) {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "failed" as const,
                  step: msg,
                  subStage: "Lỗi thực thi",
                  percent: 100,
                  errorMessage: msg,
                };
              } else if (msg.includes("Hoàn tất!") || msg.includes("Status: SUCCESS")) {
                taskChanged = true;
                const urlMatch = msg.match(/(https:\/\/(?:www\.)?facebook\.com\/[^\s\)]+)/);
                const extractedUrl = urlMatch && !urlMatch[1].includes("pages/creation") ? urlMatch[1] : undefined;
                updatedTask = {
                  ...updatedTask,
                  status: "completed" as const,
                  step: "Hoàn tất tạo Page thành công",
                  subStage: "Thành công",
                  percent: 100,
                  page_url: extractedUrl || (updatedTask.page_url && !updatedTask.page_url.includes("pages/creation") ? updatedTask.page_url : undefined),
                };
              }
            }

            if (taskChanged) {
              currentList[targetIndex] = updatedTask;
              anyChanged = true;
            }
          }
        }
      }

      return anyChanged ? currentList : prev;
    });
  }, [logs]);

  // Sync with DB History: ONLY accept records created in THIS current session (after mountTime)
  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const history = await localApi.getHistory();
        if (Array.isArray(history) && history.length > 0) {
          // Filter ONLY records created after this run started
          const currentRunHistory = history.filter((h: any) => {
            if (!h.created_at) return false;
            const parsed = parseToVietnamDate(h.created_at);
            const createdAtMs = parsed ? parsed.getTime() : 0;
            return createdAtMs >= mountTimeRef.current - 5000;
          });

          if (currentRunHistory.length === 0) return;

          const historyMap = new Map<string, any>();
          currentRunHistory.forEach((h: any) => {
            const key = `${h.creator_fb_uid}_${h.page_name}`;
            historyMap.set(key, h);
          });

          setTaskList((prev) => {
            let changed = false;
            const next = prev.map((t) => {
              const key = `${t.uid}_${t.page_name}`;
              const record = historyMap.get(key);
              if (record && t.status !== "completed") {
                changed = true;
                const isFailedPartial =
                  record.status === "PARTIAL" &&
                  (!record.page_url ||
                    record.log_detail?.toLowerCase().includes("dừng") ||
                    record.log_detail?.toLowerCase().includes("cấp quyền admin thất bại") ||
                    record.log_detail?.toLowerCase().includes("phân quyền admin thất bại"));
                const isSuccess = record.status === "SUCCESS" || (record.status === "PARTIAL" && !isFailedPartial);
                return {
                  ...t,
                  status: isSuccess ? ("completed" as const) : ("failed" as const),
                  page_url:
                    record.page_url && !record.page_url.includes("pages/creation")
                      ? record.page_url
                      : t.page_url && !t.page_url.includes("pages/creation")
                      ? t.page_url
                      : undefined,
                  percent: 100,
                  subStage: isSuccess ? "Thành công" : "Lỗi",
                  errorMessage: !isSuccess ? (record.log_detail || t.errorMessage || "Thực thi thất bại") : undefined,
                };
              }
              return t;
            });
            return changed ? next : prev;
          });
        }
      } catch (e) {
        // silent sync error
      }
    };

    const timer = setInterval(fetchHistory, 3000);
    return () => clearInterval(timer);
  }, []);

  // Compute Active Threads from running tasks
  useEffect(() => {
    const running = taskList.filter((t) => t.status === "running");
    const threads = running.map((t, idx) => {
      const acc = accountMap.get(t.uid);
      return {
        threadNum: idx + 1,
        uid: t.uid,
        page_name: t.page_name,
        proxy: acc?.proxy || "Direct IP",
        accountName: acc?.profile_name || `Nick ${t.uid.slice(-4)}`,
        step: t.step || "Đang xử lý...",
        subStage: t.subStage || "Đang thực thi",
        percent: t.percent || 20,
      };
    });
    setActiveThreads(threads);
  }, [taskList, accountMap]);

  // Statistics calculation
  const totalCount = taskList.length;
  const successCount = taskList.filter((t) => t.status === "completed").length;
  const failedCount = taskList.filter((t) => t.status === "failed").length;
  const runningThreadsCount = activeThreads.length;
  const queuedCount = taskList.filter((t) => t.status === "pending").length;

  // Process ends ONLY if user stopped it OR all tasks truly executed and finished
  const hasStarted = taskList.some(
    (t) => t.status === "running" || t.status === "completed" || t.status === "failed"
  );
  const isAllFinished =
    taskList.length > 0 &&
    hasStarted &&
    taskList.every((t) => t.status === "completed" || t.status === "failed");
  const isProcessEnded = isStopped || isAllFinished || backendEnded;

  // Định kỳ polling trạng thái Engine mỗi 2.5s để bắt kịp trường hợp backend đã dừng
  // mà SSE log bị miss hoặc các round sau bị hủy do tài khoản lỗi
  useEffect(() => {
    if (isProcessEnded) return;

    const interval = setInterval(async () => {
      try {
        const status = await localApi.getTaskStatus();
        if (status) {
          if (status.paused !== undefined) setIsPaused(Boolean(status.paused));
          // Nếu backend đã dừng hẳn (running === false) và tiến trình đã từng khởi chạy
          if (status.running === false && hasStarted) {
            setBackendEnded(true);
            if (status.stopped) {
              setIsStopped(true);
              isStoppedRef.current = true;
            }
            // Tự động thanh lý các task còn pending/running sang failed
            setTaskList((prev) => {
              let hasPendingOrRunning = false;
              const next = prev.map((t) => {
                if (t.status === "pending" || t.status === "running") {
                  hasPendingOrRunning = true;
                  return {
                    ...t,
                    status: "failed" as const,
                    subStage: "Đã hủy",
                    percent: 100,
                    step: status.stopped
                      ? "Tiến trình bị dừng khẩn cấp"
                      : "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước",
                    errorMessage: status.stopped
                      ? "Tiến trình bị dừng khẩn cấp"
                      : "Bị hủy do tài khoản phụ trách gặp lỗi hoặc tiến trình đã dừng",
                  };
                }
                return t;
              });
              return hasPendingOrRunning ? next : prev;
            });
          }
        }
      } catch (e) {
        // Engine offline or unreachable
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [isProcessEnded, hasStarted]);

  // Toggle Pause / Resume
  const handleTogglePause = async () => {
    if (isProcessEnded) return;
    setPausing(true);
    try {
      if (isPaused) {
        await localApi.resumePageCreation();
        setIsPaused(false);
      } else {
        await localApi.pausePageCreation();
        setIsPaused(true);
      }
    } catch (e: any) {
      toast.error(e.message || "Lỗi điều khiển tác vụ: Engine offline", "ĐIỀU KHIỂN TIẾN TRÌNH");
    } finally {
      setPausing(false);
    }
  };

  // Emergency Stop - Bấm dừng là dừng ngay lập tức không hỏi lại
  const handleEmergencyStop = async () => {
    if (isProcessEnded) return;
    setIsStopped(true);
    isStoppedRef.current = true;
    setTaskList((prev) =>
      prev.map((t) =>
        t.status === "running" || t.status === "pending"
          ? { ...t, status: "failed", step: "Đã dừng bởi lệnh Dừng khẩn cấp", subStage: "Đã dừng" }
          : t
      )
    );
    setStopping(true);
    try {
      await onStopAll();
    } catch (e: any) {
      toast.error("Lỗi khi dừng: " + (e.message || "Engine offline"), "DỪNG TIẾN TRÌNH");
    } finally {
      setStopping(false);
    }
  };

  // ── 1. Live Timer & Estimated Time Remaining (ETR) ──
  useEffect(() => {
    if (isProcessEnded) {
      if (mountTimeRef.current) {
        setElapsedSeconds((prev) => {
          const computed = prev > 0 ? prev : Math.max(0, Math.floor((Date.now() - mountTimeRef.current) / 1000));
          try {
            localStorage.setItem("pageforge_creator_elapsed_seconds", String(computed));
          } catch (e) {}
          return computed;
        });
      }
      return;
    }

    const timer = setInterval(() => {
      if (mountTimeRef.current) {
        const sec = Math.max(0, Math.floor((Date.now() - mountTimeRef.current) / 1000));
        setElapsedSeconds(sec);
        try {
          localStorage.setItem("pageforge_creator_elapsed_seconds", String(sec));
        } catch (e) {}
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isProcessEnded]);

  const maxRunningPercent = useMemo(() => {
    return activeThreads.length > 0 ? Math.max(...activeThreads.map((t) => t.percent || 0)) : 0;
  }, [activeThreads]);

  const etrDisplay = useMemo(() => {
    return calculateEstimatedTimeRemaining({
      successCount,
      failedCount,
      totalCount,
      elapsedSeconds,
      isProcessEnded,
      activeThreadsCount: activeThreads.length,
      maxThreads,
      maxRunningPercent,
    });
  }, [
    successCount,
    failedCount,
    totalCount,
    elapsedSeconds,
    isProcessEnded,
    activeThreads.length,
    maxThreads,
    maxRunningPercent,
  ]);

  // ── 2. Sound Chime & Desktop Web Notification ──
  const playSuccessChime = () => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6 arpeggio
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.1);
        gain.gain.setValueAtTime(0.12, now + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.1);
        osc.stop(now + idx * 0.1 + 0.4);
      });
    } catch (e) {}
  };

  const triggerFinishedNotification = (success: number, total: number, failed: number) => {
    if (!notifyEnabled || typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification("PageForge - Hoàn tất tạo Fanpage!", {
        body: `Đã hoàn tất ${total} Fanpage (${success} thành công, ${failed} lỗi).`,
        icon: "/favicon.ico",
      });
    }
  };

  // Idempotent finished notification: Only fires when batch transitions to ended during an active run
  useEffect(() => {
    if (
      isProcessEnded &&
      hasStarted &&
      wasActivelyRunningRef.current &&
      !hasPlayedFinishedSoundRef.current &&
      !isBatchAlreadyNotified(currentBatchId)
    ) {
      hasPlayedFinishedSoundRef.current = true;
      markBatchAsNotified(currentBatchId);
      // Permanently lock the batch completion timestamp at the exact moment it completes
      try {
        let completionTimestamp = Date.now();
        const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.batchId === currentBatchId && parsed?.timestamp) {
            completionTimestamp = parsed.timestamp;
          }
        }
        const batchSummary = {
          batchId: currentBatchId,
          pagesCount: totalCount,
          timestamp: completionTimestamp,
        };
        localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify(batchSummary));
      } catch (e) {}
      if (soundEnabled) {
        playSuccessChime();
      }
      if (notifyEnabled) {
        triggerFinishedNotification(successCount, totalCount, failedCount);
      }
    }
  }, [
    isProcessEnded,
    hasStarted,
    currentBatchId,
    soundEnabled,
    notifyEnabled,
    successCount,
    totalCount,
    failedCount,
  ]);

  // Request notification permission on first mount if available
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
    }
  }, []);

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem("pageforge_creator_sound_enabled", String(next));
    } catch {}
    toast.info(next ? "Đã bật âm báo khi hoàn tất" : "Đã tắt âm báo khi hoàn tất", "CÀI ĐẶT ÂM BÁO");
  };

  const handleToggleNotify = async () => {
    if (!notifyEnabled) {
      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "default") {
          try {
            const perm = await Notification.requestPermission();
            if (perm !== "granted") {
              toast.warning("Vui lòng cho phép quyền thông báo trong trình duyệt / máy tính", "QUYỀN THÔNG BÁO");
              return;
            }
          } catch {}
        } else if (Notification.permission === "denied") {
          toast.error("Quyền thông báo đang bị chặn trong cài đặt máy tính", "QUYỀN THÔNG BÁO");
          return;
        }
      }
      setNotifyEnabled(true);
      try {
        localStorage.setItem("pageforge_creator_notify_enabled", "true");
      } catch {}
      toast.info("Đã bật thông báo đẩy khi hoàn tất", "CÀI ĐẶT THÔNG BÁO");
    } else {
      setNotifyEnabled(false);
      try {
        localStorage.setItem("pageforge_creator_notify_enabled", "false");
      } catch {}
      toast.info("Đã tắt thông báo đẩy khi hoàn tất", "CÀI ĐẶT THÔNG BÁO");
    }
  };

  // ── 4. Export CSV (Chuẩn UTF-8 BOM nhị phân & Format Excel) ──
  const handleExportCSV = () => {
    const headers = [
      "STT",
      "Tên Fanpage",
      "Trạng Thái",
      "Link Fanpage",
      "UID Nick Tạo",
      "Tên Nick Facebook",
      "Proxy",
      "Vòng Lặp",
      "Số Điện Thoại",
      "Email",
      "Địa Chỉ",
      "Chi Tiết / Lỗi",
    ];

    const escapeCSV = (val?: string | number, isTextOnly: boolean = false) => {
      if (val === undefined || val === null || val === "") return '""';
      // Khử triệt để các ký tự xuống dòng (\r\n, \n, \r) để tránh vỡ hàng bảng tính trong Excel
      const sanitized = String(val).replace(/\r\n|\r|\n/g, " ; ").replace(/"/g, '""').trim();
      // Tiền tố \t để Excel giữ nguyên chuỗi Text (UID, SĐT) không biến thành số mũ 1.00089E+14 hoặc mất số 0 đầu
      if (isTextOnly && sanitized) {
        return `"\t${sanitized}"`;
      }
      return `"${sanitized}"`;
    };

    const rows = taskList.map((item, idx) => {
      const acc = accountMap.get(item.uid);
      const statusText =
        item.status === "completed"
          ? "Thành công (SUCCESS)"
          : item.status === "failed"
          ? "Thất bại (FAILED)"
          : item.status === "running"
          ? `Đang xử lý (${item.percent || 0}%)`
          : "Đang chờ xử lý";

      const cleanUrl =
        item.page_url && !item.page_url.includes("pages/creation")
          ? item.page_url.startsWith("http")
            ? item.page_url
            : `https://${item.page_url}`
          : "";

      const rawMsg = item.errorMessage || item.step || "";
      let errorDetail = "";
      if (item.status === "failed") {
        if (rawMsg.includes("dừng khẩn cấp") || rawMsg.includes("DỪNG HOÀN TOÀN") || rawMsg.includes("lệnh dừng")) {
          errorDetail = "Đã dừng bởi lệnh Dừng khẩn cấp";
        } else if (rawMsg.includes("Bị hủy") || rawMsg.includes("hủy do tài khoản")) {
          errorDetail = "Bị hủy do tài khoản phụ trách gặp lỗi ở vòng trước";
        } else {
          errorDetail = getVietnameseErrorMessage(rawMsg);
        }
      } else if (item.status === "completed") {
        errorDetail = "Hoàn tất tạo trang thành công";
      } else {
        errorDetail = item.step || "Đang xử lý...";
      }

      return [
        idx + 1,
        escapeCSV(item.page_name),
        escapeCSV(statusText),
        escapeCSV(cleanUrl),
        escapeCSV(item.uid, true), // Ép kiểu text chống 1.00089E+14
        escapeCSV(acc?.profile_name || `Nick ${item.uid ? item.uid.slice(-4) : ""}`),
        escapeCSV(acc?.proxy || "Direct IP"),
        escapeCSV(`Vòng ${item.loop_round || 1}`),
        escapeCSV(item.phone || "", true), // Ép kiểu text giữ số 0 đầu
        escapeCSV(item.email || ""),
        escapeCSV(item.address || ""),
        escapeCSV(errorDetail),
      ].join(",");
    });

    const csvBody = [headers.join(","), ...rows].join("\r\n");
    // Sử dụng Uint8Array chứa 3 byte nhị phân BOM UTF-8 (EF BB BF) bắt buộc để Excel nhận diện chuẩn bảng mã
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const blob = new Blob([bom, csvBody], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const now = new Date();
    const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
    link.href = url;
    link.setAttribute("download", `Ket_qua_tao_fanpage_${timestamp}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success("Đã tải xuống file CSV kết quả (chuẩn Excel UTF-8)!", "XUẤT DỮ LIỆU");
  };

  // ── 5. Copy All Success URLs ──
  const handleCopySuccessUrls = async () => {
    const urls = taskList
      .filter((t) => t.status === "completed" && t.page_url && !t.page_url.includes("pages/creation"))
      .map((t) => (t.page_url?.startsWith("http") ? t.page_url : `https://${t.page_url}`));

    if (urls.length === 0) {
      toast.warning("Chưa có Fanpage nào tạo thành công có URL để sao chép.", "SAO CHÉP LINK");
      return;
    }

    try {
      await navigator.clipboard.writeText(urls.join("\n"));
      toast.success(`Đã sao chép ${urls.length} link Fanpage vào bộ nhớ tạm!`, "SAO CHÉP LINK");
    } catch (e) {
      toast.error("Lỗi khi sao chép link vào clipboard.", "SAO CHÉP LINK");
    }
  };

  // ── 6. 1-Click Retry Failed Tasks ──
  const handleRetryFailedPages = async () => {
    const failedTasks = taskList.filter((t) => t.status === "failed");
    if (failedTasks.length === 0) {
      toast.info("Không có tác vụ nào bị lỗi để chạy lại.", "CHẠY LẠI PAGE LỖI");
      return;
    }
    if (onRetryFailed) {
      await onRetryFailed(failedTasks);
    } else {
      onBackToSetup();
    }
  };

  // ── 7. Filter & Search Tasks Table ──
  const filteredTaskList = useMemo(() => {
    return taskList.filter((item) => {
      if (tableFilter !== "all" && item.status !== tableFilter) return false;
      if (tableSearch.trim()) {
        const q = tableSearch.toLowerCase().trim();
        const matchName = item.page_name.toLowerCase().includes(q);
        const matchUid = item.uid.toLowerCase().includes(q);
        const matchUrl = (item.page_url || "").toLowerCase().includes(q);
        return matchName || matchUid || matchUrl;
      }
      return true;
    });
  }, [taskList, tableFilter, tableSearch]);

  // Format terminal log message with syntax highlighting
  const renderLogMessage = (log: LogMessage) => {
    const text = log.message;

    // Highlight URLs (loại trừ dấu ngoặc/dấu câu đóng bọc quanh URL)
    const urlRegex = /(https?:\/\/[^\s)>"'\]}]+)/g;
    const parts = text.split(urlRegex);

    return (
      <span
        className={
          log.type === "success"
            ? "text-emerald-300"
            : log.type === "warning"
            ? "text-amber-300"
            : log.type === "error"
            ? "text-red-400 font-semibold"
            : "text-gray-200"
        }
      >
        {parts.map((part, i) => {
          if (!/^https?:\/\//.test(part)) {
            return <span key={i}>{part}</span>;
          }
          const cleanUrl = part.replace(/[.,;:!?]+$/, "");
          const trailing = part.slice(cleanUrl.length);
          return (
            <React.Fragment key={i}>
              <a
                href={cleanUrl}
                target="_blank"
                rel="noreferrer"
                className="text-emerald-400 underline hover:text-emerald-300 mx-0.5 break-all"
              >
                {cleanUrl}
              </a>
              {trailing}
            </React.Fragment>
          );
        })}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-20 text-gray-200 animate-fade-in font-inter">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
        <div>
          <div className="flex items-center gap-[10px]">
            <h1 className="text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[40px] font-vietnam">
              {isProcessEnded ? "Tiến trình đã kết thúc" : "Đang tạo Fanpage"}
            </h1>
            {!isProcessEnded && (
              <div className="flex flex-row items-center px-[10px] py-[3px] gap-[6px] rounded-full bg-[#4B8EFF]/15 border border-[#4B8EFF]/25">
                <span className="w-[6px] h-[6px] rounded-full bg-[#7BD0FF] shadow-[0px_0px_8px_rgba(123,208,255,0.9)] shrink-0 animate-pulse" />
                <span className="font-inter font-semibold text-[12px] leading-[16px] tracking-[0.24px] text-[#7BD0FF]">
                  Đang chạy
                </span>
              </div>
            )}
          </div>
          <p className="text-[14px] font-normal text-[#C1C6D6] mt-1 leading-[22px] font-vietnam">
            {isProcessEnded
              ? isStopped
                ? "Tiến trình đã được dừng thủ công. Bấm Quay lại để cấu hình và chạy mới."
                : "Tất cả tác vụ đã hoàn tất. Bấm Quay lại để bắt đầu một batch mới."
              : "Quá trình tạo Fanpage đang diễn ra, vui lòng không đóng cửa sổ để tránh ngắt quãng luồng xử lý."}
          </p>

          {/* Live Timer, ETR, and Audio Alert Toggle */}
          <div className="flex items-center gap-2 mt-2.5 flex-wrap text-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#0e1624] border border-[#1b273a] text-gray-300 font-mono text-[12px]">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-[#8B90A0]">{isProcessEnded ? "Tổng thời gian:" : "Thời gian chạy:"}</span>
              <span className="font-bold text-white font-mono">{formatDuration(elapsedSeconds)}</span>
            </div>

            {!isProcessEnded && etrDisplay && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] bg-[#0e1624] border border-[#1b273a] text-gray-300 font-mono text-[12px]">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[#8B90A0]">Dự kiến còn:</span>
                <span className="font-bold text-amber-300 font-mono">{etrDisplay}</span>
              </div>
            )}

            {/* Nút Âm báo */}
            <button
              type="button"
              onClick={handleToggleSound}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-[12px] font-medium font-inter transition cursor-pointer ${
                soundEnabled
                  ? "bg-[#0c1f36] border-[#1d3d63] text-sky-300 hover:bg-[#122b4a]"
                  : "bg-[#111620] border-[#1b2333] text-gray-500 hover:bg-[#18202d]"
              }`}
              title={soundEnabled ? "Tắt chuông báo khi hoàn tất" : "Bật chuông báo khi hoàn tất"}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-sky-400" /> : <VolumeX className="w-3.5 h-3.5 text-gray-500" />}
              <span>{soundEnabled ? "Âm báo: BẬT" : "Âm báo: TẮT"}</span>
            </button>

            {/* Nút Thông báo đẩy Windows */}
            <button
              type="button"
              onClick={handleToggleNotify}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] border text-[12px] font-medium font-inter transition cursor-pointer ${
                notifyEnabled
                  ? "bg-[#0c1f36] border-[#1d3d63] text-sky-300 hover:bg-[#122b4a]"
                  : "bg-[#111620] border-[#1b2333] text-gray-500 hover:bg-[#18202d]"
              }`}
              title={notifyEnabled ? "Tắt thông báo đẩy Windows khi hoàn tất" : "Bật thông báo đẩy Windows khi hoàn tất"}
            >
              {notifyEnabled ? <Bell className="w-3.5 h-3.5 text-sky-400" /> : <BellOff className="w-3.5 h-3.5 text-gray-500" />}
              <span>{notifyEnabled ? "Thông báo: BẬT" : "Thông báo: TẮT"}</span>
            </button>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-[8px] flex-wrap justify-end shrink-0">
          {/* Nút Sao chép Link */}
          {successCount > 0 && (
            <button
              type="button"
              onClick={handleCopySuccessUrls}
              className="flex h-[38px] items-center gap-[8px] rounded-[12px] px-4 text-[13px] font-semibold text-[#7BD0FF] hover:text-white tracking-[0.13px] font-inter bg-[#0F1B2F] border border-[#1E3A66] hover:bg-[#152844] shadow-sm transition-all cursor-pointer"
              title="Sao chép toàn bộ link Fanpage tạo thành công vào Clipboard"
            >
              <Copy className="w-4 h-4 text-sky-400" />
              <span>Copy Link ({successCount})</span>
            </button>
          )}

          {isProcessEnded ? (
            /* Nút Quay lại Setup */
            <button
              type="button"
              onClick={() => onBackToSetup(true, totalCount)}
              className="flex h-[38px] items-center gap-[8px] rounded-[12px] px-4 text-[13px] font-semibold text-white tracking-[0.13px] font-inter bg-[#1c293d] border border-[#2e4363] hover:bg-[#253752] shadow-sm transition-all cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay lại Setup</span>
            </button>
          ) : (
            <>
              {/* Pause / Resume Button */}
              <button
                type="button"
                disabled={pausing}
                onClick={handleTogglePause}
                className={`flex h-[38px] items-center gap-[8px] rounded-[12px] px-4 text-[13px] font-semibold tracking-[0.13px] font-inter transition-all shadow-sm cursor-pointer ${
                  isPaused
                    ? "bg-[#2D2108] border border-[#785412] hover:bg-[#3D2C0B] text-amber-300 animate-pulse"
                    : "bg-[#0F1B2F] border border-[#1E3A66] hover:bg-[#152844] text-[#7BD0FF] hover:text-white"
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Tiếp tục</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 fill-current" />
                    <span>Tạm dừng</span>
                  </>
                )}
              </button>

              {/* Emergency Stop Button */}
              <button
                type="button"
                disabled={stopping}
                onClick={() => setShowStopConfirm(true)}
                className="flex h-[38px] items-center gap-[8px] rounded-[12px] bg-[#A30D11] hover:bg-[#B91C1C] border border-red-500/30 px-4 text-[13px] font-semibold text-white tracking-[0.13px] font-inter shadow-lg shadow-red-900/30 active:scale-95 transition-all cursor-pointer"
              >
                <Power className="w-4 h-4 stroke-[2.5]" />
                <span>{stopping ? "Đang dừng..." : "Dừng khẩn cấp"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Banner kết thúc ── */}
      {isProcessEnded && (
        <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[12px] px-4 py-3 border text-sm font-medium ${
          isStopped
            ? "bg-rose-950/30 border-rose-700/40 text-rose-300"
            : "bg-emerald-950/30 border-emerald-700/40 text-emerald-300"
        }`}>
          <div className="flex items-center gap-3">
            {isStopped ? (
              <XCircle className="w-4 h-4 shrink-0 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            )}
            <span>
              {isStopped
                ? `Đã dừng khẩn cấp — ${successCount}/${totalCount} Page hoàn tất, ${failedCount} lỗi.`
                : `Hoàn tất tất cả ${totalCount} Page — ${successCount} thành công, ${failedCount} thất bại.`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCSV}
              className="h-[34px] px-3 rounded-[10px] text-[12px] font-semibold bg-[#112a1f] border border-[#1b5e3d] hover:bg-[#183d2c] text-emerald-300 transition flex items-center gap-1.5 cursor-pointer font-inter"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Tải file CSV</span>
            </button>
            {failedCount > 0 && (
              <button
                type="button"
                onClick={handleRetryFailedPages}
                className="h-[34px] px-3 rounded-[10px] text-[12px] font-semibold bg-[#361519] border border-[#78262E] hover:bg-[#481c22] text-rose-300 transition flex items-center gap-1.5 cursor-pointer font-inter"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Chạy lại {failedCount} page lỗi</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Main Two-Column Layout ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ── LEFT COLUMN (7 Cols): Metric Cards + Task Table + Active Threads ── */}
        <div className="lg:col-span-7 space-y-4">
          {/* ── Top Metric Summary Cards (4 Cards in Left Column) ── */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Card 1: Thành công */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  Thành công
                </span>
                <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-emerald-400">{successCount}</span>
                <span className="text-[#C1C6D6] text-[12px] font-inter font-medium">/ {totalCount}</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
            </div>

            {/* Card 2: Thất bại / Lỗi */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  Thất bại / Lỗi
                </span>
                <div className="w-6 h-6 rounded-full bg-rose-500/10 flex items-center justify-center">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-rose-400">{failedCount}</span>
                <span className="text-[#C1C6D6] text-[12px] font-inter font-medium">tài khoản</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
            </div>

            {/* Card 3: Đang chạy */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  Đang chạy
                </span>
                <div className="w-6 h-6 rounded-full bg-sky-500/10 flex items-center justify-center">
                  <RotateCw
                    className={`w-3.5 h-3.5 text-sky-400 ${
                      runningThreadsCount > 0 && !isProcessEnded ? "animate-spin" : ""
                    }`}
                  />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-sky-400">{runningThreadsCount}</span>
                <span className="text-[#C1C6D6] text-[12px] font-inter font-medium">luồng</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-sky-400" />
            </div>

            {/* Card 4: Hàng đợi */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  Hàng đợi
                </span>
                <div className="w-6 h-6 rounded-full bg-slate-700/30 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="font-vietnam font-bold text-[28px] leading-[36px] tracking-[-0.42px] text-white">{queuedCount}</span>
                <span className="text-[#C1C6D6] text-[12px] font-inter font-medium">chờ xử lý</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-600" />
            </div>
          </div>
          {/* Panel 1: Danh sách luồng khởi tạo */}
          <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl overflow-hidden shadow-xl">
            {/* Header with Title and Search/Filters */}
            <div className="p-4 border-b border-[#1b273a] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Layers className="w-5 h-5 text-[#4B8EFF]" />
                  <h2 className="text-[14px] font-bold text-white tracking-wide font-vietnam">
                    Danh sách luồng khởi tạo
                  </h2>
                </div>

                {/* Quick Search */}
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder="Tìm tên Page hoặc UID..."
                    className="w-full h-[34px] bg-[#080d14] border border-[#1b273a] focus:border-sky-500 rounded-lg pl-8 pr-8 py-1.5 text-xs text-white placeholder-gray-500 outline-none transition font-inter"
                  />
                  {tableSearch && (
                    <button
                      type="button"
                      onClick={() => setTableSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-inter">
                <button
                  type="button"
                  onClick={() => setTableFilter("all")}
                  className={`px-3 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer text-[12px] ${
                    tableFilter === "all"
                      ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                      : "bg-[#0a101b] text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                >
                  Tất cả ({totalCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTableFilter("running")}
                  className={`px-3 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer text-[12px] ${
                    tableFilter === "running"
                      ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                      : "bg-[#0a101b] text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                >
                  Đang chạy ({runningThreadsCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTableFilter("completed")}
                  className={`px-3 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer text-[12px] ${
                    tableFilter === "completed"
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-[#0a101b] text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                >
                  Đã chạy ({successCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTableFilter("failed")}
                  className={`px-3 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer text-[12px] ${
                    tableFilter === "failed"
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      : "bg-[#0a101b] text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                >
                  Chạy lỗi ({failedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTableFilter("pending")}
                  className={`px-3 py-1 rounded-lg font-medium transition whitespace-nowrap cursor-pointer text-[12px] ${
                    tableFilter === "pending"
                      ? "bg-slate-700/40 text-slate-200 border border-slate-600"
                      : "bg-[#0a101b] text-gray-400 hover:text-gray-200 border border-transparent"
                  }`}
                >
                  Chờ chạy ({queuedCount})
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#1A202B]/90 text-[#C1C6D6] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase sticky top-0 border-b border-white/5 z-10">
                  <tr className="h-[48px]">
                    <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">TÀI KHOẢN</th>
                    <th className="px-[12px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center w-24">VÒNG</th>
                    <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">FANPAGE</th>
                    <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">TRẠNG THÁI</th>
                    <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-inter">
                  {filteredTaskList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[#8B90A0] text-[13px] font-inter">
                        {tableSearch
                          ? `Không tìm thấy Fanpage nào khớp với từ khóa "${tableSearch}"`
                          : "Không có tác vụ nào trong danh mục này."}
                      </td>
                    </tr>
                  ) : (
                    filteredTaskList.map((item, idx) => {
                      const acc = accountMap.get(item.uid);
                      const name = acc?.profile_name || `Nick FB (${item.uid.slice(-4)})`;
                      const initial = name.charAt(0).toUpperCase() || "F";

                      return (
                        <tr key={idx} className="h-[60px] hover:bg-white/[0.02] transition-colors">
                          {/* Account Cell */}
                          <td className="px-[16px] py-[10px]">
                            <div className="flex items-center gap-[10px]">
                              <div className="w-[30px] h-[30px] rounded-full bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-bold text-[11px] flex items-center justify-center shrink-0 shadow">
                                {initial}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate max-w-[140px]">
                                  {name}
                                </span>
                                <span className="text-[12px] text-[#7BD0FF] font-mono font-medium">
                                  UID: {item.uid}
                                </span>
                              </div>
                            </div>
                          </td>

                          {/* Loop Round Cell */}
                          <td className="px-[12px] py-[10px] text-center">
                            <span className="inline-block px-[10px] py-[4px] rounded-[6px] bg-[#1A202B] text-[#7BD0FF] font-medium text-[11px] leading-[16px] tracking-[0.55px] text-center border border-white/5 font-mono">
                              Vòng {item.loop_round || 1}
                            </span>
                          </td>

                          {/* Page Name Cell */}
                          <td className="px-[16px] py-[10px]">
                            <span
                              className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate block max-w-[170px]"
                              title={item.page_name}
                            >
                              {item.page_name}
                            </span>
                          </td>

                          {/* Status Badge */}
                          <td className="px-[16px] py-[10px] text-center">
                            {item.status === "running" && (
                              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#7BD0FF]/15 text-[#7BD0FF]">
                                <span className="w-[6px] h-[6px] rounded-full bg-[#7BD0FF] animate-ping" />
                                Đang chạy
                              </span>
                            )}
                            {item.status === "completed" && (
                              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#4EDEA3]/15 text-[#4EDEA3]">
                                <span className="w-[6px] h-[6px] rounded-full bg-[#4EDEA3] shadow-[0px_0px_8px_rgba(78,222,163,0.9)]" />
                                Đã chạy
                              </span>
                            )}
                            {item.status === "failed" && (
                              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#FFB4AB]/15 text-[#FFB4AB]">
                                <span className="w-[6px] h-[6px] rounded-full bg-[#FFB4AB] shadow-[0px_0px_8px_rgba(255,180,171,0.9)]" />
                                Chạy lỗi
                              </span>
                            )}
                            {item.status === "pending" && (
                              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#303744]/60 text-[#AEB6C7]">
                                <span className="w-[6px] h-[6px] rounded-full bg-[#8992A3]" />
                                Chờ chạy
                              </span>
                            )}
                          </td>

                          {/* Action Cell */}
                          <td className="px-[16px] py-[10px] text-center">
                            {(() => {
                              const validUrl =
                                item.page_url && !item.page_url.includes("pages/creation")
                                  ? item.page_url.startsWith("http")
                                    ? item.page_url
                                    : `https://${item.page_url}`
                                  : null;

                              if (item.status === "failed") {
                                return (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedErrorTask(item)}
                                    className="inline-flex items-center gap-1 px-[10px] py-[4px] rounded-[8px] text-[11px] font-semibold text-[#FFB4AB] hover:text-white bg-[#FFB4AB]/15 hover:bg-[#FFB4AB]/25 border border-white/5 transition-colors cursor-pointer"
                                    title="Xem chi tiết nguyên nhân lỗi"
                                  >
                                    <HelpCircle className="w-[12px] h-[12px] text-[#FFB4AB] shrink-0" />
                                    <span>Chi tiết</span>
                                  </button>
                                );
                              }

                              if (validUrl) {
                                return (
                                  <a
                                    href={validUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-[10px] py-[4px] rounded-[8px] text-[11px] font-semibold text-[#7BD0FF] hover:text-white bg-[#1A202B] hover:bg-[#242A36] border border-white/5 transition-colors cursor-pointer"
                                    title={`Mở Fanpage: ${validUrl}`}
                                  >
                                    <ExternalLink className="w-[12px] h-[12px] text-[#7BD0FF] shrink-0" />
                                    <span>Mở</span>
                                  </a>
                                );
                              }

                              return <span className="text-[#8B90A0] text-[12px]">--</span>;
                            })()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panel 2: Giám sát các luồng thực thi */}
          <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-5 shadow-xl space-y-4">
            <div>
              <h2 className="text-[14px] font-bold text-white tracking-wide font-vietnam">
                Giám sát các luồng thực thi
              </h2>
              <p className="text-[12px] font-normal text-[#C1C6D6] mt-0.5 leading-[18px] font-vietnam">
                Quản lý song song môi trường Chromium Headless, Proxy và hành vi người dùng
              </p>
            </div>

            {/* List of Active Thread Cards */}
            <div className="space-y-3">
              {activeThreads.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500 bg-[#090f18] rounded-xl border border-[#162030] flex flex-col items-center justify-center gap-2">
                  <Clock className="w-5 h-5 text-gray-600 animate-pulse" />
                  <span>Chưa có luồng nào đang chạy hoặc tất cả luồng đã hoàn tất.</span>
                </div>
              ) : (
                activeThreads.map((thread) => (
                  <div
                    key={thread.uid}
                    className="bg-[#0a101b] border border-[#18263a] rounded-xl p-4 space-y-3 transition-all hover:border-[#223652]"
                  >
                    {/* Thread Top Row */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="bg-[#132644] border border-[#1E3A66] text-sky-400 text-xs font-bold px-2 py-0.5 rounded shrink-0">
                          #{String(thread.threadNum).padStart(2, "0")}
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-bold text-white truncate">
                            {thread.page_name}
                          </span>
                          <span className="text-[11px] text-gray-400 truncate">
                            👤 {thread.accountName} (UID: {thread.uid}) • 🌐 Proxy: {thread.proxy}
                          </span>
                        </div>
                      </div>

                      {/* Mini Pause Action */}
                      {/* <button
                        type="button"
                        disabled={isProcessEnded || pausing}
                        onClick={handleTogglePause}
                        className={`p-1 rounded transition shrink-0 ${
                          isProcessEnded
                            ? "opacity-30 cursor-not-allowed bg-transparent text-gray-600"
                            : "bg-[#132034] hover:bg-[#1a2d4a] text-gray-400 hover:text-white"
                        }`}
                        title={isPaused ? "Tiếp tục luồng" : "Tạm dừng luồng"}
                      >
                        {isPaused ? (
                          <Play className="w-3 h-3 fill-current text-amber-400" />
                        ) : (
                          <Pause className="w-3 h-3 fill-current text-sky-400" />
                        )}
                      </button> */}
                    </div>

                    {/* Step & SubStage Badge */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-300 font-medium truncate max-w-[70%]">
                        {thread.step}
                      </span>
                      <span className="bg-[#0f1d30] border border-[#1c3559] text-sky-300 text-[10px] font-semibold px-2 py-0.5 rounded">
                        {thread.subStage}
                      </span>
                    </div>

                    {/* Progress Bar & Percentage */}
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-[#131e2e] h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 h-full rounded-full transition-all duration-500 ease-out"
                          style={{ width: `${Math.min(100, Math.max(5, thread.percent))}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold font-mono text-sky-400 shrink-0">
                        {thread.percent}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN (5 Cols): Realtime Automation Engine Log ── */}
        <div className="lg:col-span-5">
          <div className="bg-[#070b12] border border-[#1b273a] rounded-xl overflow-hidden shadow-2xl flex flex-col h-[750px] font-mono text-xs">
            {/* Mac-Style Window Header */}
            <div className="px-4 py-3 bg-[#0d1420] border-b border-[#1b273a] flex items-center justify-between">
              <div className="flex items-center gap-3">
                {/* 3 Mac dots */}
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-[#FF5F56] inline-block shadow-sm" />
                  <span className="w-3 h-3 rounded-full bg-[#FFBD2E] inline-block shadow-sm" />
                  <span className="w-3 h-3 rounded-full bg-[#27C93F] inline-block shadow-sm" />
                </div>
                <Terminal className="w-3.5 h-3.5 text-sky-400 ml-1" />
                <span className="font-bold text-gray-200 text-xs">
                  Realtime Automation Engine Log
                </span>
              </div>

              {/* Status & Actions */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      connected ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                    }`}
                  />
                  <span className="text-[10px] text-gray-400 font-bold uppercase">
                    {connected ? "Live" : "Offline"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={clearLogs}
                  className="p-1 text-gray-500 hover:text-gray-200 hover:bg-[#1a2638] rounded transition"
                  title="Xóa log"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Terminal Body */}
            <div className="flex-1 p-4 overflow-y-auto space-y-2 leading-relaxed text-[11px] selection:bg-sky-900 selection:text-white">
              {logs.length === 0 ? (
                <div className="text-gray-600 italic py-16 text-center">
                  Đang chờ kết nối và nhật ký từ Local Engine...
                </div>
              ) : (
                logs.map((log, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-gray-600 text-[10px] shrink-0 pt-0.5">
                      [{log.timestamp}]
                    </span>

                    {/* Level Badge */}
                    {log.type === "success" && (
                      <span className="text-emerald-400 font-bold shrink-0">[OK]</span>
                    )}
                    {log.type === "error" && (
                      <span className="text-red-400 font-bold shrink-0">[ERR]</span>
                    )}
                    {log.type === "warning" && (
                      <span className="text-amber-400 font-bold shrink-0">[WARN]</span>
                    )}
                    {log.type === "info" && (
                      <span className="text-sky-400 font-bold shrink-0">[INFO]</span>
                    )}

                    <div className="flex-1 break-words">{renderLogMessage(log)}</div>
                  </div>
                ))
              )}
              <div ref={terminalEndRef} />
            </div>

            {/* Terminal Footer Bar */}
            <div className="px-4 py-2 bg-[#0a101a] border-t border-[#162030] flex items-center justify-between text-[10px] text-gray-500">
              <span>{logs.length} dòng nhật ký</span>
              <button
                type="button"
                onClick={() => setAutoScroll(!autoScroll)}
                className={`hover:underline cursor-pointer ${
                  autoScroll ? "text-sky-400" : "text-gray-500"
                }`}
              >
                Auto-scroll: {autoScroll ? "BẬT" : "TẮT"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error Detail Modal */}
      {selectedErrorTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#101826] border border-[#203047] rounded-2xl max-w-lg w-full flex flex-col shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-[#203047] flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-sm">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Chi tiết lỗi tạo Fanpage</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedErrorTask(null)}
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a2638] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs text-gray-300">
              <div className="grid grid-cols-2 gap-3 bg-[#0a101b] p-3 rounded-xl border border-[#1b273a]">
                <div>
                  <span className="text-gray-500 block text-[10px]">TÊN FANPAGE</span>
                  <span className="font-bold text-white text-sm">{selectedErrorTask.page_name}</span>
                </div>
                <div>
                  <span className="text-gray-500 block text-[10px]">NICK PHỤ TRÁCH</span>
                  <span className="font-mono text-sky-400 font-semibold">UID: {selectedErrorTask.uid}</span>
                </div>
              </div>

              <div>
                <span className="text-gray-400 block text-[11px] mb-1 font-semibold">NGUYÊN NHÂN LỖI / NHẬT KÝ THỰC THI:</span>
                <div className="p-3 bg-rose-950/30 border border-rose-800/40 rounded-xl text-rose-300 font-mono text-[11px] leading-relaxed break-words max-h-48 overflow-y-auto">
                  {selectedErrorTask.errorMessage || selectedErrorTask.step || "Không có thông tin chi tiết về lỗi từ Engine."}
                </div>
              </div>

              <div className="p-3 bg-amber-950/20 border border-amber-800/30 rounded-xl text-amber-300 text-[11px] flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                <span>
                  <strong>Gợi ý khắc phục:</strong> Kiểm tra lại proxy của nick, trạng thái live của tài khoản hoặc giới hạn tạo Page của Facebook trước khi chạy lại.
                </span>
              </div>
            </div>

            <div className="p-3.5 border-t border-[#203047] flex justify-end gap-2 bg-[#0d1420]">
              <button
                type="button"
                onClick={() => setSelectedErrorTask(null)}
                className="px-4 py-2 rounded-xl bg-[#1c293d] hover:bg-[#253752] text-xs font-bold text-white transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Emergency Stop Dialog */}
      <ConfirmDialog
        isOpen={showStopConfirm}
        onClose={() => setShowStopConfirm(false)}
        onConfirm={async () => {
          setShowStopConfirm(false);
          await handleEmergencyStop();
        }}
        title="Dừng khẩn cấp tiến trình"
        description="Bạn có chắc chắn muốn DỪNG KHẨN CẤP toàn bộ các luồng tạo Fanpage đang chạy không? Các tác vụ chưa hoàn thành sẽ bị hủy bỏ và đóng toàn bộ trình duyệt."
        confirmText="Dừng ngay"
        cancelText="Tiếp tục chạy"
        variant="danger"
      />
    </div>
  );
}
