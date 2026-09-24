"use client";

import React, { useRef, useEffect } from "react";
import { LogMessage } from "@/hooks/useLocalSSE";
import { Terminal, Trash2, ShieldCheck, AlertTriangle, XCircle, Info } from "lucide-react";

interface Props {
  logs: LogMessage[];
  connected: boolean;
  onClear: () => void;
}

export default function RealtimeTerminal({ logs, connected, onClear }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const getBadgeIcon = (type: LogMessage["type"]) => {
    switch (type) {
      case "success":
        return <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />;
      case "warning":
        return <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />;
      case "error":
        return <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />;
      default:
        return <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />;
    }
  };

  return (
    <div className="bg-[#090d13] border border-[#21262d] rounded-2xl overflow-hidden flex flex-col h-full shadow-2xl font-mono text-xs">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#161b22] border-b border-[#21262d] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-blue-400" />
          <span className="font-bold text-gray-200">Terminal Output (SSE Stream)</span>
          <span
            className={`inline-block w-2 h-2 rounded-full ${
              connected ? "bg-emerald-500 animate-pulse" : "bg-red-500"
            }`}
          />
        </div>

        <button
          onClick={onClear}
          className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
          title="Xóa nhật ký"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Terminal Viewport */}
      <div className="flex-1 p-4 overflow-y-auto space-y-2 max-h-[380px]">
        {logs.length === 0 ? (
          <div className="text-gray-600 italic py-8 text-center">
            Đang chờ tiến trình tự động hóa kích hoạt...
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="flex items-start gap-2.5 leading-relaxed">
              <span className="text-gray-600 text-[10px] shrink-0 pt-0.5">{log.timestamp}</span>
              {getBadgeIcon(log.type)}
              <span
                className={
                  log.type === "success"
                    ? "text-emerald-300"
                    : log.type === "warning"
                    ? "text-amber-300"
                    : log.type === "error"
                    ? "text-red-400 font-semibold"
                    : "text-gray-300"
                }
              >
                {log.message}
              </span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
