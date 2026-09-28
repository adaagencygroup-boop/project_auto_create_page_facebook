export type AccountStatusType = "live" | "die" | "checkpoint" | "ready" | string;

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
  status?: AccountStatusType;
  login_status?: "logged_in" | "not_logged_in" | "failed" | string;
  last_login_at?: string | null;
  created_pages_count?: number;
}
