"use client";

import React, { useState, useEffect } from "react";
import { localApi } from "@/lib/api_client";
import { User, Key, Lock, Globe, Mail, FileText, X, Check, Shield, Code, Server } from "lucide-react";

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
    if (isOpen) {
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
          .catch((e) => setError(e.message || "Lỗi tải thông tin nick"))
          .finally(() => setLoading(false));
      } else {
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
      }
    }
  }, [isOpen, editUid]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
    } catch (err: any) {
      setError(err.message || "Lỗi khi lưu thông tin nick");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#161b22] border border-[#30363d] rounded-2xl p-6 w-full max-w-2xl shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-400 border border-blue-500/20">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-white">
              {/* Thêm Nick Facebook Thủ Công (Đầy Đủ 10 Trường) */}
              {editUid ? `Chỉnh Sửa Nick: ${editUid}` : "Nhập tài khoản Facebook"}
            </h3>
            <p className="text-xs text-gray-400">
              Quản lý chi tiết UID, Mật khẩu, 2FA, Cookie, Token, Email, Pass Mail, Mail Khôi Phục, Token Hotmail & Client ID
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">
                1. UID (Tài khoản Facebook) *
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editUid)}
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                placeholder="100089123456789"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">2. Mật Khẩu FB</label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">3. 2FA Secret Key</label>
              <input
                type="text"
                value={twoFa}
                onChange={(e) => setTwoFa(e.target.value)}
                placeholder="JBSWY3DPEHPK3PXP"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">5. Token Facebook</label>
              <input
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="EAAG..."
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">4. Cookie String</label>
            <textarea
              rows={2}
              value={cookie}
              onChange={(e) => setCookie(e.target.value)}
              placeholder="sb=...; datr=...; c_user=...; xs=...;"
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl p-2.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">6. Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@hotmail.com"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">7. Mật Khẩu Email (Pass Mail)</label>
              <input
                type="text"
                value={passMail}
                onChange={(e) => setPassMail(e.target.value)}
                placeholder="PassMail123"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">8. Email Khôi Phục</label>
              <input
                type="text"
                value={mailRecovery}
                onChange={(e) => setMailRecovery(e.target.value)}
                placeholder="recovery@gmail.com"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">9. Token Hotmail</label>
              <input
                type="text"
                value={tokenHotmail}
                onChange={(e) => setTokenHotmail(e.target.value)}
                placeholder="token_hotmail_abc..."
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">10. Client ID</label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder="client_id_xyz..."
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-400 uppercase mb-1">11. Proxy (ip:port:user:pass)</label>
              <input
                type="text"
                value={proxy}
                onChange={(e) => setProxy(e.target.value)}
                placeholder="127.0.0.1:8080"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 font-medium"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 disabled:opacity-50 flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{loading ? "Đang lưu..." : "Lưu Nick (Đầy Đủ 10 Trường)"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
