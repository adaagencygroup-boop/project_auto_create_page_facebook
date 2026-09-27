"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isTokenValid, getAuthToken } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export default function DesktopRootPage() {
  const router = useRouter();

  useEffect(() => {
    const token = getAuthToken();
    if (token && isTokenValid(token)) {
      router.replace("/dashboard");
    } else {
      router.replace("/login");
    }
  }, [router]);

  return (
    <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#0D1117] text-white select-none">
      <div className="flex flex-col items-center gap-4">
        {/* Brand App Icon */}
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center relative shrink-0 shadow-2xl bg-brand-logo">
          <span className="text-[22px] font-bold leading-none text-[#080E19] font-vietnam">
            f
          </span>
        </div>

        {/* Micro Loading Status */}
        <div className="flex items-center gap-2 text-[#8B90A0] text-xs font-inter">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4B8EFF]" />
          <span>Đang khởi động ứng dụng...</span>
        </div>
      </div>
    </div>
  );
}
