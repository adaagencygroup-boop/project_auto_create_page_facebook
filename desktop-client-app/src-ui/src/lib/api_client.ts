import { getAuthToken, getAuthUser } from "./auth";
import { UserProfile, SupportInfo } from "@/types/auth";
import { Account } from "@/types/account";
import { CreatePageItem, CreatePageRequest } from "@/types/creator";

export type {
  Account,
  CreatePageItem,
  CreatePageRequest,
  UserProfile,
  SupportInfo,
};


export function getVpsBase(): string {
  const fromEnv = process.env.NEXT_PUBLIC_VPS_API_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  return "http://127.0.0.1:8000";
}

function getLocalEngineBase(): string {
  if (typeof window !== "undefined") {
    if (
      (window as any).__TAURI__ ||
      window.location.protocol === "tauri:" ||
      window.location.protocol === "file:" ||
      process.env.NODE_ENV === "production"
    ) {
      return "http://127.0.0.1:28129";
    }
    return "/local-api";
  }
  return "http://127.0.0.1:28129";
}


export const FIELD_LABEL_MAP: Record<string, string> = {
  threads: "Số luồng",
  target_admin_uid: "UID Admin nhận quyền",
  delay_min: "Độ trễ tối thiểu (Min)",
  delay_max: "Độ trễ tối đa (Max)",
  repeat_count: "Số vòng lặp",
  country_code: "Mã quốc gia",
  page_name: "Tên Fanpage",
  phone: "Số điện thoại",
  email: "Địa chỉ Email",
  address: "Địa chỉ",
  pages: "Danh sách Fanpage",
  uids: "Danh sách tài khoản",
  username: "Tên đăng nhập",
  password: "Mật khẩu",
  contact_info: "Thông tin liên hệ",
  gemini_api_key: "Gemini API Key",
  gemini_model: "Model AI Gemini",
  batch_id: "Mã đợt tạo (Batch ID)",
};

export function translateErrorMessage(msg: string): string {
  if (!msg) return "Dữ liệu không hợp lệ";
  const trimmed = msg.trim();

  if (/input should be a valid integer/i.test(trimmed)) {
    return "Yêu cầu nhập số nguyên hợp lệ (không chứa chữ hoặc số thập phân)";
  }
  if (/input should be a valid number/i.test(trimmed)) {
    return "Yêu cầu nhập giá trị số hợp lệ";
  }
  if (/field required/i.test(trimmed)) {
    return "Thông tin bắt buộc, không được để trống";
  }
  if (/input should be a valid string/i.test(trimmed)) {
    return "Dữ liệu phải là chuỗi văn bản";
  }
  if (/input should be a valid list/i.test(trimmed)) {
    return "Dữ liệu phải ở dạng danh sách hợp lệ";
  }
  if (/input should be a valid boolean/i.test(trimmed)) {
    return "Giá trị phải là Đúng/Sai hợp lệ";
  }
  const minMatch = trimmed.match(/string should have at least (\d+) characters/i);
  if (minMatch) {
    return `Độ dài tối thiểu phải từ ${minMatch[1]} ký tự trở lên`;
  }
  const maxMatch = trimmed.match(/string should have at most (\d+) characters/i);
  if (maxMatch) {
    return `Độ dài tối đa không được vượt quá ${maxMatch[1]} ký tự`;
  }
  if (/value error,\s*/i.test(trimmed)) {
    const rawVal = trimmed.replace(/value error,\s*/i, "");
    return `Giá trị không hợp lệ: ${translateErrorMessage(rawVal)}`;
  }
  if (/failed to fetch/i.test(trimmed) || /networkerror/i.test(trimmed) || /load failed/i.test(trimmed)) {
    return "Không thể kết nối đến máy chủ Local Engine. Vui lòng kiểm tra ứng dụng";
  }
  if (/engine offline/i.test(trimmed)) {
    return "Dịch vụ Local Engine chưa sẵn sàng hoặc đã bị tắt";
  }
  if (/unauthorized/i.test(trimmed)) {
    return "Phiên làm việc đã hết hạn. Vui lòng đăng nhập lại";
  }
  if (/session_revoked/i.test(trimmed)) {
    return "Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại";
  }
  return trimmed;
}

