"use client";

import React, { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

export interface SupportChannelItemProps {
  href: string;
  icon: ReactNode;
  iconBgColor?: string;
  title: string;
  description: string;
}

export function SupportChannelItem({
  href,
  icon,
  title,
  description,
}: SupportChannelItemProps) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between p-3.5 sm:p-4 rounded-2xl bg-[#1B2333] border border-[#2A374F] hover:border-[#1B8DFD]/70 hover:bg-[#202B3F] transition-all group cursor-pointer"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Icon Container */}
        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#253046] border border-[#344463] flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
          {icon}
        </div>

        {/* Information */}
        <div className="flex flex-col text-left truncate">
          <span className="font-semibold text-white text-xs sm:text-[13.5px] leading-tight group-hover:text-[#67E8F9] transition-colors">
            {title}
          </span>
          <span className="text-[#8E9DB5] text-[11px] sm:text-xs leading-normal mt-0.5 truncate">
            {description}
          </span>
        </div>
      </div>

      {/* External Link Icon */}
      <ExternalLink className="w-4 h-4 text-[#73849D] group-hover:text-white transition-colors flex-shrink-0 ml-2" />
    </a>
  );
}
