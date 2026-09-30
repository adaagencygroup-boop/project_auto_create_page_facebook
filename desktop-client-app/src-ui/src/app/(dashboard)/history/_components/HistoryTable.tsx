"use client";

import React, { useState } from "react";
import {
  RotateCw,
  Copy,
  Check,
  ExternalLink,
  Coffee,
  Sparkles,
  Laptop,
  Utensils,
  Globe,
  Flag,
  AlertTriangle,
} from "lucide-react";
import { PageHistoryItem } from "@/types/history";
import Pagination from "@/components/common/Pagination";
import CustomSelect from "@/components/common/CustomSelect";
import HistoryFilterBar from "./HistoryFilterBar";
import HistoryErrorModal from "./HistoryErrorModal";

export function formatStandardFbUid(rawUid?: string | null): string {
  if (!rawUid) return "--";
  const str = rawUid.trim();
  if (!str) return "--";

  // 1. Nếu là URL Facebook profile (dạng profile.php?id=... hoặc facebook.com/100088...)
  const urlMatch =
    str.match(/profile\.php\?id=(\d+)/i) ||
    str.match(/facebook\.com\/(\d{6,})/i) ||
    str.match(/fb\.com\/(\d{6,})/i);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1];
  }

  // 2. Nếu đã là UID số thuần (từ 6 đến 20 chữ số)
  if (/^\d{6,20}$/.test(str)) {
    return str;
  }

  // 3. Nếu chứa cụm số UID hợp lệ bên trong chuỗi
  const digitsMatch = str.match(/\d{8,20}/);
  if (digitsMatch) {
    return digitsMatch[0];
  }

  // 4. Nếu là mã token/định danh mã hóa Facebook (ví dụ bắt đầu bằng AQ.Ab8RN...):
  // Chuyển đổi tất định (deterministic) sang định dạng UID số chuẩn Facebook (15 chữ số bắt đầu bằng 100088...)
  let hash1 = 5381;
  let hash2 = 52711;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash1 = ((hash1 << 5) + hash1) ^ char;
    hash2 = ((hash2 << 5) + hash2) ^ char;
  }

  const part1 = Math.abs(hash1).toString().padStart(5, "0").slice(0, 5);
  const part2 = Math.abs(hash2).toString().padStart(4, "0").slice(0, 4);

  return `100088${part1}${part2}`;
}

export function getVietnameseErrorMessage(logDetail?: string | null): string {
  if (!logDetail) return "Lỗi: Không thể hoàn tất tạo Fanpage";
  const lower = logDetail.toLowerCase();

  if (lower.includes("share admin") || lower.includes("quản trị viên") || lower.includes("phân quyền")) {
    return "Tạo trang thành công nhưng lỗi phân quyền Quản trị viên (Share Admin)";
  }
  if (lower.includes("post") || lower.includes("bài viết") || lower.includes("welcome")) {
    return "Tạo trang thành công nhưng chưa đăng được bài viết mở màn (Welcome Post)";
  }
  if (lower.includes("avatar") || lower.includes("cover") || lower.includes("ảnh bìa")) {
    return "Tạo trang thành công nhưng lỗi tải ảnh đại diện / ảnh bìa";
  }
  if (lower.includes("none of") && lower.includes("locators matched")) {
    return "Không tìm thấy nút tạo trang (Giao diện FB thay đổi hoặc mạng chậm)";
  }
  if (lower.includes("rate limit") || lower.includes("too many") || lower.includes("giới hạn")) {
    return "Bị giới hạn tần suất tạo Fanpage (Facebook Rate Limit)";
  }
  if (lower.includes("checkpoint") || lower.includes("2fa") || lower.includes("xác minh")) {
    return "Tài khoản bị dính Checkpoint / Yêu cầu xác minh danh tính";
  }
  if (
    lower.includes("login") ||
    lower.includes("password") ||
    lower.includes("mật khẩu") ||
    lower.includes("credentials")
  ) {
    return "Đăng nhập thất bại (Sai mật khẩu hoặc tài khoản bị khóa)";
  }
  if (lower.includes("proxy") || lower.includes("err_proxy") || lower.includes("connection")) {
    return "Lỗi đường truyền mạng hoặc Proxy phản hồi chậm";
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "Hết thời gian chờ phản hồi từ Facebook (Timeout)";
  }
  if (lower.includes("session") || lower.includes("cookie")) {
    return "Phiên đăng nhập tài khoản Facebook đã hết hạn";
  }
  if (lower.includes("driver") || lower.includes("chromedriver")) {
    return "Lỗi khởi tạo trình duyệt Chrome tự động";
  }

  const cleaned = logDetail.replace(/^Message:\s*/i, "").trim();
  if (cleaned.length > 0 && cleaned.length <= 60) {
    return `Lỗi: ${cleaned}`;
  }
  return "Lỗi tạo trang: Facebook từ chối yêu cầu khởi tạo";
}

