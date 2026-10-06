"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Account, AccountConflictError, ImportOptions, localApi } from "@/lib/api_client";
import { useLocalSSE, type LogMessage } from "@/hooks/useLocalSSE";
import AccountTable from "@/components/AccountTable";
import DynamicImportModal from "@/components/DynamicImportModal";
import SingleAccountModal from "@/components/SingleAccountModal";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Alert";
import ExpiredFeatureView from "@/components/common/ExpiredFeatureView";
import { AlertTriangle, ChevronDown, Gauge, Loader2, LogIn, Maximize2, Minimize2, PlusCircle, ShieldCheck, Trash2, Upload, Users } from "lucide-react";

type DeleteTarget = { kind: "single"; uid: string } | { kind: "bulk"; uids: string[] };

export default function AccountsPage() {
  const router = useRouter();
  const toast = useToast();
  const [isExpired, setIsExpired] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("user_status") === "expired";
    }
    return false;
  });
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isDynamicImportOpen, setIsDynamicImportOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [editUid, setEditUid] = useState<string | null>(null);
  const [threads, setThreads] = useState(1);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [openingBrowserUids, setOpeningBrowserUids] = useState<Set<string>>(new Set());
  const [isLogExpanded, setIsLogExpanded] = useState(false);
  const [expandedLog, setExpandedLog] = useState<LogMessage | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { logs, connected, clearLogs } = useLocalSSE();
  const logListRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);
  const accountsRequestRef = useRef(0);

  useEffect(() => {
    if (shouldAutoScrollRef.current && logListRef.current) {
      logListRef.current.scrollTop = logListRef.current.scrollHeight;
    }
  }, [logs]);

  useEffect(() => {
    if (selectedUids.length > 0) {
      setThreads(Math.min(selectedUids.length, 10));
    } else {
      setThreads(1);
    }
  }, [selectedUids.length]);

  const maxThreads = selectedUids.length > 0 ? Math.min(selectedUids.length, 10) : 10;
  const effectiveThreads = selectedUids.length > 0 ? Math.min(threads, maxThreads) : threads;

  const fetchAccounts = async () => {
    const requestId = ++accountsRequestRef.current;
    try {
      const updatedAccounts = await localApi.getAccounts();
      if (requestId === accountsRequestRef.current) setAccounts(updatedAccounts);
    } catch (error) { console.error(error); }
  };

  useEffect(() => {
    const handleLocalEngineEvent = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (!data || isExpired) return;
      const message = typeof data.message === "string" ? data.message.toLocaleLowerCase("vi-VN") : "";
      // Older running engines send logs without structured status events.
      // Handle each SSE message before React batches terminal log updates.
      const importCheckUpdated = message.includes("đã kiểm tra live/die sau import")
        || message.includes("hoàn tất kiểm tra sau import")
        || message.includes("kiểm tra live/die sau import bị gián đoạn");
      if (data.event !== "account_statuses_updated" && !importCheckUpdated && data.type !== "connected") return;

      const statuses = data.statuses as Record<string, Account["status"]> | undefined;
      if (statuses) {
        setAccounts((currentAccounts) => currentAccounts.map((account) => {
          const status = statuses[account.uid];
          return status === "live" || status === "die" ? { ...account, status } : account;
        }));
      }

      // Reconcile with SQLite after the background check commits its batch.
      fetchAccounts();
    };
    window.addEventListener("local_engine_event", handleLocalEngineEvent);
    return () => window.removeEventListener("local_engine_event", handleLocalEngineEvent);
  }, [isExpired]);

  useEffect(() => {
    if (!isExpired) {
      fetchAccounts();
    }
  }, [isExpired]);

  useEffect(() => {
    const handleVpsEvent = (event: Event) => {
      const customEvent = event as CustomEvent<any>;
      const data = customEvent.detail;
      if (!data) return;
      const newStatus = data.status || data.extra?.status;
      if (data.action === "expired" || newStatus === "expired") {
        setIsExpired(true);
      } else if (
        data.action === "approved" ||
        (data.action === "extended" && newStatus !== "expired") ||
        data.action === "unbanned" ||
        newStatus === "approved"
      ) {
        setIsExpired(false);
        fetchAccounts();
      }
    };

    window.addEventListener("vps_realtime_event", handleVpsEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleVpsEvent);
    };
  }, []);

  useEffect(() => {
    const latestLog = logs[logs.length - 1];
    if (!latestLog) return;
    const msg = latestLog.message;
    if (msg.includes("Trình duyệt nick") || msg.includes("Không thể mở trình duyệt cho")) {
      setOpeningBrowserUids((prev) => {
        const next = new Set(prev);
        for (const uid of Array.from(next)) {
          if (msg.includes(uid)) next.delete(uid);
        }
        return next;
      });
    }
    if (msg.includes("Hoàn tất đăng nhập tất cả tài khoản!")) {
      setIsLoggingIn(false);
    }
    if (msg.includes("Đăng nhập thành công") || msg.includes("Đăng nhập thất bại") || msg.includes("Đăng nhập lỗi (checkpoint)") || msg.includes("Hoàn tất đăng nhập") || msg.includes("Trình duyệt nick") || msg.includes("Không xác nhận được profile")) {
      fetchAccounts();
    }
  }, [logs.length]);

  const handleImportBulk = async (newAccounts: Account[], checkAfterImport: boolean, options: ImportOptions = {}) => {
    try {
      const result = await localApi.importAccounts(newAccounts, checkAfterImport, options);
      await fetchAccounts();
      if (result.errors?.length) alert(`Không thể import ${result.errors.length} tài khoản. Hãy kiểm tra dữ liệu và thử lại.`);
      const message = `Thêm mới: ${result.created ?? result.imported}; cập nhật: ${result.updated ?? 0}; bỏ qua: ${result.skipped ?? 0}; lỗi: ${result.errors?.length ?? 0}.`;
      if (result.errors?.length || !result.imported) toast.warning(message, "Kết quả import");
      else toast.success(message, "Kết quả import");
      return !result.errors?.length && (result.imported > 0 || result.skipped > 0);
    } catch (error) {
      if (error instanceof AccountConflictError) throw error;
      alert(`Lỗi khi lưu danh sách tài khoản vào Local DB: ${error instanceof Error ? error.message : String(error)}`);
      return false;
    }
  };
  const handleOpenAddSingle = () => { setEditUid(null); setIsSingleModalOpen(true); };
  const handleOpenEdit = (uid: string) => { setEditUid(uid); setIsSingleModalOpen(true); };
  const handleDeleteSingle = (uid: string) => setDeleteTarget({ kind: "single", uid });
  const handleBulkDelete = () => {
    if (selectedUids.length) setDeleteTarget({ kind: "bulk", uids: [...selectedUids] });
  };
  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.kind === "single") {
        await localApi.deleteAccount(deleteTarget.uid);
        setSelectedUids((current) => current.filter((id) => id !== deleteTarget.uid));
      } else {
        const result = await localApi.bulkDeleteAccounts(deleteTarget.uids);
        const failedUids = (result.errors || []).map((item: { uid: string }) => item.uid);
        setSelectedUids((current) => [...current.filter((id) => !deleteTarget.uids.includes(id)), ...failedUids]);
        if (failedUids.length) {
          toast.error(`Không thể xóa profile của UID: ${failedUids.join(", ")}. Hãy đóng Chrome của các tài khoản này rồi thử lại.`, "Lỗi khi xóa tài khoản");
        }
      }
      await fetchAccounts();
    } catch (error) {
      toast.error(`Lỗi khi xóa tài khoản: ${error instanceof Error ? error.message : String(error)}`, "Lỗi khi xóa tài khoản");
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };
  const handleOpenBrowser = async (uid: string) => {
    if (openingBrowserUids.has(uid)) return;
    setOpeningBrowserUids((prev) => new Set(prev).add(uid));
    try {
      await localApi.openLiveBrowser(uid);
      // Tự động tắt loading sau 10 giây nếu SSE log chưa phản hồi
      setTimeout(() => {
        setOpeningBrowserUids((prev) => {
          if (!prev.has(uid)) return prev;
          const next = new Set(prev);
          next.delete(uid);
          return next;
        });
      }, 10000);
    } catch (error: any) {
      toast.warning(error.message || `Không thể mở trình duyệt cho ${uid}`, "Trình duyệt");
      setOpeningBrowserUids((prev) => {
        const next = new Set(prev);
        next.delete(uid);
        return next;
      });
    }
  };
  const handleLogin = async () => {
    const uids = selectedUids;
    if (!uids.length) return;
    setIsLoggingIn(true);
    try {
      await localApi.loginAccounts(uids, effectiveThreads);
      // Timeout an toàn tối đa 120s
      setTimeout(() => setIsLoggingIn(false), 120000);
    } catch (error: any) {
      alert("Không thể bắt đầu đăng nhập: " + error.message);
      setIsLoggingIn(false);
    }
  };
  const handleSelectAll = (filteredUids?: string[]) => {
    const targetUids = filteredUids || accounts.map((account) => account.uid);
    const allTargetSelected =
      targetUids.length > 0 && targetUids.every((uid) => selectedUids.includes(uid));
    if (allTargetSelected) {
      setSelectedUids((current) => current.filter((id) => !targetUids.includes(id)));
    } else {
      setSelectedUids((current) => Array.from(new Set([...current, ...targetUids])));
    }
  };
  const handleToggleSelectAllAccounts = () => {
    const allUids = accounts.map((account) => account.uid);
    const allSelected = allUids.length > 0 && allUids.every((uid) => selectedUids.includes(uid));
    setSelectedUids(allSelected ? [] : allUids);
  };

  const handleCheckStatus = async () => {
    if (!selectedUids.length || isCheckingStatus) return;
    setIsCheckingStatus(true);
    try {
      await localApi.checkAccountStatuses(selectedUids);
      await fetchAccounts();
    } catch (error) {
      alert(`Không thể kiểm tra trạng thái tài khoản: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const active = accounts.filter((account) => account.status === "live").length;
  const dead = accounts.filter((account) => account.status === "die").length;
  const checked = active + dead;
  const availability = checked ? `${((active / checked) * 100).toFixed(1)}%` : "--";
  const metricCards = [
    {
      label: "TỔNG TÀI KHOẢN",
      value: accounts.length.toLocaleString("en-US"),
      icon: Users,
      color: "#DDE2F3",
      iconBg: "bg-[#ADC6FF]/10",
      iconColor: "text-[#ADC6FF]",
    },
    {
      label: "ĐANG HOẠT ĐỘNG",
      value: checked ? active.toLocaleString("en-US") : "--",
      icon: ShieldCheck,
      color: "#4EDEA3",
      iconBg: "bg-[#4EDEA3]/10",
      iconColor: "text-[#4EDEA3]",
    },
    {
      label: "DIE",
      value: checked ? dead.toLocaleString("en-US") : "--",
      icon: AlertTriangle,
      color: "#FFB4AB",
      iconBg: "bg-[#FFB4AB]/10",
      iconColor: "text-[#FFB4AB]",
    },
    {
      label: "TỶ LỆ KHẢ DỤNG",
      value: availability,
      icon: Gauge,
      color: "#7BD0FF",
      iconBg: "bg-[#7BD0FF]/10",
      iconColor: "text-[#7BD0FF]",
    },
  ];
  const visibleLogs = logs.slice(-100);

  if (isExpired) {
    return (
      <ExpiredFeatureView
        featureName="Quản lý Tài khoản Facebook"
        onRenewed={() => {
          setIsExpired(false);
          fetchAccounts();
        }}
      />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5 font-inter">
      <header className="flex flex-col gap-3.5 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-tight sm:leading-[40px] font-vietnam">
            Facebook Accounts
          </h1>
          <p className="text-xs sm:text-[14px] font-normal text-[#C1C6D6] mt-1 leading-relaxed sm:leading-[22px] font-vietnam">
            Quản lý tài khoản Facebook đã lưu trên máy
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <button onClick={handleOpenAddSingle} className="flex-1 sm:flex-initial flex h-[38px] items-center justify-center gap-[8px] rounded-[12px] border border-[#4B8EFF] bg-transparent px-3.5 sm:px-4 text-xs sm:text-[13px] font-semibold text-white tracking-[0.13px] leading-[18px] transition hover:bg-[#4B8EFF]/10 cursor-pointer font-inter"><PlusCircle className="h-4 w-4" />Thêm một tài khoản</button>
          <button onClick={() => setIsDynamicImportOpen(true)} className="btn-blue-gradient flex-1 sm:flex-initial flex h-[38px] items-center justify-center gap-[8px] rounded-[12px] px-3.5 sm:px-4 text-xs sm:text-[13px] font-semibold text-white tracking-[0.13px] leading-[18px] cursor-pointer font-inter"><Upload className="h-4 w-4" />Thêm nhiều tài khoản</button>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 w-full select-none">
        {metricCards.map(({ label, value, icon: Icon, color, iconBg, iconColor }) => (
          <div
            key={label}
            className="w-full min-h-[96px] sm:h-[104px] p-3.5 sm:p-[16px] rounded-[12px] bg-[#161C27]/80 border border-white/5 shadow-[0px_1px_2px_rgba(0,0,0,0.05)] backdrop-blur-[6px] flex flex-row justify-between items-center"
          >
            <div className="flex flex-col justify-center min-w-0 pr-2">
              <span className="font-inter font-semibold text-[10px] sm:text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] truncate">
                {label}
              </span>
              <span
                className="font-vietnam font-bold text-2xl sm:text-[28px] leading-tight sm:leading-[36px] tracking-[-0.42px] mt-0.5 sm:mt-1 truncate"
                style={{ color }}
              >
                {value}
              </span>
            </div>
            <div className={`w-10 h-10 sm:w-[48px] sm:h-[48px] rounded-[12px] ${iconBg} flex items-center justify-center shrink-0`}>
              <Icon className={`w-5 h-5 sm:w-[22px] sm:h-[22px] ${iconColor}`} />
            </div>
          </div>
        ))}
      </div>

      <AccountTable accounts={accounts} selectedUids={selectedUids} onToggleSelect={(uid) => setSelectedUids((current) => current.includes(uid) ? current.filter((id) => id !== uid) : [...current, uid])} onSelectAll={handleSelectAll} onToggleSelectAllAccounts={handleToggleSelectAllAccounts} onEditAccount={handleOpenEdit} onDeleteAccount={handleDeleteSingle} onOpenBrowser={handleOpenBrowser} onBulkDelete={handleBulkDelete} onRefresh={handleCheckStatus} isCheckingStatus={isCheckingStatus} openingBrowserUids={openingBrowserUids} />

      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 sm:gap-3">
        <label className="flex h-[38px] items-center gap-2 rounded-[12px] bg-[#202838] px-3 text-xs sm:text-[13px] text-[#C9D1DF] font-inter"><span className="text-[#62B9ED]">⚡</span> Luồng đồng thời:<input type="number" min={1} max={maxThreads} value={effectiveThreads} onChange={(event) => setThreads(Math.max(1, Math.min(maxThreads, Number(event.target.value))))} className="h-6 w-12 rounded-lg border border-[#344055] bg-[#0B1220] px-2 text-center text-white outline-none" /></label>
        <button onClick={handleLogin} disabled={isLoggingIn || !selectedUids.length} className="btn-blue-gradient flex h-[38px] items-center justify-center gap-[8px] rounded-[12px] px-4 sm:px-5 text-xs sm:text-[13px] font-semibold text-white tracking-[0.13px] leading-[18px] cursor-pointer disabled:opacity-50 font-inter">{isLoggingIn ? <Loader2 className="h-4 w-4 animate-spin text-white" /> : <LogIn className="h-4 w-4" />}{isLoggingIn ? "Đang đăng nhập..." : "Đăng nhập"}{selectedUids.length > 0 ? ` (${selectedUids.length})` : ""}</button>
      </div>

      <section className={`flex w-full flex-col overflow-hidden rounded-xl border border-[#263247] bg-[#0B1220] shadow-[0_12px_32px_rgba(0,0,0,.35)] transition-[height] duration-200 ${isLogExpanded ? "h-[360px]" : "h-[190px]"}`}>
        <div className="flex min-h-[48px] shrink-0 items-center justify-between gap-3 border-b border-[#263247] px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${connected ? "bg-[#4EDEA3] shadow-[0_0_8px_rgba(78,222,163,.6)]" : "bg-[#F08B83]"}`} />
            <span className="truncate text-[13px] font-semibold text-[#DDE2F3]">Nhật ký hoạt động</span>
            <span className="shrink-0 text-[11px] text-[#8E9BB0]">{logs.length} dòng</span>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" onClick={() => { clearLogs(); setExpandedLog(null); }} className="rounded-lg px-2 py-1.5 text-[11px] font-medium text-[#AAB7CC] transition-colors hover:bg-white/[.06] hover:text-white">Xóa logs</button>
            <button type="button" onClick={() => setIsLogExpanded((value) => !value)} title={isLogExpanded ? "Thu nhỏ nhật ký" : "Mở rộng nhật ký"} aria-label={isLogExpanded ? "Thu nhỏ nhật ký" : "Mở rộng nhật ký"} className="flex h-7 w-7 items-center justify-center rounded-lg text-[#AAB7CC] transition-colors hover:bg-white/[.06] hover:text-white">
              {isLogExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        <div ref={logListRef} onScroll={(event) => {
          const list = event.currentTarget;
          shouldAutoScrollRef.current = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
        }} className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2" aria-label="Danh sách nhật ký hoạt động">
          {visibleLogs.length ? visibleLogs.map((log, index) => {
            const isOpen = expandedLog === log;
            const color = log.type === "success" ? "text-[#4EDEA3]" : log.type === "error" ? "text-[#FF8F8D]" : log.type === "warning" ? "text-[#F6BE6C]" : "text-[#9AC8FF]";
            const symbol = log.type === "success" ? "✓" : log.type === "error" ? "×" : log.type === "warning" ? "!" : "•";
            const summary = log.message.split(/stacktrace:/i)[0].trim() || log.message;
            return (
              <div key={`${log.timestamp}-${index}`} className="rounded-lg border border-transparent bg-[#141D2C] transition-colors hover:border-[#2C3B52]">
                <button type="button" onClick={() => setExpandedLog(isOpen ? null : log)} aria-expanded={isOpen} className="flex min-h-8 w-full items-center gap-2 px-3 py-1.5 text-left">
                  <span className={`w-3 shrink-0 text-center text-[13px] font-bold ${color}`}>{symbol}</span>
                  <time className="w-[72px] shrink-0 text-[11px] tabular-nums text-[#8E9BB0]">{log.timestamp}</time>
                  <span className={`min-w-0 flex-1 truncate text-[12px] leading-5 ${color}`}>{summary}</span>
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[#8E9BB0] transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <div className="select-text whitespace-pre-wrap border-t border-[#263247] px-3 py-2 pl-[108px] text-[12px] leading-5 text-[#C8D2E1] [overflow-wrap:anywhere]">{log.message}</div>}
              </div>
            );
          }) : <p className="px-3 py-3 text-[12px] text-[#9AA8BC]">Đang chờ hoạt động từ Local Engine...</p>}
        </div>
      </section>

      <DynamicImportModal isOpen={isDynamicImportOpen} onClose={() => setIsDynamicImportOpen(false)} onImport={handleImportBulk} existingAccounts={accounts} />
      <SingleAccountModal isOpen={isSingleModalOpen} editUid={editUid} onClose={() => setIsSingleModalOpen(false)} onSuccess={fetchAccounts} existingAccounts={accounts} />
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Xác nhận xóa tài khoản"
        description={deleteTarget?.kind === "single"
          ? `Bạn có chắc chắn muốn xóa tài khoản ${deleteTarget.uid}?`
          : `Bạn có chắc chắn muốn xóa ${deleteTarget?.uids.length ?? 0} tài khoản đã chọn?`}
        confirmText="Xóa"
        cancelText="Hủy bỏ"
        variant="danger"
        icon={<Trash2 className="h-5 w-5" />}
        loading={isDeleting}
      />
    </div>
  );
}
