"use client";



import { localApi } from "@/lib/api_client";
import { Shield, ShieldCheck, Search, Sparkles, CheckCircle2, AlertCircle, AlertTriangle, Key, Layers, Loader2, Check, ChevronDown } from "lucide-react";

import CustomSelect from "@/components/common/CustomSelect";
import { useCreatorPage } from "../_hooks/useCreatorPage";

type CreatorState = ReturnType<typeof useCreatorPage>;

export function CreatorJobConfiguration({ creator }: { creator: CreatorState }) {
  return (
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
            <div className="space-y-1.5" ref={creator.adminDropdownRef}>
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
                      creator.setShowAdminDropdown((prev) => !prev);
                      creator.setAdminSearchTerm("");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] text-[#7BD0FF] hover:text-white border border-[#1E3A66] text-[11px] font-medium transition cursor-pointer"
                    title="Chọn nhanh từ danh sách tài khoản đã lưu trên máy"
                  >
                    <Layers className="w-3 h-3 text-[#7BD0FF]" />
                    <span>Chọn từ tài khoản máy</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${creator.showAdminDropdown ? "rotate-180" : ""}`} />
                  </button>

                  {/* Dropdown Popover */}
                  {creator.showAdminDropdown && (
                    <div className="absolute right-0 top-full mt-1.5 w-72 max-h-80 bg-[#0d1522] border border-[#223652] rounded-xl shadow-2xl p-2 z-50 flex flex-col gap-1.5 backdrop-blur-md animate-in fade-in zoom-in-95 duration-150">
                      {/* Search in dropdown */}
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          value={creator.adminSearchTerm}
                          onChange={(e) => creator.setAdminSearchTerm(e.target.value)}
                          placeholder="Tìm theo UID hoặc Tên..."
                          className="w-full bg-[#070b12] border border-[#1c2a3e] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-sky-500"
                          autoFocus
                        />
                      </div>

                      {/* Accounts List */}
                      <div className="overflow-y-auto max-h-56 space-y-1 pr-0.5 custom-scrollbar">
                        {creator.filteredAdminAccounts.length === 0 ? (
                          <div className="py-4 text-center text-xs text-gray-500">
                            Không tìm thấy tài khoản nào
                          </div>
                        ) : (
                          creator.filteredAdminAccounts.map((acc) => {
                            const isSelected = creator.targetAdminUid.trim() === acc.uid;
                            const isCreatorSelected = creator.selectedUids.includes(acc.uid);
                            return (
                              <button
                                key={acc.uid}
                                type="button"
                                onClick={() => {
                                  creator.setTargetAdminUid(acc.uid);
                                  creator.setShowAdminDropdown(false);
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
                  inputMode="numeric"
                  value={creator.targetAdminUid}
                  onChange={(e) => {
                    const numericVal = e.target.value.replace(/\D/g, "");
                    creator.setTargetAdminUid(numericVal);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === " ") {
                      e.preventDefault();
                    }
                  }}
                  placeholder="200018944129"
                  className="w-full bg-[#0b111a] border border-[#223147] rounded-xl pl-9 pr-3.5 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 transition shadow-inner"
                />
              </div>

              {/* Notice when UID matches selected creator account */}
              {creator.isMatchingSelectedCreator ? (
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
                          <strong className="text-sky-200">Tự động:</strong> Hệ thống tự động gán số luồng bằng đúng số nick đã chọn (<span className="text-sky-300 font-semibold">{creator.selectedUids.length} nick = {creator.maxAllowedThreads} luồng</span>, trần tối đa 10). Mỗi nick mở 1 trình duyệt Chrome độc lập song song.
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
                    Tối đa: <span className="text-sky-400 font-bold font-mono">{creator.maxAllowedThreads} luồng (Trần 10)</span>
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex-1 min-w-0">
                    <CustomSelect
                      value={creator.threadMode === "auto" ? "auto" : creator.isCustomThreads ? "custom" : String(creator.effectiveThreads)}
                      onChange={(val) => {
                        if (val === "auto") {
                          creator.setThreadMode("auto");
                          creator.setIsCustomThreads(false);
                          creator.handleUpdateThreads(creator.maxAllowedThreads);
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "auto");
                          } catch (e) {}
                        } else if (val === "custom") {
                          creator.setThreadMode("custom");
                          creator.setIsCustomThreads(true);
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "custom");
                          } catch (e) {}
                        } else {
                          creator.setThreadMode("preset");
                          creator.setIsCustomThreads(false);
                          creator.handleUpdateThreads(Number(val));
                          try {
                            localStorage.setItem("pageforge_creator_thread_mode", "preset");
                          } catch (e) {}
                        }
                      }}
                      options={creator.threadOptions}
                      buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-bold text-sky-300"
                      dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                      size="sm"
                    />
                  </div>

                  {creator.isCustomThreads && (
                    <div className="w-20 shrink-0 animate-in fade-in duration-150">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={creator.maxThreads || ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "");
                          if (raw === "") {
                            creator.handleUpdateThreads("");
                            return;
                          }
                          const num = parseInt(raw, 10);
                          if (num > 0) {
                            const safe = Math.min(num, creator.maxAllowedThreads);
                            creator.handleUpdateThreads(safe);
                          }
                        }}
                        onBlur={() => {
                          const num = Number(creator.maxThreads);
                          if (!creator.maxThreads || isNaN(num) || num < 1) {
                            creator.handleUpdateThreads(1);
                          } else if (num > creator.maxAllowedThreads) {
                            creator.handleUpdateThreads(creator.maxAllowedThreads);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === " " || e.key === "-" || e.key === "+" || e.key === "." || e.key === "e" || e.key === "E") {
                            e.preventDefault();
                          }
                        }}
                        placeholder={`1-${creator.maxAllowedThreads}`}
                        title={`Nhập số nguyên dương từ 1 đến ${creator.maxAllowedThreads} luồng`}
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
                          {creator.parsedItems.length > 0 && creator.selectedUids.length > 0 ? (
                            <span className="text-sky-300 font-semibold">
                              {creator.parsedItems.length} page / {creator.selectedUids.length} nick = {creator.autoCalculatedRounds} vòng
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
                      value={creator.repeatMode === "auto" ? "auto" : creator.isCustomRepeat ? "custom" : String(creator.repeatCount)}
                      onChange={(val) => {
                        if (val === "auto") {
                          creator.setRepeatMode("auto");
                          creator.setIsCustomRepeat(false);
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "auto");
                          } catch (e) {}
                        } else if (val === "custom") {
                          creator.setRepeatMode("custom");
                          creator.setIsCustomRepeat(true);
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "custom");
                          } catch (e) {}
                        } else {
                          creator.setRepeatMode("preset");
                          creator.setIsCustomRepeat(false);
                          creator.handleUpdateRepeatCount(Number(val));
                          try {
                            localStorage.setItem("pageforge_creator_repeat_mode", "preset");
                          } catch (e) {}
                        }
                      }}
                      options={creator.repeatOptions}
                      buttonClassName="!h-[38px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner font-bold text-sky-300"
                      dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                      size="sm"
                    />
                  </div>

                  {creator.isCustomRepeat && (
                    <div className="w-16 shrink-0 animate-in fade-in duration-150">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={creator.repeatCount || ""}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, "");
                          if (raw === "") {
                            creator.handleUpdateRepeatCount("");
                            return;
                          }
                          const num = parseInt(raw, 10);
                          if (num > 0) {
                            const safe = Math.min(num, 100);
                            creator.handleUpdateRepeatCount(safe);
                          }
                        }}
                        onBlur={() => {
                          const num = Number(creator.repeatCount);
                          if (!creator.repeatCount || isNaN(num) || num < 1) {
                            creator.handleUpdateRepeatCount(1);
                          } else if (num > 100) {
                            creator.handleUpdateRepeatCount(100);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === " " || e.key === "-" || e.key === "+" || e.key === "." || e.key === "e" || e.key === "E") {
                            e.preventDefault();
                          }
                        }}
                        placeholder="1-100"
                        title="Nhập số nguyên dương từ 1 đến 100 vòng lặp"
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
                    creator.isDelayMinInvalid || creator.isDelayOrderInvalid
                      ? "bg-rose-950/20 border border-rose-500/80 focus-within:border-rose-400 focus-within:ring-1 focus-within:ring-rose-500/30"
                      : "bg-[#0b111a] border border-[#223147] focus-within:border-blue-500"
                  }`}
                >
                  <span className="text-xs text-gray-400 font-medium shrink-0 mr-2">Min:</span>
                  <input
                    type="number"
                    min={1}
                    max={600}
                    value={creator.delayMin}
                    onChange={(e) => creator.handleDelayMinChange(e.target.value)}
                    onBlur={creator.handleDelayMinBlur}
                    placeholder="120"
                    className={`w-full bg-transparent text-center font-mono text-xs font-bold focus:outline-none ${
                      creator.isDelayMinInvalid || creator.isDelayOrderInvalid ? "text-rose-300" : "text-white"
                    }`}
                  />
                  <span className="text-xs text-gray-400 font-medium ml-2 shrink-0">giây</span>
                </div>

                <div
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2 transition shadow-inner ${
                    creator.isDelayMaxInvalid || creator.isDelayOrderInvalid
                      ? "bg-rose-950/20 border border-rose-500/80 focus-within:border-rose-400 focus-within:ring-1 focus-within:ring-rose-500/30"
                      : "bg-[#0b111a] border border-[#223147] focus-within:border-blue-500"
                  }`}
                >
                  <span className="text-xs text-gray-400 font-medium shrink-0 mr-2">Max:</span>
                  <input
                    type="number"
                    min={1}
                    max={1200}
                    value={creator.delayMax}
                    onChange={(e) => creator.handleDelayMaxChange(e.target.value)}
                    onBlur={creator.handleDelayMaxBlur}
                    placeholder="240"
                    className={`w-full bg-transparent text-center font-mono text-xs font-bold focus:outline-none ${
                      creator.isDelayMaxInvalid || creator.isDelayOrderInvalid ? "text-rose-300" : "text-white"
                    }`}
                  />
                  <span className="text-xs text-gray-400 font-medium ml-2 shrink-0">giây</span>
                </div>
              </div>

              {creator.delayOverallError && (
                <div className="flex items-center gap-1.5 text-[11px] text-rose-400 font-medium px-1 pt-0.5 animate-fadeIn">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
                  <span>{creator.delayOverallError}</span>
                </div>
              )}

              {!creator.delayOverallError && creator.delayWarning && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-medium px-1 pt-0.5 animate-fadeIn">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  <span>{creator.delayWarning}</span>
                </div>
              )}
            </div>

            {/* Row 4: Grid 2 cols - Mã Quốc Gia & Cấu hình Gemini AI */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-200 block h-4 leading-4">Mã Quốc Gia</label>
                <CustomSelect
                  value={creator.countryCode}
                  onChange={(val) => {
                    creator.setCountryCode(val);
                    localApi.saveSetting("country_code", val).catch(() => {});
                  }}
                  options={creator.countryOptions}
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
                  value={creator.geminiModel}
                  onChange={(val) => {
                    creator.setGeminiModel(val);
                    try {
                      localStorage.setItem("pageforge_creator_gemini_model", val);
                    } catch (e) {}
                    localApi.saveSetting("gemini_model", val).catch(() => {});
                  }}
                  options={creator.geminiModelOptions}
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
                    value={creator.geminiApiKey}
                    onChange={(e) => {
                      creator.setGeminiApiKey(e.target.value);
                      creator.setKeyStatus("idle");
                    }}
                    placeholder="AIzaSy... (Nhập API Key cá nhân)"
                    className="w-full bg-[#070b12] border border-[#1e2d42] rounded-xl pl-9 pr-8 py-2 text-xs font-mono text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 shadow-inner"
                  />
                  {creator.keyStatus === "valid" && (
                    <Check className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-emerald-400" />
                  )}
                  {creator.keyStatus === "invalid" && (
                    <AlertCircle className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-red-400" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={creator.handleTestGeminiKey}
                  disabled={creator.checkingKey}
                  className="h-[36px] px-3.5 rounded-xl bg-[#14233D]/80 hover:bg-[#1E3A66] border border-[#1E3A66] text-[#7BD0FF] hover:text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50 whitespace-nowrap shadow-sm"
                >
                  {creator.checkingKey ? (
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
  );
}
