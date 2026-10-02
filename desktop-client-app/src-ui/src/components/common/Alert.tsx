"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
} from "lucide-react";

export type AlertType = "error" | "success" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  duration?: number; // ms, default 4500ms, 0 to disable auto close
}

interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (toast: Omit<ToastItem, "id">) => string;
  hideToast: (id: string) => void;
  error: (message: string, title?: string, duration?: number) => string;
  success: (message: string, title?: string, duration?: number) => string;
  warning: (message: string, title?: string, duration?: number) => string;
  info: (message: string, title?: string, duration?: number) => string;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

// Styles mapping based on alert type
const alertStyles = {
  error: {
    accentBar: "bg-gradient-to-b from-[#FF4D61] via-[#E11D48] to-[#BE123C]",
    containerBg: "bg-gradient-to-r from-[#2B0E13] via-[#220B0F] to-[#1A080B]",
    border: "border-[#5A1C25]/80",
    glow: "shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_24px_rgba(225,29,72,0.18)]",
    iconBoxBg: "bg-[#381218] border-[#5E1E28]",
    iconColor: "text-[#FF4D61]",
    titleColor: "text-[#FF6578]",
    messageColor: "text-[#D8C0C4]",
    closeColor: "text-[#A58288] hover:text-white",
    progressBg: "bg-[#FF4D61]/60",
    defaultTitle: "ĐĂNG NHẬP THẤT BẠI",
    Icon: AlertTriangle,
  },
  success: {
    accentBar: "bg-gradient-to-b from-[#10B981] via-[#059669] to-[#047857]",
    containerBg: "bg-gradient-to-r from-[#0B2920] via-[#072019] to-[#041712]",
    border: "border-[#14533D]/80",
    glow: "shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_24px_rgba(16,185,129,0.18)]",
    iconBoxBg: "bg-[#0E3A2D] border-[#17634C]",
    iconColor: "text-[#34D399]",
    titleColor: "text-[#34D399]",
    messageColor: "text-[#C2E3D8]",
    closeColor: "text-[#78A899] hover:text-white",
    progressBg: "bg-[#34D399]/60",
    defaultTitle: "THÀNH CÔNG",
    Icon: CheckCircle2,
  },
  warning: {
    accentBar: "bg-gradient-to-b from-[#F59E0B] via-[#D97706] to-[#B45309]",
    containerBg: "bg-gradient-to-r from-[#2B1B07] via-[#221505] to-[#180F03]",
    border: "border-[#60420E]/80",
    glow: "shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_24px_rgba(245,158,11,0.18)]",
    iconBoxBg: "bg-[#422C0B] border-[#724D12]",
    iconColor: "text-[#FBBF24]",
    titleColor: "text-[#FCD34D]",
    messageColor: "text-[#E6D9C2]",
    closeColor: "text-[#A89679] hover:text-white",
    progressBg: "bg-[#FBBF24]/60",
    defaultTitle: "CẢNH BÁO",
    Icon: AlertCircle,
  },
  info: {
    accentBar: "bg-gradient-to-b from-[#0EA5E9] via-[#0284C7] to-[#0369A1]",
    containerBg: "bg-gradient-to-r from-[#0C223C] via-[#081B30] to-[#051323]",
    border: "border-[#1B4B7C]/80",
    glow: "shadow-[0_12px_36px_rgba(0,0,0,0.7),0_0_24px_rgba(14,165,233,0.18)]",
    iconBoxBg: "bg-[#103258] border-[#1E5790]",
    iconColor: "text-[#38BDF8]",
    titleColor: "text-[#7DD3FC]",
    messageColor: "text-[#C6DCF2]",
    closeColor: "text-[#7D9FBF] hover:text-white",
    progressBg: "bg-[#38BDF8]/60",
    defaultTitle: "THÔNG BÁO",
    Icon: Info,
  },
};

export interface AlertProps {
  type?: AlertType;
  title?: string;
  message: string;
  onClose?: () => void;
  className?: string;
  duration?: number;
}

/**
 * Standalone Alert / Toast Card Component matching the design
 */
