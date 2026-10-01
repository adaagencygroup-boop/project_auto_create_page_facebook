export type AccountStatusType = "live" | "die";
export type LoginStatusType = "not_logged_in" | "logged_in" | "failed";

export interface Account {
  id?: number;
  owner_username?: string | null;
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
  status?: AccountStatusType | null;
  login_status?: LoginStatusType;
  last_login_at?: string | null;
  created_pages_count?: number;
}
