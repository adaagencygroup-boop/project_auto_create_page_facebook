"use client";




import { FileText, Upload, Download, Trash2, Eye, X, AlertCircle } from "lucide-react";
import UploadDropzoneSvg from "@/components/UploadDropzoneSvg";
import CustomSelect from "@/components/common/CustomSelect";
import { useCreatorPage } from "../_hooks/useCreatorPage";

type CreatorState = ReturnType<typeof useCreatorPage>;

export function CreatorPageInputPanel({ creator }: { creator: CreatorState }) {
  return (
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
              onClick={creator.handleDownloadTemplate}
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
              onClick={() => creator.setInputTab("paste")}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-[8px] tracking-[0.13px] leading-[18px] ${
                creator.inputTab === "paste"
                  ? "bg-[#1d2a3d] text-white shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Dán thủ công</span>
            </button>
            <button
              type="button"
              onClick={() => creator.setInputTab("upload")}
              className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-[8px] tracking-[0.13px] leading-[18px] ${
                creator.inputTab === "upload"
                  ? "bg-[#1d2a3d] text-white shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Tải tệp lên (.CSV/.TXT)</span>
            </button>
            <input
              ref={creator.fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv"
              onChange={creator.handleFileUpload}
              className="hidden"
            />
          </div>

          {/* Middle Content Container with flex-1 */}
          <div className="flex-1 flex flex-col min-h-[300px]">
            {creator.inputTab === "paste" ? (
              <div
                onDragOver={creator.handleDragOver}
                onDragLeave={creator.handleDragLeave}
                onDrop={creator.handleDrop}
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
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{creator.sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      SĐT
                    </span>
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{creator.sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      Email
                    </span>
                    <span className="text-amber-400 font-bold text-[12px] font-mono">{creator.sepDisplay}</span>
                    <span className="px-2 py-0.5 rounded-[6px] bg-[#1A202B] border border-white/5 text-[#C1C6D6] font-medium text-[12px] font-mono">
                      Địa chỉ
                    </span>
                  </div>
                </div>

                {/* Textarea Input Container */}
                <div className="flex-1 flex flex-col min-h-[220px] gap-1.5">
                  <div className={`relative flex-1 rounded-xl border border-[#223147] bg-[#0b111a] focus-within:border-blue-500 transition shadow-inner overflow-hidden flex flex-col ${
                    creator.uploadedFile ? "min-h-[160px]" : "min-h-[230px]"
                  }`}>
                    <textarea
                      value={creator.pageNamesText}
                      onChange={(e) => creator.setPageNamesText(e.target.value)}
                      placeholder={`VD: Luna Coffee Premium | 0988888888 | abc@gmail.com | Hoàn Kiếm, Hà Nội\nVD: Thời Trang Nữ Cao Cấp | 0912345678 | shop@gmail.com | Cầu Giấy, Hà Nội`}
                      className="w-full flex-1 bg-transparent p-3.5 text-xs font-mono text-gray-200 placeholder-gray-600 focus:outline-none leading-relaxed resize-none custom-scrollbar"
                    />
                  </div>

                  {creator.parsedItems.length > 0 && creator.selectedUids.length > 0 && (
                    <div className="flex items-center justify-between text-[11px] px-1 pt-0.5 text-gray-400 shrink-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sky-400">
                          Sẽ tạo: {creator.previewPages.length} / {creator.parsedItems.length} page
                        </span>
                        <span className="text-gray-500">
                          ({creator.selectedUids.length} nick × {creator.effectiveRepeatCount} vòng lặp{creator.repeatMode === "auto" ? " • Tự động" : ""})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {creator.previewPages.length < creator.parsedItems.length && (
                          <span className="text-amber-400/90 text-[10px]">
                            ({creator.parsedItems.length - creator.previewPages.length} page chờ đợt sau)
                          </span>
                        )}
                        <span className="text-emerald-400 text-[11px] font-semibold flex items-center gap-1 font-mono">
                          ⚡ {creator.effectiveThreads} luồng {creator.effectiveThreads > 1 ? "song song" : "chạy"}{creator.threadMode === "auto" ? " • Tự động" : ""}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Uploaded File Card (below textarea as shown in user screenshot) */}
                {creator.uploadedFile && (
                  <div className="w-full rounded-[16px] bg-[#141b27] border border-white/[0.06] p-3 flex items-center justify-between shadow-lg transition-all animate-in fade-in slide-in-from-top-1 shrink-0">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-10 h-10 rounded-[12px] bg-[#1E2533] flex items-center justify-center shrink-0 shadow-inner">
                        <FileText className="w-5 h-5 text-[#7BD0FF]" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-white truncate" title={creator.uploadedFile.name}>
                          {creator.uploadedFile.name}
                        </p>
                        <p className="text-[11px] text-[#8B90A0] mt-0.5 font-medium">
                          Kích thước: {creator.uploadedFile.size} · Cập nhật: Vừa xong
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => creator.setUploadedFile(null)}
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
                onDragOver={creator.handleDragOver}
                onDragLeave={creator.handleDragLeave}
                onDrop={creator.handleDrop}
                className="w-full flex-1 min-h-[250px] flex"
              >
                <UploadDropzoneSvg
                  onClick={() => creator.fileInputRef.current?.click()}
                  isDragging={creator.isDragging}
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
                  value={creator.delimiter}
                  onChange={(val) => creator.setDelimiter(val)}
                  options={creator.delimiterOptions}
                  className="w-full"
                  buttonClassName="!h-[34px] !text-xs !rounded-xl !bg-[#0b111a] !border-[#223147] hover:!border-blue-500 shadow-inner text-sky-300 font-semibold w-full"
                  dropdownClassName="!bg-[#0F141F] !border-[#223147] !rounded-xl shadow-2xl w-full"
                  size="sm"
                />
              </div>

              {/* Custom Delimiter Text Input */}
              {creator.delimiter === "custom" && (
                <div className="flex items-center gap-1.5 animate-in fade-in duration-150 shrink-0">
                  <input
                    type="text"
                    value={creator.customDelimiter}
                    onChange={(e) => creator.setCustomDelimiter(e.target.value)}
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
                  if (creator.pageNamesText.trim() || creator.uploadedFile) {
                    creator.setPageNamesText("");
                    creator.setUploadedFile(null);
                  }
                }}
                disabled={!creator.pageNamesText.trim() && !creator.uploadedFile}
                className="h-[34px] px-2.5 sm:px-3 rounded-[10px] bg-[#1A202B] hover:bg-[#242A36] border border-white/5 text-[#C1C6D6] hover:text-white text-xs font-semibold tracking-[0.13px] font-inter flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#C1C6D6]" />
                <span>Xóa trắng</span>
              </button>

              {creator.duplicateInfo && creator.duplicateInfo.duplicateCount > 0 && (
                <button
                  type="button"
                  onClick={creator.handleDeduplicatePages}
                  className="h-[34px] px-2.5 sm:px-3 rounded-[10px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold tracking-[0.13px] font-inter flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm shrink-0 whitespace-nowrap animate-in fade-in"
                  title="Tự động loại bỏ các dòng bị trùng tên Page khỏi danh sách"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                  <span>Lọc trùng ({creator.duplicateInfo.duplicateCount})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  creator.setShowPreviewTable((prev) => {
                    const next = !prev;
                    if (next) {
                      setTimeout(() => {
                        creator.tablePreviewRef.current?.scrollIntoView({ behavior: "smooth" });
                      }, 50);
                    }
                    return next;
                  });
                }}
                disabled={creator.parsedItems.length === 0}
                className="h-[34px] px-3 sm:px-3.5 rounded-[10px] bg-[#14233D]/80 hover:bg-[#1E3A66] border border-[#1E3A66] text-[#7BD0FF] hover:text-white text-xs font-semibold tracking-[0.13px] font-inter flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shrink-0 whitespace-nowrap"
              >
                <Eye className="w-3.5 h-3.5 text-[#7BD0FF]" />
                <span>{creator.showPreviewTable ? "Ẩn chi tiết" : "Xem chi tiết"}</span>
              </button>
            </div>
          </div>
        </div>
  );
}
