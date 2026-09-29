"use client";

import React, { useEffect, useState } from "react";
import { localApi } from "@/lib/api_client";
import { Check, UserRoundPlus, X } from "lucide-react";

interface Props {
  isOpen: boolean;
  editUid: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export default function SingleAccountModal({ isOpen, editUid, onClose, onSuccess }: Props) {
  const [uid, setUid] = useState("");
  const [password, setPassword] = useState("");
  const [twoFa, setTwoFa] = useState("");
  const [cookie, setCookie] = useState("");
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [passMail, setPassMail] = useState("");
  const [mailRecovery, setMailRecovery] = useState("");
  const [tokenHotmail, setTokenHotmail] = useState("");
  const [clientId, setClientId] = useState("");
  const [proxy, setProxy] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setError("");
    if (editUid) {
      setLoading(true);
      localApi
        .getAccountDetail(editUid)
        .then((data) => {
          setUid(data.uid || editUid);
          setPassword(data.password || "");
          setTwoFa(data.two_fa || data.twofa_secret || "");
          setCookie(data.cookie || "");
          setToken(data.token || "");
          setEmail(data.email || "");
          setPassMail(data.pass_mail || "");
          setMailRecovery(data.mail_recovery || "");
          setTokenHotmail(data.token_hotmail || "");
          setClientId(data.client_id || "");
          setProxy(data.proxy || "");
        })
        .catch((requestError) => setError(requestError.message || "Lỗi tải thông tin tài khoản"))
        .finally(() => setLoading(false));
      return;
    }

    setUid("");
    setPassword("");
    setTwoFa("");
    setCookie("");
    setToken("");
    setEmail("");
    setPassMail("");
    setMailRecovery("");
    setTokenHotmail("");
    setClientId("");
    setProxy("");
  }, [isOpen, editUid]);

  if (!isOpen) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!uid.trim()) {
      setError("Vui lòng nhập UID tài khoản Facebook!");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await localApi.addOrUpdateSingleAccount({
        uid: uid.trim(),
        password: password.trim(),
        two_fa: twoFa.trim(),
        cookie: cookie.trim(),
        token: token.trim(),
        email: email.trim(),
        pass_mail: passMail.trim(),
        mail_recovery: mailRecovery.trim(),
        token_hotmail: tokenHotmail.trim(),
        client_id: clientId.trim(),
        proxy: proxy.trim(),
      });
      onSuccess();
      onClose();
    } catch (submitError: any) {
      setError(submitError.message || "Lỗi khi lưu thông tin tài khoản");
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { number: 1, label: "UID (Facebook ID) *", placeholder: "Nhập UID (Facebook ID)", value: uid, setValue: setUid, required: true, disabled: Boolean(editUid) },
    { number: 2, label: "Mật khẩu (Pass) *", placeholder: "Nhập Mật khẩu (Pass)", value: password, setValue: setPassword, required: true },
    { number: 3, label: "Mã bảo mật (2FA Key)", placeholder: "Nhập Mã bảo mật (2FA Key)", value: twoFa, setValue: setTwoFa },
    { number: 4, label: "Cookie chuỗi", placeholder: "Nhập Cookie chuỗi", value: cookie, setValue: setCookie },
    { number: 5, label: "Access Token (EAAB...)", placeholder: "Nhập Access Token (EAAB...)", value: token, setValue: setToken },
    { number: 6, label: "Email đăng nhập", placeholder: "Nhập Email đăng nhập", value: email, setValue: setEmail, type: "email" },
    { number: 7, label: "Mật khẩu Email (Passmail)", placeholder: "Nhập Mật khẩu Email (Passmail)", value: passMail, setValue: setPassMail },
    { number: 8, label: "Mail khôi phục (Mailkhoiphuc)", placeholder: "Nhập Mail khôi phục", value: mailRecovery, setValue: setMailRecovery },
    { number: 9, label: "Token Hotmail (Tokenhotmail)", placeholder: "Nhập Token Hotmail", value: tokenHotmail, setValue: setTokenHotmail },
    { number: 10, label: "Client ID (ClientID)", placeholder: "Nhập Client ID (ClientID)", value: clientId, setValue: setClientId },
    { number: 11, label: "Proxy (IP:Port:User:Pass)", placeholder: "Nhập Proxy (IP:Port:User:Pass)", value: proxy, setValue: setProxy },
  ];

  const renderField = (field: (typeof fields)[number]) => (
    <label
      key={field.number}
      className="flex min-h-[56px] min-w-0 flex-col gap-2 rounded-xl border border-[#263043] bg-[#151D2A] px-3.5 py-2 sm:flex-row sm:items-center"
    >
      <span className="flex min-w-0 items-center gap-2.5 sm:w-[195px] sm:shrink-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#347BEA] bg-[#173B70] text-[14px] font-medium text-[#72B4FF]">
          {field.number}
        </span>
        <span className="truncate text-[13px] font-medium text-[#CBD3E3]" title={field.label}>
          {field.label}
        </span>
      </span>
      <input
        type={field.type || "text"}
        required={field.required}
        disabled={field.disabled || loading}
        value={field.value}
        onChange={(event) => field.setValue(event.target.value)}
        placeholder={field.placeholder}
        className="h-9 min-w-0 flex-1 rounded-lg border border-[#2B3548] bg-[#0E1522] px-3.5 text-[13px] text-[#E2E8F5] outline-none transition placeholder:text-[#747D8E] focus:border-[#438DFF] focus:ring-2 focus:ring-[#438DFF]/15 disabled:cursor-not-allowed disabled:opacity-60"
      />
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative max-h-[90vh] w-full max-w-[1000px] overflow-y-auto rounded-[20px] border border-[#293448] bg-[#101725] p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg text-[#8D96A8] transition hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5 flex items-center gap-4 pr-10">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#1A2639] text-[#62AFFF] shadow-[0_12px_30px_rgba(23,71,134,0.2)]">
            <UserRoundPlus className="h-6 w-6" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[22px] font-bold leading-tight text-[#E1E7F7] sm:text-[26px]">
              {editUid ? "Chỉnh sửa tài khoản Facebook" : "Nhập tài khoản Facebook"}
            </h3>
            <p className="mt-1 text-[13px] text-[#B9C1D1] sm:text-[15px]">
              Nhập danh sách tài khoản theo định dạng phân tách để tự động giải mã và lưu trữ an toàn
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-4">
            <div className="space-y-2.5">{fields.slice(0, 6).map(renderField)}</div>
            <div className="space-y-2.5">{fields.slice(6).map(renderField)}</div>
          </div>

          <div className="mt-5 flex justify-end gap-3 border-t border-[#263043] pt-5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="h-11 rounded-xl border border-[#354054] bg-[#1B2433] px-6 text-sm font-semibold text-[#C7CFDE] transition hover:bg-[#253044] disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex h-11 items-center gap-2 rounded-xl bg-[#2778E8] px-7 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-[#3689FA] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>{loading ? "Đang lưu..." : editUid ? "Lưu thay đổi" : "Lưu tài khoản"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
