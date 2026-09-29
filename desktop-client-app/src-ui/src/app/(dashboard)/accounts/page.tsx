"use client";

import React, { useEffect, useState } from "react";
import { Account, localApi } from "@/lib/api_client";
import { useLocalSSE } from "@/hooks/useLocalSSE";
import AccountTable from "@/components/AccountTable";
import DynamicImportModal from "@/components/DynamicImportModal";
import SingleAccountModal from "@/components/SingleAccountModal";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useToast } from "@/components/common/Alert";
import { AlertTriangle, Gauge, LogIn, PlusCircle, ShieldCheck, Trash2, Upload, Users } from "lucide-react";

type DeleteTarget = { kind: "single"; uid: string } | { kind: "bulk"; uids: string[] };

export default function AccountsPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isDynamicImportOpen, setIsDynamicImportOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [editUid, setEditUid] = useState<string | null>(null);
  const [threads, setThreads] = useState(5);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isLogExpanded, setIsLogExpanded] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { logs, connected, clearLogs } = useLocalSSE();

  const fetchAccounts = async () => {
    try { setAccounts(await localApi.getAccounts()); } catch (error) { console.error(error); }
  };

  useEffect(() => { fetchAccounts(); }, []);

  useEffect(() => {
    const latestLog = logs[logs.length - 1];
    if (!latestLog) return;
    if (latestLog.message.includes("Đăng nhập thành công") || latestLog.message.includes("Đăng nhập thất bại") || latestLog.message.includes("Đăng nhập lỗi (checkpoint)") || latestLog.message.includes("Hoàn tất đăng nhập") || latestLog.message.includes("Trình duyệt nick") || latestLog.message.includes("Không xác nhận được profile") || latestLog.message.toLocaleLowerCase("vi-VN").includes("kiểm tra live/die sau import")) {
      fetchAccounts();
    }
  }, [logs.length]);

  const handleImportBulk = async (newAccounts: Account[], checkAfterImport: boolean) => {
    try {
      const result = await localApi.importAccounts(newAccounts, checkAfterImport);
      await fetchAccounts();
      if (result.errors?.length) alert(`Không thể import ${result.errors.length} tài khoản. Hãy kiểm tra dữ liệu và thử lại.`);
      return result.imported > 0;
    } catch (error) {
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
    try { await localApi.openLiveBrowser(uid); }
    catch (error: any) { alert(`Không thể mở trình duyệt cho ${uid}: ${error.message}`); }
  };
  const handleLogin = async () => {
    const uids = selectedUids.length ? selectedUids : accounts.map((account) => account.uid);
    if (!uids.length) return;
    setIsLoggingIn(true);
    try { await localApi.loginAccounts(uids, threads); }
    catch (error: any) { alert("Không thể bắt đầu đăng nhập: " + error.message); }
    finally { setIsLoggingIn(false); }
  };
  const handleSelectAll = () => setSelectedUids(selectedUids.length === accounts.length ? [] : accounts.map((account) => account.uid));

  const handleCheckStatus = async () => {
    setIsCheckingStatus(true);
    try {
      await localApi.checkAccountStatuses();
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
    { label: "Tổng tài khoản", value: accounts.length, icon: Users, color: "#B9C8E4", iconBg: "#283449" },
    { label: "Đang hoạt động", value: checked ? active : "--", icon: ShieldCheck, color: "#4EDEA3", iconBg: "#073F38" },
    { label: "Die", value: checked ? dead : "--", icon: AlertTriangle, color: "#FFB4AB", iconBg: "#471D28" },
    { label: "Tỷ lệ khả dụng", value: availability, icon: Gauge, color: "#66CFFF", iconBg: "#143A54" },
  ];

  return (
    <div className="space-y-5 font-inter">
      <header className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div><h1 className="text-[26px] font-bold leading-8 tracking-[-.45px] text-[#DDE2F3]">Facebook Accounts</h1><p className="text-[12px] text-[#B8C1D0]">Quản lý tài khoản Facebook đã lưu trên máy</p></div>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={handleOpenAddSingle} className="flex h-9 items-center gap-2 rounded-xl border border-[#4B8EFF] bg-transparent px-4 text-[12px] font-semibold text-white transition hover:bg-[#4B8EFF]/10"><PlusCircle className="h-4 w-4" />Thêm một tài khoản</button>
          <button onClick={() => setIsDynamicImportOpen(true)} className="btn-blue-gradient flex h-9 items-center gap-2 rounded-xl px-4 text-[12px] font-semibold text-white"><Upload className="h-4 w-4" />Thêm nhiều tài khoản</button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {metricCards.map(({ label, value, icon: Icon, color, iconBg }) => <div key={label} className="flex h-[80px] items-center justify-between rounded-xl bg-[#161D2A] px-4 shadow-[0_4px_8px_rgba(0,0,0,.15)]"><div><p className="text-[10px] font-semibold uppercase tracking-[.09em] text-[#AAB3C3]">{label}</p><p className="mt-1 text-[22px] font-bold leading-7" style={{ color }}>{value}</p></div><span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: iconBg, color }}><Icon className="h-[18px] w-[18px]" /></span></div>)}
      </div>

      <AccountTable accounts={accounts} selectedUids={selectedUids} onToggleSelect={(uid) => setSelectedUids((current) => current.includes(uid) ? current.filter((id) => id !== uid) : [...current, uid])} onSelectAll={handleSelectAll} onEditAccount={handleOpenEdit} onDeleteAccount={handleDeleteSingle} onOpenBrowser={handleOpenBrowser} onBulkDelete={handleBulkDelete} onRefresh={handleCheckStatus} isCheckingStatus={isCheckingStatus} />

      <div className="flex justify-end gap-3">
        <label className="flex h-9 items-center gap-2 rounded-xl bg-[#202838] px-3 text-[12px] text-[#C9D1DF]"><span className="text-[#62B9ED]">⚡</span> Luồng đồng thời:<input type="number" min={1} max={10} value={threads} onChange={(event) => setThreads(Math.max(1, Math.min(10, Number(event.target.value))))} className="h-6 w-12 rounded-lg border border-[#344055] bg-[#0B1220] px-2 text-center text-white outline-none" /></label>
        <button onClick={handleLogin} disabled={isLoggingIn || !accounts.length} className="btn-blue-gradient flex h-9 items-center gap-2 rounded-xl px-5 text-[12px] font-semibold text-white disabled:opacity-50"><LogIn className="h-4 w-4" />{isLoggingIn ? "Đang chạy..." : "Đăng nhập"}</button>
      </div>

      <section className={`flex w-full flex-col items-start gap-2 overflow-hidden rounded-xl bg-[#080E19] p-4 shadow-[0_12px_32px_rgba(0,0,0,.6)] transition-[height] duration-200 ${isLogExpanded ? "h-[260px]" : "h-[158px]"}`}>
        <div className="flex h-9 w-full shrink-0 items-center justify-between border-0 bg-[#080E19] pb-2">
          <div className="flex h-[18px] items-center gap-2">
            <span className={`h-[10px] w-[10px] rounded-full ${connected ? "bg-[#4EDEA3] shadow-[0_0_8px_rgba(78,222,163,.8)]" : "bg-[#F08B83] shadow-[0_0_8px_rgba(240,139,131,.55)]"}`} />
            <span className="text-[13px] font-semibold leading-[18px] tracking-[.13px] text-[#DDE2F3]">Nhật ký hoạt động (Live Logs)</span>
            <span className="text-[12px] font-medium leading-4 tracking-[.24px] text-[#C1C6D6]">session#4910</span>
          </div>
          <div className="flex h-7 items-center gap-1">
            <button onClick={clearLogs} className="flex h-6 items-center gap-1 rounded px-2 text-[12px] font-medium leading-4 tracking-[.24px] text-[#C1C6D6] transition-colors hover:bg-white/[.05] hover:text-white">
              <svg width="11" height="7" viewBox="0 0 11 7" fill="none" aria-hidden="true"><path d="M1 1.25H10M2.5 3.5H10M4 5.75H10" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" /></svg>
              Xóa logs
            </button>
            <button onClick={() => setIsLogExpanded((value) => !value)} title={isLogExpanded ? "Thu nhỏ nhật ký" : "Mở rộng nhật ký"} className="flex h-7 w-5 items-start justify-center rounded px-1 pb-[10px] pt-[6px] text-[#C1C6D6] transition-colors hover:bg-white/[.05] hover:text-white">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M0 12V6.66667H1.33333V9.73333L9.73333 1.33333H6.66667V0H12V5.33333H10.6667V2.26667L2.26667 10.6667H5.33333V12H0Z" fill="currentColor" /></svg>
            </button>
          </div>
        </div>
        <div className={`flex w-full flex-col items-start gap-[6px] overflow-y-auto ${isLogExpanded ? "h-[184px]" : "h-[82px]"}`}>
          {logs.length ? logs.slice(isLogExpanded ? -10 : -4).map((log, index) => {
            const isSuccess = log.type === "success";
            const isError = log.type === "error";
            const isWarning = log.type === "warning";
            return <p key={`${log.timestamp}-${index}`} className={`flex min-h-4 w-full items-start gap-2 text-[12px] font-medium leading-4 tracking-[.24px] ${isSuccess ? "text-[#4EDEA3]" : isError ? "text-[#FF8F8D]" : isWarning ? "text-[#F6BE6C]" : "text-[#C1C6D6] opacity-60"}`}><span className={`w-3 shrink-0 font-bold ${isSuccess ? "text-[#4EDEA3]" : isError ? "text-[#FF8F8D]" : isWarning ? "text-[#F6BE6C]" : "text-[#ADC6FF]"}`}>{isSuccess ? "✓" : isError ? "×" : isWarning ? "!" : "•"}</span><span>{log.message}</span></p>;
          }) : <p className="flex min-h-4 items-start gap-2 text-[12px] font-medium leading-4 tracking-[.24px] text-[#C1C6D6] opacity-60"><span className="w-3 text-[#ADC6FF]">•</span>Đang chờ hoạt động từ Local Engine...</p>}
        </div>
      </section>

      <DynamicImportModal isOpen={isDynamicImportOpen} onClose={() => setIsDynamicImportOpen(false)} onImport={handleImportBulk} existingAccounts={accounts} />
      <SingleAccountModal isOpen={isSingleModalOpen} editUid={editUid} onClose={() => setIsSingleModalOpen(false)} onSuccess={fetchAccounts} />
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
