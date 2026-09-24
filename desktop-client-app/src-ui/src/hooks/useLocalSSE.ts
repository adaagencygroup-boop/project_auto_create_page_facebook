"use client";

import { useEffect, useState } from "react";

export interface LogMessage {
  timestamp: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
}

export function useLocalSSE(enabled = true) {
  const [logs, setLogs] = useState<LogMessage[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const eventSource = new EventSource("http://127.0.0.1:28129/stream");

    eventSource.onopen = () => {
      setConnected(true);
      setLogs((prev) => [
        ...prev,
        { timestamp: new Date().toLocaleTimeString(), type: "info", message: "Đã kết nối với Local Python Engine (SSE Stream)" },
      ]);
    };

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.heartbeat) return;

        setLogs((prev) => [
          ...prev,
          {
            timestamp: new Date().toLocaleTimeString(),
            type: data.type || "info",
            message: data.message || JSON.stringify(data),
          },
        ]);
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    eventSource.onerror = () => {
      setConnected(false);
    };

    return () => {
      eventSource.close();
    };
  }, [enabled]);

  const clearLogs = () => setLogs([]);

  return { logs, connected, clearLogs };
}
