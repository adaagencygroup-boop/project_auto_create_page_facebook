"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface CustomSelectProps<T extends string | number = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  buttonClassName?: string;
  dropdownClassName?: string;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  prefixIcon?: React.ReactNode;
  direction?: "up" | "down";
}

export default function CustomSelect<T extends string | number = string>({
  value,
  onChange,
  options,
  placeholder = "Chọn tùy chọn...",
  className = "",
  buttonClassName = "",
  dropdownClassName = "",
  size = "md",
  disabled = false,
  prefixIcon,
  direction = "down",
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("touchstart", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const selectedOption = options.find((opt) => opt.value === value);

  // Size styling variants
  const sizeStyles = {
    sm: {
      button: "h-[32px] px-[10px] text-[12px] rounded-[8px]",
      dropdown: "rounded-[10px] text-[12px]",
      item: "py-[6px] px-[10px] text-[12px]",
      icon: "w-[12px] h-[12px]",
    },
    md: {
      button: "h-[44px] px-[14px] text-[13px] rounded-[12px]",
      dropdown: "rounded-[12px] text-[13px]",
      item: "py-[9px] px-[12px] text-[13px]",
      icon: "w-[14px] h-[14px]",
    },
    lg: {
      button: "h-[48px] px-[16px] text-[14px] rounded-[12px]",
      dropdown: "rounded-[14px] text-[14px]",
      item: "py-[10px] px-[14px] text-[14px]",
      icon: "w-[16px] h-[16px]",
    },
  };

  const currentSize = sizeStyles[size] || sizeStyles.md;

  return (
    <div
      ref={containerRef}
      className={`relative select-none ${className}`}
    >
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full flex flex-row items-center justify-between gap-[8px] bg-[#1A202B] border transition-all duration-150 font-inter font-semibold cursor-pointer ${
          currentSize.button
        } ${
          isOpen
            ? "border-[#4B8EFF] ring-2 ring-[#4B8EFF]/20 shadow-[0_0_12px_rgba(75,142,255,0.15)] bg-[#1E2532]"
            : "border-[#C1C6D6]/15 hover:border-[#4B8EFF]/50 hover:bg-[#1E2430]"
        } ${
          disabled
            ? "opacity-50 cursor-not-allowed hover:border-[#C1C6D6]/15"
            : ""
        } ${buttonClassName}`}
      >
        <div className="flex items-center gap-[8px] min-w-0 truncate">
          {prefixIcon && <span className="shrink-0 text-[#8B90A0]">{prefixIcon}</span>}
          {selectedOption?.icon && (
            <span className="shrink-0">{selectedOption.icon}</span>
          )}
          <span
            className={`truncate ${
              selectedOption ? "text-[#DDE2F3]" : "text-[#8B90A0]"
            }`}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <ChevronDown
          className={`${currentSize.icon} text-[#8B90A0] transition-transform duration-200 shrink-0 ${
            isOpen ? "rotate-180 text-[#7BD0FF]" : ""
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 ${
            direction === "up"
              ? "bottom-[calc(100%+6px)] origin-bottom"
              : "top-[calc(100%+6px)] origin-top"
          } z-50 bg-[#161C27]/98 backdrop-blur-xl border border-[#C1C6D6]/20 shadow-[0px_16px_36px_rgba(0,0,0,0.5),0px_4px_12px_rgba(0,0,0,0.25)] p-[6px] overflow-hidden animate-fadeIn duration-150 ${currentSize.dropdown} ${dropdownClassName}`}
          style={{ minWidth: "100%" }}
        >
          <div className="max-h-[240px] overflow-y-auto space-y-[2px] pr-[2px]">
            {options.map((option) => {
              const isSelected = option.value === value;

              return (
                <div
                  key={String(option.value)}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-[8px] rounded-[8px] transition-all cursor-pointer font-inter ${
                    currentSize.item
                  } ${
                    isSelected
                      ? "bg-[#002E69]/80 border border-[#7BD0FF]/40 text-[#7BD0FF] font-semibold shadow-[0px_1px_3px_rgba(0,0,0,0.2)]"
                      : "text-[#C1C6D6] hover:bg-[#242A36] hover:text-white font-medium"
                  }`}
                >
                  <div className="flex items-center gap-[8px] min-w-0 truncate">
                    {option.icon && (
                      <span className="shrink-0">{option.icon}</span>
                    )}
                    <span className="truncate">{option.label}</span>
                  </div>

                  <div className="flex items-center gap-[6px] shrink-0">
                    {option.badge && (
                      <span className="px-[6px] py-[1px] rounded-full bg-white/10 text-[10px] text-[#8B90A0]">
                        {option.badge}
                      </span>
                    )}
                    {isSelected && (
                      <Check className="w-[14px] h-[14px] text-[#7BD0FF] shrink-0" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
