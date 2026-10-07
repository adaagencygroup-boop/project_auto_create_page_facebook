"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, X } from "lucide-react";
import { Account, localApi } from "@/lib/api_client";

interface Props {
  uid: string;
  initialAccount?: Account;
  onClose: () => void;
}

const fields: { label: string; value: (account: Account) => string | undefined; color: string }[] = [
  { label: "UID", value: (account) => account.uid, color: "text-white" },
  { label: "PASS FB", value: (account) => account.password, color: "text-[#53D6A1]" },
  { label: "2FA KEY", value: (account) => account.two_fa || account.twofa_secret, color: "text-[#E6BD65]" },
  { label: "COOKIE", value: (account) => account.cookie, color: "text-[#D7DBE6]" },
  { label: "TOKEN FB", value: (account) => account.token, color: "text-[#8ABFFF]" },
  { label: "EMAIL", value: (account) => account.email, color: "text-white" },
  { label: "PASS MAIL", value: (account) => account.pass_mail || account.passmail, color: "text-[#53D6A1]" },
  { label: "MAIL KHÔI PHỤC", value: (account) => account.mail_recovery || account.mailkhoiphuc, color: "text-[#60C8ED]" },
  { label: "TOKEN HOTMAIL", value: (account) => account.token_hotmail || account.tokenhotmail, color: "text-[#D7DBE6]" },
  { label: "CLIENT ID", value: (account) => account.client_id, color: "text-white" },
  { label: "PROXY", value: (account) => account.proxy, color: "text-[#53D6A1]" },
];

export default function AccountDetailPanel({ uid, initialAccount, onClose }: Props) {
  const [account, setAccount] = useState<Account | null>(initialAccount || null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  useEffect(() => {
    let active = true;
    localApi.getAccountDetail(uid)
      .then((detail) => { if (active) setAccount(detail); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Không thể tải chi tiết tài khoản."); });
    return () => { active = false; };
  }, [uid]);

  useEffect(() => {
    if (copiedField === null) return;
    const timeout = window.setTimeout(() => setCopiedField(null), 1600);
    return () => window.clearTimeout(timeout);
  }, [copiedField]);

  const copyValue = async (index: number, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(index);
      setError(null);
    } catch {
      setError("Không thể sao chép. Hãy kiểm tra quyền truy cập clipboard.");
    }
  };

  const copyAllFields = async () => {
    if (!account) return;
    const allFieldsValue = [
      account.uid || "",
      account.password || "",
      account.two_fa || account.twofa_secret || "",
      account.cookie || "",
      account.token || "",
      account.email || "",
      account.pass_mail || account.passmail || "",
      account.mail_recovery || account.mailkhoiphuc || "",
      account.token_hotmail || account.tokenhotmail || "",
      account.client_id || "",
      account.proxy || "",
    ].join("|");

    try {
      await navigator.clipboard.writeText(allFieldsValue);
      setCopiedAll(true);
      setError(null);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setError("Không thể sao chép. Hãy kiểm tra quyền truy cập clipboard.");
    }
  };

  return (
    <div className="border-t border-[#1D3252]/80 p-4" aria-label={`Chi tiết tài khoản ${uid}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#1D3252]/80 pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-3 text-sm font-bold text-[#7BD0FF]">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 shrink-0 text-[#7BD0FF]" />
            <span className="break-all">BẢNG CHI TIẾT 11 TRƯỜNG DỮ LIỆU ({uid})</span>
          </div>

          <button
            type="button"
            onClick={copyAllFields}
            disabled={!account}
            title="Sao chép toàn bộ 11 trường theo định dạng UID|Pass|2FA|Cookie|Token|Email|PassMail|MailKhôiPhục|TokenHotmail|ClientId|Proxy"
            className={`flex items-center gap-1.5 px-3 py-1 rounded-[8px] text-[12px] font-semibold border transition-all cursor-pointer ${
              copiedAll
                ? "bg-[#53D6A1]/15 border-[#53D6A1]/40 text-[#53D6A1]"
                : "bg-[#0D2644] border-[#1D5E99]/50 text-[#7BD0FF] hover:bg-[#13355E] hover:border-[#4B8EFF]/60 hover:text-white"
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {copiedAll ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#53D6A1]" />
                <span>Đã sao chép 11 trường!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Sao chép tất cả</span>
              </>
            )}
          </button>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-[#8992A3] sm:inline">Bấm biểu tượng để sao chép nhanh</span>
          <button type="button" onClick={onClose} title="Đóng chi tiết" aria-label="Đóng chi tiết" className="rounded p-1 text-[#8992A3] hover:bg-white/[0.06] hover:text-white cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mb-3 text-sm text-[#FFAAA9]">{error}</p>}
      {!account && !error && <p className="text-sm text-[#AEB6C7]">Đang tải chi tiết tài khoản...</p>}

      {account && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {fields.map((field, index) => {
            const value = field.value(account) || "";
            return (
              <div
                key={field.label}
                className="min-w-0 rounded-xl border border-white/10 bg-black/30 backdrop-blur-sm p-3 shadow-sm hover:border-[#4B8EFF]/40 transition-colors"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#A5ADBD]">{index + 1}. {field.label}</span>
                  <button
                    type="button"
                    onClick={() => copyValue(index, value)}
                    disabled={!value}
                    title={value ? `Sao chép ${field.label}` : "Không có dữ liệu để sao chép"}
                    aria-label={`Sao chép ${field.label}`}
                    className="shrink-0 rounded p-0.5 text-[#8992A3] hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {copiedField === index ? <Check className="h-4 w-4 text-[#53D6A1]" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
                <p className={`truncate font-mono text-xs font-semibold ${value ? field.color : "text-[#778194]"}`} title={value || undefined}>
                  {value || "Chưa có"}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
