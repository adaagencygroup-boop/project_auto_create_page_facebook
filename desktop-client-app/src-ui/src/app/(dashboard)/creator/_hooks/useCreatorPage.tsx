"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import { localApi, vpsApi, Account, CreatePageItem, translateErrorMessage } from "@/lib/api_client";

import { SelectOption } from "@/components/common/CustomSelect";
import { useToast } from "@/components/common/Alert";
import { clearAllLogs } from "@/hooks/useLocalSSE";
import { getAuthUser, getAuthToken, clearUserWorkspaceState } from "@/lib/auth";
import { COUNTRY_LIST, STANDARD_GEMINI_MODELS, detectDelimiter, parsePageLines, validatePageItem, deduplicatePageLines } from "../_lib/creatorUtils";


export function useCreatorPage() {

  const router = useRouter();
  const [isExpired, setIsExpired] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("user_status") === "expired";
    }
    return false;
  });
  const [daysRemaining, setDaysRemaining] = useState<number | null>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("user_days_remaining");
      if (saved !== null) {
        const n = parseInt(saved, 10);
        if (!isNaN(n)) return n;
      }
    }
    return null;
  });
  const [expiredAtStr, setExpiredAtStr] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("user_expired_at") || "";
    }
    return "";
  });

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const hasLoadedAccountsRef = useRef(false);

  const isSelectableCreatorAccount = (account: Account): boolean => {
    if (account.login_status !== "logged_in") return false;
    const status = String(account.status || (account as any).account_status || "").toLowerCase();
    return status !== "die" && status !== "dead" && status !== "checkpoint";
  };
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [pageNamesText, setPageNamesText] = useState<string>("");
  const [inputTab, setInputTab] = useState<"paste" | "upload">("paste");
  const [delimiter, setDelimiter] = useState<string>("auto");
  const [customDelimiter, setCustomDelimiter] = useState<string>("");
  const [targetAdminUid, setTargetAdminUid] = useState<string>("");
  const [showAdminDropdown, setShowAdminDropdown] = useState<boolean>(false);
  const [adminSearchTerm, setAdminSearchTerm] = useState<string>("");
  const adminDropdownRef = useRef<HTMLDivElement>(null);
  const toast = useToast();
  const [maxThreads, setMaxThreads] = useState<number | string>(3);
  const [delayMin, setDelayMin] = useState<number | string>(120);
  const [delayMax, setDelayMax] = useState<number | string>(240);
  const [repeatCount, setRepeatCount] = useState<number | string>(1);
  const [countryCode, setCountryCode] = useState<string>("+84");
  const [geminiApiKey, setGeminiApiKey] = useState<string>("");
  const [geminiModel, setGeminiModel] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_gemini_model");
        if (saved) return saved;
      } catch (e) {}
    }
    return "gemini-2.5-flash";
  });
  const [checkingKey, setCheckingKey] = useState<boolean>(false);
  const [keyStatus, setKeyStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [running, setRunning] = useState<boolean>(false);
  const [isStartingTask, setIsStartingTask] = useState<boolean>(false);
  const startingTaskRef = useRef(false);
  const [viewMode, setViewMode] = useState<"setup" | "running">(() => {
    if (typeof window !== "undefined") {
      try {
        const activeUser = localStorage.getItem("pageforge_creator_active_user");
        const currentUser = localStorage.getItem("username");
        if (activeUser && currentUser && activeUser === currentUser) {
          const saved = localStorage.getItem("pageforge_creator_view_mode");
          if (saved === "running") return "running";
        }
      } catch (e) {}
    }
    return "setup";
  });
  const [launchedPages, setLaunchedPages] = useState<CreatePageItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const activeUser = localStorage.getItem("pageforge_creator_active_user");
        const currentUser = localStorage.getItem("username");
        if (activeUser && currentUser && activeUser === currentUser) {
          const saved = localStorage.getItem("pageforge_creator_launched_pages");
          if (saved) return JSON.parse(saved);
        }
      } catch (e) {}
    }
    return [];
  });
  const [recentCompletedRun, setRecentCompletedRun] = useState<{
    batchId?: string;
    pagesCount: number;
    timestamp: number;
  } | null>(() => {
    if (typeof window !== "undefined") {
      try {
        const activeUser = localStorage.getItem("pageforge_creator_active_user");
        const currentUser = localStorage.getItem("username");
        if (activeUser && currentUser && activeUser === currentUser) {
          const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
          if (saved) {
            const parsed = JSON.parse(saved);
            if (parsed && typeof parsed.timestamp === "number" && Date.now() - parsed.timestamp < 24 * 3600 * 1000) {
              return parsed;
            }
          }
        }
      } catch (e) {}
    }
    return null;
  });
  const [currentBatchId, setCurrentBatchId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const activeUser = localStorage.getItem("pageforge_creator_active_user");
      const currentUser = localStorage.getItem("username");
      if (activeUser && currentUser && activeUser === currentUser) {
        return localStorage.getItem("pageforge_creator_current_batch_id") || "";
      }
    }
    return "";
  });
  // Periodic ticker to smoothly update relative completion time
  const [, setCompletionTicker] = useState<number>(0);
  useEffect(() => {
    if (!recentCompletedRun) return;
    const interval = setInterval(() => {
      setCompletionTicker((prev) => prev + 1);
    }, 30000);
    return () => clearInterval(interval);
  }, [recentCompletedRun]);

  useEffect(() => {
    const user = getAuthUser() || (typeof window !== "undefined" ? localStorage.getItem("username") || "" : "");
    const token = getAuthToken();
    if (user && token) {
      vpsApi.getMyProfile(user, token).then((profile) => {
        if (typeof profile?.days_remaining === "number") {
          setDaysRemaining(profile.days_remaining);
          localStorage.setItem("user_days_remaining", String(profile.days_remaining));
        }
        if (profile?.expired_at) {
          setExpiredAtStr(profile.expired_at);
          localStorage.setItem("user_expired_at", profile.expired_at);
        }
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handleVpsEvent = (event: Event) => {
      const customEvent = event as CustomEvent<any>;
      const data = customEvent.detail;
      if (!data) return;
      const newStatus = data.status || data.extra?.status;
      if (data.action === "expired" || newStatus === "expired") {
        setIsExpired(true);
        setDaysRemaining(0);
        localStorage.setItem("user_days_remaining", "0");
        // Dừng an toàn tiến trình tạo Page đang chạy trong Local Engine
        localApi.stopPageCreation().catch(() => {});
      } else if (
        data.action === "approved" ||
        (data.action === "extended" && newStatus !== "expired") ||
        data.action === "unbanned" ||
        newStatus === "approved"
      ) {
        setIsExpired(false);
        const user = getAuthUser() || (typeof window !== "undefined" ? localStorage.getItem("username") || "" : "");
        const token = getAuthToken();
        if (user && token) {
          vpsApi.getMyProfile(user, token).then((profile) => {
            if (typeof profile?.days_remaining === "number") {
              setDaysRemaining(profile.days_remaining);
              localStorage.setItem("user_days_remaining", String(profile.days_remaining));
            }
            if (profile?.expired_at) {
              setExpiredAtStr(profile.expired_at);
              localStorage.setItem("user_expired_at", profile.expired_at);
            }
          }).catch(() => {});
        }
      }
    };

    window.addEventListener("vps_realtime_event", handleVpsEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleVpsEvent);
    };
  }, []);
  const [taskStartTime, setTaskStartTime] = useState<number>(0);
  const [isMounted, setIsMounted] = useState<boolean>(false);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [showStopConfirm, setShowStopConfirm] = useState<boolean>(false);
  const [refreshingProxy, setRefreshingProxy] = useState<boolean>(false);
  const [threadMode, setThreadMode] = useState<"preset" | "auto" | "custom">(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_thread_mode");
        if (saved === "auto" || saved === "custom" || saved === "preset") return saved;
      } catch (e) {}
    }
    return "auto";
  });
  const [isCustomThreads, setIsCustomThreads] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_thread_mode");
        return saved === "custom";
      } catch (e) {}
    }
    return false;
  });
  const [repeatMode, setRepeatMode] = useState<"preset" | "auto" | "custom">(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_repeat_mode");
        if (saved === "auto" || saved === "custom" || saved === "preset") return saved;
      } catch (e) {}
    }
    return "preset";
  });
  const [isCustomRepeat, setIsCustomRepeat] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("pageforge_creator_repeat_mode");
        return saved === "custom";
      } catch (e) {}
    }
    return false;
  });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    size: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const tablePreviewRef = useRef<HTMLDivElement>(null);

  // Table toggle & pagination/filter states
  const [showPreviewTable, setShowPreviewTable] = useState<boolean>(false);
  const [pageSearchTerm, setPageSearchTerm] = useState<string>("");
  const [pageStatusFilter, setPageStatusFilter] = useState<"all" | "valid" | "error">("all");
  const [pageRoundFilter, setPageRoundFilter] = useState<string>("all");
  const [pageCurrentPage, setPageCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Accounts table filter & pagination states
  const [accountStatusFilter, setAccountStatusFilter] = useState<"all" | "live" | "die" | "logged_in" | "not_logged_in">("all");
  const [accountCurrentPage, setAccountCurrentPage] = useState<number>(1);
  const [accountPageSize, setAccountPageSize] = useState<number>(10);

  // Restore stored inputs from localStorage on client mount
  useEffect(() => {
    setIsMounted(true);
    try {
      const currentUser = getAuthUser();
      const activeUser = localStorage.getItem("pageforge_creator_active_user");

      if (!activeUser || activeUser !== currentUser) {
        clearUserWorkspaceState();
        localStorage.setItem("pageforge_creator_active_user", currentUser || "");
        setViewMode("setup");
        setLaunchedPages([]);
        setRecentCompletedRun(null);
        setCurrentBatchId("");
        setPageNamesText("");
        setTaskStartTime(0);
        return;
      }

      const savedPageNames = localStorage.getItem("pageforge_creator_page_names");
      if (savedPageNames !== null) setPageNamesText(savedPageNames);

      const savedDelimiter = localStorage.getItem("pageforge_creator_delimiter");
      if (savedDelimiter) setDelimiter(savedDelimiter);

      const savedCustomDelim = localStorage.getItem("pageforge_creator_custom_delimiter");
      if (savedCustomDelim) setCustomDelimiter(savedCustomDelim);

      const savedAdminUid = localStorage.getItem("pageforge_creator_admin_uid");
      if (savedAdminUid) setTargetAdminUid(savedAdminUid);

      const savedPages = localStorage.getItem("pageforge_creator_launched_pages");
      if (savedPages) {
        const parsed = JSON.parse(savedPages);
        if (Array.isArray(parsed) && parsed.length > 0) setLaunchedPages(parsed);
      }

      const savedStartTime =
        localStorage.getItem("pageforge_creator_start_time") ||
        sessionStorage.getItem("pageforge_creator_start_time");
      if (savedStartTime) setTaskStartTime(Number(savedStartTime));
    } catch (e) {
      console.error("Error restoring creator state from storage:", e);
    }
  }, []);

  // Filter only accounts with logged_in status (Bug 2.2 fix: hard filter for Page Creator)
  const loggedInAccounts = useMemo(() => {
    return accounts.filter((a) => a.login_status === "logged_in");
  }, [accounts]);

  // Compute maximum threads allowed (never exceed selected accounts count, hard-capped at 10)
  const HARD_MAX_THREADS = 10;
  const maxAllowedThreads = Math.min(
    HARD_MAX_THREADS,
    Math.max(1, selectedUids.length || loggedInAccounts.length || 1)
  );

  // Số luồng thực tế áp dụng (tự động theo số nick chọn ở bảng bên trái hoặc cấu hình bên phải)
  const effectiveThreads = useMemo(() => {
    if (threadMode === "auto") {
      return maxAllowedThreads;
    }
    const num = typeof maxThreads === "string" ? parseInt(maxThreads, 10) : maxThreads;
    return Math.max(1, Math.min(isNaN(num) || num < 1 ? 1 : num, maxAllowedThreads));
  }, [threadMode, maxAllowedThreads, maxThreads]);

  const handleUpdateThreads = (val: number | string) => {
    if (val === "" || val === undefined || val === null) {
      setMaxThreads("");
      return;
    }
    const parsed = typeof val === "string" ? parseInt(val.replace(/\D/g, ""), 10) : val;
    if (isNaN(parsed) || parsed < 1) {
      setMaxThreads(1);
      localApi.saveSetting("threads", "1").catch(() => {});
      return;
    }
    const safe = Math.max(1, Math.min(parsed, maxAllowedThreads));
    setMaxThreads(safe);
    localApi.saveSetting("threads", String(safe)).catch(() => {});
  };

  // Tự động đồng bộ maxThreads và lưu khi threadMode là auto
  useEffect(() => {
    if (threadMode === "auto" && isMounted) {
      setMaxThreads(maxAllowedThreads);
      localApi.saveSetting("threads", String(maxAllowedThreads)).catch(() => {});
    }
  }, [threadMode, maxAllowedThreads, isMounted]);

  const handleUpdateRepeatCount = (val: number | string) => {
    if (val === "" || val === undefined || val === null) {
      setRepeatCount("");
      return;
    }
    const parsed = typeof val === "string" ? parseInt(val.replace(/\D/g, ""), 10) : val;
    if (isNaN(parsed) || parsed < 1) {
      setRepeatCount(1);
      localApi.saveSetting("repeat_count", "1").catch(() => {});
      return;
    }
    const safe = Math.max(1, Math.min(parsed, 100));
    setRepeatCount(safe);
    localApi.saveSetting("repeat_count", String(safe)).catch(() => {});
  };

  const delayMinNum = typeof delayMin === "number" ? delayMin : Number(delayMin);
  const delayMaxNum = typeof delayMax === "number" ? delayMax : Number(delayMax);

  const isDelayMinInvalid = delayMin === "" || isNaN(delayMinNum) || delayMinNum <= 0;
  const isDelayMaxInvalid = delayMax === "" || isNaN(delayMaxNum) || delayMaxNum <= 0;
  const isDelayOrderInvalid = !isDelayMinInvalid && !isDelayMaxInvalid && delayMinNum > delayMaxNum;

  const delayOverallError = useMemo(() => {
    if (isDelayMinInvalid) {
      return "Độ trễ Min phải là số nguyên dương lớn hơn 0.";
    }
    if (isDelayMaxInvalid) {
      return "Độ trễ Max phải là số nguyên dương lớn hơn 0.";
    }
    if (isDelayOrderInvalid) {
      return "Độ trễ Min không được lớn hơn Max (Min ≤ Max).";
    }
    return null;
  }, [isDelayMinInvalid, isDelayMaxInvalid, isDelayOrderInvalid]);

  const delayWarning = useMemo(() => {
    if (delayOverallError) return null;
    if (delayMinNum < 60 || delayMaxNum < 60) {
      return "Cảnh báo: Độ trễ dưới 60s có thể làm tăng nguy cơ checkpoint Facebook!";
    }
    return null;
  }, [delayOverallError, delayMinNum, delayMaxNum]);

  const handleDelayMinChange = (valStr: string) => {
    setDelayMin(valStr);
    const parsed = Number(valStr);
    if (!isNaN(parsed) && parsed > 0) {
      localApi.saveSetting("delay_min", String(parsed)).catch(() => {});
    }
  };

  const handleDelayMinBlur = () => {
    const parsed = Number(delayMin);
    if (isNaN(parsed) || parsed <= 0) {
      setDelayMin(120);
      localApi.saveSetting("delay_min", "120").catch(() => {});
    }
  };

  const handleDelayMaxChange = (valStr: string) => {
    setDelayMax(valStr);
    const parsed = Number(valStr);
    if (!isNaN(parsed) && parsed > 0) {
      localApi.saveSetting("delay_max", String(parsed)).catch(() => {});
    }
  };

  const handleDelayMaxBlur = () => {
    const parsed = Number(delayMax);
    if (isNaN(parsed) || parsed <= 0) {
      setDelayMax(240);
      localApi.saveSetting("delay_max", "240").catch(() => {});
    }
  };

  useEffect(() => {
    if (threadMode === "auto") {
      handleUpdateThreads(maxAllowedThreads);
    } else if (selectedUids.length > 0 && Number(maxThreads) > selectedUids.length) {
      handleUpdateThreads(selectedUids.length);
    }
  }, [selectedUids.length, threadMode, maxAllowedThreads]);

  // Load accounts, settings, and active engine task status
  const loadData = async () => {
    try {
      const [accs, settings, taskStatus]: [any, any, any] = await Promise.all([
        localApi.getAccounts(),
        localApi.getSettings ? localApi.getSettings() : Promise.resolve({}),
        localApi.getTaskStatus ? localApi.getTaskStatus() : Promise.resolve({ running: false }),
      ]);
      setAccounts(accs);

      // Restore selected UIDs from localStorage if saved, else default to selectable logged-in accounts
      hasLoadedAccountsRef.current = true;
      const selectableAccs = accs.filter(isSelectableCreatorAccount);
      const selectableUidSet = new Set(selectableAccs.map((a: Account) => a.uid));
      let savedUids: string[] = [];
      try {
        const raw = localStorage.getItem("pageforge_creator_selected_uids");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            savedUids = Array.from(new Set(parsed.filter((id) => selectableUidSet.has(id))));
          }
        }
      } catch (e) {}

      if (savedUids.length > 0) {
        setSelectedUids(savedUids);
      } else {
        setSelectedUids((prev) =>
          prev.length === 0
            ? selectableAccs.map((a: Account) => a.uid)
            : Array.from(new Set(prev.filter((id) => selectableUidSet.has(id))))
        );
      }

      if (settings) {
        if (settings["gemini_api_key"]) setGeminiApiKey(settings["gemini_api_key"]);
        const loadedModel = settings["gemini_model"] || (typeof window !== "undefined" ? localStorage.getItem("pageforge_creator_gemini_model") : null) || "";
        if (loadedModel && STANDARD_GEMINI_MODELS.includes(loadedModel)) {
          setGeminiModel(loadedModel);
        } else if (!settings["gemini_model"]) {
          setGeminiModel("gemini-2.5-flash");
        }
        if (settings["target_admin_uid"]) {
          setTargetAdminUid((prev) => prev || settings["target_admin_uid"]);
        }
        if (settings["threads"]) {
          const loadedThreads = Number(settings["threads"]) || 3;
          setMaxThreads(loadedThreads);
        }
        if (settings["repeat_count"]) {
          const loadedRepeat = Number(settings["repeat_count"]) || 1;
          setRepeatCount(loadedRepeat);
        }
        if (settings["country_code"]) setCountryCode(settings["country_code"]);
        if (settings["delay_min"]) setDelayMin(Number(settings["delay_min"]) || 120);
        if (settings["delay_max"]) setDelayMax(Number(settings["delay_max"]) || 240);
      }

      // Check running tasks state from engine
      if (taskStatus && taskStatus.running) {
        setRunning(true);
        if (taskStatus.batch_id) {
          setCurrentBatchId(taskStatus.batch_id);
          try {
            localStorage.setItem("pageforge_creator_current_batch_id", taskStatus.batch_id);
          } catch (e) {}
        }
        if (taskStatus.pages && taskStatus.pages.length > 0) {
          setLaunchedPages(taskStatus.pages);
          try {
            localStorage.setItem("pageforge_creator_launched_pages", JSON.stringify(taskStatus.pages));
          } catch (e) {}
        }
        if (taskStatus.target_admin_uid) {
          setTargetAdminUid(taskStatus.target_admin_uid);
        }
        if (taskStatus.threads) {
          setMaxThreads(taskStatus.threads);
        }
        if (taskStatus.start_time) {
          setTaskStartTime(taskStatus.start_time);
          try {
            sessionStorage.setItem("pageforge_creator_start_time", String(taskStatus.start_time));
            localStorage.setItem("pageforge_creator_start_time", String(taskStatus.start_time));
          } catch (e) {}
        }

        const savedMode = localStorage.getItem("pageforge_creator_view_mode");
        if (savedMode !== "setup") {
          setViewMode("running");
        }
      } else {
        setRunning(false);
        const currentUser = getAuthUser();
        const isOwnerMatch = !taskStatus?.owner_username || taskStatus.owner_username === currentUser;

        if (isOwnerMatch && taskStatus && taskStatus.batch_id) {
          setCurrentBatchId(taskStatus.batch_id);
          try {
            localStorage.setItem("pageforge_creator_current_batch_id", taskStatus.batch_id);
          } catch (e) {}
        }
        if (isOwnerMatch && taskStatus && taskStatus.pages && taskStatus.pages.length > 0) {
          setLaunchedPages(taskStatus.pages);
          try {
            localStorage.setItem("pageforge_creator_launched_pages", JSON.stringify(taskStatus.pages));
          } catch (e) {}
        }
        if (isOwnerMatch && taskStatus && taskStatus.start_time) {
          setTaskStartTime(taskStatus.start_time);
        }
        // If task finished and has finished_time, check if recentCompletedRun needs syncing
        if (isOwnerMatch && taskStatus && taskStatus.finished_time && taskStatus.finished_time > 0 && taskStatus.pages && taskStatus.pages.length > 0) {
          const finishedBatchId = taskStatus.batch_id || "";
          setRecentCompletedRun((prev) => {
            if (prev && prev.batchId === finishedBatchId && prev.timestamp) return prev;
            let completionTimestamp = taskStatus.finished_time || Date.now();
            let pagesCount = taskStatus.pages?.length || 0;
            try {
              const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
              if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed?.batchId === finishedBatchId && parsed?.timestamp) {
                  completionTimestamp = parsed.timestamp;
                }
                if (parsed?.pagesCount) pagesCount = parsed.pagesCount;
              }
            } catch (e) {}
            const batchSummary = {
              batchId: finishedBatchId,
              pagesCount: pagesCount > 0 ? pagesCount : (launchedPages.length || buildPages().length),
              timestamp: completionTimestamp,
            };
            try {
              localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify(batchSummary));
            } catch (e) {}
            return batchSummary;
          });
        }
        const savedMode = localStorage.getItem("pageforge_creator_view_mode");
        if (isOwnerMatch && savedMode === "running" && launchedPages.length > 0) {
          // Engine đã dừng — giữ nguyên running view nếu người dùng này vừa chạy batch
          setViewMode("running");
        } else if (!isOwnerMatch || !taskStatus?.pages || taskStatus.pages.length === 0) {
          setViewMode("setup");
        }
      }
    } catch (err) {
      console.error("Failed to load initial data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Tự động thăm dò trạng thái tác vụ ngầm khi đang ở giao diện Setup
  useEffect(() => {
    if (!running || viewMode !== "setup") return;

    const interval = setInterval(async () => {
      try {
        const taskStatus = await localApi.getTaskStatus();
        if (taskStatus && taskStatus.running === false) {
          setRunning(false);
          const finishedBatchId = taskStatus.batch_id || currentBatchId || "";
          setRecentCompletedRun((prev) => {
            if (prev && prev.batchId === finishedBatchId && prev.timestamp) return prev;
            let existingTimestamp = taskStatus.finished_time || Date.now();
            let existingPagesCount = launchedPages.length > 0 ? launchedPages.length : buildPages().length;
            try {
              const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
              if (saved) {
                const parsed = JSON.parse(saved);
                if (parsed?.batchId === finishedBatchId && parsed?.timestamp) {
                  existingTimestamp = parsed.timestamp;
                }
                if (parsed?.pagesCount) existingPagesCount = parsed.pagesCount;
              }
            } catch (e) {}
            const batchSummary = {
              batchId: finishedBatchId,
              pagesCount: existingPagesCount,
              timestamp: existingTimestamp,
            };
            try {
              localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify(batchSummary));
            } catch (e) {}
            return batchSummary;
          });
        }
      } catch (e) {
        // Bỏ qua lỗi tạm thời khi ngắt kết nối mạng
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [running, viewMode, launchedPages, currentBatchId]);

  // ── Auto-save inputs & options to localStorage ──
  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_page_names", pageNamesText);
    } catch (e) {}
  }, [pageNamesText, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_selected_uids", JSON.stringify(selectedUids));
    } catch (e) {}
  }, [selectedUids, isMounted]);

  useEffect(() => {
    if (!hasLoadedAccountsRef.current) return;
    const selectableUidSet = new Set(
      accounts.filter(isSelectableCreatorAccount).map((a) => a.uid)
    );
    setSelectedUids((prev) => {
      const next = Array.from(new Set(prev.filter((id) => selectableUidSet.has(id))));
      return next.length === prev.length && next.every((id, i) => id === prev[i]) ? prev : next;
    });
  }, [accounts]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_delimiter", delimiter);
    } catch (e) {}
  }, [delimiter, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_custom_delimiter", customDelimiter);
    } catch (e) {}
  }, [customDelimiter, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_admin_uid", targetAdminUid);
    } catch (e) {}
  }, [targetAdminUid, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_view_mode", viewMode);
    } catch (e) {}
  }, [viewMode, isMounted]);

  useEffect(() => {
    if (!isMounted) return;
    try {
      localStorage.setItem("pageforge_creator_launched_pages", JSON.stringify(launchedPages));
    } catch (e) {}
  }, [launchedPages, isMounted]);

  // Filter accounts by search query and status filter
  const filteredAccounts = useMemo(() => {
    let result = loggedInAccounts;
    const q = searchTerm.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (a) =>
          a.uid.toLowerCase().includes(q) ||
          (a.profile_name && a.profile_name.toLowerCase().includes(q)) ||
          (a.proxy && a.proxy.toLowerCase().includes(q))
      );
    }
    if (accountStatusFilter === "logged_in") {
      result = result.filter((a) => a.login_status === "logged_in");
    } else if (accountStatusFilter === "not_logged_in") {
      result = result.filter((a) => a.login_status !== "logged_in");
    } else if (accountStatusFilter === "live") {
      result = result.filter(
        (a) => a.status === "live" || (a as any).account_status === "live"
      );
    } else if (accountStatusFilter === "die") {
      result = result.filter(
        (a) => a.status === "die" || (a as any).account_status === "die"
      );
    }
    return result;
  }, [loggedInAccounts, searchTerm, accountStatusFilter]);

  const totalAccountPages = Math.max(1, Math.ceil(filteredAccounts.length / accountPageSize));
  const paginatedAccounts = useMemo(() => {
    const start = (accountCurrentPage - 1) * accountPageSize;
    return filteredAccounts.slice(start, start + accountPageSize);
  }, [filteredAccounts, accountCurrentPage, accountPageSize]);

  useEffect(() => {
    setAccountCurrentPage(1);
  }, [searchTerm, accountStatusFilter]);

  // Click outside to close admin UID dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        adminDropdownRef.current &&
        !adminDropdownRef.current.contains(event.target as Node)
      ) {
        setShowAdminDropdown(false);
      }
    }
    if (showAdminDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAdminDropdown]);

  // Filter accounts for Admin UID quick selection
  const filteredAdminAccounts = useMemo(() => {
    if (!adminSearchTerm.trim()) return accounts;
    const q = adminSearchTerm.trim().toLowerCase();
    return accounts.filter(
      (a) =>
        a.uid.toLowerCase().includes(q) ||
        (a.profile_name && a.profile_name.toLowerCase().includes(q))
    );
  }, [accounts, adminSearchTerm]);

  // Check if admin UID matches any selected creator accounts
  const isMatchingSelectedCreator = useMemo(() => {
    const adminUid = targetAdminUid.trim();
    if (!adminUid) return false;
    return selectedUids.includes(adminUid);
  }, [targetAdminUid, selectedUids]);

  // Proxy status computation from real accounts
  const proxyStats = useMemo(() => {
    const total = accounts.length;
    if (total === 0) return { live: 0, total: 0, percent: 100 };
    const withProxy = accounts.filter((a) => a.proxy && a.proxy.trim().length > 0).length;
    const percent = Math.round((withProxy / total) * 100);
    return { live: withProxy, total, percent };
  }, [accounts]);

  const handleRefreshProxy = async () => {
    setRefreshingProxy(true);
    await loadData();
    setTimeout(() => setRefreshingProxy(false), 500);
  };

  const detectedDelimiter = useMemo(
    () => detectDelimiter(pageNamesText),
    [pageNamesText]
  );

  const effectiveDelimiter = useMemo(() => {
    if (delimiter === "auto") {
      return detectedDelimiter;
    }
    if (delimiter === "custom") {
      return customDelimiter.trim() || "|";
    }
    return delimiter;
  }, [delimiter, detectedDelimiter, customDelimiter]);

  const sepDisplay = useMemo(() => {
    if (effectiveDelimiter === "\\t" || effectiveDelimiter === "\t") {
      return "Tab";
    }
    return effectiveDelimiter;
  }, [effectiveDelimiter]);

  const delimiterOptions = useMemo<SelectOption<string>[]>(
    () => [
      { value: "auto", label: `⚡ Tự động (${sepDisplay})` },
      { value: "|", label: "| (Dấu gạch đứng)" },
      { value: ",", label: ", (Dấu phẩy - CSV)" },
      { value: "\\t", label: "Tab (Ký tự Tab - TSV)" },
      { value: ";", label: "; (Dấu chấm phẩy)" },
      { value: "custom", label: "Tùy chỉnh khác..." },
    ],
    [sepDisplay]
  );

  const threadOptions = useMemo<SelectOption<string>[]>(() => {
    return [
      {
        value: "auto",
        label: `Tự động theo số nick (${maxAllowedThreads} luồng)`,
        badge: "Thông minh",
      },
      { value: "1", label: "1 luồng (tuần tự)" },
      { value: "2", label: "2 luồng song song" },
      { value: "3", label: "3 luồng song song" },
      { value: "5", label: "5 luồng song song" },
      { value: "8", label: "8 luồng song song" },
      { value: "10", label: "10 luồng song song (Tối đa)" },
      { value: "custom", label: "Tùy chỉnh khác (1 - 10)..." },
    ].filter(
      (opt) =>
        opt.value === "auto" ||
        opt.value === "custom" ||
        Number(opt.value) <= maxAllowedThreads
    );
  }, [maxAllowedThreads]);

  const parsedItems = useMemo(
    () => parsePageLines(pageNamesText, effectiveDelimiter),
    [pageNamesText, effectiveDelimiter]
  );

  const inputStats = useMemo(() => {
    const total = parsedItems.length;
    const withPhone = parsedItems.filter((i) => i.phone && i.phone.trim().length > 0).length;
    const withEmail = parsedItems.filter((i) => i.email && i.email.trim().length > 0).length;
    const withAddress = parsedItems.filter((i) => i.address && i.address.trim().length > 0).length;
    return { total, withPhone, withEmail, withAddress };
  }, [parsedItems]);

  // Tính số vòng tự động cần thiết để tạo hết tất cả page đã nhập
  const autoCalculatedRounds = useMemo(() => {
    if (parsedItems.length === 0 || selectedUids.length === 0) return 1;
    return Math.min(100, Math.max(1, Math.ceil(parsedItems.length / selectedUids.length)));
  }, [parsedItems.length, selectedUids.length]);

  const effectiveRepeatCount =
    repeatMode === "auto"
      ? autoCalculatedRounds
      : typeof repeatCount === "string"
      ? parseInt(repeatCount, 10) || 1
      : repeatCount || 1;

  const repeatOptions = useMemo<SelectOption<string>[]>(() => {
    const autoLabel =
      parsedItems.length > 0 && selectedUids.length > 0
        ? `Tự động tính theo số page (${autoCalculatedRounds} vòng)`
        : "Tự động tính theo số page";

    return [
      {
        value: "auto",
        label: autoLabel,
        badge: "Thông minh",
      },
      { value: "1", label: "1 vòng (Mặc định)" },
      { value: "2", label: "2 vòng lặp" },
      { value: "3", label: "3 vòng lặp" },
      { value: "5", label: "5 vòng lặp" },
      { value: "10", label: "10 vòng lặp" },
      { value: "custom", label: "Tùy chỉnh khác..." },
    ];
  }, [autoCalculatedRounds, parsedItems.length, selectedUids.length]);

  const countryOptions = useMemo<SelectOption<string>[]>(
    () =>
      COUNTRY_LIST.map((c) => ({
        value: c.code,
        label: c.label,
        icon: c.flag,
      })),
    []
  );

  const geminiModelOptions = useMemo<SelectOption<string>[]>(
    () => [
      { value: "gemini-2.5-flash", label: "⚡ Gemini 2.5 Flash (Mặc định - Cân bằng)", badge: "Khuyên dùng" },
      { value: "gemini-3.8-flash", label: "🚀 Gemini 3.8 Flash (Mới nhất - Tốc độ cao)" },
      { value: "gemini-3.6-flash", label: "✨ Gemini 3.6 Flash (Phản hồi siêu tốc)" },
      { value: "gemini-3.5-flash", label: "🌟 Gemini 3.5 Flash (Frontier)" },
      { value: "gemini-3.5-flash-lite", label: "✨ Gemini 3.5 Flash-Lite (Tối ưu hạn ngạch)" },
      { value: "gemini-3.1-flash-lite", label: "⚡ Gemini 3.1 Flash-Lite (Siêu mượt mà)" },
      { value: "gemini-2.5-flash-lite", label: "🛡️ Gemini 2.5 Flash-Lite (Tiết kiệm Quota / Ổn định nhất)", badge: "Chống 429" },
    ],
    []
  );

  // Build pages[] with round-robin mapping to selected UIDs according to effectiveRepeatCount rounds
  // Tự động xoay tua để tránh gán trùng 1 page cho cùng 1 UID qua các vòng nếu có nhiều UID
  const buildPages = (): CreatePageItem[] => {
    if (parsedItems.length === 0 || selectedUids.length === 0) return [];
    const maxPages = Math.min(parsedItems.length, selectedUids.length * Math.max(1, effectiveRepeatCount));
    const candidatePages = parsedItems.slice(0, maxPages);

    const result: CreatePageItem[] = [];
    const uidCreatedPages = new Map<string, Set<string>>();
    selectedUids.forEach((uid) => uidCreatedPages.set(uid, new Set()));

    candidatePages.forEach((item, idx) => {
      const normName = (item.page_name || "").trim().toLowerCase();
      const round = Math.floor(idx / selectedUids.length) + 1;
      const defaultUid = selectedUids[idx % selectedUids.length];

      // Nếu có nhiều nick, ưu tiên tìm nick chưa từng tạo page này
      let assignedUid = defaultUid;
      if (selectedUids.length > 1 && normName && uidCreatedPages.get(defaultUid)?.has(normName)) {
        const availableUid = selectedUids.find((u) => !uidCreatedPages.get(u)?.has(normName));
        if (availableUid) {
          assignedUid = availableUid;
        }
      }

      if (normName) {
        uidCreatedPages.get(assignedUid)?.add(normName);
      }

      result.push({
        uid: assignedUid,
        page_name: item.page_name,
        phone: item.phone,
        email: item.email,
        address: item.address,
        loop_round: round,
      });
    });

    return result;
  };

  const previewPages = useMemo(() => buildPages(), [parsedItems, selectedUids, effectiveRepeatCount]);

  // Duplicate page name & UID assignment tracking across previewPages
  const duplicateInfo = useMemo(() => {
    const nameCount = new Map<string, number>();
    const uidNameCount = new Map<string, number>();
    const uidFirstRound = new Map<string, number>();

    previewPages.forEach((p) => {
      const nameKey = (p.page_name || "").trim().toLowerCase();
      if (nameKey) {
        nameCount.set(nameKey, (nameCount.get(nameKey) || 0) + 1);
        const uidKey = `${p.uid}:::${nameKey}`;
        uidNameCount.set(uidKey, (uidNameCount.get(uidKey) || 0) + 1);
        if (!uidFirstRound.has(uidKey)) {
          uidFirstRound.set(uidKey, p.loop_round || 1);
        }
      }
    });

    let duplicateInListTotal = 0;
    nameCount.forEach((count) => {
      if (count > 1) duplicateInListTotal += (count - 1);
    });

    return {
      nameCount,
      uidNameCount,
      uidFirstRound,
      duplicateCount: duplicateInListTotal,
    };
  }, [previewPages]);

  // Helper validate function taking duplicate context into account
  const getPageValidation = (item: CreatePageItem) => {
    const nameKey = (item.page_name || "").trim().toLowerCase();
    const uidKey = `${item.uid}:::${nameKey}`;
    const isDuplicateInList = nameKey ? (duplicateInfo.nameCount.get(nameKey) || 0) > 1 : false;
    const isDuplicateForUid = nameKey ? (duplicateInfo.uidNameCount.get(uidKey) || 0) > 1 : false;
    const firstRound = nameKey ? duplicateInfo.uidFirstRound.get(uidKey) : undefined;
    const isLaterRoundDuplicate = isDuplicateForUid && firstRound !== undefined && (item.loop_round || 1) > firstRound;

    return validatePageItem(item, {
      isDuplicateInList,
      isDuplicateForUid,
      earlierRound: isLaterRoundDuplicate ? firstRound : undefined,
    });
  };

  const handleDeduplicatePages = () => {
    if (!pageNamesText.trim()) return;
    const { newText, duplicateCount } = deduplicatePageLines(pageNamesText, effectiveDelimiter);
    if (duplicateCount > 0) {
      setPageNamesText(newText);
      toast.success(
        `Đã tự động loại bỏ ${duplicateCount} dòng Fanpage bị trùng lặp khỏi danh sách!`,
        "LỌC TRÙNG LẶP THÀNH CÔNG"
      );
    } else {
      toast.info("Danh sách hiện tại không có Fanpage nào bị trùng lặp!", "THÔNG BÁO");
    }
  };

  const availableRounds = useMemo(() => {
    const rounds = new Set<number>();
    previewPages.forEach((p) => {
      rounds.add(p.loop_round || 1);
    });
    return Array.from(rounds).sort((a, b) => a - b);
  }, [previewPages]);

  const roundFilterOptions = useMemo<SelectOption<string>[]>(() => {
    const opts: SelectOption<string>[] = [
      { value: "all", label: `Tất cả các vòng (${previewPages.length})` },
    ];
    availableRounds.forEach((r) => {
      const count = previewPages.filter((p) => (p.loop_round || 1) === r).length;
      opts.push({
        value: String(r),
        label: `Vòng ${r} (${count} page)`,
      });
    });
    return opts;
  }, [availableRounds, previewPages]);

  const filteredPreviewPages = useMemo(() => {
    let result = previewPages;
    const q = pageSearchTerm.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (p) =>
          p.page_name.toLowerCase().includes(q) ||
          (p.phone && p.phone.toLowerCase().includes(q)) ||
          (p.email && p.email.toLowerCase().includes(q)) ||
          (p.address && p.address.toLowerCase().includes(q)) ||
          (p.uid && p.uid.toLowerCase().includes(q))
      );
    }
    if (pageStatusFilter === "valid") {
      result = result.filter((p) => getPageValidation(p).isValid);
    } else if (pageStatusFilter === "error") {
      result = result.filter((p) => !getPageValidation(p).isValid);
    }
    if (pageRoundFilter !== "all") {
      const targetRound = Number(pageRoundFilter);
      result = result.filter((p) => (p.loop_round || 1) === targetRound);
    }
    return result;
  }, [previewPages, pageSearchTerm, pageStatusFilter, pageRoundFilter, duplicateInfo]);

  const totalPagePages = Math.max(1, Math.ceil(filteredPreviewPages.length / pageSize));
  const paginatedPreviewPages = useMemo(() => {
    const start = (pageCurrentPage - 1) * pageSize;
    return filteredPreviewPages.slice(start, start + pageSize);
  }, [filteredPreviewPages, pageCurrentPage, pageSize]);

  useEffect(() => {
    setPageCurrentPage(1);
  }, [pageSearchTerm, pageStatusFilter, pageRoundFilter]);

  // Handle template download (Chuẩn Excel UTF-8 BOM)
  const handleDownloadTemplate = () => {
    const content =
      "Tên Page,SĐT,Email,Địa Chỉ\r\n" +
      'Luna Coffee Premium,"\t0988888888",contact@lunacoffee.com,"Hoàn Kiếm, Hà Nội"\r\n' +
      'Nội Thất Hiện Đại SkyHome,"\t0977123456",support@skyhome.vn,"Ba Đình, Hà Nội"\r\n' +
      'Thời Trang Trẻ GenZ,"\t0912345678",sales@genzstyle.com,"Quận 1, TP Hồ Chí Minh"\r\n';
    const bom = new Uint8Array([0xEF, 0xBB, 0xBF]);
    const blob = new Blob([bom, content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "template_tao_fanpage.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Process CSV/TXT file content
  const processFile = (file: File) => {
    if (!file) return;
    const sizeStr =
      file.size < 1024 * 1024
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(2)} MB`;
    setUploadedFile({ name: file.name, size: sizeStr });

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (!text) return;
      setPageNamesText(text);
      setInputTab("paste");
    };
    reader.readAsText(file, "utf-8");
  };

  // Handle CSV/TXT file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  // Test Gemini API key directly
  const handleTestGeminiKey = async () => {
    const key = geminiApiKey.trim();
    if (!key) {
      toast.warning("Vui lòng nhập Gemini API Key trước khi kiểm tra!", "GEMINI API KEY");
      return;
    }

    setCheckingKey(true);
    setKeyStatus("idle");
    try {
      const targetModel = geminiModel.trim() || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: "Hello, reply with OK" }] }],
          }),
        }
      );

      if (res.ok) {
        setKeyStatus("valid");
        await localApi.saveSetting("gemini_api_key", key);
        toast.success("Gemini API Key hợp lệ và đã được lưu vào hệ thống!", "KẾT NỐI GEMINI");
      } else {
        const errorData = await res.json().catch(() => ({}));
        const rawMsg = errorData?.error?.message || "";
        const isQuota429 = res.status === 429 || /quota|resource_exhausted|exceeded your current quota/i.test(rawMsg);
        const isInvalidKey = res.status === 400 && /API_KEY_INVALID|invalid api key/i.test(rawMsg);
        const isNotFound404 = res.status === 404;

        if (isQuota429) {
          // Key hoàn toàn hợp lệ, chỉ là model chạm quota Free Tier
          setKeyStatus("valid");
          await localApi.saveSetting("gemini_api_key", key);
          toast.warning(
            `Hết Quota (429) model ${targetModel}. Vui lòng thử lại sau hoặc đổi model (Key đã được lưu thành công)`,
            "KẾT NỐI GEMINI"
          );
        } else if (isInvalidKey) {
          setKeyStatus("invalid");
          toast.error("Gemini API Key không chính xác. Vui lòng kiểm tra lại!", "KẾT NỐI GEMINI");
        } else if (isNotFound404) {
          setKeyStatus("invalid");
          toast.error(`Model '${targetModel}' không tồn tại hoặc đã ngừng hỗ trợ.`, "KẾT NỐI GEMINI");
        } else {
          setKeyStatus("invalid");
          let cleanMsg = rawMsg.split(/https?:\/\//i)[0].replace(/[*•]/g, "").trim();
          if (cleanMsg.length > 90) cleanMsg = cleanMsg.slice(0, 90) + "...";
          toast.error(cleanMsg || "Không thể kết nối máy chủ Gemini. Vui lòng thử lại!", "KẾT NỐI GEMINI");
        }
      }
    } catch (err: any) {
      setKeyStatus("invalid");
      toast.error("Lỗi kết nối mạng: Không thể gửi yêu cầu tới máy chủ Gemini", "LỖI KẾT NỐI GEMINI");
    } finally {
      setCheckingKey(false);
    }
  };

  // Start automation task
  const handleStartTask = async () => {
    if (startingTaskRef.current) return;
    if (selectedUids.length === 0) {
      toast.warning("Vui lòng tích chọn ít nhất 1 tài khoản Facebook để thực thi!", "CHƯA CHỌN TÀI KHOẢN");
      return;
    }
    if (parsedItems.length === 0) {
      toast.warning("Vui lòng nhập ít nhất 1 dòng thông tin Fanpage cần tạo!", "CHƯA NHẬP DANH SÁCH");
      return;
    }
    const adminUid = targetAdminUid.trim();
    if (!adminUid) {
      toast.warning("Vui lòng nhập Facebook UID sẽ nhận quyền Admin Full Control!", "THIẾU UID ADMIN");
      return;
    }

    if (delayOverallError) {
      toast.error(`Lỗi cấu hình độ trễ: ${delayOverallError}`, "CẤU HÌNH ĐỘ TRỄ");
      return;
    }

    if (delayWarning) {
      const confirmed = window.confirm(
        "⚠️ Cảnh báo an toàn Facebook:\n\nĐộ trễ mỗi lần tạo đang đặt dưới 60 giây. Tốc độ này có thể làm tăng nguy cơ checkpoint tài khoản!\n\nBạn có chắc chắn muốn tiếp tục chạy không?"
      );
      if (!confirmed) {
        return;
      }
    }

    startingTaskRef.current = true;
    setIsStartingTask(true);

    const pages = buildPages();
    // Validate all pages before starting
    const invalidItems = pages.filter((p) => !getPageValidation(p).isValid);
    if (invalidItems.length > 0) {
      toast.error(
        `Danh sách có ${invalidItems.length} Fanpage Không hợp lệ (thiếu Email, Địa chỉ hoặc bị trùng lặp). Vui lòng kiểm tra và bổ sung trước khi tiến hành tạo page!`,
        "THÔNG TIN KHÔNG HỢP LỆ"
      );
      setShowPreviewTable(true);
      setTimeout(() => {
        tablePreviewRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 100);
      return;
    }

    startingTaskRef.current = true;
    setIsStartingTask(true);
    const now = Date.now();
    const newBatchId = `batch_${now}`;

    // Clear previous logs on new batch launch
    clearAllLogs();

    try {
      sessionStorage.removeItem("pageforge_creator_task_list");
      localStorage.removeItem("pageforge_creator_task_list");
      localStorage.removeItem("pageforge_creator_last_completed_batch");
      localStorage.removeItem("pageforge_creator_elapsed_seconds");
      localStorage.removeItem("pageforge_notified_batch_id");
      localStorage.setItem("pageforge_creator_current_batch_id", newBatchId);
      setRecentCompletedRun(null);
      setCurrentBatchId(newBatchId);
      sessionStorage.setItem("pageforge_creator_start_time", String(now));
      localStorage.setItem("pageforge_creator_start_time", String(now));
    } catch (e) {}

    try {
      // Save settings
      await Promise.all([
        geminiApiKey.trim() ? localApi.saveSetting("gemini_api_key", geminiApiKey.trim()) : Promise.resolve(),
        localApi.saveSetting("gemini_model", geminiModel),
        localApi.saveSetting("target_admin_uid", adminUid),
        localApi.saveSetting("threads", String(effectiveThreads)),
        localApi.saveSetting("repeat_count", String(effectiveRepeatCount)),
        localApi.saveSetting("country_code", countryCode),
        localApi.saveSetting("delay_min", String(delayMinNum)),
        localApi.saveSetting("delay_max", String(delayMaxNum)),
      ]);

      await localApi.startPageCreation({
        pages,
        target_admin_uid: adminUid,
        threads: effectiveThreads,
        delay_min: delayMinNum,
        delay_max: delayMaxNum,
        repeat_count: effectiveRepeatCount,
        country_code: countryCode,
        batch_id: newBatchId,
      });

      // Switch to running view ONLY after backend has initialized the new task
      setLaunchedPages(pages);
      setRunning(true);
      setTaskStartTime(now);
      setViewMode("running");
      try {
        localStorage.setItem("pageforge_creator_view_mode", "running");
        localStorage.setItem("pageforge_creator_launched_pages", JSON.stringify(pages));
        localStorage.setItem("pageforge_creator_start_time", String(now));
        sessionStorage.setItem("pageforge_creator_start_time", String(now));
      } catch (e) {}
    } catch (e: any) {
      toast.error("Lỗi khởi chạy tiến trình: " + translateErrorMessage(e.message || "Engine offline"), "KHỞI CHẠY THẤT BẠI");
      setRunning(false);
      setViewMode("setup");
      try {
        localStorage.setItem("pageforge_creator_view_mode", "setup");
      } catch (err) {}
    } finally {
      startingTaskRef.current = false;
      setIsStartingTask(false);
    }
  };

  // Stop task - Dừng ngay lập tức không hỏi lại
  const handleStopTask = async () => {
    setRunning(false);
    try {
      await localApi.stopPageCreation();
    } catch (e: any) {
      toast.error("Lỗi dừng tiến trình: " + translateErrorMessage(e.message || "Engine offline"), "LỖI DỪNG TIẾN TRÌNH");
    }
  };

  const handleBackToSetup = (isEnded?: boolean, count?: number) => {
    setViewMode("setup");
    try {
      localStorage.setItem("pageforge_creator_view_mode", "setup");
      if (isEnded) {
        setRunning(false);
        setRecentCompletedRun((prev) => {
          if (prev && prev.batchId === currentBatchId && prev.timestamp) return prev;
          let timestamp = Date.now();
          let pagesCount = count || (launchedPages.length > 0 ? launchedPages.length : buildPages().length);
          try {
            const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
            if (saved) {
              const parsed = JSON.parse(saved);
              if (parsed?.timestamp) timestamp = parsed.timestamp;
              if (parsed?.pagesCount) pagesCount = parsed.pagesCount;
            }
          } catch (e) {}
          const batchSummary = { batchId: currentBatchId, pagesCount, timestamp };
          try {
            localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify(batchSummary));
          } catch (e) {}
          return batchSummary;
        });
      }
    } catch (e) {}
  };

  const handleRetryFailed = async (
    failedTasks: Array<{
      uid: string;
      page_name: string;
      phone?: string;
      email?: string;
      address?: string;
      errorMessage?: string;
      step?: string;
    }>,
  ) => {
    const lines = failedTasks.map((task) => {
      const parts = [task.page_name];
      if (task.phone) parts.push(task.phone);
      else if (task.email || task.address) parts.push("");
      if (task.email) parts.push(task.email);
      else if (task.address) parts.push("");
      if (task.address) parts.push(task.address);
      return parts.join(" | ");
    });
    const rebuiltText = lines.join("\n");
    setPageNamesText(rebuiltText);
    try {
      localStorage.setItem("pageforge_creator_page_names", rebuiltText);
    } catch (e) {}

    const failedCheckpointUids = new Set<string>();
    failedTasks.forEach((task) => {
      const error = (task.errorMessage || task.step || "").toLowerCase();
      if (
        error.includes("checkpoint") || error.includes("die") || error.includes("dead") ||
        error.includes("khóa") || error.includes("bị dừng") ||
        error.includes("profile unavailable") || error.includes("login failed") ||
        error.includes("đăng nhập lỗi")
      ) failedCheckpointUids.add(task.uid);
    });

    let latestAccounts = accounts;
    try {
      const freshAccounts = await localApi.getAccounts();
      if (Array.isArray(freshAccounts) && freshAccounts.length > 0) {
        latestAccounts = freshAccounts;
        setAccounts(freshAccounts);
      }
    } catch (e) {}

    const healthyUids = latestAccounts
      .filter((account) => isSelectableCreatorAccount(account) && !failedCheckpointUids.has(account.uid))
      .map((account) => account.uid);
    setSelectedUids(healthyUids);
    try {
      localStorage.setItem("pageforge_creator_selected_uids", JSON.stringify(healthyUids));
    } catch (e) {}

    setViewMode("setup");
    try {
      localStorage.setItem("pageforge_creator_view_mode", "setup");
      sessionStorage.removeItem("pageforge_creator_task_list");
      sessionStorage.removeItem("pageforge_creator_start_time");
    } catch (e) {}
    if (healthyUids.length === 0) {
      toast.warning(
        "Tất cả các tài khoản bị lỗi/die hoặc không còn tài khoản nào đáp ứng để chạy.",
        "CẢNH BÁO TÀI KHOẢN",
        5000,
      );
    }
  };

  const selectableFiltered = filteredAccounts.filter(isSelectableCreatorAccount);
  const isAllSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((a) => selectedUids.includes(a.uid));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const filteredUidSet = new Set(selectableFiltered.map((a) => a.uid));
      setSelectedUids((prev) => prev.filter((id) => !filteredUidSet.has(id)));
    } else {
      const newUids = Array.from(new Set([...selectedUids, ...selectableFiltered.map((a) => a.uid)]));
      setSelectedUids(newUids);
    }
  };

  
  return {
    router,
    isExpired,
    setIsExpired,
    daysRemaining,
    setDaysRemaining,
    expiredAtStr,
    setExpiredAtStr,
    accounts,
    setAccounts,
    loggedInAccounts,
    isSelectableCreatorAccount,
    selectedUids,
    setSelectedUids,
    searchTerm,
    setSearchTerm,
    pageNamesText,
    setPageNamesText,
    inputTab,
    setInputTab,
    delimiter,
    setDelimiter,
    customDelimiter,
    setCustomDelimiter,
    targetAdminUid,
    setTargetAdminUid,
    showAdminDropdown,
    setShowAdminDropdown,
    adminSearchTerm,
    setAdminSearchTerm,
    adminDropdownRef,
    toast,
    maxThreads,
    setMaxThreads,
    delayMin,
    setDelayMin,
    delayMax,
    setDelayMax,
    repeatCount,
    setRepeatCount,
    countryCode,
    setCountryCode,
    geminiApiKey,
    setGeminiApiKey,
    geminiModel,
    setGeminiModel,
    checkingKey,
    setCheckingKey,
    keyStatus,
    setKeyStatus,
    running,
    setRunning,
    isStartingTask,
    viewMode,
    setViewMode,
    launchedPages,
    setLaunchedPages,
    recentCompletedRun,
    setRecentCompletedRun,
    currentBatchId,
    setCurrentBatchId,
    setCompletionTicker,
    taskStartTime,
    setTaskStartTime,
    isMounted,
    setIsMounted,
    showPreviewModal,
    setShowPreviewModal,
    showStopConfirm,
    setShowStopConfirm,
    refreshingProxy,
    setRefreshingProxy,
    threadMode,
    setThreadMode,
    isCustomThreads,
    setIsCustomThreads,
    repeatMode,
    setRepeatMode,
    isCustomRepeat,
    setIsCustomRepeat,
    isDragging,
    setIsDragging,
    uploadedFile,
    setUploadedFile,
    fileInputRef,
    tablePreviewRef,
    showPreviewTable,
    setShowPreviewTable,
    pageSearchTerm,
    setPageSearchTerm,
    pageStatusFilter,
    setPageStatusFilter,
    pageRoundFilter,
    setPageRoundFilter,
    pageCurrentPage,
    setPageCurrentPage,
    pageSize,
    setPageSize,
    accountStatusFilter,
    setAccountStatusFilter,
    accountCurrentPage,
    setAccountCurrentPage,
    accountPageSize,
    setAccountPageSize,
    HARD_MAX_THREADS,
    maxAllowedThreads,
    effectiveThreads,
    handleUpdateThreads,
    handleUpdateRepeatCount,
    delayMinNum,
    delayMaxNum,
    isDelayMinInvalid,
    isDelayMaxInvalid,
    isDelayOrderInvalid,
    delayOverallError,
    delayWarning,
    handleDelayMinChange,
    handleDelayMinBlur,
    handleDelayMaxChange,
    handleDelayMaxBlur,
    loadData,
    filteredAccounts,
    totalAccountPages,
    paginatedAccounts,
    filteredAdminAccounts,
    isMatchingSelectedCreator,
    proxyStats,
    handleRefreshProxy,
    detectedDelimiter,
    effectiveDelimiter,
    sepDisplay,
    delimiterOptions,
    threadOptions,
    parsedItems,
    inputStats,
    autoCalculatedRounds,
    effectiveRepeatCount,
    repeatOptions,
    countryOptions,
    geminiModelOptions,
    buildPages,
    previewPages,
    availableRounds,
    roundFilterOptions,
    filteredPreviewPages,
    totalPagePages,
    paginatedPreviewPages,
    handleDownloadTemplate,
    processFile,
    handleFileUpload,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    handleTestGeminiKey,
    handleStartTask,
    handleStopTask,
    handleBackToSetup,
    handleRetryFailed,
    isAllSelected,
    handleToggleSelectAll,
    duplicateInfo,
    getPageValidation,
    handleDeduplicatePages,
  };
}
