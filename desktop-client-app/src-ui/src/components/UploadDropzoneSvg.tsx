"use client";

import React from "react";

interface UploadDropzoneSvgProps {
  onClick?: () => void;
  isDragging?: boolean;
}

export default function UploadDropzoneSvg({
  onClick,
  isDragging,
}: UploadDropzoneSvgProps) {
  return (
    <div
      onClick={onClick}
      className={`relative w-full h-full rounded-[16px] cursor-pointer transition-all flex flex-col items-center justify-center p-6 border-2 border-dashed select-none group ${
        isDragging
          ? "border-sky-400 bg-[#002E69]/30 shadow-[0_0_25px_rgba(123,208,255,0.3)] scale-[1.01]"
          : "border-[#203047] hover:border-sky-400/60 bg-[#080E19]/80 hover:bg-[#0b1322]"
      }`}
    >
      {/* Icon Box */}
      <div className="w-12 h-12 rounded-[14px] bg-[#002E69]/50 border border-[#0047A0]/50 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 mb-3">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
          <path
            d="M7 16C4.79086 16 3 14.2091 3 12C3 9.94471 4.55169 8.25199 6.55938 8.03173C7.07007 5.72261 9.13628 4 11.6 4C14.4719 4 16.8 6.32812 16.8 9.2C18.6667 9.35714 20.1 10.9286 20.1 12.8571C20.1 14.7857 18.5286 16 16.6 16H13.5V11.5L14.7 12.7L15.7 11.7L12.5 8.5L9.3 11.7L10.3 12.7L11.5 11.5V16H7Z"
            fill="#7BD0FF"
          />
        </svg>
      </div>

      {/* Main Text - 13px font */}
      <p className="text-[13px] font-bold text-white tracking-wide text-center">
        Kéo thả tệp .CSV / .TXT vào đây
      </p>

      {/* Sub Text - 11px font */}
      <p className="text-[11px] text-[#8B90A0] mt-1 text-center font-medium">
        hoặc bấm để duyệt tệp từ máy tính
      </p>

      {/* Format Badge */}
      <div className="mt-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-semibold text-sky-300/90 bg-[#002E69]/40 border border-[#0047A0]/40 shadow-inner">
        <span>Hỗ trợ định dạng .CSV, .TXT</span>
      </div>
    </div>
  );
}
