import { Account } from "@/types/account";
import { PageHistoryItem } from "@/types/history";
import { UserProfile } from "@/types/auth";
import { parseToVietnamDate } from "@/lib/date-utils";

export function percentage(value: number, total: number) {
  return total > 0 ? Math.min(100, Math.max(0, value / total * 100)) : 0;
}

export function dashboardStats(accounts: Account[], pages: PageHistoryItem[]) {
  // Unknown/unlogged accounts are not implicitly counted as failed.
  const live = accounts.filter(a => a.status === "live" && a.login_status === "logged_in").length;
  const failed = accounts.filter(a => a.status === "die" || a.login_status === "failed").length;
  return {
    accounts: accounts.length, live, failed, availability: percentage(live, accounts.length),
    pages: pages.length,
    success: pages.filter(p => p.status === "SUCCESS").length,
    pageFailed: pages.filter(p => p.status === "FAILED").length,
  };
}

export function licenseState(profile: UserProfile | null, hwid: string, now = Date.now()) {
  const expiry = parseToVietnamDate(profile?.expired_at);
  const expired = profile?.status === "expired" || (!!expiry && expiry.getTime() <= now);
  const days = expiry ? Math.max(0, Math.ceil((expiry.getTime() - now) / 86400000)) : null;
  const validHwid = /^[a-f0-9]{64}$/i.test(hwid) && hwid === profile?.hwid;
  const allowed = profile?.status === "approved" && !expired && validHwid && (!profile.expired_at || !!expiry);
  return { expired, days, validHwid, allowed, soon: allowed && days !== null && days <= 7 };
}
