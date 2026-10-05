"use client";




import { Search, Sparkles, CheckCircle2, AlertCircle, Info } from "lucide-react";
import CustomSelect from "@/components/common/CustomSelect";
import { useCreatorPage } from "../_hooks/useCreatorPage";
import { validatePageItem } from "../_lib/creatorUtils";

type CreatorState = ReturnType<typeof useCreatorPage>;

export function CreatorPreviewTable({ creator }: { creator: CreatorState }) {
  return (
    <>
      {/* ── Section 3: Bảng Xem Chi Tiết Danh Sách Fanpage Cần Tạo ── */}
      {creator.showPreviewTable && (
        <div
          ref={creator.tablePreviewRef}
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
                {creator.previewPages.length} Fanpage lên lịch
              </span>
              {creator.parsedItems.length > creator.previewPages.length && (
                <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#1B2536] border border-[#2B3B52] text-[#C1C6D6]">
                  {creator.parsedItems.length - creator.previewPages.length} chờ đợt sau
                </span>
              )}
              <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#4EDEA3]/15 border border-[#4EDEA3]/30 text-[#4EDEA3]">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#4EDEA3]" />
                {creator.previewPages.filter((i) => (creator.getPageValidation ? creator.getPageValidation(i).isValid : validatePageItem(i).isValid)).length} Hợp lệ
              </span>
              {creator.previewPages.filter((i) => !(creator.getPageValidation ? creator.getPageValidation(i).isValid : validatePageItem(i).isValid)).length > 0 && (
                <span className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-[#FFB4AB]/15 border border-[#FFB4AB]/30 text-[#FFB4AB]">
                  <AlertCircle className="w-3.5 h-3.5 text-[#FFB4AB]" />
                  {creator.previewPages.filter((i) => !(creator.getPageValidation ? creator.getPageValidation(i).isValid : validatePageItem(i).isValid)).length} Không hợp lệ
                </span>
              )}
              {creator.duplicateInfo && creator.duplicateInfo.duplicateCount > 0 && (
                <button
                  type="button"
                  onClick={creator.handleDeduplicatePages}
                  className="inline-flex items-center gap-[6px] px-[10px] py-[4px] rounded-full text-[12px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25 transition cursor-pointer"
                  title="Tự động loại bỏ các dòng bị trùng tên Page khỏi danh sách"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                  Lọc bỏ {creator.duplicateInfo.duplicateCount} page trùng
                </button>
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
                onClick={() => creator.setPageStatusFilter("all")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                  creator.pageStatusFilter === "all"
                    ? "bg-[#1E3A66] text-[#7BD0FF] border border-[#2B548F]"
                    : "bg-[#141b26] text-gray-400 hover:text-white border border-white/5"
                }`}
              >
                Tất cả ({creator.previewPages.length})
              </button>
              <button
                type="button"
                onClick={() => creator.setPageStatusFilter("valid")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  creator.pageStatusFilter === "valid"
                    ? "bg-emerald-950/60 text-emerald-300 border border-emerald-700/60"
                    : "bg-[#141b26] text-gray-400 hover:text-emerald-400 border border-white/5"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                Hợp lệ ({creator.previewPages.filter((i) => (creator.getPageValidation ? creator.getPageValidation(i).isValid : validatePageItem(i).isValid)).length})
              </button>
              <button
                type="button"
                onClick={() => creator.setPageStatusFilter("error")}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                  creator.pageStatusFilter === "error"
                    ? "bg-rose-950/60 text-rose-300 border border-rose-700/60"
                    : "bg-[#141b26] text-gray-400 hover:text-rose-400 border border-white/5"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                Không hợp lệ ({creator.previewPages.filter((i) => !(creator.getPageValidation ? creator.getPageValidation(i).isValid : validatePageItem(i).isValid)).length})
              </button>
            </div>

            {/* Right side: Round Filter Dropdown & Search Input */}
            <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
              {creator.availableRounds.length > 0 && (
                <div className="w-[185px] shrink-0">
                  <CustomSelect
                    value={creator.pageRoundFilter}
                    onChange={(val) => creator.setPageRoundFilter(val)}
                    options={creator.roundFilterOptions}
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
                  value={creator.pageSearchTerm}
                  onChange={(e) => creator.setPageSearchTerm(e.target.value)}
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
                  {creator.parsedItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#8B90A0] text-[13px] font-inter">
                        Chưa có dữ liệu Fanpage. Hãy nhập danh sách ở khung bên trên hoặc tải tệp .CSV / .TXT để xem chi tiết tại đây.
                      </td>
                    </tr>
                  ) : creator.selectedUids.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#F59E0B] text-[13px] font-inter">
                        Vui lòng chọn ít nhất 1 tài khoản Facebook ở danh sách bên trên để phân bổ lịch tạo theo từng vòng.
                      </td>
                    </tr>
                  ) : creator.paginatedPreviewPages.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-16 text-center text-[#8B90A0] text-[13px] font-inter">
                        Không tìm thấy Fanpage nào phù hợp với bộ lọc tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    creator.paginatedPreviewPages.map((item, idx) => {
                      const globalIdx = (creator.pageCurrentPage - 1) * creator.pageSize + idx;
                      const assignedUid = item.uid;

                      const validation = creator.getPageValidation
                        ? creator.getPageValidation(item)
                        : validatePageItem(item);
                      const {
                        isValid,
                        errors,
                        isPhoneMissing,
                        isPhoneInvalid,
                        isEmailMissing,
                        isEmailInvalid,
                        isAddressMissing,
                        isAddressInvalid,
                        isDuplicateInList,
                        isDuplicateForUid,
                      } = validation;
                      const isDuplicate = isDuplicateInList || isDuplicateForUid;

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
                            {item.page_name ? (
                              <div className="flex items-center gap-1.5 max-w-[220px]">
                                <span
                                  className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate"
                                  title={item.page_name}
                                >
                                  {item.page_name}
                                </span>
                                {isDuplicate && (
                                  <span
                                    className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FFB4AB]/20 text-[#FFB4AB] border border-[#FFB4AB]/30 shrink-0"
                                    title={isDuplicateForUid ? "Tài khoản này đã được gán tạo page này ở vòng khác" : "Trùng tên Fanpage trong danh sách"}
                                  >
                                    Trùng lặp
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[#FFB4AB] italic font-semibold">(Thiếu tên Fanpage)</span>
                            )}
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
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30 cursor-help"
                                title="Số điện thoại không hợp lệ (cần 10 số đầu 03/05/07/08/09 hoặc 8-15 số quốc tế)"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB] shrink-0" />
                                <span className="truncate max-w-[130px] block">{item.phone || "SĐT không hợp lệ"}</span>
                              </span>
                            ) : (
                              <span className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] font-mono">
                                {item.phone}
                              </span>
                            )}
                          </td>

                          {/* EMAIL */}
                          <td className="px-[16px] py-[12px]">
                            {isEmailMissing ? (
                              <span
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30"
                                title="Email là trường bắt buộc"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB]" />
                                Thiếu Email
                              </span>
                            ) : isEmailInvalid ? (
                              <span
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30"
                                title="Email không đúng định dạng (thiếu @ hoặc domain)"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB] shrink-0" />
                                <span className="underline decoration-dotted truncate max-w-[130px] block">{item.email}</span>
                              </span>
                            ) : (
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] font-mono truncate max-w-[180px] block"
                                title={item.email}
                              >
                                {item.email}
                              </span>
                            )}
                          </td>

                          {/* ĐỊA CHỈ */}
                          <td className="px-[16px] py-[12px]">
                            {isAddressMissing ? (
                              <span
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30"
                                title="Địa chỉ là trường bắt buộc"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB]" />
                                Thiếu Địa chỉ
                              </span>
                            ) : isAddressInvalid ? (
                              <span
                                className="inline-flex items-center gap-[6px] px-[8px] py-[3px] rounded-[6px] text-[11px] font-medium bg-[#FFB4AB]/15 text-[#FFB4AB] border border-[#FFB4AB]/30 cursor-help"
                                title="Địa chỉ không hợp lệ (cần tối thiểu 5 ký tự và có tên địa danh cụ thể)"
                              >
                                <AlertCircle className="w-3 h-3 text-[#FFB4AB] shrink-0" />
                                <span className="truncate max-w-[150px] block">{item.address}</span>
                              </span>
                            ) : (
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] truncate max-w-[180px] block"
                                title={item.address}
                              >
                                {item.address}
                              </span>
                            )}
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
                                Không hợp lệ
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
                  Hiển thị <span className="font-semibold text-white">{creator.filteredPreviewPages.length === 0 ? 0 : (creator.pageCurrentPage - 1) * creator.pageSize + 1}</span> - <span className="font-semibold text-white">{Math.min(creator.pageCurrentPage * creator.pageSize, creator.filteredPreviewPages.length)}</span> trên tổng <span className="font-semibold text-white">{creator.filteredPreviewPages.length}</span> Fanpage
                </span>
                {creator.filteredPreviewPages.length < creator.previewPages.length && (
                  <span className="text-sky-400 font-semibold">
                    (Đã lọc từ {creator.previewPages.length} trang lên lịch)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 ml-auto">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500">Mỗi trang:</span>
                  <select
                    value={creator.pageSize}
                    onChange={(e) => {
                      creator.setPageSize(Number(e.target.value));
                      creator.setPageCurrentPage(1);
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
                    onClick={() => creator.setPageCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={creator.pageCurrentPage <= 1}
                    className="px-2.5 py-1 rounded-lg bg-[#14233D] hover:bg-[#1E3A66] disabled:opacity-40 disabled:cursor-not-allowed text-sky-400 text-xs font-semibold transition cursor-pointer"
                  >
                    Trước
                  </button>
                  <span className="px-2 py-1 text-xs text-gray-300 font-mono font-medium">
                    {creator.pageCurrentPage} / {creator.totalPagePages}
                  </span>
                  <button
                    type="button"
                    onClick={() => creator.setPageCurrentPage((p) => Math.min(creator.totalPagePages, p + 1))}
                    disabled={creator.pageCurrentPage >= creator.totalPagePages}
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

    </>
  );
}