export function formatApiError(data: any): string {
  if (!data) return "Lỗi không xác định";
  let detail = data.detail ?? data.message ?? data;

  if (Array.isArray(detail)) {
    return detail
      .map((item: any) => {
        if (!item || typeof item !== "object") return translateErrorMessage(String(item));
        const loc = Array.isArray(item.loc) ? item.loc : [];
        const rawField = loc[loc.length - 1];
        const fieldName = rawField && typeof rawField === "string" ? (FIELD_LABEL_MAP[rawField] || rawField) : "";
        const rawMsg = item.msg || item.message || JSON.stringify(item);
        const translatedMsg = translateErrorMessage(rawMsg);
        return fieldName ? `Trường '${fieldName}': ${translatedMsg}` : translatedMsg;
      })
      .join(", ");
  }

  if (typeof detail === "object" && detail !== null) {
    if (detail.msg || detail.message) {
      return translateErrorMessage(detail.msg || detail.message);
    }
    return JSON.stringify(detail);
  }

  return translateErrorMessage(String(detail));
}
async function fetchVpsApi(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status === 401) {
    const data = await response.clone().json().catch(() => null);
    if (data?.detail === "SESSION_REVOKED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("auth_session_revoked"));
    }
  }
  return response;
}

export const vpsApi = {
  register: (username: string, password: string, contactInfo: string, hwid?: string) =>
    fetchVpsApi(`${getVpsBase()}/api/v1/auth/register`, {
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
    fetchVpsApi(`${getVpsBase()}/api/v1/auth/verify-license`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, hwid }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) {
        const detailStr = formatApiError(data);
        if (detailStr.includes("ACCOUNT_PENDING")) return { status: "pending" };
        if (detailStr.includes("ACCOUNT_REJECTED")) return { status: "rejected" };
        if (detailStr.includes("ACCOUNT_BANNED")) return { status: "banned" };
        if (detailStr.includes("ACCOUNT_NOT_FOUND")) throw new Error("Tài khoản không tồn tại trên hệ thống.");
        if (detailStr.includes("INVALID_PASSWORD")) throw new Error("Mật khẩu không chính xác.");
        if (detailStr.includes("LICENSE_EXPIRED")) throw new Error("Bản quyền của bạn đã hết hạn. Vui lòng liên hệ Admin gia hạn.");
        if (detailStr.includes("ERR_HWID_MISMATCH")) throw new Error("Tài khoản đang được liên kết với máy trạm khác (HWID không khớp).");
        if (detailStr.includes("Invalid credentials")) throw new Error("Tài khoản hoặc mật khẩu không chính xác.");
        throw new Error(detailStr || "Xác thực bản quyền không thành công");
      }
      return data;
    }),

  getMyProfile: (username?: string | null, token?: string | null): Promise<UserProfile> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const authToken = token || getAuthToken();
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    const targetUser = username || getAuthUser();
    const url = targetUser
      ? `${getVpsBase()}/api/v1/auth/me?username=${encodeURIComponent(targetUser)}`
      : `${getVpsBase()}/api/v1/auth/me`;

    return fetchVpsApi(url, { method: "GET", headers }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  changePassword: (old_password: string, new_password: string, username?: string | null, token?: string | null) => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const authToken = token || getAuthToken();
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    const targetUser = username || getAuthUser();

    return fetchVpsApi(`${getVpsBase()}/api/v1/auth/change-password`, {
      method: "POST",
      headers,
      body: JSON.stringify({ username: targetUser, old_password, new_password }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  getSupportInfo: (): Promise<SupportInfo> =>
    fetchVpsApi(`${getVpsBase()}/api/v1/auth/support-info`).then(async (r) => {
      if (!r.ok) return { telegram: "https://t.me/PageForge_Support", zalo: "0987654321", hotline: "0987 654 321 (24/7)" };
      return r.json();
    }).catch(() => ({
      telegram: "https://t.me/PageForge_Support",
      zalo: "0987654321",
      hotline: "0987 654 321 (24/7)"
    })),

  heartbeat: (token: string, hwid: string) =>
    fetchVpsApi(`${getVpsBase()}/api/v1/auth/heartbeat`, {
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

  getNotifications: (username?: string | null, token?: string | null, unreadOnly: boolean = false): Promise<any[]> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const authToken = token || getAuthToken();
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    const targetUser = username || getAuthUser();
    const params = new URLSearchParams();
    if (targetUser) params.set("username", targetUser);
    if (unreadOnly) params.set("unread_only", "true");

    return fetchVpsApi(`${getVpsBase()}/api/v1/auth/notifications?${params.toString()}`, {
      method: "GET",
      headers,
    }).then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    }).catch(() => []);
  },

  markNotificationRead: (notifId: number): Promise<{ marked: boolean }> =>
    fetchVpsApi(`${getVpsBase()}/api/v1/auth/notifications/${notifId}/read`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  markAllNotificationsRead: (username?: string | null, token?: string | null): Promise<{ marked: boolean }> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const authToken = token || getAuthToken();
    if (authToken) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    const targetUser = username || getAuthUser();
    const url = targetUser
      ? `${getVpsBase()}/api/v1/auth/notifications/read-all?username=${encodeURIComponent(targetUser)}`
      : `${getVpsBase()}/api/v1/auth/notifications/read-all`;

    return fetchVpsApi(url, {
      method: "PUT",
      headers,
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },
};

function getLocalHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const user = getAuthUser();
  if (user) {
    headers["X-Owner-Username"] = user;
  }
  return headers;
}

export const localApi = {
  checkHealth: () =>
    fetch(`${getLocalEngineBase()}/health`, {
      headers: getLocalHeaders(),
    }).then((r) => r.json()),

  getCachedHwid: (): string => {
    if (typeof window !== "undefined") {
      try {
        const cached = localStorage.getItem("fb_automator_hwid");
        if (cached && cached.trim() && !cached.includes("HWID-8F3K44")) {
          return cached.trim();
        }
      } catch (_) {}
    }
    return "";
  },

  getHwid: async (maxRetries = 35, delayMs = 300): Promise<{ hwid: string }> => {
    let lastError: any = null;
    const base = getLocalEngineBase();

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2500);

        const r = await fetch(`${base}/hwid`, {
          headers: getLocalHeaders(),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (r.ok) {
          const data = await r.json();
          if (
            data &&
            data.hwid &&
            typeof data.hwid === "string" &&
            data.hwid.trim() &&
            data.hwid !== "UNKNOWN"
          ) {
            const cleanHwid = data.hwid.trim();
            if (typeof window !== "undefined") {
              try {
                localStorage.setItem("fb_automator_hwid", cleanHwid);
              } catch (_) {}
            }
            return { hwid: cleanHwid };
          }
        }
      } catch (err) {
        lastError = err;
      }

      if (attempt < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    throw lastError || new Error("Không thể kết nối đến Local Engine để nhận diện HWID");
  },

  importAccounts: (accounts: Account[], checkStatus = false): Promise<{ imported: number; errors: Array<{ uid: string; error: string }>; checking: number }> => {
    const user = getAuthUser();
    return fetch(`${getLocalEngineBase()}/accounts/import`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ accounts, check_status: checkStatus, owner_username: user }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  getAccounts: (): Promise<Account[]> => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/accounts${query}`, {
      headers: getLocalHeaders(),
    }).then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    }).catch(() => []);
  },

  checkAccountStatuses: (uids: string[]): Promise<{ statuses: Record<string, "live" | "die">; live: number; die: number }> => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/accounts/check-status${query}`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ uids }),
    }).then(async (r) => {
      const data = await r.json();
      if (r.status === 405) throw new Error("Local Engine đang chạy phiên cũ. Hãy khởi động lại Local Engine rồi thử lại.");
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  addOrUpdateSingleAccount: (account: Partial<Account> & { uid: string }) => {
    const user = getAuthUser();
    return fetch(`${getLocalEngineBase()}/accounts/single`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ ...account, owner_username: user }),
    }).then((r) => r.json());
  },

  getAccountDetail: (uid: string): Promise<Account> => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/accounts/${encodeURIComponent(uid)}${query}`, {
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  deleteAccount: (uid: string) => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/accounts/${encodeURIComponent(uid)}${query}`, {
      method: "DELETE",
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  bulkDeleteAccounts: (uids: string[]) => {
    const user = getAuthUser();
    return fetch(`${getLocalEngineBase()}/accounts/bulk-delete`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ uids, owner_username: user }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  openLiveBrowser: (uid: string) =>
    fetch(`${getLocalEngineBase()}/tasks/open-browser`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ uid }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  loginAccounts: (uids: string[], threads: number) => {
    const user = getAuthUser();
    return fetch(`${getLocalEngineBase()}/tasks/login`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ uids, threads, owner_username: user }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  startPageCreation: (payload: CreatePageRequest) => {
    const user = getAuthUser();
    return fetch(`${getLocalEngineBase()}/tasks/start`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ ...payload, owner_username: user }),
    }).then(async (r) => {
      const data = await r.json();
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    });
  },

  pausePageCreation: () =>
    fetch(`${getLocalEngineBase()}/tasks/pause`, {
      method: "POST",
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 404) {
          throw new Error("Local Engine chưa cập nhật tính năng Tạm dừng. Vui lòng khởi động lại Engine!");
        }
        throw new Error(formatApiError(data));
      }
      return data;
    }),

  resumePageCreation: () =>
    fetch(`${getLocalEngineBase()}/tasks/resume`, {
      method: "POST",
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        if (r.status === 404) {
          throw new Error("Local Engine chưa cập nhật tính năng Tiếp tục. Vui lòng khởi động lại Engine!");
        }
        throw new Error(formatApiError(data));
      }
      return data;
    }),

  getTaskStatus: (): Promise<{
    running: boolean;
    paused?: boolean;
    stopped?: boolean;
    pages?: CreatePageItem[];
    target_admin_uid?: string;
    total_pages?: number;
    repeat_count?: number;
    threads?: number;
    start_time?: number;
    batch_id?: string;
    finished_time?: number;
    owner_username?: string;
  }> => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/tasks/status${query}`, {
      headers: getLocalHeaders(),
    })
      .then(async (r) => {
        if (!r.ok) return { running: false };
        const data = await r.json().catch(() => ({ running: false }));
        return data || { running: false };
      })
      .catch(() => ({ running: false }));
  },

  stopPageCreation: () =>
    fetch(`${getLocalEngineBase()}/tasks/stop`, {
      method: "POST",
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  stopCreatePages: () =>
    fetch(`${getLocalEngineBase()}/tasks/stop`, {
      method: "POST",
      headers: getLocalHeaders(),
    }).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(formatApiError(data));
      return data;
    }),

  getHistory: () => {
    const user = getAuthUser();
    const query = user ? `?owner_username=${encodeURIComponent(user)}` : "";
    return fetch(`${getLocalEngineBase()}/pages/history${query}`, {
      headers: getLocalHeaders(),
    }).then(async (r) => {
      if (!r.ok) return [];
      const data = await r.json();
      return Array.isArray(data) ? data : [];
    }).catch(() => []);
  },

  getSettings: (): Promise<Record<string, string>> =>
    fetch(`${getLocalEngineBase()}/settings`, {
      headers: getLocalHeaders(),
    }).then(async (r) => {
      if (!r.ok) return {};
      const data = await r.json();
      return data || {};
    }).catch(() => ({})),

  saveSetting: (key: string, value: string) =>
    fetch(`${getLocalEngineBase()}/settings`, {
      method: "POST",
      headers: getLocalHeaders(),
      body: JSON.stringify({ key, value }),
    }).then((r) => r.json()),
};
