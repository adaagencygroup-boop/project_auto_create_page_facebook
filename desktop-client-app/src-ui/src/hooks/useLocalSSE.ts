"use client";

import { useEffect, useState } from "react";
import { formatVietnamTime } from "@/lib/date-utils";

export interface LogMessage {
  timestamp: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
  uid?: string;
  extra?: any;
}

const STORAGE_KEY = "pageforge_terminal_logs";
const MAX_LOGS = 600;

// In-memory global buffer (persists across route navigation)
let globalLogs: LogMessage[] = [];
let hasLoadedFromStorage = false;

function isHeartbeat(m: any): boolean {
  if (!m) return false;
  if (m.heartbeat) return true;
  if (m.type === "heartbeat" || m.level === "heartbeat") return true;
  if (typeof m.message === "string" && m.message.includes('"type":"heartbeat"')) return true;
  return false;
}

function loadFromStorage(): LogMessage[] {
  if (hasLoadedFromStorage && globalLogs.length > 0) return globalLogs;
  if (typeof window !== "undefined") {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          globalLogs = parsed.filter((item) => !isHeartbeat(item) && !isHeartbeat(item?.extra));
          hasLoadedFromStorage = true;
          return globalLogs;
        }
      }
    } catch (e) {
      console.error("Failed to read sessionStorage logs", e);
    }
  }
  hasLoadedFromStorage = true;
  return globalLogs;
}

function persistLogs(logs: LogMessage[]) {
  globalLogs = logs.filter((item) => !isHeartbeat(item) && !isHeartbeat(item?.extra)).slice(-MAX_LOGS);
  if (typeof window !== "undefined") {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(globalLogs));
    } catch (e) {}
  }
}

export function clearAllLogs() {
  globalLogs = [];
  hasLoadedFromStorage = true;
  if (typeof window !== "undefined") {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }
  listeners.forEach((l) => l([]));
}

// Active subscribers for log updates
const listeners = new Set<(logs: LogMessage[]) => void>();

// Singleton EventSource so logs are not lost during route transitions
let activeEventSource: EventSource | null = null;
let activeSubscribersCount = 0;
let isConnectedGlobal = false;
const connectionListeners = new Set<(connected: boolean) => void>();

function getOrCreateEventSource() {
  if (typeof window === "undefined") return;
  if (activeEventSource && activeEventSource.readyState !== EventSource.CLOSED) {
    return;
  }

  try {
    const es = new EventSource("http://127.0.0.1:28129/stream");
    activeEventSource = es;

    es.onopen = () => {
      isConnectedGlobal = true;
      connectionListeners.forEach((l) => l(true));

      const logs = loadFromStorage();
      const lastMsg = logs.length > 0 ? logs[logs.length - 1].message : "";
      if (!lastMsg.includes("Đã kết nối với Local Python Engine")) {
        const connMsg: LogMessage = {
          timestamp: formatVietnamTime(),
          type: "info",
          message: "Đã kết nối với Local Python Engine (SSE Stream)",
        };
        const next = [...logs, connMsg];
        persistLogs(next);
        listeners.forEach((l) => l(next));
      }
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (isHeartbeat(data)) return;

        window.dispatchEvent(new CustomEvent("local_engine_event", { detail: data }));

        const currentLogs = loadFromStorage();
        const newMsg: LogMessage = {
          timestamp: data.time || formatVietnamTime(),
          type: (data.level || data.type || "info") as any,
          message: data.message || JSON.stringify(data),
          uid: data.uid,
          extra: data,
        };

        const next = [...currentLogs, newMsg].slice(-MAX_LOGS);
        persistLogs(next);
        listeners.forEach((l) => l(next));
      } catch (e) {
        console.error("SSE parse error", e);
      }
    };

    es.onerror = () => {
      isConnectedGlobal = false;
      connectionListeners.forEach((l) => l(false));
    };
  } catch (err) {
    console.error("Failed to initialize SSE EventSource:", err);
  }
}

export function useLocalSSE(enabled = true) {
  const [logs, setLogs] = useState<LogMessage[]>(() => loadFromStorage());
  const [connected, setConnected] = useState<boolean>(() => isConnectedGlobal);

  useEffect(() => {
    if (!enabled) return;

    activeSubscribersCount++;
    getOrCreateEventSource();

    // Sync initial state
    setLogs([...loadFromStorage()]);
    setConnected(isConnectedGlobal);

    const logListener = (updatedLogs: LogMessage[]) => {
      setLogs([...updatedLogs]);
    };

    const connListener = (status: boolean) => {
      setConnected(status);
    };

    listeners.add(logListener);
    connectionListeners.add(connListener);

    return () => {
      listeners.delete(logListener);
      connectionListeners.delete(connListener);
      activeSubscribersCount = Math.max(0, activeSubscribersCount - 1);
    };
  }, [enabled]);

  const clearLogs = () => {
    clearAllLogs();
  };

  return { logs, connected, clearLogs };
}
