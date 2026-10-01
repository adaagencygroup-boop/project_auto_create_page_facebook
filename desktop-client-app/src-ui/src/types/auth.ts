export type AccountStatus = "pending" | "approved" | "banned" | "locked" | "rejected" | "expired";
export type UserRole = "admin" | "user" | string;

export interface DecodedToken {
  sub?: string;
  role?: string;
  uid?: number;
  exp?: number;
  iat?: number;
  [key: string]: any;
}

export interface UserProfile {
  id: number;
  username: string;
  contact_info: string;
  hwid?: string | null;
  role: UserRole;
  status: AccountStatus | string;
  expired_at?: string | null;
  created_at?: string | null;
  days_remaining: number;
  total_days: number;
  used_days: number;
  used_percent: number;
}

export interface SupportInfo {
  telegram: string;
  zalo: string;
  hotline?: string;
}

export interface AuthEventData {
  action: "approved" | "pending" | "banned" | "locked" | "rejected" | "deleted" | "extended" | "unbanned" | "hwid_reset" | "updated" | "expired" | "ping" | "connected" | string;
  username?: string;
  access_token?: string;
  message?: string;
  id?: number;
  type?: string;
  timestamp?: string;
  created_at?: string;
}

export interface VerifyLicenseResponse {
  access_token?: string;
  token_type?: string;
  status?: AccountStatus | string;
  message?: string;
  user_id?: number;
  username?: string;
}
