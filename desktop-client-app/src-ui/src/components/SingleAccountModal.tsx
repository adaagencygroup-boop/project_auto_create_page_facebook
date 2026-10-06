"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AccountConflictError, localApi } from "@/lib/api_client";
import { AlertTriangle, Check, UserRoundPlus, X } from "lucide-react";

import { useDuplicateConfirmation } from "./DuplicateAccountDialog";

interface Props {
  isOpen: boolean;
  editUid: string | null;
  onClose: () => void;
  onSuccess: () => void;
  existingAccounts?: { uid: string }[];
}

export default function SingleAccountModal({ isOpen, editUid, onClose, onSuccess, existingAccounts = [] }: Props) {
  const { confirm, dialog } = useDuplicateConfirmation();
  const [mounted, setMounted] = useState(false);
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
  const [errorField, setErrorField] = useState<"uid" | "password" | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    setError("");
    setErrorField(null);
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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen || !mounted) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const trimmedUid = uid.trim();
    const trimmedPassword = password.trim();

    // 1. Validate UID bắt buộc
    if (!trimmedUid) {
      setError("Vui lòng nhập UID tài khoản Facebook!");
      setErrorField("uid");
      return;
    }

    // 2. Validate định dạng UID:
    // - Chỉ chứa chữ số (0-9), không chứa chữ cái, ký tự đặc biệt và khoảng trắng
    // - Không bắt đầu bằng chữ số 0
    // - Độ dài từ 4 đến 16 chữ số
    const uidRegex = /^[1-9][0-9]{3,15}$/;
    if (!uidRegex.test(trimmedUid)) {
      setError("UID không hợp lệ: Chỉ chứa 4-16 chữ số, không chứa chữ cái, ký tự đặc biệt, khoảng trắng và không bắt đầu bằng số 0.");
      setErrorField("uid");
      return;
    }

    // 4. Validate Mật khẩu bắt buộc
    if (!trimmedPassword) {
      setError("Vui lòng nhập Mật khẩu tài khoản!");
      setErrorField("password");
      return;
    }

    // 5. Validate độ dài Mật khẩu: 6 đến 250 ký tự
    if (trimmedPassword.length < 6 || trimmedPassword.length > 250) {
      setError("Mật khẩu không hợp lệ: Yêu cầu độ dài tối thiểu từ 6 đến 250 ký tự.");
      setErrorField("password");
      return;
    }

    setLoading(true);
    setError("");
    setErrorField(null);

    try {
      const payload = {
        uid: trimmedUid,
        password: trimmedPassword,
        two_fa: twoFa.trim(),
        cookie: cookie.trim(),
        token: token.trim(),
        email: email.trim(),
        pass_mail: passMail.trim(),
        mail_recovery: mailRecovery.trim(),
        token_hotmail: tokenHotmail.trim(),
        client_id: clientId.trim(),
        proxy: proxy.trim(),
      };
      let overwrite = false;
      if (!editUid && existingAccounts.some((account) => account.uid === trimmedUid)) {
        const choice = await confirm([trimmedUid]);
        if (choice !== "overwrite") return;
        overwrite = true;
      }
      while (true) {
        try {
          await localApi.addOrUpdateSingleAccount(payload, {
            mode: editUid ? "update" : "create", overwrite_confirmed: overwrite,
          });
          break;
        } catch (error) {
          if (!(error instanceof AccountConflictError)) throw error;
          const choice = await confirm(error.duplicateUids);
          if (choice !== "overwrite") return;
          overwrite = true;
        }
      }
      onSuccess();
      onClose();
    } catch (submitError: any) {
      setError(submitError.message || "Lỗi khi lưu thông tin tài khoản");
    } finally {
      setLoading(false);
    }
  };

  const fields = [
    { number: 1, key: "uid", label: "UID (Facebook ID) *", placeholder: "Nhập UID (Facebook ID)", value: uid, setValue: setUid, required: true, disabled: Boolean(editUid) },
    { number: 2, key: "password", label: "Mật khẩu (Pass) *", placeholder: "Nhập Mật khẩu (Pass)", value: password, setValue: setPassword, required: true },
    { number: 3, key: "two_fa", label: "Mã bảo mật (2FA Key)", placeholder: "Nhập Mã bảo mật (2FA Key)", value: twoFa, setValue: setTwoFa },
    { number: 4, key: "cookie", label: "Cookie chuỗi", placeholder: "Nhập Cookie chuỗi", value: cookie, setValue: setCookie },
    { number: 5, key: "token", label: "Access Token (EAAB...)", placeholder: "Nhập Access Token (EAAB...)", value: token, setValue: setToken },
    { number: 6, key: "email", label: "Email đăng nhập", placeholder: "Nhập Email đăng nhập", value: email, setValue: setEmail, type: "email" },
    { number: 7, key: "pass_mail", label: "Mật khẩu Email (Passmail)", placeholder: "Nhập Mật khẩu Email (Passmail)", value: passMail, setValue: setPassMail },
    { number: 8, key: "mail_recovery", label: "Mail khôi phục (Mailkhoiphuc)", placeholder: "Nhập Mail khôi phục", value: mailRecovery, setValue: setMailRecovery },
    { number: 9, key: "token_hotmail", label: "Token Hotmail (Tokenhotmail)", placeholder: "Nhập Token Hotmail", value: tokenHotmail, setValue: setTokenHotmail },
    { number: 10, key: "client_id", label: "Client ID (ClientID)", placeholder: "Nhập Client ID (ClientID)", value: clientId, setValue: setClientId },
    { number: 11, key: "proxy", label: "Proxy (IP:Port:User:Pass)", placeholder: "Nhập Proxy (IP:Port:User:Pass)", value: proxy, setValue: setProxy },
  ];

  const renderField = (field: (typeof fields)[number]) => {
    const isFieldInvalid = errorField === field.key;
    return (
      <label
        key={field.number}
        className={`flex min-h-[46px] min-w-0 items-center gap-2.5 rounded-[12px] border bg-[#151D2A] px-3.5 py-1.5 transition-colors ${
          isFieldInvalid
            ? "border-red-500/80 ring-1 ring-red-500/30 focus-within:border-red-500"
            : "border-[#263043] focus-within:border-[#4B8EFF]/60"
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5 sm:w-[190px] sm:shrink-0">
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
              isFieldInvalid
                ? "border-red-500/80 bg-red-950/50 text-red-300"
                : "border-[#2868B2] bg-[#17355D] text-[#65A7FF]"
            }`}
          >
            {field.number}
          </span>
          <span className="truncate text-[13px] font-medium text-[#CBD3E3] font-inter" title={field.label}>
            {field.label}
          </span>
        </span>
        <input
          type={field.type || "text"}
          required={field.required}
          disabled={field.disabled || loading}
          value={field.value}
          onChange={(event) => {
            field.setValue(event.target.value);
            if (errorField === field.key) {
              setError("");
              setErrorField(null);
            }
          }}
          placeholder={field.placeholder}
          className="h-[36px] min-w-0 flex-1 rounded-[8px] border border-[#2B3548] bg-[#0E1522] px-3 text-[13px] font-inter text-[#E2E8F5] outline-none transition placeholder:text-[#5B667A] focus:border-[#4B8EFF] focus:ring-1 focus:ring-[#4B8EFF]/20 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </label>
    );
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md animate-fadeIn select-none w-screen h-screen overflow-y-auto"
      style={{ top: 0, left: 0, right: 0, bottom: 0, margin: 0 }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div
        className="relative max-h-[90vh] w-full max-w-[1000px] overflow-y-auto rounded-[20px] border border-[#293448] bg-[#101725] p-5 shadow-2xl sm:p-6 font-inter animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng"
          className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-xl bg-[#202936] text-[#B9C2D2] transition hover:bg-[#293547] hover:text-white cursor-pointer disabled:opacity-50"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-5 flex items-center gap-3 pr-10">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#14233D]/70 border border-[#1E3A66]/70 text-[#7BD0FF] shadow-inner">
            <UserRoundPlus className="h-5 w-5" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[18px] font-bold text-[#DDE2F3] leading-[26px] font-vietnam">
              {editUid ? "Chỉnh sửa tài khoản Facebook" : "Nhập tài khoản Facebook"}
            </h3>
            <p className="text-[13px] font-normal text-[#C1C6D6] mt-0.5 leading-[20px] font-vietnam">
              {editUid
                ? "Cập nhật thông tin chi tiết tài khoản Facebook để quản lý và lưu trữ an toàn"
                : "Nhập danh sách tài khoản theo định dạng phân tách để tự động giải mã và lưu trữ an toàn"}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400 font-inter">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
            <div className="min-w-0 flex-1">{error}</div>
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
              className="h-[38px] px-5 rounded-[12px] bg-[#1A202B] hover:bg-[#242A36] border border-white/5 text-[#C1C6D6] hover:text-white text-[13px] font-semibold tracking-[0.13px] font-inter transition cursor-pointer disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex h-[38px] items-center gap-[8px] rounded-[12px] bg-[#4B8EFF] hover:bg-[#3D7BE6] px-5 text-[13px] font-semibold text-white tracking-[0.13px] font-inter shadow-lg shadow-[#4B8EFF]/25 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 active:scale-95"
            >
              <Check className="h-4 w-4" />
              <span>{loading ? "Đang lưu..." : editUid ? "Lưu thay đổi" : "Lưu tài khoản"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(<>{modalContent}{dialog}</>, document.body) : null;
}
