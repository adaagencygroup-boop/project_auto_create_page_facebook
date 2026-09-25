"use client";

import React from "react";

export function RegisterHeader() {
  return (
    <header className="h-14 border-b border-[#2A3449]/70 backdrop-blur-md bg-[#51535B] flex items-center justify-between px-4 sm:px-6 lg:px-8 flex-shrink-0 z-20 sticky top-0">
      {/* App Brand Logo */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-[#1B8DFD] shadow-[0_4px_6px_-1px_rgba(14,165,233,0.2),0_2px_4px_-2px_rgba(14,165,233,0.2)] flex items-center justify-center text-white font-bold text-sm">
          f
        </div>
        <div className="flex items-center gap-1.5 font-['Space_Grotesk',sans-serif] font-bold text-sm text-white tracking-tight">
          <span>FB Page Creator</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#1B8DFD]"></span>
        </div>
      </div>
    </header>
  );
}
