"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { localApi, vpsApi, Account, CreatePageItem } from "@/lib/api_client";
import {
  Rocket,
  Shield,
  ShieldCheck,
  Search,
  Sparkles,
  Sliders,
  FileText,
  Upload,
  Download,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RotateCw,
  Square,
  Key,
  Layers,
  X,
  Loader2,
  Check,
  Minus,
  Plus,
  ChevronDown,
  Info,
} from "lucide-react";
import UploadDropzoneSvg from "@/components/UploadDropzoneSvg";
import CreatorRunningView from "@/components/CreatorRunningView";
import CustomSelect, { SelectOption } from "@/components/common/CustomSelect";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Alert";
import { clearAllLogs } from "@/hooks/useLocalSSE";
import { formatVietnamTime, formatNotificationRelativeTime } from "@/lib/date-utils";
import { getAuthUser, getAuthToken, clearUserWorkspaceState } from "@/lib/auth";
import ExpiredFeatureView from "@/components/common/ExpiredFeatureView";

const COUNTRY_LIST = [
  {
    code: "+84",
    label: "VN (+84) - Việt Nam",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#DA251D" />
        <polygon
          points="15,4 16.5,8.8 21.5,8.8 17.5,11.8 19,16.5 15,13.5 11,16.5 12.5,11.8 8.5,8.8 13.5,8.8"
          fill="#FFFF00"
        />
      </svg>
    ),
  },
  {
    code: "+1",
    label: "US (+1) - Hoa Kỳ",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#B22234" />
        <path d="M0,3.08h30M0,6.15h30M0,9.23h30M0,12.31h30M0,15.38h30M0,18.46h30" stroke="#FFF" strokeWidth="1.54" />
        <rect width="12" height="10.8" fill="#3C3B6E" />
      </svg>
    ),
  },
  {
    code: "+63",
    label: "PH (+63) - Philippines",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="10" fill="#0038A8" />
        <rect y="10" width="30" height="10" fill="#CE1126" />
        <polygon points="0,0 12,10 0,20" fill="#FFFFFF" />
        <circle cx="4" cy="10" r="2" fill="#FCD116" />
      </svg>
    ),
  },
  {
    code: "+62",
    label: "ID (+62) - Indonesia",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="10" fill="#FF0000" />
        <rect y="10" width="30" height="10" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    code: "+66",
    label: "TH (+66) - Thái Lan",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#A51931" />
        <rect y="3.33" width="30" height="13.34" fill="#F4F5F8" />
        <rect y="6.67" width="30" height="6.66" fill="#2D2A4A" />
      </svg>
    ),
  },
  {
    code: "+81",
    label: "JP (+81) - Nhật Bản",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10 bg-white">
        <rect width="30" height="20" fill="#FFFFFF" />
        <circle cx="15" cy="10" r="6" fill="#BC002D" />
      </svg>
    ),
  },
  {
    code: "+82",
    label: "KR (+82) - Hàn Quốc",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10 bg-white">
        <rect width="30" height="20" fill="#FFFFFF" />
        <circle cx="15" cy="10" r="5" fill="#CD2E3A" />
        <path d="M15,10 a2.5,2.5 0 0,0 0,-5 a2.5,2.5 0 0,1 0,5 a2.5,2.5 0 0,1 0,5 a2.5,2.5 0 0,0 0,-5" fill="#0047A0" />
      </svg>
    ),
  },
  {
    code: "+44",
    label: "GB (+44) - Vương Quốc Anh",
    flag: (
      <svg viewBox="0 0 30 20" className="w-5 h-3.5 rounded-[2px] overflow-hidden shrink-0 shadow-sm border border-white/10">
        <rect width="30" height="20" fill="#012169" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#FFF" strokeWidth="3" />
        <path d="M0,0 L30,20 M30,0 L0,20" stroke="#C8102E" strokeWidth="1.5" />
        <path d="M15,0 V20 M0,10 H30" stroke="#FFF" strokeWidth="5" />
        <path d="M15,0 V20 M0,10 H30" stroke="#C8102E" strokeWidth="3" />
      </svg>
    ),
  },
];

const STANDARD_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash-lite",
];

interface ParsedPageData {
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
}

function cleanFieldPrefix(val: string, type: "phone" | "email" | "address"): string {
  let cleaned = val.trim();
  if (type === "phone") {
    cleaned = cleaned.replace(/^(SĐT|SDT|Phone|Tel|Mobile|Điện thoại)\s*:\s*/i, "").trim();
  } else if (type === "email") {
    cleaned = cleaned.replace(/^(Gmail|Email|Mail)\s*:\s*/i, "").trim();
  } else if (type === "address") {
    cleaned = cleaned.replace(/^(Địa chỉ|Dia chi|Address|Add)\s*:\s*/i, "").trim();
  }
  return cleaned;
}

function detectDelimiter(rawText: string): string {
  if (!rawText || !rawText.trim()) return "|";
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 20);
  if (lines.length === 0) return "|";

  let countPipe = 0;
  let countTab = 0;
  let countSemicolon = 0;
  let countComma = 0;

  for (const line of lines) {
    countPipe += (line.match(/\|/g) || []).length;
    countTab += (line.match(/\t/g) || []).length;
    countSemicolon += (line.match(/;/g) || []).length;
    countComma += (line.match(/,/g) || []).length;
  }

  // Pipe has highest priority in Facebook tool workflows
  if (countPipe > 0 && countPipe >= countTab && countPipe >= countSemicolon) return "|";
  if (countTab > 0 && countTab >= countPipe && countTab >= countSemicolon) return "\\t";
  if (countSemicolon > 0 && countSemicolon >= countComma) return ";";
  if (countComma > 0) return ",";

  return "|";
}