export function Alert({
  type = "error",
  title,
  message,
  onClose,
  className = "",
  duration,
}: AlertProps) {
  const style = alertStyles[type] || alertStyles.error;
  const displayTitle = title || style.defaultTitle;
  const IconComponent = style.Icon;
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (!duration || duration <= 0) return;
    const intervalTime = 20;
    const step = (intervalTime / duration) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev <= step) {
          clearInterval(timer);
          return 0;
        }
        return prev - step;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [duration]);

  return (
    <div
      role="alert"
      className={`relative w-[440px] max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border ${style.border} ${style.containerBg} ${style.glow} backdrop-blur-md transition-all duration-300 animate-slideInRight ${className}`}
    >
      {/* Left Vertical Accent Highlight Bar */}
      <div
        className={`absolute left-0 top-0 bottom-0 w-2.5 ${style.accentBar} rounded-l-2xl shadow-[0_0_12px_rgba(255,77,97,0.4)]`}
      />

      {/* Main Alert Body */}
      <div className="flex items-start gap-3.5 pl-6 pr-4 py-4 sm:py-4.5">
        {/* Left Icon Box */}
        <div
          className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl ${style.iconBoxBg} border flex items-center justify-center flex-shrink-0 shadow-[inset_0_1px_3px_rgba(0,0,0,0.5)] mt-0.5`}
        >
          <IconComponent className={`w-5 h-5 sm:w-6 sm:h-6 ${style.iconColor}`} />
        </div>

        {/* Text Content */}
        <div className="flex-1 min-w-0 pr-1">
          <h4
            className={`font-['Space_Grotesk',sans-serif] font-bold text-xs sm:text-[13px] tracking-wider uppercase leading-tight ${style.titleColor}`}
          >
            {displayTitle}
          </h4>
          <p
            className={`mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs sm:text-[12.5px] leading-relaxed font-normal ${style.messageColor}`}
          >
            {message}
          </p>
        </div>

        {/* Close Button */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            title="Đóng thông báo"
            className={`p-1 -mr-1 -mt-1 rounded-lg transition-colors cursor-pointer flex-shrink-0 ${style.closeColor}`}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Auto-Dismiss Progress Bar (if duration set) */}
      {duration && duration > 0 ? (
        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/5">
          <div
            className={`h-full ${style.progressBg} transition-all duration-75 ease-linear`}
            style={{ width: `${progress}%` }}
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Top-right Floating Toast Container
 */
export function ToastContainer() {
  const context = useContext(ToastContext);
  if (!context) return null;

  const { toasts, hideToast } = context;

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-5 right-5 z-[999999] flex flex-col gap-3 pointer-events-none"
    >
      {toasts.map((item) => (
        <div key={item.id} className="pointer-events-auto">
          <Alert
            type={item.type}
            title={item.title}
            message={item.message}
            duration={item.duration}
            onClose={() => hideToast(item.id)}
          />
        </div>
      ))}
    </div>
  );
}

/**
 * Global Toast Provider wrapping the application
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    ({
      type,
      title,
      message,
      duration = 4500,
    }: Omit<ToastItem, "id">): string => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const newToast: ToastItem = { id, type, title, message, duration };

      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          hideToast(id);
        }, duration);
      }

      return id;
    },
    [hideToast]
  );

  const error = useCallback(
    (message: string, title?: string, duration = 4500) => {
      return showToast({
        type: "error",
        title: title || "ĐĂNG NHẬP THẤT BẠI",
        message,
        duration,
      });
    },
    [showToast]
  );

  const success = useCallback(
    (message: string, title?: string, duration = 4000) => {
      return showToast({
        type: "success",
        title: title || "THÀNH CÔNG",
        message,
        duration,
      });
    },
    [showToast]
  );

  const warning = useCallback(
    (message: string, title?: string, duration = 4500) => {
      return showToast({
        type: "warning",
        title: title || "CẢNH BÁO",
        message,
        duration,
      });
    },
    [showToast]
  );

  const info = useCallback(
    (message: string, title?: string, duration = 4000) => {
      return showToast({
        type: "info",
        title: title || "THÔNG BÁO",
        message,
        duration,
      });
    },
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        hideToast,
        error,
        success,
        warning,
        info,
      }}
    >
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
}

/**
 * Hook to consume toast notifications easily in any component
 */
export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

export default Alert;
