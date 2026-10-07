import { getAuthToken, getAuthUser } from "@/lib/auth";
import { formatApiError, getVpsBase } from "@/lib/api_client";
import type { Account } from "@/types/account";
import type { UserProfile } from "@/types/auth";
import type { PageHistoryItem } from "@/types/history";

// Strict, cancellable reads scoped to M01. The shared API client stays unchanged.
function headers(local = false): Record<string, string> {
  const result: Record<string, string> = { "Content-Type": "application/json" };
  const token = getAuthToken();
  const user = getAuthUser();
  if (token) result.Authorization = `Bearer ${token}`;
  if (local && user) result["X-Owner-Username"] = user;
  return result;
}

async function read(url: string, signal: AbortSignal, local = false) {
  const response = await fetch(url, { headers: headers(local), signal });
  const data = await response.json();
  if (response.status === 401 && data?.detail === "SESSION_REVOKED") {
    window.dispatchEvent(new CustomEvent("auth_session_revoked"));
  }
  if (!response.ok) throw new Error(formatApiError(data));
  return data;
}

export const dashboardApi = {
  getProfile(signal: AbortSignal): Promise<UserProfile> {
    const user = getAuthUser();
    const query = user ? `?username=${encodeURIComponent(user)}` : "";
    return read(`${getVpsBase()}/api/v1/auth/me${query}`, signal);
  },
  async getData(signal: AbortSignal): Promise<{ accounts: Account[]; pages: PageHistoryItem[]; hwid: string }> {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    const base = typeof window !== "undefined" ? "/local-api" : "http://127.0.0.1:28129";
    const [accounts, pages, device] = await Promise.all([
      read(`${base}/accounts${query}`, signal, true),
      read(`${base}/pages/history${query}`, signal, true),
      read(`${base}/hwid`, signal, true),
    ]);
    if (!Array.isArray(accounts) || !Array.isArray(pages)) throw new Error("Dữ liệu thống kê không hợp lệ");
    return { accounts, pages, hwid: device?.hwid ?? "" };
  },
};
