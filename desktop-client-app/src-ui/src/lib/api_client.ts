function getVpsBase(): string {
  if (process.env.NEXT_PUBLIC_VPS_API_URL) return process.env.NEXT_PUBLIC_VPS_API_URL;
  if (typeof window !== "undefined" && window.location.hostname) {
    return `http://${window.location.hostname}:8000`;
  }
  return "http://localhost:8000";
}
const LOCAL_ENGINE_BASE = "http://127.0.0.1:28129";

export interface Account {
  id?: number;
  uid: string;
  profile_name?: string;
  password?: string;
  two_fa?: string;
  twofa_secret?: string;
  cookie?: string;
  token?: string;
  email?: string;
  pass_mail?: string;
  passmail?: string;
  mail_recovery?: string;
  mailkhoiphuc?: string;
  token_hotmail?: string;
  tokenhotmail?: string;
  client_id?: string;
  proxy?: string;
  status?: string;
  created_pages_count?: number;
}

export interface CreatePageItem {
  uid: string;
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
}

export interface CreatePageRequest {
  pages: CreatePageItem[];
  target_admin_uid: string;
  threads?: number;
  delay_min?: number;
  delay_max?: number;
  repeat_count?: number;
  country_code?: string;
}

function formatApiError(data: any): string {
  if (!data) return "Lỗi không xác định";
  let detail = data.detail ?? data.message ?? data;
  if (Array.isArray(detail)) {
    return detail.map((item: any) => item.msg || item.message || JSON.stringify(item)).join(", ");
  }
  if (typeof detail === "object" && detail !== null) {
    return JSON.stringify(detail);
  }
  return String(detail);
}

export const vpsApi = {
  register: (username: string, password: string, contactInfo: string, hwid?: string) =>
    fetch(`${getVpsBase()}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, contact_info: contactInfo, hwid }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) {
        throw new Error(formatApiError(data));
      }
      return data;
    }),

  verifyLicense: (username: string, password: string, hwid: string) =>
    fetch(`${getVpsBase()}/api/v1/auth/verify-license`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, hwid }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) {
        const detailStr = formatApiError(data);
        if (detailStr.includes("ACCOUNT_PENDING")) return { status: "pending" };
        if (detailStr.includes("ACCOUNT_BANNED") || detailStr.includes("ACCOUNT_REJECTED")) return { status: "banned" };
        if (detailStr.includes("LICENSE_EXPIRED")) throw new Error("Bản quyền của bạn đã hết hạn. Vui lòng liên hệ Admin gia hạn.");
        if (detailStr.includes("ERR_HWID_MISMATCH")) throw new Error("Tài khoản đang được liên kết với máy trạm khác (HWID không khớp).");
        if (detailStr.includes("Invalid credentials")) throw new Error("Tài khoản hoặc mật khẩu không chính xác.");
        throw new Error(detailStr || "Xác thực bản quyền không thành công");
      }
      return data;
    }),

  heartbeat: (token: string, hwid: string) =>
    fetch(`${getVpsBase()}/api/v1/auth/heartbeat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ hwid }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),
};

export const localApi = {
  checkHealth: () =>
    fetch(`${LOCAL_ENGINE_BASE}/health`).then((r) => r.json()),

  getHwid: (): Promise<{ hwid: string }> =>
    fetch(`${LOCAL_ENGINE_BASE}/hwid`).then((r) => r.json()),

  importAccounts: (accounts: Account[]) =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accounts }),
    }).then((r) => r.json()),

  getAccounts: (): Promise<Account[]> =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts`).then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    }).catch(() => []),

  addOrUpdateSingleAccount: (account: Partial<Account> & { uid: string }) =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts/single`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(account),
    }).then((r) => r.json()),

  getAccountDetail: (uid: string) =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts/${encodeURIComponent(uid)}`).then((r) => r.json()),

  deleteAccount: (uid: string) =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts/${encodeURIComponent(uid)}`, { method: "DELETE" }).then((r) => r.json()),

  bulkDeleteAccounts: (uids: string[]) =>
    fetch(`${LOCAL_ENGINE_BASE}/accounts/bulk-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uids }),
    }).then((r) => r.json()),

  openLiveBrowser: (uid: string) =>
    fetch(`${LOCAL_ENGINE_BASE}/tasks/open-browser`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid }),
    }).then((r) => r.json()),

  startPageCreation: (payload: CreatePageRequest) =>
    fetch(`${LOCAL_ENGINE_BASE}/tasks/start`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  stopPageCreation: () =>
    fetch(`${LOCAL_ENGINE_BASE}/tasks/stop`, {
      method: "POST",
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  getHistory: () =>
    fetch(`${LOCAL_ENGINE_BASE}/pages/history`).then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    }).catch(() => []),

  saveSetting: (key: string, value: string) =>
    fetch(`${LOCAL_ENGINE_BASE}/settings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    }).then((r) => r.json()),
};