function parsePageLines(rawText: string, sep: string): ParsedPageData[] {
  const effectiveSep = !sep || sep.trim() === "" ? "|" : sep;
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
  const items: ParsedPageData[] = [];

  for (const line of lines) {
    let parts: string[] = [];
    if (effectiveSep === "\\t" || effectiveSep === "\t") {
      parts = line.split("\t");
    } else {
      parts = line.split(effectiveSep);
    }
    parts = parts.map((p) => p.trim().replace(/^["']|["']$/g, "").trim());

    if (parts.length === 0 || !parts[0]) continue;

    // Skip CSV / table header rows if present
    const firstColLower = parts[0].toLowerCase();
    if (
      firstColLower === "tên page" ||
      firstColLower === "page name" ||
      firstColLower === "ten page" ||
      firstColLower === "name"
    ) {
      continue;
    }

    const page_name = parts[0];
    const phone = parts[1] ? cleanFieldPrefix(parts[1], "phone") : undefined;
    const email = parts[2] ? cleanFieldPrefix(parts[2], "email") : undefined;
    const address = parts[3] ? cleanFieldPrefix(parts[3], "address") : undefined;

    items.push({
      page_name,
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
      ...(address ? { address } : {}),
    });
  }

  return items;
}

interface PageValidationResult {
  isValid: boolean;
  errors: string[];
  isPhoneMissing: boolean;
  isPhoneInvalid: boolean;
  isEmailInvalid: boolean;
}

function validatePageItem(item: ParsedPageData): PageValidationResult {
  const errors: string[] = [];

  // 1. Tên Page: bắt buộc
  if (!item.page_name || item.page_name.trim().length === 0) {
    errors.push("Thiếu tên Fanpage");
  }

  // 2. Số điện thoại: bắt buộc và phải là định dạng số (8 - 15 chữ số)
  const rawPhone = (item.phone || "").trim();
  const isPhoneMissing = rawPhone.length === 0;
  let isPhoneInvalid = false;
  if (isPhoneMissing) {
    errors.push("Thiếu số điện thoại");
  } else {
    const cleanDigits = rawPhone.replace(/[\s\-\.\(\)]/g, "");
    if (!/^\+?[0-9]{8,15}$/.test(cleanDigits)) {
      isPhoneInvalid = true;
      errors.push("Số điện thoại không hợp lệ (cần 8 - 15 chữ số)");
    }
  }

  // 3. Email: nếu có nhập thì phải chứa @ và tên miền hợp lệ
  const rawEmail = (item.email || "").trim();
  let isEmailInvalid = false;
  if (rawEmail.length > 0) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      isEmailInvalid = true;
      errors.push("Email không đúng cấu trúc (thiếu @ hoặc tên miền)");
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    isPhoneMissing,
    isPhoneInvalid,
    isEmailInvalid,
  };
}

// Generate Avatar initials & color
function getAvatarInfo(name?: string, uid?: string) {
  const display = name?.trim() || uid || "FB";
  const words = display.split(" ").filter(Boolean);
  let initials = "FB";
  if (words.length >= 2) {
    initials = (words[0][0] + words[words.length - 1][0]).toUpperCase();
  } else if (words.length === 1 && words[0].length >= 2) {
    initials = words[0].substring(0, 2).toUpperCase();
  } else if (uid) {
    initials = uid.substring(uid.length - 2).toUpperCase();
  }

  const colors = [
    "bg-blue-600 text-blue-100",
    "bg-indigo-600 text-indigo-100",
    "bg-cyan-600 text-cyan-100",
    "bg-sky-600 text-sky-100",
    "bg-violet-600 text-violet-100",
    "bg-teal-600 text-teal-100",
  ];
  const charCode = initials.charCodeAt(0) + (initials.charCodeAt(1) || 0);
  const colorClass = colors[charCode % colors.length];

  return { initials, colorClass };
}

function getAccountBadge(account: Account) {
  const rawStatus = String(account.status || "live").toLowerCase();
  if (rawStatus === "die" || rawStatus === "dead") {
    return {
      label: "Die",
      className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
      dot: "bg-[#FF7B7B]",
    };
  }
  if (rawStatus === "checkpoint") {
    return {
      label: "Checkpoint",
      className: "bg-[#4B351E] border border-[#8C5E28] text-[#FFC977]",
      dot: "bg-[#FFB95C]",
    };
  }
  return {
    label: "Sống",
    className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
    dot: "bg-emerald-400",
  };
}

function getLoginBadge(account: Account) {
  const status = account.login_status || (account.cookie ? "logged_in" : "not_logged_in");
  if (status === "failed") {
    return {
      label: "Đăng nhập lỗi",
      className: "bg-[#481D27] border border-[#743A45] text-[#FFAAA9]",
      dot: "bg-[#FF7B7B]",
    };
  }
  if (status === "logged_in") {
    return {
      label: "Đã đăng nhập",
      className: "bg-emerald-950/70 border border-emerald-800/70 text-emerald-400",
      dot: "bg-emerald-400",
    };
  }
  return {
    label: "Chưa đăng nhập",
    className: "bg-[#252E3E] border border-[#37445A] text-[#AEB6C7]",
    dot: "bg-[#8992A3]",
  };
}

export default function PageCreatorRunnerPage() {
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
  const [maxThreads, setMaxThreads] = useState<number>(3);
  const [delayMin, setDelayMin] = useState<number | string>(120);
  const [delayMax, setDelayMax] = useState<number | string>(240);
  const [repeatCount, setRepeatCount] = useState<number>(1);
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
  const [accountStatusFilter, setAccountStatusFilter] = useState<"all" | "logged_in" | "not_logged_in" | "live" | "die">("all");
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

  // Compute maximum threads allowed (never exceed selected accounts count, hard-capped at 10)
  const HARD_MAX_THREADS = 10;
  const maxAllowedThreads = Math.min(
    HARD_MAX_THREADS,
    Math.max(1, selectedUids.length || accounts.length || 1)
  );

  // Số luồng thực tế áp dụng (tự động theo số nick chọn ở bảng bên trái hoặc cấu hình bên phải)
  const effectiveThreads = useMemo(() => {
    if (threadMode === "auto") {
      return maxAllowedThreads;
    }
    return Math.max(1, Math.min(maxThreads, maxAllowedThreads));
  }, [threadMode, maxAllowedThreads, maxThreads]);

  const handleUpdateThreads = (val: number) => {
    const safe = Math.max(1, Math.min(val, maxAllowedThreads));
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

  const handleUpdateRepeatCount = (val: number) => {
    const safe = Math.max(1, Math.min(val, 100));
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
    } else if (selectedUids.length > 0 && maxThreads > selectedUids.length) {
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

      // Restore selected UIDs from localStorage if saved, else default to all accounts
      let savedUids: string[] = [];
      try {
        const raw = localStorage.getItem("pageforge_creator_selected_uids");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const accUidSet = new Set(accs.map((a: Account) => a.uid));
            savedUids = parsed.filter((id) => accUidSet.has(id));
          }
        }
      } catch (e) {}

      if (savedUids.length > 0) {
        setSelectedUids(savedUids);
      } else {
        setSelectedUids((prev) => (prev.length === 0 ? accs.map((a: Account) => a.uid) : prev));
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
    let result = accounts;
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
  }, [accounts, searchTerm, accountStatusFilter]);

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

  const effectiveRepeatCount = repeatMode === "auto" ? autoCalculatedRounds : repeatCount;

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
  const buildPages = (): CreatePageItem[] => {
    if (parsedItems.length === 0 || selectedUids.length === 0) return [];
    const maxPages = Math.min(parsedItems.length, selectedUids.length * Math.max(1, effectiveRepeatCount));
    return parsedItems.slice(0, maxPages).map((item, idx) => ({
      uid: selectedUids[idx % selectedUids.length],
      page_name: item.page_name,
      phone: item.phone,
      email: item.email,
      address: item.address,
      loop_round: Math.floor(idx / selectedUids.length) + 1,
    }));
  };

  const previewPages = useMemo(() => buildPages(), [parsedItems, selectedUids, effectiveRepeatCount]);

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
      result = result.filter((p) => validatePageItem(p).isValid);
    } else if (pageStatusFilter === "error") {
      result = result.filter((p) => !validatePageItem(p).isValid);
    }
    if (pageRoundFilter !== "all") {
      const targetRound = Number(pageRoundFilter);
      result = result.filter((p) => (p.loop_round || 1) === targetRound);
    }
    return result;
  }, [previewPages, pageSearchTerm, pageStatusFilter, pageRoundFilter]);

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

    const pages = buildPages();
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
      toast.error("Lỗi khởi chạy tiến trình: " + (e.message || "Engine offline"), "KHỞI CHẠY THẤT BẠI");
      setRunning(false);
      setViewMode("setup");
      try {
        localStorage.setItem("pageforge_creator_view_mode", "setup");
      } catch (err) {}
    }
  };

  // Stop task - Dừng ngay lập tức không hỏi lại
  const handleStopTask = async () => {
    setRunning(false);
    try {
      await localApi.stopPageCreation();
    } catch (e: any) {
      toast.error("Lỗi dừng tiến trình: " + (e.message || "Engine offline"), "LỖI DỪNG TIẾN TRÌNH");
    }
  };

  const isAllSelected =
    filteredAccounts.length > 0 &&
    filteredAccounts.every((a) => selectedUids.includes(a.uid));

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      const filteredUidSet = new Set(filteredAccounts.map((a) => a.uid));
      setSelectedUids((prev) => prev.filter((id) => !filteredUidSet.has(id)));
    } else {
      const newUids = Array.from(new Set([...selectedUids, ...filteredAccounts.map((a) => a.uid)]));
      setSelectedUids(newUids);
    }
  };

  if (isExpired) {
    return (
      <ExpiredFeatureView
        featureName="Tạo Fanpage tự động"
        onRenewed={() => {
          setIsExpired(false);
        }}
      />
    );
  }

  if (viewMode === "running") {
    return (
      <CreatorRunningView
        pages={launchedPages.length > 0 ? launchedPages : buildPages()}
        accounts={accounts}
        maxThreads={effectiveThreads}
        startTime={taskStartTime}
        batchId={currentBatchId}
        onBackToSetup={(isEnded?: boolean, count?: number) => {
          setViewMode("setup");
          try {
            localStorage.setItem("pageforge_creator_view_mode", "setup");
            if (isEnded) {
              setRunning(false);
              setRecentCompletedRun((prev) => {
                if (prev && prev.batchId === currentBatchId && prev.timestamp) return prev;
                let existingTimestamp = Date.now();
                let existingPagesCount = count || (launchedPages.length > 0 ? launchedPages.length : buildPages().length);
                try {
                  const saved = localStorage.getItem("pageforge_creator_last_completed_batch");
                  if (saved) {
                    const parsed = JSON.parse(saved);
                    if (parsed?.timestamp) existingTimestamp = parsed.timestamp;
                    if (parsed?.pagesCount) existingPagesCount = parsed.pagesCount;
                  }
                } catch (e) {}
                const batchSummary = {
                  batchId: currentBatchId,
                  pagesCount: existingPagesCount,
                  timestamp: existingTimestamp,
                };
                try {
                  localStorage.setItem("pageforge_creator_last_completed_batch", JSON.stringify(batchSummary));
                } catch (e) {}
                return batchSummary;
              });
            }
          } catch (e) {}
        }}
        onStopAll={handleStopTask}
        onRetryFailed={async (failedTasks) => {
          // 1. Tái tạo danh sách dòng trong textarea từ các page lỗi
          const lines = failedTasks.map((t) => {
            const parts = [t.page_name];
            if (t.phone) parts.push(t.phone);
            else if (t.email || t.address) parts.push("");
            if (t.email) parts.push(t.email);
            else if (t.address) parts.push("");
            if (t.address) parts.push(t.address);
            return parts.join(" | ");
          });
          const rebuiltText = lines.join("\n");
          setPageNamesText(rebuiltText);
          try {
            localStorage.setItem("pageforge_creator_page_names", rebuiltText);
          } catch (e) {}

          // 2. Nhận diện các UID bị lỗi Checkpoint/Die từ thông báo lỗi của mẻ vừa chạy
          const failedCheckpointUids = new Set<string>();
          failedTasks.forEach((t) => {
            const err = (t.errorMessage || t.step || "").toLowerCase();
            if (
              err.includes("checkpoint") ||
              err.includes("die") ||
              err.includes("dead") ||
              err.includes("khóa") ||
              err.includes("bị dừng") ||
              err.includes("profile unavailable") ||
              err.includes("login failed") ||
              err.includes("đăng nhập lỗi")
            ) {
              failedCheckpointUids.add(t.uid);
            }
          });

          // 3. Tải lại danh sách tài khoản mới nhất từ Database
          let latestAccounts = accounts;
          try {
            const freshAccs = await localApi.getAccounts();
            if (Array.isArray(freshAccs) && freshAccs.length > 0) {
              latestAccounts = freshAccs;
              setAccounts(freshAccs);
            }
          } catch (e) {}

          // 4. Lọc các nick Live: không mang cờ die/checkpoint và không thuộc failedCheckpointUids
          const healthyAccs = latestAccounts.filter((a) => {
            const s = String(a.status || "live").toLowerCase();
            const isMarkedDie = s === "die" || s === "dead" || s === "checkpoint";
            return !isMarkedDie && !failedCheckpointUids.has(a.uid);
          });

          // 5. Cập nhật selectedUids: Nếu nick duy nhất bị die, healthyUids = [] -> bỏ tích hoàn toàn!
          const healthyUids = healthyAccs.map((a) => a.uid);
          setSelectedUids(healthyUids);
          try {
            localStorage.setItem("pageforge_creator_selected_uids", JSON.stringify(healthyUids));
          } catch (e) {}

          // 6. Chuyển về màn hình setup
          setViewMode("setup");
          try {
            localStorage.setItem("pageforge_creator_view_mode", "setup");
            sessionStorage.removeItem("pageforge_creator_task_list");
            sessionStorage.removeItem("pageforge_creator_start_time");
          } catch (e) {}

          // 7. Thông báo chuẩn Desktop App khi tất cả nick đã bị bỏ chọn
          if (healthyUids.length === 0) {
            toast.warning(
              "Tất cả các tài khoản bị lỗi/die hoặc không còn tài khoản nào đáp ứng để chạy.",
              "CẢNH BÁO TÀI KHOẢN",
              5000
            );
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-6 pb-28 text-gray-200">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[40px] font-vietnam">
            Tạo Fanpage
          </h1>
          <p className="text-[14px] font-normal text-[#C1C6D6] mt-1 leading-[22px] font-vietnam">
            Nhập thông tin và cấu hình để bắt đầu tạo Fanpage tự động hàng loạt
          </p>
        </div>

        {/* Proxy Status Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="h-[42px] bg-[#111927] border border-[#1f2d42] rounded-[12px] px-3.5 flex items-center gap-2.5 shadow-inner">
            <ShieldCheck className="w-5 h-5 text-[#4EDEA3] shrink-0" />
            <div className="flex flex-col justify-center">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider leading-none font-inter">
                Proxy Status
              </span>
              <span className="text-xs font-bold text-[#4EDEA3] font-mono mt-1 leading-none">
                {proxyStats.live}/{proxyStats.total} Live ({proxyStats.percent}%)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefreshProxy}
            className="w-[42px] h-[42px] bg-[#111927] hover:bg-[#1c293d] border border-[#1f2d42] text-gray-400 hover:text-white rounded-[12px] transition shadow flex items-center justify-center cursor-pointer active:scale-95"
            title="Làm mới trạng thái tài khoản & Proxy"
          >
            <RotateCw className={`w-[16px] h-[16px] ${refreshingProxy ? "animate-spin text-[#7BD0FF]" : ""}`} />
          </button>
        </div>
      </div>

      {/* ── Cảnh báo bản quyền sắp hết hạn (<= 3 ngày) ── */}
      {daysRemaining !== null && daysRemaining <= 3 && daysRemaining > 0 && (
        <div className="w-full bg-[#20180B] border border-[#F59E0B]/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-[#F59E0B]/10 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-[#FBBF24]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-[#FDE68A]">
                  Bản quyền tài khoản sắp hết hạn ({daysRemaining} ngày còn lại)
                </p>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-[#FBBF24] bg-[#F59E0B]/20 border border-[#F59E0B]/30 px-2 py-0.5 rounded-full">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FBBF24] shrink-0" />
                  Sắp hết hạn
                </span>
              </div>
              <p className="text-[11px] text-[#D1D5DB] mt-0.5">
                Thời hạn bản quyền sẽ kết thúc vào {expiredAtStr ? new Date(expiredAtStr).toLocaleDateString("vi-VN") : "sắp tới"}. Vui lòng liên hệ Quản trị viên để gia hạn sớm, tránh làm gián đoạn các chiến dịch tạo Fanpage.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <Link
              href="/profile"
              className="px-3.5 py-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer"
            >
              Xem thông tin gia hạn
            </Link>
          </div>
        </div>
      )}

      {/* ── Smart Banner: Tiến trình đang chạy ngầm HOẶC Mẻ tạo gần nhất đã hoàn tất ── */}
      {running ? (
        <div className="w-full bg-[#0c1829] border border-sky-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-sky-500/10 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-white">
                  Tiến trình tạo Fanpage đang chạy trong nền
                </p>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-sky-400 bg-sky-400/10 border border-sky-400/20 px-2 py-0.5 rounded-full animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
                  Đang chạy ngầm
                </span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Các luồng tự động đang xử lý tạo Fanpage trong nền. Bạn có thể mở lại giao diện giám sát bất cứ lúc nào để theo dõi trực tiếp hoặc xuất CSV.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setShowStopConfirm(true)}
              className="px-3.5 py-2 rounded-[12px] bg-red-600/20 hover:bg-red-600/30 text-rose-300 border border-rose-500/30 text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter transition flex items-center gap-[8px] cursor-pointer shadow-sm"
              title="Dừng khẩn cấp toàn bộ tiến trình"
            >
              <Square className="w-3.5 h-3.5 fill-rose-300" />
              <span>Dừng tiến trình</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("running")}
              className="px-4 py-2 rounded-[12px] bg-sky-500 text-white text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter hover:bg-sky-400 transition flex items-center gap-[8px] shadow-lg shadow-sky-500/25 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Mở lại màn hình giám sát</span>
            </button>
          </div>
        </div>
      ) : recentCompletedRun ? (
        <div className="w-full bg-[#101b2b] border border-[#1e3a66] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-sky-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-white">
                Đợt tạo gần nhất ({recentCompletedRun.pagesCount} Page) đã hoàn tất •{" "}
                <span
                  className="text-sky-300 font-semibold"
                  title={`Hoàn tất lúc ${formatVietnamTime(new Date(recentCompletedRun.timestamp).toISOString(), true)}`}
                >
                  {formatNotificationRelativeTime(new Date(recentCompletedRun.timestamp).toISOString())}
                </span>
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Bạn có thể mở lại bảng kết quả chi tiết để kiểm tra hoặc xuất file CSV.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("running")}
              className="px-4 py-2 rounded-[12px] bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter transition flex items-center gap-[8px] cursor-pointer shadow-sm"
            >
              <Eye className="w-4 h-4" />
              <span>Xem lại kết quả & Xuất CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRecentCompletedRun(null);
                try {
                  localStorage.removeItem("pageforge_creator_last_completed_batch");
                } catch (e) {}
              }}
              className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer"
              title="Đóng thông báo"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ── Section 1: Facebook Accounts Selection Table ── */}
      <div className="bg-[#121926]/90 border border-[#1e293b] rounded-2xl shadow-xl overflow-hidden backdrop-blur-sm">
        {/* Table Card Header */}
        <div className="p-4 sm:p-5 border-b border-[#1e293b] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#14233D]/70 border border-[#1E3A66]/70 flex items-center justify-center shrink-0 shadow-inner">
              <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M10 7.5C10.6944 7.5 11.2847 7.25694 11.7708 6.77083C12.2569 6.28472 12.5 5.69444 12.5 5C12.5 4.30556 12.2569 3.71528 11.7708 3.22917C11.2847 2.74306 10.6944 2.5 10 2.5C9.30556 2.5 8.71528 2.74306 8.22917 3.22917C7.74306 3.71528 7.5 4.30556 7.5 5C7.5 5.69444 7.74306 6.28472 8.22917 6.77083C8.71528 7.25694 9.30556 7.5 10 7.5ZM5 11.4583C5.625 10.7222 6.375 10.1562 7.25 9.76042C8.125 9.36458 9.04167 9.16667 10 9.16667C10.9583 9.16667 11.875 9.36458 12.75 9.76042C13.625 10.1562 14.375 10.7222 15 11.4583V1.66667H5V11.4583ZM5 13.3333C4.54167 13.3333 4.14931 13.1701 3.82292 12.8438C3.49653 12.5174 3.33333 12.125 3.33333 11.6667V1.66667C3.33333 1.20833 3.49653 0.815972 3.82292 0.489583C4.14931 0.163194 4.54167 0 5 0H15C15.4583 0 15.8507 0.163194 16.1771 0.489583C16.5035 0.815972 16.6667 1.20833 16.6667 1.66667V11.6667C16.6667 12.125 16.5035 12.5174 16.1771 12.8438C15.8507 13.1701 15.4583 13.3333 15 13.3333H5ZM1.66667 16.6667C1.20833 16.6667 0.815972 16.5035 0.489583 16.1771C0.163194 15.8507 0 15.4583 0 15V3.33333H1.66667V15H13.3333V16.6667H1.66667ZM10 5.83333C9.76389 5.83333 9.56597 5.75347 9.40625 5.59375C9.24653 5.43403 9.16667 5.23611 9.16667 5C9.16667 4.76389 9.24653 4.56597 9.40625 4.40625C9.56597 4.24653 9.76389 4.16667 10 4.16667C10.2361 4.16667 10.434 4.24653 10.5938 4.40625C10.7535 4.56597 10.8333 4.76389 10.8333 5C10.8333 5.23611 10.7535 5.43403 10.5938 5.59375C10.434 5.75347 10.2361 5.83333 10 5.83333ZM7.25 11.6667H12.75C12.3472 11.3889 11.9097 11.1806 11.4375 11.0417C10.9653 10.9028 10.4861 10.8333 10 10.8333C9.51389 10.8333 9.03472 10.9028 8.5625 11.0417C8.09028 11.1806 7.65278 11.3889 7.25 11.6667Z" fill="#7BD0FF"/>
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-wide">
                Tài Khoản Facebook Tạo Page
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Chọn danh sách nick clone/via đủ độ trust để thực thi khởi tạo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm UID / Tên nick..."
                className="w-full bg-[#0b111a] border border-[#223147] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            {/* Selected Count Pill */}
            <div className="px-3 py-1.5 rounded-xl bg-blue-950/70 border border-blue-800/60 text-blue-400 text-xs font-bold whitespace-nowrap flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
              <span>{selectedUids.length} tài khoản đã chọn</span>
            </div>
          </div>
        </div>

        {/* Table Filter Toolbar */}
        <div className="px-4 py-2.5 bg-[#0e1520] border-b border-[#1e293b] flex items-center justify-between gap-3 flex-wrap text-xs">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-gray-400 font-medium mr-1 text-[11px]">Lọc theo:</span>
            <button
              type="button"
              onClick={() => setAccountStatusFilter("all")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                accountStatusFilter === "all"
                  ? "bg-[#1E3A66] text-[#7BD0FF] border border-[#2B548F]"
                  : "bg-[#141b26] text-gray-400 hover:text-white border border-white/5"
              }`}
            >
              Tất cả ({accounts.length})
            </button>
            <button
              type="button"
              onClick={() => setAccountStatusFilter("logged_in")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                accountStatusFilter === "logged_in"
                  ? "bg-emerald-950/60 text-emerald-300 border border-emerald-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-emerald-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Đã đăng nhập ({accounts.filter((a) => a.login_status === "logged_in").length})
            </button>
            <button
              type="button"
              onClick={() => setAccountStatusFilter("not_logged_in")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                accountStatusFilter === "not_logged_in"
                  ? "bg-amber-950/60 text-amber-300 border border-amber-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-amber-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Chưa đăng nhập ({accounts.filter((a) => a.login_status !== "logged_in").length})
            </button>
            <button
              type="button"
              onClick={() => setAccountStatusFilter("live")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                accountStatusFilter === "live"
                  ? "bg-sky-950/60 text-sky-300 border border-sky-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-sky-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
              Sống ({accounts.filter((a) => a.status === "live" || (a as any).account_status === "live").length})
            </button>
            <button
              type="button"
              onClick={() => setAccountStatusFilter("die")}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                accountStatusFilter === "die"
                  ? "bg-rose-950/60 text-rose-300 border border-rose-700/60"
                  : "bg-[#141b26] text-gray-400 hover:text-rose-400 border border-white/5"
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
              Die ({accounts.filter((a) => a.status === "die" || (a as any).account_status === "die").length})
            </button>
          </div>

          {/* Quick Select Actions */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => {
                const targetUids = filteredAccounts.map((a) => a.uid);
                setSelectedUids((prev) => Array.from(new Set([...prev, ...targetUids])));
              }}
              className="text-[11px] text-sky-400 hover:text-sky-300 hover:underline font-semibold cursor-pointer"
            >
              Chọn tất cả đang lọc ({filteredAccounts.length})
            </button>
            {selectedUids.length > 0 && (
              <>
                <span className="text-gray-600">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedUids([])}
                  className="text-[11px] text-gray-400 hover:text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Bỏ chọn tất cả
                </button>
              </>
            )}
          </div>
        </div>

        {/* Table Contents */}
        <div className="overflow-x-auto max-h-72 divide-y divide-white/5">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#1A202B]/90 sticky top-0 z-10 border-b border-white/5">
              <tr className="h-[48px]">
                <th className="px-[16px] py-[12px] w-12 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleToggleSelectAll}
                    className="w-4 h-4 rounded accent-[#4B8EFF] cursor-pointer"
                  />
                </th>
                <th className="px-[12px] py-[12px] w-16 text-center font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  STT
                </th>
                <th className="px-[16px] py-[12px] w-40 font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  UID FACEBOOK
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  HỌ & TÊN TÀI KHOẢN
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TRẠNG THÁI KẾT NỐI
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TRẠNG THÁI TK
                </th>
                <th className="px-[16px] py-[12px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  PROXY
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-inter">
              {filteredAccounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8B90A0] text-[13px] font-inter">
                    Không tìm thấy tài khoản Facebook nào phù hợp. Hãy thêm tài khoản ở mục Quản Lý Nick.
                  </td>
                </tr>
              ) : (
                paginatedAccounts.map((acc, idx) => {
                  const globalIdx = (accountCurrentPage - 1) * accountPageSize + idx;
                  const isChecked = selectedUids.includes(acc.uid);
                  const avatar = getAvatarInfo(acc.profile_name, acc.uid);
                  const loginState = getLoginBadge(acc);
                  const accountState = getAccountBadge(acc);
                  const displayName = acc.profile_name?.trim() || `Nick ${acc.uid.slice(-4)}`;

                  return (
                    <tr
                      key={acc.uid}
                      onClick={() =>
                        setSelectedUids((prev) =>
                          prev.includes(acc.uid)
                            ? prev.filter((id) => id !== acc.uid)
                            : [...prev, acc.uid]
                        )
                      }
                      className={`h-[56px] cursor-pointer transition-colors ${
                        isChecked ? "bg-[#17243A]/60 hover:bg-[#1f304d]/70" : "hover:bg-white/[0.02]"
                      }`}
                    >
                      <td className="px-[16px] py-[10px] text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setSelectedUids((prev) =>
                              prev.includes(acc.uid)
                                ? prev.filter((id) => id !== acc.uid)
                                : [...prev, acc.uid]
                            )
                          }
                          className="w-4 h-4 rounded accent-[#4B8EFF] cursor-pointer"
                        />
                      </td>
                      <td className="px-[12px] py-[10px] text-center text-[#8B90A0] font-mono text-[12px] font-medium">
                        {String(globalIdx + 1).padStart(2, "0")}
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span className="font-mono font-medium text-[12px] leading-[16px] text-[#7BD0FF] hover:underline">
                          {acc.uid}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <div className="flex items-center gap-[10px]">
                          <div
                            className={`w-[28px] h-[28px] rounded-full flex items-center justify-center font-semibold text-[11px] text-white ${avatar.colorClass} shadow-sm shrink-0`}
                          >
                            {avatar.initials}
                          </div>
                          <span className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate max-w-[180px]">
                            {displayName}
                          </span>
                        </div>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-semibold tracking-[0.3px] ${loginState.className}`}
                        >
                          <span className={`w-[6px] h-[6px] rounded-full ${loginState.dot}`} />
                          {loginState.label}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px]">
                        <span
                          className={`inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-semibold tracking-[0.3px] ${accountState.className}`}
                        >
                          <span className={`w-[6px] h-[6px] rounded-full ${accountState.dot}`} />
                          {accountState.label}
                        </span>
                      </td>
                      <td className="px-[16px] py-[10px] font-mono font-medium text-[12px] text-[#C1C6D6]">
                        {acc.proxy ? (
                          <span className="truncate max-w-[180px] inline-block" title={acc.proxy}>
                            {acc.proxy}
                          </span>
                        ) : (
                          <span className="text-[#8B90A0]">--</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar for Accounts */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#0b111a] border-t border-[#1e293b] text-xs text-gray-400 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span>
              Hiển thị <span className="font-semibold text-white">{filteredAccounts.length === 0 ? 0 : (accountCurrentPage - 1) * accountPageSize + 1}</span> - <span className="font-semibold text-white">{Math.min(accountCurrentPage * accountPageSize, filteredAccounts.length)}</span> trên tổng <span className="font-semibold text-white">{filteredAccounts.length}</span> tài khoản
            </span>
            {selectedUids.length > 0 && (
              <span className="text-sky-400 font-semibold">
                (Đã chọn {selectedUids.length} nick)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-gray-500">Mỗi trang:</span>
              <select
                value={accountPageSize}
                onChange={(e) => {
                  setAccountPageSize(Number(e.target.value));
                  setAccountCurrentPage(1);
                }}
                className="bg-[#121926] border border-[#223147] rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAccountCurrentPage((p) => Math.max(1, p - 1))}
                disabled={accountCurrentPage <= 1}
                className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
              >
                Trước
              </button>
              <span className="px-2 py-1 text-xs text-gray-300 font-mono font-medium">
                {accountCurrentPage} / {totalAccountPages}
              </span>
              <button
                type="button"
                onClick={() => setAccountCurrentPage((p) => Math.min(totalAccountPages, p + 1))}
                disabled={accountCurrentPage >= totalAccountPages}
                className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Section 2: Two Columns Configuration Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* ── Left Column: Danh Sách Fanpage Cần Tạo ── */}
        <div className="bg-[#121926]/90 border border-[#1e293b] rounded-2xl p-5 shadow-xl flex flex-col gap-3.5 h-full">
          <div className="flex items-start justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-[10px] bg-[#14233D]/70 border border-[#1E3A66]/70 flex items-center justify-center shrink-0 shadow-inner">
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3.66667 12.8333H7.33333V9.16667H3.66667V12.8333ZM9.16667 12.8333H12.8333V9.16667H9.16667V12.8333ZM3.66667 7.33333H7.33333V3.66667H3.66667V7.33333ZM9.16667 7.33333H12.8333V3.66667H9.16667V7.33333ZM1.83333 16.5C1.32917 16.5 0.897569 16.3205 0.538542 15.9615C0.179514 15.6024 0 15.1708 0 14.6667V1.83333C0 1.32917 0.179514 0.897569 0.538542 0.538542C0.897569 0.179514 1.32917 0 1.83333 0H14.6667C15.1708 0 15.6024 0.179514 15.9615 0.538542C16.3205 0.897569 16.5 1.32917 16.5 1.83333V14.6667C16.5 15.1708 16.3205 15.6024 15.9615 15.9615C15.6024 16.3205 15.1708 16.5 14.6667 16.5H1.83333ZM1.83333 14.6667H14.6667V1.83333H1.83333V14.6667ZM1.83333 1.83333V14.6667V1.83333Z" fill="#7BD0FF"/>
                </svg>
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white tracking-wide">
                  Danh Sách Fanpage Cần Tạo
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Nạp từ tệp .CSV / .TXT hoặc dán thủ công
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="text-[13px] text-sky-400 hover:text-sky-300 font-semibold flex items-center gap-[6px] hover:underline transition font-inter tracking-[0.13px] shrink-0 whitespace-nowrap pt-1"
            >
              <Download className="w-3.5 h-3.5 shrink-0 text-sky-400" />
              <span>Tải template mẫu</span>
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex items-center p-1 bg-[#0b111a] border border-[#202e42] rounded-xl text-[13px] font-semibold font-inter shrink-0">
            <button
              type="button"
              onClick={() => setInputTab("paste")}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-[8px] tracking-[0.13px] leading-[18px] ${
                inputTab === "paste"
                  ? "bg-[#1d2a3d] text-white shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Dán thủ công</span>
            </button>
            <button
              type="button"
              onClick={() => setInputTab("upload")}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-[8px] tracking-[0.13px] leading-[18px] ${
                inputTab === "upload"
                  ? "bg-[#1d2a3d] text-white shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Tải tệp lên (.CSV/.TXT)</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          {/* Middle Content Container with flex-1 */}
          <div className="flex-1 flex flex-col min-h-[300px]">
            {inputTab === "paste" ? (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className="flex-1 flex flex-col gap-2.5"
              >
                {/* Format Header */}
                <div className="flex items-center gap-2.5 text-[12px] font-inter shrink-0 mb-1">
                  <span className="font-semibold text-[11px] uppercase tracking-[0.55px] text-[#8B90A0]">
                    ĐỊNH DẠNG:
                  </span>
                  <div className="flex items-center gap-1.5 overflow-hidden text-ellipsis whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#7BD0FF] font-semibold text-[12px] font-mono">
                      Tên Page
                    </span>
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      SĐT
                    </span>
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      Email
                    </span>
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      Địa chỉ
                    </span>
                  </div>
                </div>

                {/* Textarea Input Container */}
                <div className="flex-1 flex flex-col min-h-[220px] gap-1.5">
                  <div className={`relative flex-1 rounded-xl border border-[#223147] bg-[#0b111a] focus-within:border-blue-500 transition shadow-inner overflow-hidden flex flex-col ${
                    uploadedFile ? "min-h-[160px]" : "min-h-[230px]"
                  }`}>
                    <textarea
                      value={pageNamesText}
                      onChange={(e) => setPageNamesText(e.target.value)}
                      placeholder={`VD: Luna Coffee Premium | 0988888888 | abc@gmail.com | Hoàn Kiếm, Hà Nội\nVD: Thời Trang Nữ Cao Cấp | 0912345678 | shop@gmail.com | Cầu Giấy, Hà Nội`}
                      className="w-full flex-1 bg-transparent p-3.5 text-xs font-mono text-gray-200 placeholder-gray-600 focus:outline-none leading-relaxed resize-none custom-scrollbar"
                    />
                  </div>

                  {parsedItems.length > 0 && selectedUids.length > 0 && (
                    <div className="flex items-center justify-between text-[11px] px-1 pt-0.5 text-gray-400 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sky-400">
                          Sẽ tạo: {previewPages.length} / {parsedItems.length} page
                        </span>
                        <span className="text-gray-500">
                          ({selectedUids.length} nick × {effectiveRepeatCount} vòng lặp{repeatMode === "auto" ? " • Tự động" : ""})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {previewPages.length < parsedItems.length && (
                          <span className="text-amber-400/90 text-[10px]">
                            ({parsedItems.length - previewPages.length} page chờ đợt sau)
                          </span>
                        )}
                        <span className="text-emerald-400 text-[11px] font-semibold flex items-center gap-1 font-mono">
                          ⚡ {effectiveThreads} luồng {effectiveThreads > 1 ? "song song" : "chạy"}{threadMode === "auto" ? " • Tự động" : ""}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Uploaded File Card (below textarea as shown in user screenshot) */}
                {uploadedFile && (
                  <div className="w-full rounded-[16px] bg-[#141b27] border border-white/[0.06] p-3 flex items-center justify-between shadow-lg transition-all animate-in fade-in slide-in-from-top-1 shrink-0">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-[12px] bg-[#1E2533] flex items-center justify-center shrink-0 shadow-inner">
                        <FileText className="w-5 h-5 text-[#7BD0FF]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-white truncate" title={uploadedFile.name}>
                          {uploadedFile.name}
                        </p>
                        <p className="text-[11px] text-[#8B90A0] mt-0.5 font-medium">
                          Kích thước: {uploadedFile.size} · Cập nhật: Vừa xong
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setUploadedFile(null)}
                      className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-red-500/20 text-gray-400 hover:text-red-400 flex items-center justify-center transition shrink-0 ml-2"
                      title="Gỡ tệp"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className="w-full flex-1 min-h-[250px] flex"
              >
                <UploadDropzoneSvg
                  onClick={() => fileInputRef.current?.click()}
                  isDragging={isDragging}
                />
              </div>
            )}
          </div>

          {/* Bottom Controls inside card: Unified Toolbar */}
          <div className="flex items-center justify-between gap-2.5 pt-2.5 border-t border-white/[0.06] shrink-0">
            {/* Left: Delimiter Selector */}
            <div className="flex items-center gap-1.5 sm:gap-2 text-xs min-w-0">
              <span className="text-gray-400 text-xs shrink-0">Ký tự phân cách:</span>
              <div className="w-[155px] sm:w-[175px] shrink-0">
                <CustomSelect
                  value={delimiter}
                  onChange={(val) => setDelimiter(val)}
                  options={delimiterOptions}
                  className="w-full"
                  buttonClassName="!h-[34px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner text-sky-300 font-semibold w-full"
                  dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                  size="sm"
                />
              </div>

              {/* Custom Delimiter Text Input */}
              {delimiter === "custom" && (
                <div className="flex items-center gap-1.5 animate-in fade-in duration-150 shrink-0">
                  <input
                    type="text"
                    value={customDelimiter}
                    onChange={(e) => setCustomDelimiter(e.target.value)}
                    placeholder="Ký tự"
                    maxLength={6}
                    className="w-14 h-[34px] bg-[#0b111a] border border-blue-500 rounded-xl px-2 text-center text-xs font-mono text-sky-300 focus:outline-none focus:ring-1 focus:ring-blue-400 placeholder-gray-600 transition shadow-inner"
                    title="Nhập ký tự phân cách tùy chỉnh (VD: -, ~, /, :::)"
                    autoFocus
                  />
                </div>
              )}
            </div>

            {/* Right: Action buttons */}
            <div className="flex items-center gap-2 shrink-0 ml-auto">
              <button
                type="button"
                onClick={() => {
                  if (pageNamesText.trim() || uploadedFile) {
                    setPageNamesText("");
                    setUploadedFile(null);
                  }
                }}
                disabled={!pageNamesText.trim() && !uploadedFile}
                className="h-[34px] px-2.5 sm:px-3 rounded-[10px] bg-[#1A202B] hover:bg-[#242A36] border border-white/5 text-[#C1C6D6] hover:text-white text-xs font-semibold tracking-[0.13px] font-inter flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#C1C6D6]" />
                <span>Xóa trắng</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPreviewTable((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => {
                        tablePreviewRef.current?.scrollIntoView({ behavior: "smooth" });
                      }, 50);
                    }
                    return next;
                  });
                }}
                disabled={parsedItems.length === 0}
                className="h-[34px] px-3 sm:px-3.5 rounded-[10px] bg-[#14233D]/80 hover:bg-[#1E3A66] border border-[#1E3A66] text-[#7BD0FF] hover:text-white text-xs font-semibold tracking-[0.13px] font-inter flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-[#7BD0FF]" />
                <span>{showPreviewTable ? "Ẩn chi tiết" : "Xem chi tiết"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* ── Right Column: Thiết Lập Job Tự Động ── */}
        <div className="bg-[#121926]/90 border border-[#1e293b] rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 h-full">
          <div className="space-y-4 flex-1 flex flex-col justify-between">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#14233D]/70 border border-[#1E3A66]/70 flex items-center justify-center shrink-0 shadow-inner">
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M7.33333 16.5V11H9.16667V12.8333H16.5V14.6667H9.16667V16.5H7.33333ZM0 14.6667V12.8333H5.5V14.6667H0ZM3.66667 11V9.16667H0V7.33333H3.66667V5.5H5.5V11H3.66667ZM7.33333 9.16667V7.33333H16.5V9.16667H7.33333ZM11 5.5V0H12.8333V1.83333H16.5V3.66667H12.8333V5.5H11ZM0 3.66667V1.83333H9.16667V3.66667H0Z" fill="#7BD0FF"/>
                </svg>
              </div>
              <div>
                <h3 className="text-sm font-bold text-white tracking-wide">
                  Thiết Lập Job Tự Động
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Cấu hình luồng chạy song song, số vòng lặp và tài khoản nhận Admin
                </p>
              </div>
            </div>

            {/* Field 1: Facebook UID nhận quyền Admin */}
            <div className="space-y-1.5" ref={adminDropdownRef}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-gray-200">
                    Facebook UID nhận quyền Admin
                  </label>
                  <div className="relative group/admin-tip flex items-center">
                    <AlertCircle className="w-3.5 h-3.5 text-gray-400 hover:text-sky-400 cursor-help transition-colors shrink-0" />
                    <div className="pointer-events-none absolute left-0 bottom-full mb-2 hidden group-hover/admin-tip:block w-72 p-3 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Cơ chế phân quyền Admin Fanpage</span>
                      </div>
                      <p className="leading-relaxed">
                        Sau khi tạo xong Fanpage, hệ thống sẽ tự động tìm kiếm UID này và trao quyền Quản trị viên Toàn quyền (<strong className="text-sky-200">Owner / Full Control</strong>).
                      </p>
                      <p className="mt-1 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Điều kiện:</strong> Nick nhận cần mở quyền tìm kiếm công khai (không cần kết bạn trước).
                      </p>
                      <p className="mt-0.5 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Tối ưu:</strong> Nếu UID nhận trùng với nick tạo trang, hệ thống tự động bỏ qua bước share để tiết kiệm 15-20s.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAdminDropdown((prev) => !prev);
                      setAdminSearchTerm("");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] text-[#7BD0FF] hover:text-white border border-[#1E3A66] text-[11px] font-medium transition cursor-pointer"
                    title="Chọn nhanh từ danh sách tài khoản đã lưu trên máy"
                  >
                    <Layers className="w-3 h-3 text-[#7BD0FF]" />
                    <span>Chọn từ tài khoản máy</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showAdminDropdown ? "rotate-180" : ""}`} />
                  </button>

                  {/* Dropdown Popover */}
                  {showAdminDropdown && (
                    <div className="absolute right-0 top-full mt-1.5 w-72 max-h-80 bg-[#0d1522] border border-[#223652] rounded-xl shadow-2xl p-2 z-50 flex flex-col gap-1.5 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      {/* Search in dropdown */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          value={adminSearchTerm}
                          onChange={(e) => setAdminSearchTerm(e.target.value)}
                          placeholder="Tìm theo UID hoặc Tên..."
                          className="w-full bg-[#070b12] border border-[#1c2a3e] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sky-500"
                          autoFocus
                        />
                      </div>

                      {/* Accounts List */}
                      <div className="overflow-y-auto max-h-56 space-y-1 pr-0.5 custom-scrollbar">
                        {filteredAdminAccounts.length === 0 ? (
                          <div className="py-4 text-center text-xs text-gray-500">
                            Không tìm thấy tài khoản nào
                          </div>
                        ) : (
                          filteredAdminAccounts.map((acc) => {
                            const isSelected = targetAdminUid.trim() === acc.uid;
                            const isCreatorSelected = selectedUids.includes(acc.uid);
                            return (
                              <button
                                key={acc.uid}
                                type="button"
                                onClick={() => {
                                  setTargetAdminUid(acc.uid);
                                  setShowAdminDropdown(false);
                                }}
                                className={`w-full text-left p-2 rounded-lg flex items-center justify-between gap-2 transition cursor-pointer ${
                                  isSelected
                                    ? "bg-sky-500/20 border border-sky-500/40 text-sky-200"
                                    : "hover:bg-[#162235] text-gray-300"
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-white truncate">
                                      {acc.profile_name || "Tài khoản FB"}
                                    </span>
                                    {isCreatorSelected && (
                                      <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                        Nick tạo
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-mono text-gray-400 truncate">
                                    {acc.uid}
                                  </div>
                                </div>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={targetAdminUid}
                  onChange={(e) => setTargetAdminUid(e.target.value)}
                  placeholder="200018944129"
                  className="w-full bg-[#0b111a] border border-[#223147] rounded-xl pl-9 pr-3.5 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition shadow-inner"
                />
              </div>

              {/* Notice when UID matches selected creator account */}
              {isMatchingSelectedCreator ? (
                <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/25 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5 mt-1">
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Trùng tài khoản tạo:</strong> Nick này đã là Owner Full Control sau khi tạo trang, hệ thống sẽ tự động bỏ qua bước share admin để tiết kiệm thời gian.
                  </span>
                </div>
              ) : (
                <p className="text-[11px] text-emerald-400/90 flex items-center gap-1.5 mt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Nick sẽ tự động nhận quyền Full Control (Owner) ngay sau khi tạo xong.</span>
                </p>
              )}
            </div>

            {/* Row 2: Grid 2 cols - Số luồng chạy & Số vòng lặp */}
            <div className="grid grid-cols-2 gap-4">
              {/* Số luồng chạy */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-bold text-gray-200">Số luồng chạy</label>
                    <div className="relative group/thread-tip flex items-center">
                      <AlertCircle className="w-3.5 h-3.5 text-gray-400 hover:text-sky-400 cursor-help transition-colors shrink-0" />
                      <div className="pointer-events-none absolute left-0 bottom-full mb-2 hidden group-hover/thread-tip:block w-72 p-3 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                        <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>Cơ chế luồng chạy song song</span>
                        </div>
                        <p className="leading-relaxed">
                          <strong className="text-sky-200">Tự động:</strong> Hệ thống tự động gán số luồng bằng đúng số nick đã chọn (<span className="text-sky-300 font-semibold">{selectedUids.length} nick = {maxAllowedThreads} luồng</span>, trần tối đa 10). Mỗi nick mở 1 trình duyệt Chrome độc lập song song.
                        </p>
                        <p className="mt-1 leading-relaxed text-gray-400">
                          • <strong className="text-gray-300">Cấu hình RAM:</strong> Mỗi luồng Chrome tốn ~350MB - 500MB RAM. Máy 8GB nên để 3-5 luồng, máy 16GB+ có thể chạy 8-10 luồng mượt mà.
                        </p>
                        <p className="mt-0.5 leading-relaxed text-gray-400">
                          • <strong className="text-gray-300">Khuyến nghị Proxy:</strong> Nên gán Proxy riêng cho từng nick khi chạy đa luồng để tránh trùng địa chỉ IP.
                        </p>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">
                    Tối đa: <span className="text-sky-400 font-bold font-mono">{maxAllowedThreads} luồng (Trần 10)</span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={threadMode === "auto" ? "auto" : isCustomThreads ? "custom" : String(effectiveThreads)}
                      onChange={(val) => {
                        if (val === "auto") {
                          setThreadMode("auto");
                          setIsCustomThreads(false);
                          handleUpdateThreads(maxAllowedThreads);
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "auto");
                          } catch (e) {}
                        } else if (val === "custom") {
                          setThreadMode("custom");
                          setIsCustomThreads(true);
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "custom");
                          } catch (e) {}
                        } else {
                          setThreadMode("preset");
                          setIsCustomThreads(false);
                          handleUpdateThreads(Number(val));
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "preset");
                          } catch (e) {}
                        }
                      }}
                      options={threadOptions}
                      buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-bold text-sky-300"
                      dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                      size="sm"
                    />
                  </div>

                  {isCustomThreads && (
                    <div className="w-20 shrink-0 animate-in fade-in duration-150">
                      <input
                        type="number"
                        min={1}
                        max={maxAllowedThreads}
                        value={maxThreads || ""}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          handleUpdateThreads(val > maxAllowedThreads ? maxAllowedThreads : val);
                        }}
                        placeholder="1-10"
                        title={`Nhập từ 1 đến ${maxAllowedThreads} luồng`}
                        className="w-full h-[38px] bg-[#0b111a] border border-blue-500 rounded-xl px-2 text-center text-xs font-mono font-bold text-sky-300 focus:outline-none focus:ring-1 focus:ring-blue-400 placeholder-gray-600 transition shadow-inner"
                        autoFocus
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Số vòng lặp */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-bold text-gray-200">Số vòng lặp</label>
                    <div className="relative group/repeat-tip flex items-center">
                      <AlertCircle className="w-3.5 h-3.5 text-gray-400 hover:text-sky-400 cursor-help transition-colors shrink-0" />
                      <div className="pointer-events-none absolute right-0 bottom-full mb-2 hidden group-hover/repeat-tip:block w-72 p-3 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                        <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                          <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <span>Cơ chế số vòng lặp</span>
                        </div>
                        <p className="leading-relaxed">
                          <strong className="text-sky-200">Tự động tính:</strong>{" "}
                          {parsedItems.length > 0 && selectedUids.length > 0 ? (
                            <span className="text-sky-300 font-semibold">
                              {parsedItems.length} page / {selectedUids.length} nick = {autoCalculatedRounds} vòng
                            </span>
                          ) : (
                            <span className="text-sky-300">Số page / Số nick = Số vòng lặp</span>
                          )}
                          . Phân bổ xoay vòng (Round-Robin) và tự dừng khi tạo hết page (tối đa 100 vòng).
                        </p>
                        <p className="mt-1 leading-relaxed text-gray-400">
                          • <strong className="text-gray-300">Cách ly lỗi tự động:</strong> Nếu 1 nick bị checkpoint hoặc hết phiên, hệ thống sẽ tự cách ly nick đó, các nick còn lại vẫn tiếp tục hoàn thành danh sách mà không gián đoạn mẻ tạo.
                        </p>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 font-medium">Tối đa: 100</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={repeatMode === "auto" ? "auto" : isCustomRepeat ? "custom" : String(repeatCount)}
                      onChange={(val) => {
                        if (val === "auto") {
                          setRepeatMode("auto");
                          setIsCustomRepeat(false);
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "auto");
                          } catch (e) {}
                        } else if (val === "custom") {
                          setRepeatMode("custom");
                          setIsCustomRepeat(true);
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "custom");
                          } catch (e) {}
                        } else {
                          setRepeatMode("preset");
                          setIsCustomRepeat(false);
                          handleUpdateRepeatCount(Number(val));
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "preset");
                          } catch (e) {}
                        }
                      }}
                      options={repeatOptions}
                      buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-bold text-sky-300"
                      dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                      size="sm"
                    />
                  </div>

                  {isCustomRepeat && (
                    <div className="w-16 shrink-0 animate-in fade-in duration-150">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={repeatCount || ""}
                        onChange={(e) => handleUpdateRepeatCount(Number(e.target.value))}
                        placeholder="Số"
                        className="w-full h-[38px] bg-[#0b111a] border border-blue-500 rounded-xl px-2 text-center text-xs font-mono font-bold text-sky-300 focus:outline-none focus:ring-1 focus:ring-blue-400 placeholder-gray-600 transition shadow-inner"
                        autoFocus
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Row 3: Độ trễ mỗi lần tạo Page (Delay Random) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-bold text-gray-200">
                    Độ trễ mỗi lần tạo Page (Delay Random)
                  </label>
                  <div className="relative group/delay-tip flex items-center">
                    <AlertCircle className="w-3.5 h-3.5 text-gray-400 hover:text-sky-400 cursor-help transition-colors shrink-0" />
                    <div className="pointer-events-none absolute left-0 bottom-full mb-2 hidden group-hover/delay-tip:block w-72 p-3 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Cơ chế độ trễ ngẫu nhiên (Delay Random)</span>
                      </div>
                      <p className="leading-relaxed">
                        Sau mỗi lần tạo Page, nick sẽ nghỉ một khoảng thời gian ngẫu nhiên từ <strong className="text-sky-200">Min</strong> đến <strong className="text-sky-200">Max</strong> trước khi tạo tiếp.
                      </p>
                      <p className="mt-1 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Mô phỏng người thật:</strong> Tránh chu kỳ lặp cố định để vượt qua thuật toán AI quét bot của Meta.
                      </p>
                      <p className="mt-0.5 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Ngưỡng an toàn:</strong> Khuyến nghị 120s - 240s (2 - 4 phút). Dưới 60s có nguy cơ bị checkpoint hạn chế tính năng.
                      </p>
                    </div>
                  </div>
                </div>
                <span className="text-[10px] text-sky-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-sky-400 shrink-0" />
                  <span>Chuẩn an toàn: 120s - 240s (2 - 4 phút)</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2 transition shadow-inner ${
                    isDelayMinInvalid || isDelayOrderInvalid
                      ? "bg-rose-950/20 border border-rose-500/80 focus-within:border-rose-400 focus-within:ring-1 focus-within:ring-rose-500/30"
                      : "bg-[#0b111a] border border-[#223147] focus-within:border-blue-500"
                  }`}
                >
                  <span className="text-xs text-gray-400 font-medium shrink-0 mr-2">Min:</span>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={delayMin}
                    onChange={(e) => handleDelayMinChange(e.target.value)}
                    onBlur={handleDelayMinBlur}
                    placeholder="120"
                    className={`w-full bg-transparent text-center font-mono text-xs font-bold focus:outline-none ${
                      isDelayMinInvalid || isDelayOrderInvalid ? "text-rose-300" : "text-white"
                    }`}
                  />
                  <span className="text-xs text-gray-400 font-medium ml-2 shrink-0">giây</span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2 transition shadow-inner ${
                    isDelayMaxInvalid || isDelayOrderInvalid
                      ? "bg-rose-950/20 border border-rose-500/80 focus-within:border-rose-400 focus-within:ring-1 focus-within:ring-rose-500/30"
                      : "bg-[#0b111a] border border-[#223147] focus-within:border-blue-500"
                  }`}
                >
                  <span className="text-xs text-gray-400 font-medium shrink-0 mr-2">Max:</span>
                  <input
                    type="number"
                    min={1}
                    max={1200}
                    value={delayMax}
                    onChange={(e) => handleDelayMaxChange(e.target.value)}
                    onBlur={handleDelayMaxBlur}
                    placeholder="240"
                    className={`w-full bg-transparent text-center font-mono text-xs font-bold focus:outline-none ${
                      isDelayMaxInvalid || isDelayOrderInvalid ? "text-rose-300" : "text-white"
                    }`}
                  />
                  <span className="text-xs text-gray-400 font-medium ml-2 shrink-0">giây</span>
                </div>
              </div>

              {delayOverallError && (
                <div className="flex items-center gap-1.5 text-[11px] text-rose-400 font-medium px-1 pt-0.5 animate-fadeIn">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                  <span>{delayOverallError}</span>
                </div>
              )}

              {!delayOverallError && delayWarning && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-medium px-1 pt-0.5 animate-fadeIn">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span>{delayWarning}</span>
                </div>
              )}
            </div>

            {/* Row 4: Grid 2 cols - Mã Quốc Gia & Cấu hình Gemini AI */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-200 block h-4 leading-4">Mã Quốc Gia</label>
                <CustomSelect
                  value={countryCode}
                  onChange={(val) => {
                    setCountryCode(val);
                    localApi.saveSetting("country_code", val).catch(() => {});
                  }}
                  options={countryOptions}
                  buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-medium text-white"
                  dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                  size="sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 h-4 leading-4">
                  <label className="text-xs font-bold text-gray-200">Cấu hình Gemini AI</label>
                  <div className="relative group/gemini-tip flex items-center">
                    <AlertCircle className="w-3.5 h-3.5 text-gray-400 hover:text-sky-400 cursor-help transition-colors shrink-0" />
                    <div className="pointer-events-none absolute right-0 bottom-full mb-2 hidden group-hover/gemini-tip:block w-72 p-3 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Cơ chế lựa chọn Model Gemini AI</span>
                      </div>
                      <p className="leading-relaxed">
                        <strong className="text-sky-200">Quy luật tốc độ & Quota:</strong> Model đời càng cao (3.8 Flash, 3.6 Flash) sinh nội dung càng sâu sắc và phong phú, nhưng thời gian phản hồi sẽ lâu hơn một chút (~2s - 4s) và tiêu tốn hạn ngạch nhanh hơn.
                      </p>
                      <p className="mt-1 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Dòng Flash-Lite:</strong> Siêu nhẹ, phản hồi cực nhanh (~1s) và có hạn ngạch rộng nhất, tránh lỗi 429 khi chạy nhiều luồng.
                      </p>
                      <p className="mt-0.5 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Dự phòng thông minh:</strong> Nếu model được chọn bị nghẽn Quota, hệ thống sẽ tự động hạ bậc (fallback) sang model tiếp theo để không gián đoạn mẻ tạo.
                      </p>
                    </div>
                  </div>
                </div>
                <CustomSelect
                  value={geminiModel}
                  onChange={(val) => {
                    setGeminiModel(val);
                    try {
                      localStorage.setItem("pageforge_creator_gemini_model", val);
                    } catch (e) {}
                    localApi.saveSetting("gemini_model", val).catch(() => {});
                  }}
                  options={geminiModelOptions}
                  buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-medium text-white"
                  dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                  size="sm"
                />
              </div>
            </div>

            {/* Row 5: Gemini API Key container box */}
            <div className="bg-[#0b111a]/70 border border-[#1f2f45] rounded-xl p-3.5 space-y-2">
              <label className="text-xs font-bold text-gray-200 block">Gemini API Key</label>
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                    <Key className="w-3.5 h-3.5" />
                  </div>
                  <input
                    type="password"
                    value={geminiApiKey}
                    onChange={(e) => {
                      setGeminiApiKey(e.target.value);
                      setKeyStatus("idle");
                    }}
                    placeholder="AIzaSy... (Nhập API Key cá nhân)"
                    className="w-full bg-[#070b12] border border-[#1e2d42] rounded-xl pl-9 pr-8 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                  {keyStatus === "valid" && (
                    <Check className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {keyStatus === "invalid" && (
                    <AlertCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-red-400" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleTestGeminiKey}
                  disabled={checkingKey}
                  className="h-[36px] px-3.5 rounded-xl bg-[#14233D]/80 hover:bg-[#1E3A66] border border-[#1E3A66] text-[#7BD0FF] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 whitespace-nowrap shadow-sm"
                >
                  {checkingKey ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#7BD0FF]" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#7BD0FF]" />
                  )}
                  <span>Kiểm tra Key</span>
                </button>
              </div>
            </div>

            {/* Row 6: Security Notice Card */}
            <div className="w-full rounded-xl bg-[#091526]/80 border border-[#142b47] p-3 flex items-center gap-3 shadow-inner">
              <Shield className="w-5 h-5 text-sky-400 shrink-0" />
              <p className="text-[11px] text-gray-300 leading-relaxed font-normal">
                Hệ thống áp dụng cơ chế phân tán Fingerprint và Canvas Spoofing tránh thuật toán quét spam của Meta.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Section 3: Bảng Xem Chi Tiết Danh Sách Fanpage Cần Tạo ── */}
      {showPreviewTable && (
        <div
          ref={tablePreviewRef}
          className="w-full flex flex-col gap-[20px] p-[24px] rounded-[16px] bg-[#161C27]/90 border border-white/5 backdrop-blur-[12px] shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] scroll-mt-6 select-none animate-in fade-in duration-200"
        >
          {/* Table Card Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#14233D]/70 border border-[#1E3A66]/70 flex items-center justify-center shrink-0 shadow-inner">
                <svg width="17" height="17" viewBox="0 0 17 17" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M3.66667 12.8333H7.33333V9.16667H3.66667V12.8333ZM9.16667 12.8333H12.8333V9.16667H9.16667V12.8333ZM3.66667 7.33333H7.33333V3.66667H3.66667V7.33333ZM9.16667 7.33333H12.8333V3.66667H9.16667V7.33333ZM1.83333 16.5C1.32917 16.5 0.897569 16.3205 0.538542 15.9615C0.179514 15.6024 0 15.1708 0 14.6667V1.83333C0 1.32917 0.179514 0.897569 0.538542 0.538542C0.897569 0.179514 1.32917 0 1.83333 0H14.6667C15.1708 0 15.6024 0.179514 15.9615 0.538542C16.3205 0.897569 16.5 1.32917 16.5 1.83333V14.6667C16.5 15.1708 16.3205 15.6024 15.9615 15.9615C15.6024 16.3205 15.1708 16.5 14.6667 16.5H1.83333ZM1.83333 14.6667H14.6667V1.83333H1.83333V14.6667ZM1.83333 1.83333V14.6667V1.83333Z" fill="#7BD0FF"/>
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-sm font-bold text-white tracking-wide">
                    Chi Tiết Danh Sách Fanpage Cần Tạo
                  </h2>
                  <div className="relative group/uid-round-hint flex items-center">
                    <Info className="w-3.5 h-3.5 text-sky-400 hover:text-sky-300 cursor-help transition-colors shrink-0" />
                    <div className="pointer-events-none absolute left-0 sm:left-1/2 sm:-translate-x-1/2 bottom-full mb-2 hidden group-hover/uid-round-hint:block w-80 p-3.5 bg-[#0B1321] border border-[#1D3252] rounded-xl shadow-2xl z-50 text-[11px] text-gray-300 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      <div className="font-semibold text-white mb-1.5 flex items-center gap-1.5 text-xs text-sky-300">
                        <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>Cơ chế phân bổ UID & Vòng lặp</span>
                      </div>
                      <p className="leading-relaxed">
                        Thông tin <strong className="text-sky-200">UID</strong> và <strong className="text-sky-200">Vòng</strong> hiển thị tại bảng này là <strong className="text-amber-300 font-semibold">lịch phân bổ dự kiến</strong> theo thuật toán xoay vòng (Round-Robin).
                      </p>
                      <p className="mt-1.5 leading-relaxed text-gray-400">
                        • <strong className="text-gray-300">Điều phối thực tế:</strong> Các nick chạy đa luồng độc lập. Nếu một nick hoàn thành sớm hoặc gặp checkpoint, hệ thống sẽ linh hoạt nhận page tiếp theo theo thời gian thực để mẻ tạo hoàn tất liên tục mà không bị gián đoạn.
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Kiểm tra thông tin dữ liệu phân bổ tài khoản & định dạng Fanpage trước khi khởi chạy job
                </p>
              </div>
            </div>

            {/* Quick Badges */}
            <div className="flex items-center gap-[8px] flex-wrap font-inter">
              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#14233D] border border-[#1E3A66] text-[#7BD0FF]">
                {previewPages.length} Fanpage lên lịch
              </span>
              {parsedItems.length > previewPages.length && (
                <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#1B2536] border border-[#2B3B52] text-[#C1C6D6]">
                  {parsedItems.length - previewPages.length} chờ đợt sau
                </span>
              )}
              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#4EDEA3]/15 border border-[#4EDEA3]/30 text-[#4EDEA3]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4EDEA3]" />
                {previewPages.filter((i) => validatePageItem(i).isValid).length} Hợp lệ
              </span>
              {previewPages.filter((i) => !validatePageItem(i).isValid).length > 0 && (
                <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#FFB4AB]/15 border border-[#FFB4AB]/30 text-[#FFB4AB]">
                  <AlertCircle className="w-3.5 h-3.5 text-[#FFB4AB]" />
                  {previewPages.filter((i) => !validatePageItem(i).isValid).length} Lỗi
                </span>
              )}
            </div>
          </div>

          {/* Filter & Search Bar for Fanpage Preview */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#0e1520] border border-[#1e293b]">
            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-gray-400 font-medium mr-1 text-[11px]">Trạng thái:</span>
              <button
                type="button"
                onClick={() => setPageStatusFilter("all")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  pageStatusFilter === "all"
                    ? "bg-[#1E3A66] text-[#7BD0FF] border border-[#2B548F]"
                    : "bg-[#141b26] text-gray-400 hover:text-white border border-white/5"
                }`}
              >
                Tất cả ({previewPages.length})
              </button>
              <button
                type="button"
                onClick={() => setPageStatusFilter("valid")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  pageStatusFilter === "valid"
                    ? "bg-emerald-950/60 text-emerald-300 border border-emerald-700/60"
                    : "bg-[#141b26] text-gray-400 hover:text-emerald-400 border border-white/5"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Hợp lệ ({previewPages.filter((i) => validatePageItem(i).isValid).length})
              </button>
              <button
                type="button"
                onClick={() => setPageStatusFilter("error")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  pageStatusFilter === "error"
                    ? "bg-rose-950/60 text-rose-300 border border-rose-700/60"
                    : "bg-[#141b26] text-gray-400 hover:text-rose-400 border border-white/5"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                Lỗi ({previewPages.filter((i) => !validatePageItem(i).isValid).length})
              </button>
            </div>

            {/* Right side: Round Filter Dropdown & Search Input */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              {availableRounds.length > 0 && (
                <div className="w-[185px] shrink-0">
                  <CustomSelect
                    value={pageRoundFilter}
                    onChange={(val) => setPageRoundFilter(val)}
                    options={roundFilterOptions}
                    className="w-full"
                    buttonClassName="!h-[36px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner text-sky-300 font-semibold w-full"
                    dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                    size="sm"
                  />
                </div>
              )}

              {/* Search Input */}
              <div className="relative w-full sm:w-60">
                <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  value={pageSearchTerm}
                  onChange={(e) => setPageSearchTerm(e.target.value)}
                  placeholder="Tìm tên page, UID, SĐT, email..."
                  className="w-full bg-[#0b111a] border border-[#223147] rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </div>
          </div>

          {/* Table Content */}
          <div className="w-full rounded-[12px] bg-[#080E19]/80 border border-white/5 shadow-inner backdrop-blur-[6px] overflow-hidden">
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead>
                  <tr className="h-[64px] bg-[#1A202B]/60 border-b border-white/5">
                    <th className="w-[60px] px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      STT
                    </th>
                    <th className="w-[100px] min-w-[90px] whitespace-nowrap px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">
                      VÒNG
                    </th>
                    <th className="w-[160px] px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      UID
                    </th>
                    <th className="px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      TÊN PAGE
                    </th>
                    <th className="w-[160px] px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      SỐ ĐIỆN THOẠI
                    </th>
                    <th className="w-[200px] px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      EMAIL
                    </th>
                    <th className="px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                      ĐỊA CHỈ
                    </th>
                    <th className="w-[130px] px-[16px] py-[20px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">
                      TRẠNG THÁI
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-inter">
                  {parsedItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#8B90A0] text-[13px] font-inter">
                        Chưa có dữ liệu Fanpage. Hãy nhập danh sách ở khung bên trên hoặc tải tệp .CSV / .TXT để xem chi tiết tại đây.
                      </td>
                    </tr>
                  ) : selectedUids.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#F59E0B] text-[13px] font-inter">
                        Vui lòng chọn ít nhất 1 tài khoản Facebook ở danh sách bên trên để phân bổ lịch tạo theo từng vòng.
                      </td>
                    </tr>
                  ) : paginatedPreviewPages.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#8B90A0] text-[13px] font-inter">
                        Không tìm thấy Fanpage nào phù hợp với bộ lọc tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    paginatedPreviewPages.map((item, idx) => {
                      const globalIdx = (pageCurrentPage - 1) * pageSize + idx;
                      const assignedUid = item.uid;

                      const {
                        isValid,
                        errors,
                        isPhoneMissing,
                        isPhoneInvalid,
                        isEmailInvalid,
                      } = validatePageItem(item);

                      return (
                        <tr
                          key={idx}
                          className="h-[72px] hover:bg-white/[0.02] transition-colors group"
                        >
                          {/* STT */}
                          <td className="px-[16px] py-[12px] font-mono text-[12px] font-medium text-[#8B90A0]">
                            {String(globalIdx + 1).padStart(2, "0")}
                          </td>

                          {/* VÒNG */}
                          <td className="px-[16px] py-[12px] text-center whitespace-nowrap">
                            <span className="inline-flex items-center justify-center px-[10px] py-[4px] rounded-[6px] bg-[#1A202B] text-[#7BD0FF] font-semibold text-[11px] leading-[16px] tracking-[0.55px] text-center border border-white/5 font-mono whitespace-nowrap min-w-[64px]">
                              Vòng {item.loop_round || 1}
                            </span>
                          </td>

                          {/* UID */}
                          <td className="px-[16px] py-[12px]">
                            <span
                              className="font-medium text-[12px] leading-[16px] text-[#7BD0FF] font-mono truncate block"
                              title={assignedUid}
                            >
                              {assignedUid}
                            </span>
                          </td>

                          {/* TÊN PAGE */}
                          <td className="px-[16px] py-[12px]">
                            <span
                              className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate max-w-[200px] block"
                              title={item.page_name}
                            >
                              {item.page_name ? (
                                item.page_name
                              ) : (
                                <span className="text-[#FFB4AB] italic font-semibold">(Thiếu tên Fanpage)</span>
                              )}
                            </span>
                          </td>

                          {/* SỐ ĐIỆN THOẠI */}
                          <td className="px-[16px] py-[12px]">
                            {isPhoneMissing ? (
                              <span className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30">
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB]" />
                                Thiếu SĐT
                              </span>
                            ) : isPhoneInvalid ? (
                              <span
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30"
                                title="Số điện thoại cần từ 8-15 chữ số"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB]" />
                                {item.phone}
                              </span>
                            ) : (
                              <span className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] font-mono">
                                {item.phone}
                              </span>
                            )}
                          </td>

                          {/* EMAIL */}
                          <td className="px-[16px] py-[12px]">
                            {isEmailInvalid ? (
                              <span
                                className="inline-flex items-center gap-1 text-[#FFB4AB] text-[12px] font-mono"
                                title="Email không đúng định dạng (thiếu @ hoặc domain)"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB] shrink-0" />
                                <span className="underline decoration-dotted">{item.email}</span>
                              </span>
                            ) : (
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] font-mono truncate max-w-[180px] block"
                                title={item.email || "--"}
                              >
                                {item.email || "--"}
                              </span>
                            )}
                          </td>

                          {/* ĐỊA CHỈ */}
                          <td className="px-[16px] py-[12px]">
                            <span
                              className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] truncate max-w-[180px] block"
                              title={item.address || "--"}
                            >
                              {item.address || "--"}
                            </span>
                          </td>

                          {/* TRẠNG THÁI */}
                          <td className="px-[16px] py-[12px] text-center">
                            {isValid ? (
                              <span className="inline-flex flex-row items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#4EDEA3]/15 text-[#4EDEA3] font-semibold text-[12px] tracking-[0.3px]">
                                <span className="w-[6px] h-[6px] rounded-full bg-[#4EDEA3] shadow-[0px_0px_8px_rgba(78,222,163,0.9)]" />
                                Hợp lệ
                              </span>
                            ) : (
                              <span
                                className="inline-flex flex-row items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#FFB4AB]/15 text-[#FFB4AB] font-semibold text-[12px] tracking-[0.3px] cursor-help"
                                title={errors.join(" • ")}
                              >
                                <span className="w-[6px] h-[6px] rounded-full bg-[#FFB4AB] shadow-[0px_0px_8px_rgba(255,180,171,0.9)]" />
                                Lỗi
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar for Fanpage Preview */}
            <div className="flex items-center justify-between px-4 py-3 bg-[#0b111a] border-t border-[#1e293b] text-xs text-gray-400 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span>
                  Hiển thị <span className="font-semibold text-white">{filteredPreviewPages.length === 0 ? 0 : (pageCurrentPage - 1) * pageSize + 1}</span> - <span className="font-semibold text-white">{Math.min(pageCurrentPage * pageSize, filteredPreviewPages.length)}</span> trên tổng <span className="font-semibold text-white">{filteredPreviewPages.length}</span> Fanpage
                </span>
                {filteredPreviewPages.length < previewPages.length && (
                  <span className="text-sky-400 font-semibold">
                    (Đã lọc từ {previewPages.length} trang lên lịch)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500">Mỗi trang:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPageCurrentPage(1);
                    }}
                    className="bg-[#121926] border border-[#223147] rounded-lg px-2 py-1 text-xs text-gray-300 focus:outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPageCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={pageCurrentPage <= 1}
                    className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
                  >
                    Trước
                  </button>
                  <span className="px-2 py-1 text-xs text-gray-300 font-mono font-medium">
                    {pageCurrentPage} / {totalPagePages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPageCurrentPage((p) => Math.min(totalPagePages, p + 1))}
                    disabled={pageCurrentPage >= totalPagePages}
                    className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
                  >
                    Sau
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Fixed Bottom Summary & Action Bar ── */}
      <footer className="fixed bottom-0 left-0 md:left-[256px] right-0 z-30 h-[73px] bg-[#0E131F]/95 backdrop-blur-md border-t border-[#1e293b]/70 px-4 flex items-center justify-center shadow-2xl">
        <div className="w-full max-w-[850px] lg:max-w-7xl h-[60px] bg-[#161C27]/95 backdrop-blur-md rounded-xl border border-white/[0.06] shadow-[0_8px_10px_rgba(0,0,0,0.25),0_20px_25px_rgba(0,0,0,0.25)] px-6 flex items-center justify-between gap-4">
          {/* Left Stats Indicator */}
          <div className="flex flex-wrap items-center gap-3.5 text-[13px]">
            {/* Account Count */}
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#4EDEA3] shrink-0" />
              <span className="text-white font-medium whitespace-nowrap">
                {selectedUids.length} Account
              </span>
            </div>

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Fanpage Count */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 12 12" fill="none">
                <path
                  d="M1.333 12C0.967 12 0.653 11.869 0.392 11.608C0.131 11.347 0 11.033 0 10.667V1.333C0 0.967 0.131 0.653 0.392 0.392C0.653 0.131 0.967 0 1.333 0H10.667C11.033 0 11.347 0.131 11.608 0.392C11.869 0.653 12 0.967 12 1.333V10.667C12 11.033 11.869 11.347 11.608 11.608C11.347 11.869 11.033 12 10.667 12H1.333ZM1.333 10.667H10.667V1.333H1.333V10.667ZM4.05 8.833L6 7.65L7.95 8.833L7.433 6.617L9.167 5.117L6.883 4.933L6 2.833L5.117 4.933L2.833 5.117L4.567 6.617L4.05 8.833Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-white font-medium whitespace-nowrap">
                {previewPages.length !== parsedItems.length ? `${previewPages.length} / ${parsedItems.length}` : parsedItems.length} Fanpage
              </span>
            </div>

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Threads */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 14 12" fill="none">
                <path
                  d="M1.333 12C0.967 12 0.653 11.869 0.392 11.608C0.131 11.347 0 11.033 0 10.667V6H1.333V10.667H7.333V12H1.333ZM4 9.333C3.633 9.333 3.32 9.203 3.058 8.942C2.797 8.681 2.667 8.367 2.667 8V3.333H4V8H10V9.333H4ZM6.667 6.667C6.3 6.667 5.986 6.536 5.725 6.275C5.464 6.014 5.333 5.7 5.333 5.333V1.333C5.333 0.967 5.464 0.653 5.725 0.392C5.986 0.131 6.3 0 6.667 0H12C12.367 0 12.681 0.131 12.942 0.392C13.203 0.653 13.333 0.967 13.333 1.333V5.333C13.333 5.7 13.203 6.014 12.942 6.275C12.681 6.536 12.367 6.667 12 6.667H6.667ZM6.667 5.333H12V2.667H6.667V5.333Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Đồng thời:</span>
              <span className="text-white font-medium whitespace-nowrap">
                {effectiveThreads} Luồng{threadMode === "auto" ? " (Tự động)" : ""}
              </span>
            </div>

            {(effectiveRepeatCount > 1 || repeatMode === "auto") && (
              <>
                <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Lặp:</span>
                  <span className="text-amber-400 font-medium whitespace-nowrap">
                    {effectiveRepeatCount} vòng {repeatMode === "auto" ? "(Tự động)" : ""}
                  </span>
                </div>
              </>
            )}

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Admin UID */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 11 14" fill="none">
                <path
                  d="M5.333 13.333C3.789 12.944 2.514 12.058 1.508 10.675C0.503 9.292 0 7.756 0 6.067V2L5.333 0L10.667 2V6.067C10.667 7.756 10.164 9.292 9.158 10.675C8.153 12.058 6.878 12.944 5.333 13.333ZM5.333 11.933C6.411 11.6 7.311 10.942 8.033 9.958C8.756 8.975 9.178 7.878 9.3 6.667H5.333V1.417L1.333 2.917V6.067C1.333 6.189 1.333 6.289 1.333 6.367C1.333 6.444 1.344 6.544 1.367 6.667H5.333V11.933Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Admin UID:</span>
              <span className="text-[#7BD0FF] font-mono font-medium whitespace-nowrap">
                {targetAdminUid.trim() || "Chưa nhập"}
              </span>
            </div>
          </div>

          {/* Right Start/Stop Trigger Buttons */}
          <div className="flex items-center gap-3">
            {running && (
              <button
                type="button"
                onClick={() => setShowStopConfirm(true)}
                className="h-[38px] px-5 rounded-[12px] bg-red-600/90 hover:bg-red-600 text-white font-semibold text-[13px] tracking-[0.13px] leading-[18px] font-inter shadow-lg shadow-red-600/20 flex items-center gap-[8px] transition cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>DỪNG TIẾN TRÌNH</span>
              </button>
            )}

            {running ? (
              <button
                type="button"
                onClick={() => setViewMode("running")}
                style={{
                  background: "linear-gradient(90deg, #002E69 0%, #1B8DFD 100%)",
                  boxShadow: "0px 0px 25px rgba(27, 141, 253, 0.45)",
                }}
                className="h-[38px] px-5 rounded-[12px] font-semibold text-[13px] text-white tracking-[0.13px] leading-[18px] font-inter flex items-center justify-center gap-[8px] transition-all hover:brightness-110 active:scale-[0.98] animate-pulse cursor-pointer shadow-lg"
                title="Bấm để mở màn hình giám sát tiến trình"
              >
                <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                <span>XEM TIẾN TRÌNH</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartTask}
                style={{
                  background: "linear-gradient(90deg, #002E69 0%, #1B8DFD 100%)",
                  boxShadow: "0px 0px 25px rgba(27, 141, 253, 0.45)",
                }}
                className={`h-[38px] px-5 rounded-[12px] font-semibold text-[13px] text-white tracking-[0.13px] leading-[18px] font-inter flex items-center justify-center gap-[8px] transition-all hover:brightness-110 active:scale-[0.98] ${
                  delayOverallError ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                <svg className="w-4 h-4 text-white shrink-0" viewBox="0 0 15 15" fill="none">
                  <path
                    d="M2.625 5.888L4.088 6.506C4.263 6.156 4.444 5.819 4.631 5.494C4.819 5.169 5.025 4.844 5.25 4.519L4.2 4.313L2.625 5.888ZM5.288 7.444L7.425 9.563C7.95 9.363 8.513 9.056 9.113 8.644C9.713 8.231 10.275 7.763 10.8 7.238C11.675 6.363 12.359 5.391 12.853 4.322C13.347 3.253 13.563 2.269 13.5 1.369C12.6 1.306 11.613 1.522 10.538 2.016C9.463 2.509 8.488 3.194 7.613 4.069C7.088 4.594 6.619 5.156 6.206 5.756C5.794 6.356 5.488 6.919 5.288 7.444ZM8.625 6.225C8.338 5.938 8.194 5.584 8.194 5.166C8.194 4.747 8.338 4.394 8.625 4.106C8.913 3.819 9.269 3.675 9.694 3.675C10.119 3.675 10.475 3.819 10.763 4.106C11.05 4.394 11.194 4.747 11.194 5.166C11.194 5.584 11.05 5.938 10.763 6.225C10.475 6.513 10.119 6.656 9.694 6.656C9.269 6.656 8.913 6.513 8.625 6.225ZM8.981 12.244L10.556 10.669L10.35 9.619C10.025 9.844 9.7 10.047 9.375 10.228C9.05 10.41 8.713 10.588 8.363 10.763L8.981 12.244ZM14.85 0C15.088 1.513 14.941 2.984 14.409 4.416C13.878 5.847 12.963 7.213 11.663 8.513L12.038 10.369C12.088 10.619 12.075 10.863 12 11.1C11.925 11.338 11.8 11.544 11.625 11.719L8.475 14.869L6.9 11.175L3.694 7.969L0 6.394L3.131 3.244C3.306 3.069 3.516 2.944 3.759 2.869C4.003 2.794 4.25 2.781 4.5 2.831L6.356 3.206C7.656 1.906 9.019 0.988 10.444 0.45C11.869 -0.088 13.338 -0.238 14.85 0ZM1.331 10.35C1.769 9.913 2.303 9.691 2.934 9.684C3.566 9.678 4.1 9.894 4.538 10.331C4.975 10.769 5.191 11.303 5.184 11.934C5.178 12.566 4.956 13.1 4.519 13.538C4.206 13.85 3.684 14.119 2.953 14.344C2.222 14.569 1.213 14.769 -0.075 14.944C0.1 13.656 0.3 12.647 0.525 11.916C0.75 11.184 1.019 10.663 1.331 10.35ZM2.4 11.4C2.275 11.525 2.15 11.753 2.025 12.084C1.9 12.416 1.813 12.75 1.763 13.088C2.1 13.038 2.434 12.953 2.766 12.834C3.097 12.716 3.325 12.594 3.45 12.469C3.6 12.319 3.681 12.138 3.694 11.925C3.706 11.713 3.638 11.531 3.488 11.381C3.338 11.231 3.156 11.159 2.944 11.166C2.731 11.172 2.55 11.25 2.4 11.4Z"
                    fill="currentColor"
                  />
                </svg>
                <span>BẮT ĐẦU TẠO</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* ── Modal: Preview Parsed Fanpages ── */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#101826] border border-[#203047] rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 border-b border-[#203047] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Eye className="w-4 h-4 text-sky-400" />
                  Xem Trước Danh Sách Fanpage
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Phân bổ {previewPages.length} Fanpage cho {selectedUids.length} nick Facebook đã
                  chọn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a2638] transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Table Body */}
            <div className="overflow-y-auto p-4 flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#1A202B]/90 text-[#C1C6D6] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase sticky top-0 border-b border-white/5">
                  <tr className="h-[44px]">
                    <th className="px-[12px] py-[10px] w-12 text-center font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">#</th>
                    <th className="px-[14px] py-[10px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">Nick (UID Phụ trách)</th>
                    <th className="px-[14px] py-[10px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">Tên Page</th>
                    <th className="px-[14px] py-[10px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">SĐT</th>
                    <th className="px-[14px] py-[10px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">Email</th>
                    <th className="px-[14px] py-[10px] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">Địa Chỉ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-inter">
                  {previewPages.map((page, idx) => (
                    <tr key={idx} className="h-[48px] hover:bg-white/[0.02] transition-colors">
                      <td className="px-[12px] py-[10px] text-center text-[#8B90A0] font-mono text-[12px] font-medium">{idx + 1}</td>
                      <td className="px-[14px] py-[10px] font-mono font-medium text-[12px] text-[#7BD0FF]">{page.uid}</td>
                      <td className="px-[14px] py-[10px] font-semibold text-[13px] leading-[18px] text-[#DDE2F3]">{page.page_name}</td>
                      <td className="px-[14px] py-[10px] font-mono font-medium text-[12px] text-[#C1C6D6]">{page.phone || "--"}</td>
                      <td className="px-[14px] py-[10px] font-medium text-[12px] text-[#C1C6D6]">{page.email || "--"}</td>
                      <td className="px-[14px] py-[10px] font-medium text-[12px] text-[#C1C6D6] truncate max-w-[150px]" title={page.address}>
                        {page.address || "--"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="p-3.5 border-t border-[#203047] flex justify-end">
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                className="px-4 py-2 rounded-xl bg-[#1c293d] hover:bg-[#253752] text-xs font-bold text-white transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Stop Dialog */}
      <ConfirmDialog
        isOpen={showStopConfirm}
        onClose={() => setShowStopConfirm(false)}
        onConfirm={async () => {
          setShowStopConfirm(false);
          await handleStopTask();
        }}
        title="Dừng tiến trình tạo Fanpage"
        description="Bạn có chắc chắn muốn DỪNG KHẨN CẤP toàn bộ các luồng tạo Fanpage đang chạy ngầm không? Các tác vụ chưa hoàn thành sẽ bị hủy bỏ và đóng toàn bộ trình duyệt."
        confirmText="Dừng ngay"
        cancelText="Tiếp tục chạy"
        variant="danger"
      />
    </div>
  );
}
