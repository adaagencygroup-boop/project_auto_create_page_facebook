import { Eye, X } from "lucide-react";
import { CreatePageItem } from "@/lib/api_client";

interface CreatorPreviewModalProps {
  isOpen: boolean;
  pages: CreatePageItem[];
  selectedAccountCount: number;
  onClose: () => void;
}

export function CreatorPreviewModal({ isOpen, pages, selectedAccountCount, onClose }: CreatorPreviewModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-[#101826] border border-[#203047] rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="p-4 border-b border-[#203047] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-sky-400" />
              Xem Trước Danh Sách Fanpage
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">Phân bổ {pages.length} Fanpage cho {selectedAccountCount} nick Facebook đã chọn</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-[#1a2638] transition">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#1A202B]/90 text-[#C1C6D6] font-inter font-semibold text-[12px] leading-[16px] tracking-[0.55px] uppercase sticky top-0 border-b border-white/5">
              <tr className="h-[44px]">
                <th className="px-[12px] py-[10px] w-12 text-center">#</th>
                <th className="px-[14px] py-[10px]">Nick (UID Phụ trách)</th>
                <th className="px-[14px] py-[10px]">Tên Page</th>
                <th className="px-[14px] py-[10px]">SĐT</th>
                <th className="px-[14px] py-[10px]">Email</th>
                <th className="px-[14px] py-[10px]">Địa Chỉ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-inter">
              {pages.map((page, idx) => (
                <tr key={`${page.uid}-${idx}`} className="h-[48px] hover:bg-white/[0.02] transition-colors">
                  <td className="px-[12px] py-[10px] text-center text-[#8B90A0] font-mono text-[12px] font-medium">{idx + 1}</td>
                  <td className="px-[14px] py-[10px] font-mono font-medium text-[12px] text-[#7BD0FF]">{page.uid}</td>
                  <td className="px-[14px] py-[10px] font-semibold text-[13px] leading-[18px] text-[#DDE2F3]">{page.page_name}</td>
                  <td className="px-[14px] py-[10px] font-mono font-medium text-[12px] text-[#C1C6D6]">{page.phone || "--"}</td>
                  <td className="px-[14px] py-[10px] font-medium text-[12px] text-[#C1C6D6]">{page.email || "--"}</td>
                  <td className="px-[14px] py-[10px] font-medium text-[12px] text-[#C1C6D6] truncate max-w-[150px]" title={page.address || "--"}>{page.address || "--"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="p-3.5 border-t border-[#203047] flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-[#1c293d] hover:bg-[#253752] text-xs font-bold text-white transition">Đóng</button>
        </div>
      </div>
    </div>
  );
}
