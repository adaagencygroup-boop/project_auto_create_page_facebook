"use client";

import Link from "next/link";
import { AlertTriangle, Eye, Loader2, RotateCw, ShieldCheck, Sparkles, Square, X } from "lucide-react";
import { formatNotificationRelativeTime, formatVietnamTime } from "@/lib/date-utils";

interface CreatorOverviewProps {
  proxyStats: { live: number; total: number; percent: number };
  onRefreshProxy: () => void;
  refreshingProxy: boolean;
  daysRemaining: number | null;
  expiredAtStr: string;
  running: boolean;
  onStopRequest: () => void;
  onOpenMonitor: () => void;
  recentCompletedRun: { pagesCount: number; timestamp: number } | null;
  onDismissCompletedRun: () => void;
}

export function CreatorOverview({
  proxyStats,
  onRefreshProxy,
  refreshingProxy,
  daysRemaining,
  expiredAtStr,
  running,
  onStopRequest,
  onOpenMonitor,
  recentCompletedRun,
  onDismissCompletedRun,
}: CreatorOverviewProps) {
  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#DDE2F3] tracking-[-0.9px] leading-[40px] font-vietnam">
            Tạo Fanpage
          </h1>
          <p className="text-[14px] font-normal text-[#C1C6D6] mt-1 leading-[22px] font-vietnam">
            Nhập thông tin và cấu hình để bắt đầu tạo Fanpage tự động hàng loạt
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="h-[42px] bg-[#111927] border border-[#1f2d42] rounded-[12px] px-3.5 flex items-center gap-2.5 shadow-inner">
            <ShieldCheck className="w-5 h-5 text-[#4EDEA3] shrink-0" />
            <div className="flex flex-col justify-center">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider leading-none font-inter">Proxy Status</span>
              <span className="text-xs font-bold text-[#4EDEA3] font-mono mt-1 leading-none">
                {proxyStats.live}/{proxyStats.total} Live ({proxyStats.percent}%)
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshProxy}
            className="w-[42px] h-[42px] bg-[#111927] hover:bg-[#1c293d] border border-[#1f2d42] text-gray-400 hover:text-white rounded-[12px] transition shadow flex items-center justify-center cursor-pointer active:scale-95"
            title="Làm mới trạng thái tài khoản & Proxy"
          >
            <RotateCw className={`w-[16px] h-[16px] ${refreshingProxy ? "animate-spin text-[#7BD0FF]" : ""}`} />
          </button>
        </div>
      </div>

      {daysRemaining !== null && daysRemaining <= 3 && daysRemaining > 0 && (
        <div className="w-full bg-[#20180B] border border-[#F59E0B]/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-[#F59E0B]/10 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/40 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-[#FBBF24]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-[#FDE68A]">Bản quyền tài khoản sắp hết hạn ({daysRemaining} ngày còn lại)</p>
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
            <Link href="/profile" className="px-3.5 py-1.5 rounded-xl bg-[#F59E0B] hover:bg-[#D97706] text-[#111827] text-xs font-bold transition flex items-center gap-1.5 shadow cursor-pointer">
              Xem thông tin gia hạn
            </Link>
          </div>
        </div>
      )}

      {running ? (
        <div className="w-full bg-[#0c1829] border border-sky-500/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg shadow-sky-500/10 animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center shrink-0"><Loader2 className="w-4 h-4 text-sky-400 animate-spin" /></div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-white">Tiến trình tạo Fanpage đang chạy trong nền</p>
                <span className="flex items-center gap-1 text-[10px] font-semibold text-sky-400 bg-sky-400/10 border border-sky-400/20 px-2 py-0.5 rounded-full animate-pulse"><span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />Đang chạy ngầm</span>
              </div>
              <p className="text-[11px] text-gray-400 mt-0.5">Các luồng tự động đang xử lý tạo Fanpage trong nền. Bạn có thể mở lại giao diện giám sát bất cứ lúc nào để theo dõi trực tiếp hoặc xuất CSV.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button type="button" onClick={onStopRequest} className="px-3.5 py-2 rounded-[12px] bg-red-600/20 hover:bg-red-600/30 text-rose-300 border border-rose-500/30 text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter transition flex items-center gap-[8px] cursor-pointer shadow-sm" title="Dừng khẩn cấp toàn bộ tiến trình"><Square className="w-3.5 h-3.5 fill-rose-300" /><span>Dừng tiến trình</span></button>
            <button type="button" onClick={onOpenMonitor} className="px-4 py-2 rounded-[12px] bg-sky-500 text-white text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter hover:bg-sky-400 transition flex items-center gap-[8px] shadow-lg shadow-sky-500/25 cursor-pointer"><Eye className="w-4 h-4" /><span>Mở lại màn hình giám sát</span></button>
          </div>
        </div>
      ) : recentCompletedRun ? (
        <div className="w-full bg-[#101b2b] border border-[#1e3a66] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center shrink-0"><Sparkles className="w-4 h-4 text-sky-400" /></div>
            <div>
              <p className="text-xs font-semibold text-white">
                Đợt tạo gần nhất ({recentCompletedRun.pagesCount} Page) đã hoàn tất • <span className="text-sky-300 font-semibold" title={`Hoàn tất lúc ${formatVietnamTime(new Date(recentCompletedRun.timestamp).toISOString(), true)}`}>{formatNotificationRelativeTime(new Date(recentCompletedRun.timestamp).toISOString())}</span>
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">Bạn có thể mở lại bảng kết quả chi tiết để kiểm tra hoặc xuất file CSV.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button type="button" onClick={onOpenMonitor} className="px-4 py-2 rounded-[12px] bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-[13px] font-semibold tracking-[0.13px] leading-[18px] font-inter transition flex items-center gap-[8px] cursor-pointer shadow-sm"><Eye className="w-4 h-4" /><span>Xem lại kết quả & Xuất CSV</span></button>
            <button type="button" onClick={onDismissCompletedRun} className="p-1.5 text-gray-400 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer" title="Đóng thông báo"><X className="w-4 h-4" /></button>
          </div>
        </div>
      ) : null}
    </>
  );
}
