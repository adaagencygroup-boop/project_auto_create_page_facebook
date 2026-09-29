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
} from "lucide-react";
import ConfirmDialog from "@/components/common/ConfirmDialog";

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
}

interface Props {
  pages: CreatePageItem[];
  accounts: Account[];
  maxThreads: number;
  startTime?: number;
  onBackToSetup: () => void;
  onStopAll: () => Promise<void>;
}

export default function CreatorRunningView({
  pages,
  accounts,
  maxThreads,
  startTime,
  onBackToSetup,
  onStopAll,
}: Props) {
  const { logs, connected, clearLogs } = useLocalSSE(true);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const isStoppedRef = useRef(false); // Ref để tránh stale closure trong SSE effect
  const [stopping, setStopping] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [showStopConfirm, setShowStopConfirm] = useState(false);
  const terminalEndRef = useRef<HTMLDivElement>(null);
  const lastProcessedLogIndexRef = useRef(0);
  const [autoScroll, setAutoScroll] = useState(true);

  // Map UID to account details for quick lookup
  const accountMap = useMemo(() => {
    const map = new Map<string, Account>();
    accounts.forEach((a) => map.set(a.uid, a));
    return map;
  }, [accounts]);

  // Initial task items state from pages or cached sessionStorage
  const [taskList, setTaskList] = useState<RunningTaskItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const cached = sessionStorage.getItem("pageforge_creator_task_list");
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
        ? Number(sessionStorage.getItem("pageforge_creator_start_time")) || Date.now()
        : Date.now())
  );

  // Sync initial paused/stopped status from backend
  useEffect(() => {
    localApi
      .getTaskStatus()
      .then((status) => {
        if (status) {
          if (status.paused !== undefined) setIsPaused(Boolean(status.paused));
          if (status.running) {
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

  // Save taskList to sessionStorage whenever it changes
  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("pageforge_creator_task_list", JSON.stringify(taskList));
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

        if (matchedUid) {
          // Tìm index của task cần cập nhật:
          let targetIndex = -1;

          // 1. Ưu tiên khớp chính xác cả UID và Tên Page
          if (matchedPageName) {
            targetIndex = currentList.findIndex(
              (t) => t.uid === matchedUid && t.page_name === matchedPageName
            );
            // 1b. Hàng đợi động: Nếu page này được bốc bởi nick khác (chưa cập nhật UID thực tế), tìm theo Tên Page
            if (targetIndex === -1) {
              targetIndex = currentList.findIndex(
                (t) => t.page_name === matchedPageName && t.status !== "completed"
              );
              if (targetIndex !== -1) {
                currentList[targetIndex] = {
                  ...currentList[targetIndex],
                  uid: matchedUid,
                  loop_round: extra.loop_round || currentList[targetIndex].loop_round,
                };
                anyChanged = true;
              }
            }
          }

          // 2. Nếu log không mang tên page: tìm page đang "running" của nick này
          if (targetIndex === -1) {
            targetIndex = currentList.findIndex(
              (t) => t.uid === matchedUid && t.status === "running"
            );
          }

          // 3. Nếu chưa có page nào running: tìm page "pending" đầu tiên của nick này
          if (targetIndex === -1) {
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
              updatedTask = {
                ...updatedTask,
                status: "failed" as const,
                step: msg,
                subStage: "Lỗi thực thi",
                percent: 100,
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
              } else if (msg.includes("Hoàn tất!") || msg.includes("Status: SUCCESS") || msg.includes("Status: PARTIAL")) {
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
              } else if (msg.includes("Tạo page thất bại") || msg.includes("Lỗi nghiêm trọng") || logItem.type === "error") {
                taskChanged = true;
                updatedTask = {
                  ...updatedTask,
                  status: "failed" as const,
                  step: msg,
                  subStage: "Lỗi thực thi",
                  percent: 100,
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
            const createdAtMs = new Date(h.created_at).getTime();
            return !isNaN(createdAtMs) && createdAtMs >= mountTimeRef.current - 5000;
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
                const isSuccess = record.status === "SUCCESS" || record.status === "PARTIAL";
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
  const isProcessEnded = isStopped || isAllFinished;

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
      alert(e.message || "Lỗi điều khiển tác vụ: Engine offline");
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
      alert("Lỗi khi dừng: " + (e.message || "Engine offline"));
    } finally {
      setStopping(false);
    }
  };

  // Format terminal log message with syntax highlighting
  const renderLogMessage = (log: LogMessage) => {
    const text = log.message;

    // Highlight URLs
    const urlRegex = /(https?:\/\/[^\s]+)/g;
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
        {parts.map((part, i) =>
          urlRegex.test(part) ? (
            <a
              key={i}
              href={part}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline hover:text-emerald-300 mx-0.5 break-all"
            >
              {part}
            </a>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-20 text-gray-200 animate-fade-in">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSetup}
              className="p-1.5 rounded-lg bg-[#111927] hover:bg-[#1a2638] text-gray-400 hover:text-white border border-[#1f2d42] transition"
              title="Quay lại bảng cấu hình"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isProcessEnded ? "Tiến trình đã kết thúc" : "Đang tạo Fanpage"}
            </h1>
            {!isProcessEnded && (
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-400 bg-sky-400/10 border border-sky-400/20 px-2 py-0.5 rounded-full animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0 animate-pulse" />
                Đang chạy
              </span>
            )}
          </div>
          <p className="text-xs text-gray-400 mt-1 pl-9">
            {isProcessEnded
              ? isStopped
                ? "Tiến trình đã được dừng thủ công. Bấm Quay lại để cấu hình và chạy mới."
                : "Tất cả tác vụ đã hoàn tất. Bấm Quay lại để bắt đầu một batch mới."
              : "Quá trình tạo Fanpage đang diễn ra, vui lòng không đóng cửa sổ để tránh ngắt quãng luồng xử lý."}
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-3">
          {isProcessEnded ? (
            /* Tiến trình đã kết thúc — chỉ hiện nút Quay lại Setup nổi bật */
            <button
              type="button"
              onClick={onBackToSetup}
              className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all bg-[#0F1B2F] border border-[#1E3A66] hover:bg-[#152844] text-[#7BD0FF] shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Setup</span>
            </button>
          ) : (
            <>
              {/* Pause / Resume Button */}
              <button
                type="button"
                disabled={pausing}
                onClick={handleTogglePause}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-sm ${
                  isPaused
                    ? "bg-[#2D2108] border border-[#785412] hover:bg-[#3D2C0B] text-amber-300 animate-pulse"
                    : "bg-[#0F1B2F] border border-[#1E3A66] hover:bg-[#152844] text-[#7BD0FF]"
                }`}
              >
                {isPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Tiếp tục chạy</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current" />
                    <span>Tạm dừng</span>
                  </>
                )}
              </button>

              {/* Emergency Stop Button */}
              <button
                type="button"
                disabled={stopping}
                onClick={() => setShowStopConfirm(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all bg-[#A30D11] hover:bg-[#B91C1C] text-white shadow-lg shadow-red-900/40 active:scale-95 cursor-pointer"
              >
                <Power className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{stopping ? "Đang dừng..." : "Dừng khẩn cấp"}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── Banner kết thúc ── */}
      {isProcessEnded && (
        <div className={`flex items-center gap-3 rounded-xl px-4 py-3 border text-sm font-medium ${
          isStopped
            ? "bg-rose-950/30 border-rose-700/40 text-rose-300"
            : "bg-emerald-950/30 border-emerald-700/40 text-emerald-300"
        }`}>
          {isStopped ? (
            <XCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>
            {isStopped
              ? `Đã dừng khẩn cấp — ${successCount}/${totalCount} Page hoàn tất, ${failedCount} lỗi.`
              : `Hoàn tất tất cả ${totalCount} Page — ${successCount} thành công, ${failedCount} thất bại.`}
          </span>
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
                <span className="text-[11px] font-semibold text-gray-400">
                  Thành công
                </span>
                <div className="w-6 h-6 rounded-full bg-emerald-500/10 flex items-center justify-center">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="text-2xl font-black text-emerald-400">{successCount}</span>
                <span className="text-gray-400 text-xs font-medium">/ {totalCount}</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
            </div>

            {/* Card 2: Thất bại / Lỗi */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-400">
                  Thất bại / Lỗi
                </span>
                <div className="w-6 h-6 rounded-full bg-rose-500/10 flex items-center justify-center">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="text-2xl font-black text-rose-400">{failedCount}</span>
                <span className="text-gray-400 text-[11px] font-medium">tài khoản</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
            </div>

            {/* Card 3: Đang chạy */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-400">
                  Đang chạy
                </span>
                <div className="w-6 h-6 rounded-full bg-sky-500/10 flex items-center justify-center">
                  <RotateCw className="w-3.5 h-3.5 text-sky-400 animate-spin" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="text-2xl font-black text-sky-400">{runningThreadsCount}</span>
                <span className="text-gray-400 text-[11px] font-medium">luồng</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-sky-400" />
            </div>

            {/* Card 4: Hàng đợi */}
            <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-3.5 shadow-lg flex flex-col justify-between relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-gray-400">
                  Hàng đợi
                </span>
                <div className="w-6 h-6 rounded-full bg-slate-700/30 flex items-center justify-center">
                  <Clock className="w-3.5 h-3.5 text-gray-400" />
                </div>
              </div>
              <div className="mt-2.5 flex items-baseline gap-1">
                <span className="text-2xl font-black text-white">{queuedCount}</span>
                <span className="text-gray-400 text-[11px] font-medium">chờ xử lý</span>
              </div>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-600" />
            </div>
          </div>
          {/* Panel 1: Danh sách luồng khởi tạo */}
          <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl overflow-hidden shadow-xl">
            {/* Header */}
            <div className="p-4 border-b border-[#1b273a] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-base">🪟</span>
                <h2 className="text-sm font-bold text-white tracking-wide">
                  Danh sách luồng khởi tạo
                </h2>
              </div>
              <span className="bg-[#14233D] border border-[#1E3A66] text-[#7BD0FF] text-xs font-medium px-3 py-0.5 rounded-full">
                Tổng: {totalCount} Fanpage
              </span>
            </div>

            {/* Table */}
            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#0b111a] text-gray-400 text-[11px] uppercase sticky top-0 border-b border-[#1b273a] z-10">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">TÀI KHOẢN</th>
                    <th className="py-2.5 px-3 font-semibold text-center w-20">VÒNG</th>
                    <th className="py-2.5 px-4 font-semibold">FANPAGE</th>
                    <th className="py-2.5 px-4 font-semibold">TRẠNG THÁI</th>
                    <th className="py-2.5 px-4 font-semibold text-center">HÀNH ĐỘNG</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#162030]">
                  {taskList.map((item, idx) => {
                    const acc = accountMap.get(item.uid);
                    const name = acc?.profile_name || `Nick FB (${item.uid.slice(-4)})`;
                    const initial = name.charAt(0).toUpperCase() || "F";

                    return (
                      <tr key={idx} className="hover:bg-[#121c2e]/60 transition-colors">
                        {/* Account Cell */}
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-sky-600 to-blue-500 text-white font-bold text-[11px] flex items-center justify-center shrink-0 shadow">
                              {initial}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-semibold text-white truncate max-w-[130px]">
                                {name}
                              </span>
                              <span className="text-[10px] text-gray-500 font-mono">
                                UID: {item.uid}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Loop Round Cell */}
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-sky-500/15 border border-sky-500/30 text-sky-300 font-mono">
                            Vòng {item.loop_round || 1}
                          </span>
                        </td>

                        {/* Page Name Cell */}
                        <td className="py-2.5 px-4">
                          <span
                            className="font-medium text-gray-200 truncate block max-w-[160px]"
                            title={item.page_name}
                          >
                            {item.page_name}
                          </span>
                        </td>

                        {/* Status Badge */}
                        <td className="py-2.5 px-4">
                          {item.status === "running" && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 border border-sky-500/30 text-sky-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                              Đang chạy
                            </span>
                          )}
                          {item.status === "completed" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                              ✓ Đã chạy
                            </span>
                          )}
                          {item.status === "failed" && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-400">
                              ! Chạy lỗi
                            </span>
                          )}
                          {item.status === "pending" && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-800 border border-slate-700 text-slate-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-500" />
                              Chờ chạy
                            </span>
                          )}
                        </td>

                        {/* Action Cell */}
                        <td className="py-2.5 px-4 text-center">
                          {(() => {
                            const validUrl =
                              item.page_url && !item.page_url.includes("pages/creation")
                                ? item.page_url.startsWith("http")
                                  ? item.page_url
                                  : `https://${item.page_url}`
                                : null;

                            return validUrl ? (
                              <a
                                href={validUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold text-xs hover:underline"
                                title={`Mở Fanpage: ${validUrl}`}
                              >
                                <span>↗ Mở</span>
                              </a>
                            ) : (
                              <span className="text-gray-600 text-xs">-</span>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Panel 2: Giám sát các luồng thực thi */}
          <div className="bg-[#0e1624] border border-[#1b273a] rounded-xl p-5 shadow-xl space-y-4">
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                Giám sát các luồng thực thi
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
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
                      <button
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
                      </button>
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
