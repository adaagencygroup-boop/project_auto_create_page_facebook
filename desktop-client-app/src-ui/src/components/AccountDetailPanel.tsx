"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, X } from "lucide-react";
import { Account, localApi } from "@/lib/api_client";

interface Props {
  uid: string;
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
];

export default function AccountDetailPanel({ uid, onClose }: Props) {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<number | null>(null);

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

  return (
    <div className="border-t border-[#253044] p-4" aria-label={`Chi tiết tài khoản ${uid}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#253044] pb-3">
        <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-[#D9B6FF]">
          <Eye className="h-4 w-4 shrink-0" />
          <span className="break-all">BẢNG CHI TIẾT 10 TRƯỜNG DỮ LIỆU ({uid})</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-xs text-[#8992A3] sm:inline">Bấm biểu tượng để sao chép nhanh</span>
          <button type="button" onClick={onClose} title="Đóng chi tiết" aria-label="Đóng chi tiết" className="rounded p-1 text-[#8992A3] hover:bg-white/[0.06] hover:text-white">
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
              <div key={field.label} className="min-w-0 rounded-xl border border-[#273143] bg-[#191F2B] p-3 shadow-sm">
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