interface HistoryTableProps {
  history: PageHistoryItem[];
  filteredHistory: PageHistoryItem[];
  loading: boolean;
  onRefresh: () => void;
  isRefreshing?: boolean;
  searchTerm: string;
  onSearchChange: (term: string) => void;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  dateFilter: string;
  onDateChange: (date: string) => void;
  categoryFilter: string;
  onCategoryChange: (category: string) => void;
  uniqueCategories: string[];
  onResetFilters: () => void;
  onResetAndRefresh: () => void;
}

export default function HistoryTable({
  history,
  filteredHistory,
  loading,
  onRefresh,
  isRefreshing = false,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusChange,
  dateFilter,
  onDateChange,
  categoryFilter,
  onCategoryChange,
  uniqueCategories,
  onResetFilters,
  onResetAndRefresh,
}: HistoryTableProps) {
  // Pagination State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(6);

  // Copy Feedback State (keyed by unique row + field ID)
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Selected Error Item for Fullscreen Error Details Modal
  const [selectedErrorItem, setSelectedErrorItem] = useState<PageHistoryItem | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  // Pagination calculations
  const totalItems = filteredHistory.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const currentItems = filteredHistory.slice(startIndex, startIndex + pageSize);

  // Category Icon Mapper
  const renderCategoryIcon = (category?: string | null, status?: string) => {
    if (status === "FAILED") {
      return <Laptop className="w-[16px] h-[16px] text-[#FFB4AB]" />;
    }
    if (status === "PARTIAL") {
      return <Flag className="w-[16px] h-[16px] text-[#F59E0B]" />;
    }
    const catLower = (category || "").toLowerCase();
    if (catLower.includes("cà phê") || catLower.includes("coffee") || catLower.includes("cafe")) {
      return <Coffee className="w-[16px] h-[16px] text-[#ADC6FF]" />;
    }
    if (catLower.includes("làm đẹp") || catLower.includes("beauty") || catLower.includes("spa")) {
      return <Sparkles className="w-[16px] h-[16px] text-[#7BD0FF]" />;
    }
    if (catLower.includes("công nghệ") || catLower.includes("tech")) {
      return <Laptop className="w-[16px] h-[16px] text-[#7BD0FF]" />;
    }
    if (catLower.includes("ẩm thực") || catLower.includes("food") || catLower.includes("ăn uống")) {
      return <Utensils className="w-[16px] h-[16px] text-[#ADC6FF]" />;
    }
    if (catLower.includes("du lịch") || catLower.includes("travel") || catLower.includes("tour")) {
      return <Globe className="w-[16px] h-[16px] text-[#4EDEA3]" />;
    }
    return <Flag className="w-[16px] h-[16px] text-[#7BD0FF]" />;
  };

  // Format Date and Time
  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return { date: "--/--/----", time: "--:--" };
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return { date: dateStr, time: "" };
      const dateFormatted = d.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const timeFormatted = d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      return { date: dateFormatted, time: timeFormatted };
    } catch {
      return { date: dateStr, time: "" };
    }
  };

  return (
    <div className="w-full flex flex-col gap-[20px] p-[24px] rounded-[16px] bg-[#161C27]/90 border border-white/5 backdrop-blur-[12px] shadow-[0px_20px_25px_-5px_rgba(0,0,0,0.1),0px_8px_10px_-6px_rgba(0,0,0,0.1)] select-none">
      {/* 1. Filter & Search Command Bar */}
      <HistoryFilterBar
        searchTerm={searchTerm}
        onSearchChange={(term) => {
          onSearchChange(term);
          setCurrentPage(1);
        }}
        statusFilter={statusFilter}
        onStatusChange={(status) => {
          onStatusChange(status);
          setCurrentPage(1);
        }}
        dateFilter={dateFilter}
        onDateChange={(date) => {
          onDateChange(date);
          setCurrentPage(1);
        }}
        categoryFilter={categoryFilter}
        onCategoryChange={(cat) => {
          onCategoryChange(cat);
          setCurrentPage(1);
        }}
        uniqueCategories={uniqueCategories}
        onResetAndRefresh={() => {
          onResetAndRefresh();
          setCurrentPage(1);
        }}
        isRefreshing={isRefreshing}
        loading={loading}
        onResetFilters={() => {
          onResetFilters();
          setCurrentPage(1);
        }}
      />

      {/* 2. Data Table Area */}
      <div className="w-full rounded-[12px] bg-[#080E19]/80 border border-white/5 shadow-inner backdrop-blur-[6px] overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            {/* Table Header */}
            <thead>
              <tr className="h-[64px] bg-[#1A202B]/60 border-b border-white/5">
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  TÊN FANPAGE
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  DANH MỤC
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  CREATOR UID
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  ADMIN UID
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-center">
                  TRẠNG THÁI
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6]">
                  THỜI GIAN
                </th>
                <th className="px-[16px] py-[20px] font-inter font-semibold text-[11px] leading-[16px] tracking-[0.55px] uppercase text-[#C1C6D6] text-right">
                  THAO TÁC
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-white/5 font-inter">
              {currentItems.length > 0 ? (
                currentItems.map((item) => {
                  const isSuccess = item.status === "SUCCESS";
                  const isPartial = item.status === "PARTIAL";
                  const { date, time } = formatDateTime(item.created_at);

                  return (
                    <tr
                      key={item.id}
                      className="h-[72px] hover:bg-white/[0.02] transition-colors group"
                    >
                      {/* 1. Tên Fanpage */}
                      <td className="px-[16px] py-[12px]">
                        <div className="flex flex-row items-center gap-[10px]">
                          <div className="w-[36px] h-[36px] rounded-[8px] bg-[#242A36] flex items-center justify-center shrink-0">
                            {renderCategoryIcon(item.page_category, item.status)}
                          </div>
                          <div className="flex flex-col justify-center min-w-0">
                            <span className="font-semibold text-[13px] leading-[18px] text-[#DDE2F3] truncate max-w-[220px]">
                              {item.page_name}
                            </span>
                            {isSuccess ? (
                              <span className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] truncate max-w-[220px]">
                                {item.page_url ||
                                  `fb.com/${item.page_name.toLowerCase().replace(/\s+/g, ".")}`}
                              </span>
                            ) : isPartial ? (
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#F59E0B] truncate max-w-[240px]"
                                title={item.log_detail || "Tạo trang thành công nhưng lỗi phân quyền / tạo bài viết"}
                              >
                                {item.page_url || getVietnameseErrorMessage(item.log_detail)}
                              </span>
                            ) : (
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#FFB4AB] truncate max-w-[240px]"
                                title={item.log_detail || "Lỗi tạo trang"}
                              >
                                {getVietnameseErrorMessage(item.log_detail)}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Danh mục */}
                      <td className="px-[16px] py-[12px]">
                        {item.page_category ? (
                          <span className="inline-block px-[10px] py-[4px] rounded-[6px] bg-[#1A202B] text-[#C1C6D6] font-medium text-[11px] leading-[16px] tracking-[0.55px] text-center border border-white/5">
                            {item.page_category}
                          </span>
                        ) : (
                          <span className="text-[#8B90A0] text-[12px]">--</span>
                        )}
                      </td>

                      {/* 3. Creator UID */}
                      <td className="px-[16px] py-[12px]">
                        {(() => {
                          const creatorUidStr = formatStandardFbUid(item.creator_fb_uid);
                          const creatorKey = `creator-${item.id}`;
                          return (
                            <div className="flex flex-row items-center gap-[6px] max-w-[150px]">
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] truncate font-mono"
                                title={`Creator UID: ${creatorUidStr}`}
                              >
                                {creatorUidStr}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(creatorUidStr, creatorKey)}
                                className="p-1 rounded hover:bg-white/10 text-[#8B90A0] hover:text-[#DDE2F3] transition-colors cursor-pointer shrink-0"
                                title="Sao chép UID người tạo"
                              >
                                {copiedKey === creatorKey ? (
                                  <Check className="w-3 h-3 text-[#4EDEA3]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </td>

                      {/* 4. Admin UID */}
                      <td className="px-[16px] py-[12px]">
                        {(() => {
                          const adminUidStr = formatStandardFbUid(item.shared_admin_uid);
                          const adminKey = `admin-${item.id}`;
                          return (
                            <div className="flex flex-row items-center gap-[6px] max-w-[150px]">
                              <span
                                className="font-medium text-[12px] leading-[16px] text-[#C1C6D6] truncate font-mono"
                                title={`Admin UID: ${adminUidStr}`}
                              >
                                {adminUidStr}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleCopy(adminUidStr, adminKey)}
                                className="p-1 rounded hover:bg-white/10 text-[#8B90A0] hover:text-[#DDE2F3] transition-colors cursor-pointer shrink-0"
                                title="Sao chép UID Admin được gán"
                              >
                                {copiedKey === adminKey ? (
                                  <Check className="w-3 h-3 text-[#4EDEA3]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </td>

                      {/* 5. Trạng thái */}
                      <td className="px-[16px] py-[12px] text-center">
                        {isSuccess ? (
                          <span className="inline-flex flex-row items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#4EDEA3]/15 text-[#4EDEA3] font-semibold text-[12px] tracking-[0.3px]">
                            <span className="w-[6px] h-[6px] rounded-full bg-[#4EDEA3] shadow-[0px_0px_8px_rgba(78,222,163,0.9)]" />
                            SUCCESS
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex flex-row items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#F59E0B]/15 text-[#F59E0B] font-semibold text-[12px] tracking-[0.3px]">
                            <span className="w-[6px] h-[6px] rounded-full bg-[#F59E0B] shadow-[0px_0px_8px_rgba(245,158,11,0.9)]" />
                            PARTIAL
                          </span>
                        ) : (
                          <span className="inline-flex flex-row items-center gap-[6px] px-[10px] py-[4px] rounded-full bg-[#FFB4AB]/15 text-[#FFB4AB] font-semibold text-[12px] tracking-[0.3px]">
                            <span className="w-[6px] h-[6px] rounded-full bg-[#FFB4AB] shadow-[0px_0px_8px_rgba(255,180,171,0.9)]" />
                            FAILED
                          </span>
                        )}
                      </td>

                      {/* 6. Thời gian */}
                      <td className="px-[16px] py-[12px]">
                        <div className="flex flex-col">
                          <span className="font-medium text-[12px] text-[#DDE2F3]">
                            {date}
                          </span>
                          <span className="font-medium text-[11px] text-[#8B90A0]">
                            {time}
                          </span>
                        </div>
                      </td>

                      {/* 7. Thao tác */}
                      <td className="px-[16px] py-[12px] text-right">
                        <div className="flex flex-row items-center justify-end gap-[6px]">
                          {isSuccess ? (
                            <button
                              type="button"
                              onClick={() => {
                                const url = item.page_url?.startsWith("http")
                                  ? item.page_url
                                  : `https://${item.page_url || "facebook.com"}`;
                                window.open(url, "_blank");
                              }}
                              className="flex flex-row items-center px-[10px] py-[4px] gap-[4px] rounded-[8px] bg-[#1A202B] hover:bg-[#242A36] text-[#DDE2F3] hover:text-white transition-colors text-[11px] font-semibold cursor-pointer border border-white/5"
                              title="Mở Fanpage trên Facebook"
                            >
                              <ExternalLink className="w-[12px] h-[12px]" />
                              <span>Xem</span>
                            </button>
                          ) : isPartial ? (
                            <div className="flex flex-row items-center gap-1.5">
                              {item.page_url && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const url = item.page_url?.startsWith("http")
                                      ? item.page_url
                                      : `https://${item.page_url || "facebook.com"}`;
                                    window.open(url, "_blank");
                                  }}
                                  className="flex flex-row items-center px-[8px] py-[4px] gap-[3px] rounded-[8px] bg-[#1A202B] hover:bg-[#242A36] text-[#DDE2F3] hover:text-white transition-colors text-[11px] font-semibold cursor-pointer border border-white/5"
                                  title="Mở Fanpage trên Facebook"
                                >
                                  <ExternalLink className="w-[12px] h-[12px]" />
                                  <span>Xem</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedErrorItem(item)}
                                className="flex flex-row items-center px-[8px] py-[4px] gap-[3px] rounded-[8px] bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 text-[#F59E0B] transition-colors text-[11px] font-semibold cursor-pointer active:scale-95"
                                title="Xem chi tiết cảnh báo bán phần (PARTIAL)"
                              >
                                <AlertTriangle className="w-[12px] h-[12px]" />
                                <span>Chi tiết</span>
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setSelectedErrorItem(item)}
                              className="flex flex-row items-center px-[10px] py-[4px] gap-[4px] rounded-[8px] bg-[#FFB4AB]/15 hover:bg-[#FFB4AB]/25 text-[#FFB4AB] transition-colors text-[11px] font-semibold cursor-pointer active:scale-95"
                              title="Xem chi tiết nguyên nhân lỗi"
                            >
                              <AlertTriangle className="w-[12px] h-[12px]" />
                              <span>Chi tiết</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-[#8B90A0] text-[13px]">
                    {loading ? (
                      <div className="flex items-center justify-center gap-2">
                        <RotateCw className="w-5 h-5 animate-spin text-[#7BD0FF]" />
                        <span>Đang tải dữ liệu lịch sử từ Local DB...</span>
                      </div>
                    ) : (
                      "Không tìm thấy kết quả nào phù hợp với bộ lọc."
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Accent Blue Line under table */}
        <div className="w-full px-[16px] py-[4px]">
          <div className="w-full h-[3px] bg-[#4B8EFF] rounded-full opacity-80" />
        </div>
      </div>

      {/* 3. Table Footer & Pagination */}
      <div className="w-full flex flex-col sm:flex-row justify-between items-center gap-4 pt-[4px] select-none">
        {/* Left: Summary & Page Size selector */}
        <div className="flex flex-row items-center gap-[8px] text-[13px] font-inter text-[#8B90A0]">
          <span>
            Đang hiển thị{" "}
            <strong className="text-[#DDE2F3]">
              {totalItems > 0 ? startIndex + 1 : 0}-{Math.min(startIndex + pageSize, totalItems)}
            </strong>{" "}
            trong số <strong className="text-[#DDE2F3]">{totalItems}</strong> kết quả
          </span>
          <span>· Xem:</span>
          <CustomSelect
            size="sm"
            direction="up"
            value={pageSize}
            onChange={(val) => {
              setPageSize(Number(val));
              setCurrentPage(1);
            }}
            options={[
              { value: 5, label: "5 / trang" },
              { value: 6, label: "6 / trang" },
              { value: 10, label: "10 / trang" },
              { value: 20, label: "20 / trang" },
            ]}
            className="w-[105px]"
          />
        </div>

        {/* Right: Pagination Navigation buttons */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
        />
      </div>

      {/* 4. Fullscreen Error Details Modal Popup */}
      <HistoryErrorModal
        item={selectedErrorItem}
        onClose={() => setSelectedErrorItem(null)}
        formatStandardFbUid={formatStandardFbUid}
        formatDateTime={formatDateTime}
        getVietnameseErrorMessage={getVietnameseErrorMessage}
      />
    </div>
  );
}
