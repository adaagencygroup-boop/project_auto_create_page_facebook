"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { AlertCircle, ArrowRight, Eye, EyeOff, X } from "lucide-react";
import "./login.css";

const REMEMBER_KEY = "admin_remember_username";

const ICONS = {
  brandShield: "/icons/admin-brand-shield.svg",
  loginShield: "/icons/admin-login-shield.svg",
  sslShield: "/icons/admin-ssl-shield.svg",
  hwLock: "/icons/admin-hw-lock.svg",
  user: "/icons/admin-input-user.svg",
  lock: "/icons/admin-input-lock.svg",
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem(REMEMBER_KEY) || "";
  });
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(() => {
    if (typeof window === "undefined") return true;
    return Boolean(localStorage.getItem(REMEMBER_KEY));
  });
  const [fieldErrors, setFieldErrors] = useState<{ username?: string; password?: string }>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { username?: string; password?: string } = {};
    if (!username.trim()) {
      newErrors.username = "Vui lòng điền vào trường này.";
    }
    if (!password) {
      newErrors.password = "Vui lòng nhập mật khẩu.";
    }
    if (Object.keys(newErrors).length > 0) {
      setFieldErrors(newErrors);
      return;
    }
    setFieldErrors({});
    setLoading(true);
    setError("");

    try {
      const data = await api.adminLogin(username, password);
      localStorage.setItem("admin_token", data.access_token);
      if (remember) localStorage.setItem(REMEMBER_KEY, username);
      else localStorage.removeItem(REMEMBER_KEY);
      router.push("/dashboard/users");
    } catch (err: any) {
      setError(err.message || "Tài khoản hoặc mật khẩu không chính xác");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-page fixed inset-0 z-0 flex min-h-[100dvh] w-full items-center justify-center overflow-auto bg-[#f8f9ff] p-4 sm:p-6">
      <div className="admin-login-main relative z-[1] w-full max-w-[1024px] shrink-0">
        <div className="admin-login-bloom admin-login-bloom--tl" aria-hidden />
        <div className="admin-login-bloom admin-login-bloom--br" aria-hidden />

        <div className="admin-login-shell">
          <aside className="admin-login-left">
            <div className="admin-login-left-bloom admin-login-left-bloom--tr" aria-hidden />
            <div className="admin-login-left-bloom admin-login-left-bloom--bl" aria-hidden />

            <div className="admin-login-brand">
              <div className="admin-login-brand-icon">
                <img
                  src={ICONS.brandShield}
                  alt=""
                  width={17}
                  height={22}
                  className="admin-login-brand-icon-svg"
                />
              </div>
              <div className="admin-login-brand-text">
                <p className="admin-login-brand-title">FB Page Tool</p>
                <p className="admin-login-brand-sub">ADMIN MANAGEMENT CONSOLE</p>
              </div>
            </div>

            <div className="admin-login-narrative">
              <div className="admin-login-status-pill">
                <span className="admin-login-status-dot" />
                <span>Hệ thống v2.6.4 ổn định</span>
              </div>
              <h2 className="admin-login-headline">Bảo mật &amp; Quản trị tập trung</h2>
              <p className="admin-login-desc">
                Nền tảng kiểm soát phân quyền tài khoản, cấp phát license tự động, đồng bộ HWID và
                theo dõi telemetry chuyên sâu cho nhà phát triển.
              </p>
              <div className="admin-login-metrics">
                <div className="admin-login-metric">
                  <p className="admin-login-metric-value admin-login-metric-value--blue">256-bit</p>
                  <p className="admin-login-metric-label">Mã hoá chuẩn quân sự</p>
                </div>
                <div className="admin-login-metric">
                  <p className="admin-login-metric-value admin-login-metric-value--sky">99.9%</p>
                  <p className="admin-login-metric-label">Uptime máy chủ cấp phép</p>
                </div>
              </div>
            </div>

            <div className="admin-login-left-footer">
              <div className="admin-login-hw-lock">
                <img
                  src={ICONS.hwLock}
                  alt=""
                  width={13}
                  height={13}
                  className="admin-login-hw-lock-icon"
                />
                <span>Bảo vệ bởi Hardware Lock</span>
              </div>
              <span className="admin-login-version">v2.6.4-prod</span>
            </div>
          </aside>

          <section className="admin-login-right">
            <div className="admin-login-ssl-row">
              <div className="admin-login-ssl-pill">
                <img src={ICONS.sslShield} alt="" width={12} height={15} className="admin-login-ssl-icon" />
                <span>Phiên bản bảo mật SSL/TLS</span>
              </div>
            </div>

            <div className="admin-login-center">
              <div className="admin-login-card">
                <div className="admin-login-header">
                  <div className="admin-login-shield-box">
                    <img
                      src={ICONS.loginShield}
                      alt=""
                      width={23}
                      height={28}
                      className="admin-login-shield-svg"
                    />
                  </div>
                  <h1 className="admin-login-h1">Đăng nhập Admin</h1>
                  <p className="admin-login-subtitle">
                    Vui lòng đăng nhập để tiếp tục vào hệ thống quản trị
                  </p>
                </div>

                <form className="admin-login-form" onSubmit={handleSubmit} noValidate>
                  <div className="admin-login-field">
                    <div className="admin-login-label-row">
                      <label htmlFor="admin-user">Tài khoản Quản trị</label>
                      <span>ADMIN ID</span>
                    </div>
                    <div className={`admin-login-input-wrap ${fieldErrors.username ? "has-error" : ""}`}>
                      <span className="admin-login-input-icon" aria-hidden>
                        <img src={ICONS.user} alt="" width={14} height={14} />
                      </span>
                      <input
                        id="admin-user"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (fieldErrors.username) {
                            setFieldErrors((prev) => ({ ...prev, username: undefined }));
                          }
                        }}
                        placeholder="admin_fbtools"
                      />
                    </div>
                    {fieldErrors.username && (
                      <div className="admin-login-field-error" role="alert">
                        <AlertCircle size={13} className="admin-login-field-error-icon" />
                        <span>{fieldErrors.username}</span>
                      </div>
                    )}
                  </div>

                  <div className="admin-login-field">
                    <div className="admin-login-label-row">
                      <label htmlFor="admin-pass">Mật khẩu</label>
                      <button
                        type="button"
                        className="admin-login-forgot"
                        onClick={() =>
                          alert(
                            "Liên hệ chủ hệ thống để reset mật khẩu admin trong file .env trên VPS."
                          )
                        }
                      >
                        Quên mật khẩu?
                      </button>
                    </div>
                    <div className={`admin-login-input-wrap ${fieldErrors.password ? "has-error" : ""}`}>
                      <span className="admin-login-input-icon admin-login-input-icon--lock" aria-hidden>
                        <img src={ICONS.lock} alt="" width={13} height={18} />
                      </span>
                      <input
                        id="admin-pass"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (fieldErrors.password) {
                            setFieldErrors((prev) => ({ ...prev, password: undefined }));
                          }
                        }}
                        placeholder="••••••••••••"
                        className="admin-login-input--password"
                      />
                      <button
                        type="button"
                        className="admin-login-eye"
                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        onClick={() => setShowPassword((v) => !v)}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <div className="admin-login-field-error" role="alert">
                        <AlertCircle size={13} className="admin-login-field-error-icon" />
                        <span>{fieldErrors.password}</span>
                      </div>
                    )}
                  </div>

                  <div className="admin-login-stay">
                    <label className="admin-login-remember">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      <span>Ghi nhớ thiết bị này (30 ngày)</span>
                    </label>
                  </div>

                  <div className="admin-login-cta-wrap">
                    <button type="submit" className="admin-login-cta" disabled={loading}>
                      <span>{loading ? "Đang xác thực..." : "Đăng nhập"}</span>
                      {!loading && <ArrowRight size={13} />}
                    </button>
                  </div>

                  {error && (
                    <div className="admin-login-error-wrap">
                      <div className="admin-login-error" role="alert">
                        <div className="admin-login-error-icon">
                          <AlertCircle size={16} strokeWidth={2.5} />
                        </div>
                        <div className="admin-login-error-text">
                          <p className="admin-login-error-title">Đăng nhập không thành công</p>
                          <p className="admin-login-error-msg">{error}</p>
                        </div>
                        <button
                          type="button"
                          className="admin-login-error-close"
                          aria-label="Đóng"
                          onClick={() => setError("")}
                        >
                          <X size={14} strokeWidth={2.5} />
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              </div>
            </div>

            <div className="admin-login-copy">
              <p>© 2026 FB Page Tool. All rights reserved.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
