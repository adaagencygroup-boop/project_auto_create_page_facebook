export interface PageHistoryItem {
  id: number;
  creator_fb_uid: string;
  shared_admin_uid: string;
  page_name: string;
  page_category?: string | null;
  page_url?: string | null;
  status: "SUCCESS" | "FAILED" | "PARTIAL" | string;
  log_detail?: string | null;
  created_at: string;
}

export interface HistoryStats {
  total: number;
  success: number;
  failed: number;
  partial?: number;
  creators_count: number;
}
