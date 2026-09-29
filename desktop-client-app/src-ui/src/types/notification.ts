/**
 * Notification TypeScript Definitions matching backend VPS & Local schemas.
 * (vps-license-server/app/schemas/admin_schema.py -> NotificationResponse)
 */

export type NotificationType =
  | "LICENSE_EXTENDED"
  | "LICENSE_WARNING"
  | "PROXY_WARNING"
  | "SYSTEM_UPDATE"
  | "CAMPAIGN_COMPLETED"
  | "ACCOUNT_ALERT"
  | "NEW_REGISTRATION"
  | "RESET_HWID_REQUEST"
  | string;

export interface NotificationItem {
  id: number;
  user_id?: number | null;
  type: NotificationType;
  title?: string;
  tag?: string;
  message: string;
  is_read: boolean;
  created_at: string; // ISO 8601 String: e.g. "2024-10-25T08:30:00Z"
}
