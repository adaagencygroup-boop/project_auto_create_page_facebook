"use client";

import { useEffect, useRef, useState } from "react";
import { vpsApi } from "@/lib/api_client";
import { dashboardApi } from "../_lib/api";
import { clearAuthSession } from "@/lib/auth";
import { dashboardStats, licenseState } from "../_lib/dashboard";
import { SupportInfo, UserProfile } from "@/types/auth";
import { useLocalSSE } from "@/hooks/useLocalSSE";

export function useDashboard() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hwid, setHwid] = useState("");
  const [stats, setStats] = useState(() => dashboardStats([], []));
  const [support, setSupport] = useState<SupportInfo | null>(null);
  const [busy, setBusy] = useState(true);
  const [offline, setOffline] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [warning, setWarning] = useState("");
  const [now, setNow] = useState(Date.now());
  const refresh = useRef<() => void>(() => {});
  useLocalSSE();

  useEffect(() => {
    let mounted = true;
    let running = false;
    let queued = false;
    let controller: AbortController | null = null;
    let release: ReturnType<typeof setTimeout> | undefined;
    let schedule: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      if (running) { queued = true; return; }
      running = true;
      setBusy(true);
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 5000);
      const started = Date.now();
      try {
        const [server, local] = await Promise.allSettled([
          dashboardApi.getProfile(controller.signal),
          dashboardApi.getData(controller.signal),
        ]);
        if (!mounted) return;
        if (server.status === "fulfilled") {
          const p = server.value;
          if (["pending", "rejected", "banned", "locked"].includes(p.status)) {
            const route = p.status === "banned" || p.status === "locked" ? "lock-account" : p.status;
            localStorage.setItem(`${route === "lock-account" ? "locked" : route}_username`, p.username);
            clearAuthSession(false);
            window.location.replace(`/${route}`);
            return;
          }
          setProfile(p);
        }
        if (server.status === "rejected" || local.status === "rejected") {
          setOffline(true);
        } else {
          setHwid(local.value.hwid);
          setStats(dashboardStats(local.value.accounts, local.value.pages));
          setUpdatedAt(new Date());
          setOffline(false);
        }
      } catch {
        if (mounted) setOffline(true);
      } finally {
        clearTimeout(timeout);
        if (mounted) release = setTimeout(() => {
          running = false;
          setBusy(false);
          if (queued) { queued = false; void load(); }
        }, Math.max(0, 1000 - (Date.now() - started)));
      }
    };
    refresh.current = () => { if (!running) void load(); };
    const sync = () => {
      if (schedule) return;
      schedule = setTimeout(() => { schedule = undefined; void load(); }, 500);
    };
    const serverEvent = (event: Event) => {
      const data = (event as CustomEvent).detail;
      if (data?.message && (/warning|alert|error/i.test(data.type ?? "") || data.action === "notification")) setWarning(data.message);
      if (data?.action === "expired" || data?.status === "expired") setProfile(p => p ? { ...p, status: "expired" } : p);
      sync();
    };
    void load();
    vpsApi.getSupportInfo().then(data => { if (mounted) setSupport(data); });
    vpsApi.getNotifications(undefined, undefined, true).then(items => {
      const alert = items.find(item => /warning|alert/i.test(item.type ?? ""));
      if (mounted && alert?.message) setWarning(alert.message);
    });
    const poll = setInterval(sync, 30000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    window.addEventListener("local_engine_event", sync);
    window.addEventListener("vps_realtime_event", serverEvent);
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      mounted = false;
      controller?.abort();
      clearTimeout(release);
      clearTimeout(schedule);
      clearInterval(poll);
      clearInterval(clock);
      window.removeEventListener("local_engine_event", sync);
      window.removeEventListener("vps_realtime_event", serverEvent);
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
      refresh.current = () => {};
    };
  }, []);
  const license = licenseState(profile, hwid, now);
  return { profile, hwid, stats, support, busy, offline, updatedAt, warning, license, refresh: () => refresh.current() };
}
