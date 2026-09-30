function getVpsBase(): string {
  const fromEnv = process.env.NEXT_PUBLIC_VPS_API_URL?.trim().replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  if (typeof window !== "undefined" && window.location.hostname) {
    return `http://${window.location.hostname}:8000`;
  }
  return "http://127.0.0.1:8000";
}

export interface User {
  id: number;
  username: string;
  contact_info: string;
  hwid: string | null;
  role: string;
  status: string;
  expired_at: string | null;
  created_at: string;
  days_remaining: number | null;
  // Login session info
  last_login_at: string | null;
  last_login_ip: string | null;
  // HWID reset tracking
  last_hwid_reset_at?: string | null;
}

export interface UserSession {
  id: number;
  user_id: number;
  ip_address: string | null;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  login_at: string;
  last_active_at: string;
  is_active: boolean;
  logout_at: string | null;
}

export interface UserSessionSummary {
  last_login_at: string | null;
  last_login_ip: string | null;
  last_device_type: string | null;
  last_browser: string | null;
  last_os: string | null;
  active_sessions_count: number;
  total_sessions: number;
  sessions: UserSession[];
}

export interface Notification {
  id: number;
  user_id: number | null;
  type: string;
  target?: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: number;
  admin_username: string;
  admin_role: string;
  action_type: string;
  target_username: string | null;
  target_uid: number | null;
  target_role: string | null;
  change_detail: string | null;
  result: string;
  error_message: string | null;
  ip_address: string | null;
  user_agent: string | null;
  note: string | null;
  created_at: string;
}

export interface Stats {
  total_users: number;
  pending: number;
  approved: number;
  banned: number;
  expiring_soon: number;
  unread_notifications: number;
}

async function fetchApi(path: string, options?: RequestInit) {
  const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
  const res = await fetch(`${getVpsBase()}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API Error");
  }
  return res.json();
}

export interface AdminMe {
  id: number;
  username: string;
  role: string;
  contact_info: string;
  status: string;
  created_at: string | null;
  last_login_at?: string | null;
  last_login_ip?: string | null;
}

export const api = {
  adminLogin: (username: string, password: string) =>
    fetchApi(`/api/v1/admin/login?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`, { method: "POST" }),

  getAdminMe: (): Promise<AdminMe> =>
    fetchApi("/api/v1/admin/me"),

  getStats: (): Promise<Stats> => fetchApi("/api/v1/admin/stats"),

  getUsers: (status?: string): Promise<User[]> =>
    fetchApi(`/api/v1/admin/users${status ? `?status_filter=${status}` : ""}`),

  getAdmins: (status?: string): Promise<User[]> =>
    fetchApi(`/api/v1/admin/admins${status ? `?status_filter=${status}` : ""}`),

  approveUser: (id: number, days: number) =>
    fetchApi(`/api/v1/admin/users/${id}/approve`, { method: "PUT", body: JSON.stringify({ days }) }),

  extendUser: (id: number, days: number) =>
    fetchApi(`/api/v1/admin/users/${id}/extend`, { method: "PUT", body: JSON.stringify({ days }) }),

  banUser: (id: number) =>
    fetchApi(`/api/v1/admin/users/${id}/ban`, { method: "PUT" }),

  createUser: (payload: { username: string; password: string; contact_info: string; days: number; status: string; role?: string }) =>
    fetchApi("/api/v1/admin/users", { method: "POST", body: JSON.stringify(payload) }),

  editUser: (id: number, payload: { contact_info?: string; days?: number; password?: string; status?: string; role?: string }) =>
    fetchApi(`/api/v1/admin/users/${id}`, { method: "PUT", body: JSON.stringify(payload) }),

  unbanUser: (id: number) =>
    fetchApi(`/api/v1/admin/users/${id}/unban`, { method: "PUT" }),

  deleteUser: (id: number) =>
    fetchApi(`/api/v1/admin/users/${id}`, { method: "DELETE" }),

  rejectUser: (id: number) =>
    fetchApi(`/api/v1/admin/users/${id}/reject`, { method: "PUT" }),

  resetHwid: (id: number) =>
    fetchApi(`/api/v1/admin/users/${id}/hwid`, { method: "DELETE", body: JSON.stringify({ reason: "User request" }) }),

  getNotifications: (unreadOnly = false, target: string = "admin"): Promise<Notification[]> =>
    fetchApi(`/api/v1/admin/notifications?unread_only=${unreadOnly}&target=${encodeURIComponent(target)}`),

  markRead: (id: number) =>
    fetchApi(`/api/v1/admin/notifications/${id}/read`, { method: "PUT" }),

  markAllRead: () =>
    fetchApi("/api/v1/admin/notifications/read-all", { method: "PUT" }),

  getUserSessions: (userId: number): Promise<UserSessionSummary> =>
    fetchApi(`/api/v1/auth/user-sessions/${userId}`),

  getMySessions: (): Promise<UserSessionSummary> =>
    fetchApi("/api/v1/auth/my-sessions"),

  changePassword: (payload: { old_password: string; new_password: string; username?: string }): Promise<{ success: boolean; message: string }> =>
    fetchApi("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getActivityLogs: (limit = 200): Promise<ActivityLog[]> =>
    fetchApi(`/api/v1/admin/activity-logs?limit=${limit}`),
};

