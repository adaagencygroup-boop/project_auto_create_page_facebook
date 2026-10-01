export interface CreatePageItem {
  uid: string;
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
  loop_round?: number;
  owner_username?: string;
}

export interface CreatePageRequest {
  pages: CreatePageItem[];
  target_admin_uid: string;
  threads?: number;
  delay_min?: number;
  delay_max?: number;
  repeat_count?: number;
  country_code?: string;
  batch_id?: string;
  owner_username?: string;
}
