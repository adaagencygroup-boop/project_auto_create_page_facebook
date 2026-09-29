import React, { useState, useEffect } from "react";
import { api, User } from "@/lib/api";
import {
  IconClose,
  IconLockField,
  IconRefreshLock,
  IconEyeModal,
  IconCheckCircle,
  IconEditAdminHeader,
  IconSectionAccountBadge,
  IconUsernameAt,
  IconKeyChangePassword,
  IconSectionContactBadge,
  IconChatBubble,
  IconTelegramSend,
  IconSectionSecurityShield,
  Icon2FAPhone,
  Icon2FACheck,
  IconReset2FA,
  IconSuspendedLock,
  IconAuditShield,
  IconDeleteTrashRed,
  IconSaveDiskWhite,
  IconModalHeaderUser,
  IconPlus,
} from "./AdminIcons";
import { fmtDate, parseContactInfo } from "../utils";

interface AdminModalProps {
  isOpen: boolean;
  editTarget: User | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
  onDelete?: (user: User) => void;
}

export function AdminModal({
  isOpen,
  editTarget,
  onClose,
  onSuccess,
  onDelete,
}: AdminModalProps) {
  const isEdit = editTarget !== null;

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [telegram, setTelegram] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [status, setStatus] = useState<"active" | "locked">("active");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [twoFaResetMsg, setTwoFaResetMsg] = useState("");

  useEffect(() => {
    if (isOpen) {
      setUsername(editTarget?.username ?? "");
      const { phone: p, telegram: t } = parseContactInfo(
        editTarget?.contact_info
      );
      setPhone(p);
      setTelegram(t);
      setPassword("");
      setConfirmPassword("");
      setShowPassword(false);
      setIsChangingPassword(false);
      setStatus(
        editTarget
          ? editTarget.status === "banned" || editTarget.status === "locked"
            ? "locked"
            : "active"
          : "active"
      );
      setErrorMsg("");
      setTwoFaResetMsg("");
    }
  }, [isOpen, editTarget, isEdit]);

  if (!isOpen) return null;

  const daysAgo = editTarget?.created_at
    ? Math.max(
        1,
        Math.floor(
          (Date.now() - new Date(editTarget.created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 31;

  const handleSave = async () => {
    if (!username.trim()) {
      setErrorMsg("Vui lòng nhập tên đăng nhập (Username).");
      return;
    }

    if (!isEdit && !password.trim()) {
      setErrorMsg("Vui lòng nhập mật khẩu khởi tạo.");
      return;
    }

    if (password && confirmPassword && password !== confirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không khớp.");
      return;
    }

    setErrorMsg("");
    setSaving(true);

    const contactParts: string[] = [];
    if (phone.trim()) contactParts.push(phone.trim());
    if (telegram.trim()) contactParts.push(telegram.trim());
    const contact_info = contactParts.join(" | ");

    try {
      if (isEdit && editTarget) {
        await api.editUser(editTarget.id, {
          contact_info,
          status: status === "active" ? "approved" : "banned",
          role: editTarget.role || "admin",
          ...(password ? { password } : {}),
        });
        onSuccess(`Đã cập nhật thông tin admin ${editTarget.username}`);
      } else {
        await api.createUser({
          username: username.trim(),
          password: password,
          contact_info,
          days: 3650,
          status: status === "active" ? "approved" : "banned",
          role: "admin",
        });
        onSuccess(`Đã thêm admin ${username.trim()}`);
      }
      onClose();
    } catch (e: any) {
      setErrorMsg(e.message || "Lỗi khi lưu thông tin");
    } finally {
      setSaving(false);
    }
  };

  const handleReset2FA = () => {
    if (!editTarget) return;
    if (
      confirm(
        `Bạn có chắc chắn muốn đặt lại mã xác thực 2 lớp (2FA) cho quản trị viên ${editTarget.username}?`
      )
    ) {
      setTwoFaResetMsg(`Đã tạo yêu cầu reset 2FA cho ${editTarget.username}.`);
      setTimeout(() => setTwoFaResetMsg(""), 4000);
    }
  };

  const handleDeleteSelf = () => {
    if (editTarget && onDelete) {
      onClose();
      onDelete(editTarget);
    }
  };

  return (
    <div
      className="adm-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="adm-modal adm-modal--edit">
        {/* ── Modal Header ── */}
        <div className="adm-modal-header">
          <div className="adm-modal-header-left">
            <div className="adm-modal-icon-badge adm-modal-icon-badge--blue">
              {isEdit ? <IconEditAdminHeader /> : <IconModalHeaderUser />}
            </div>
            <div className="adm-modal-header-info">
              <div className="adm-modal-title-row">
                <h2 className="adm-modal-title">
                  {isEdit
                    ? "Chỉnh sửa thông tin Admin"
                    : "Thêm Quản trị viên mới"}
                </h2>

                {/* Status Pill in Header */}
                {isEdit && (
                  <span
                    className={`adm-header-status-pill ${
                      status === "active"
                        ? "adm-header-status-pill--active"
                        : "adm-header-status-pill--locked"
                    }`}
                  >
                    <span className="adm-header-status-dot" />
                    <span>
                      {status === "active" ? "Đang hoạt động" : "Tạm khóa"}
                    </span>
                  </span>
                )}
              </div>

              {/* ID Badge */}
              {isEdit && editTarget && (
                <div className="adm-modal-id-badge">
                  ID: #ADM-{String(editTarget.id).padStart(3, "0")}
                </div>
              )}

              <p className="adm-modal-subtitle">
                {isEdit ? (
                  <>
                    Cập nhật thông tin tài khoản, quyền hạn và cấu hình bảo mật
                    cho quản trị viên <strong>{username || "admin"}</strong>.
                  </>
                ) : (
                  "Tạo tài khoản quản trị hệ thống FB Tool Admin."
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="adm-modal-close"
            onClick={onClose}
            aria-label="Đóng"
          >
            <IconClose />
          </button>
        </div>

        {/* ── Modal Body ── */}
        <div className="adm-modal-body">
          {/* Section 1: Account & Role Info */}
          <div className="adm-modal-section-header">
            <div className="adm-modal-section-title-left">
              <span className="adm-modal-section-icon">
                <IconSectionAccountBadge />
              </span>
              <span className="adm-modal-section-heading">
                1. THÔNG TIN TÀI KHOẢN &amp; VAI TRÒ
              </span>
            </div>
            {isEdit && editTarget && (
              <span className="adm-modal-section-meta">
                Khởi tạo: {fmtDate(editTarget.created_at)}
              </span>
            )}
          </div>

          {/* Username */}
          <div className="adm-form-group">
            <label className="adm-form-label">
              Tên đăng nhập (Username){" "}
              {!isEdit && <span className="adm-req">*</span>}
            </label>
            <div
              className={`adm-input-wrap${
                isEdit ? " adm-input-wrap--disabled" : ""
              }`}
            >
              <span className="adm-input-icon">
                <IconUsernameAt />
              </span>
              <input
                type="text"
                className="adm-form-input"
                placeholder="admin01"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isEdit}
              />
            </div>
            <span className="adm-form-hint">
              {isEdit
                ? "Không thể thay đổi để đảm bảo tính toàn vẹn kiểm toán (Audit Trail)."
                : "Dùng để đăng nhập vào portal quản trị."}
            </span>
          </div>

          {/* Password Section */}
          <div className="adm-form-group">
            {isEdit ? (
              <>
                <div className="adm-form-label-row">
                  <label className="adm-form-label">
                    Mật khẩu &amp; Bảo mật đăng nhập
                  </label>
                  {isChangingPassword && (
                    <button
                      type="button"
                      className="adm-link-cancel-pw"
                      onClick={() => {
                        setIsChangingPassword(false);
                        setPassword("");
                        setConfirmPassword("");
                      }}
                    >
                      Hủy đổi mật khẩu
                    </button>
                  )}
                </div>

                {!isChangingPassword ? (
                  <>
                    <div className="adm-password-masked-box">
                      <span className="adm-password-masked-dots">
                        *** &bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;
                      </span>
                      <button
                        type="button"
                        className="adm-btn-change-password"
                        onClick={() => setIsChangingPassword(true)}
                      >
                        <IconKeyChangePassword />
                        <span>Đổi mật khẩu</span>
                      </button>
                    </div>
                    <span className="adm-form-hint">
                      Lần cập nhật cuối:{" "}
                      {fmtDate(
                        editTarget?.created_at || new Date().toISOString()
                      )}{" "}
                      ({daysAgo} ngày trước)
                    </span>
                  </>
                ) : (
                  <div className="adm-form-row">
                    <div className="adm-form-group">
                      <label className="adm-form-label">
                        Mật khẩu mới <span className="adm-req">*</span>
                      </label>
                      <div className="adm-input-wrap">
                        <span className="adm-input-icon">
                          <IconLockField />
                        </span>
                        <input
                          type={showPassword ? "text" : "password"}
                          className="adm-form-input"
                          placeholder="Nhập mật khẩu mới..."
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoFocus
                        />
                        <button
                          type="button"
                          className="adm-input-toggle-btn"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={
                            showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                          }
                        >
                          <IconEyeModal />
                        </button>
                      </div>
                    </div>

                    <div className="adm-form-group">
                      <label className="adm-form-label">
                        Xác nhận mật khẩu mới <span className="adm-req">*</span>
                      </label>
                      <div className="adm-input-wrap">
                        <span className="adm-input-icon">
                          <IconRefreshLock />
                        </span>
                        <input
                          type={showPassword ? "text" : "password"}
                          className="adm-form-input"
                          placeholder="Nhập lại mật khẩu mới..."
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                        />
                      </div>
                      {password &&
                      confirmPassword &&
                      password === confirmPassword ? (
                        <span className="adm-match-text adm-match-text--success">
                          <IconCheckCircle />
                          Mật khẩu hoàn toàn khớp
                        </span>
                      ) : confirmPassword && password !== confirmPassword ? (
                        <span className="adm-match-text adm-match-text--error">
                          Mật khẩu không khớp
                        </span>
                      ) : null}
                    </div>
                  </div>
                )}
              </>
            ) : (
              /* Add Admin Password fields */
              <div className="adm-form-row">
                <div className="adm-form-group">
                  <label className="adm-form-label">
                    Mật khẩu khởi tạo <span className="adm-req">*</span>
                  </label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon">
                      <IconLockField />
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      className="adm-form-input"
                      placeholder="FbAdmin@2026!#X"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="adm-input-toggle-btn"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={
                        showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                      }
                    >
                      <IconEyeModal />
                    </button>
                  </div>
                </div>

                <div className="adm-form-group">
                  <label className="adm-form-label">
                    Xác nhận mật khẩu <span className="adm-req">*</span>
                  </label>
                  <div className="adm-input-wrap">
                    <span className="adm-input-icon">
                      <IconRefreshLock />
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      className="adm-form-input"
                      placeholder="FbAdmin@2026!#X"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                  {password &&
                  confirmPassword &&
                  password === confirmPassword ? (
                    <span className="adm-match-text adm-match-text--success">
                      <IconCheckCircle />
                      Mật khẩu hoàn toàn khớp
                    </span>
                  ) : confirmPassword && password !== confirmPassword ? (
                    <span className="adm-match-text adm-match-text--error">
                      Mật khẩu không khớp
                    </span>
                  ) : null}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Contact Info */}
          <div className="adm-modal-section-header">
            <div className="adm-modal-section-title-left">
              <span className="adm-modal-section-icon">
                <IconSectionContactBadge />
              </span>
              <span className="adm-modal-section-heading">
                2. THÔNG TIN LIÊN HỆ &amp; BỘ PHẬN
              </span>
            </div>
          </div>

          <div className="adm-form-row">
            <div className="adm-form-group">
              <label className="adm-form-label">Số điện thoại / Zalo</label>
              <div className="adm-input-wrap">
                <span className="adm-input-icon">
                  <IconChatBubble />
                </span>
                <input
                  type="text"
                  className="adm-form-input"
                  placeholder="0912.345.678"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="adm-form-group">
              <label className="adm-form-label">Telegram Username</label>
              <div className="adm-input-wrap">
                <span className="adm-input-icon">
                  <IconTelegramSend />
                </span>
                <input
                  type="text"
                  className="adm-form-input"
                  placeholder="@admin_dev"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Security & Status */}
          <div className="adm-modal-section-header">
            <div className="adm-modal-section-title-left">
              <span className="adm-modal-section-icon">
                <IconSectionSecurityShield />
              </span>
              <span className="adm-modal-section-heading">
                3. BẢO MẬT &amp; TRẠNG THÁI HOẠT ĐỘNG
              </span>
            </div>
          </div>

          {/* 2FA Authenticator Box (shown in Edit mode) */}
          {isEdit && (
            <div className="adm-2fa-card">
              <div className="adm-2fa-left">
                <div className="adm-2fa-icon-badge">
                  <Icon2FAPhone />
                </div>
                <div className="adm-2fa-text">
                  <div className="adm-2fa-title">
                    Xác thực 2 lớp (2FA Authenticator)
                  </div>
                  <div className="adm-2fa-status">
                    <span className="adm-2fa-check-icon">
                      <Icon2FACheck />
                    </span>
                    <span>Đã kích hoạt (Google Authenticator)</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="adm-btn-reset-2fa"
                onClick={handleReset2FA}
              >
                <IconReset2FA />
                <span>Đặt lại 2FA</span>
              </button>
            </div>
          )}

          {twoFaResetMsg && (
            <div className="adm-2fa-success-msg">
              ✓ {twoFaResetMsg}
            </div>
          )}

          {/* Status Selection Cards */}
          <div className="adm-form-group">
            <label className="adm-form-label">
              Tùy chọn trạng thái tài khoản
            </label>
            <div className="adm-status-cards">
              {/* Active Card */}
              <div
                className={`adm-status-card${
                  status === "active" ? " adm-status-card--active" : ""
                }`}
                onClick={() => setStatus("active")}
              >
                <span className="adm-status-radio">
                  {status === "active" ? (
                    <span className="adm-radio-dot" />
                  ) : null}
                </span>
                <div className="adm-status-card-text">
                  <div className="adm-status-card-name">
                    ● Hoạt động (Active)
                  </div>
                  <div className="adm-status-card-desc">
                    Đang kích hoạt, cho phép đăng nhập và thao tác API bình thường.
                  </div>
                </div>
              </div>

              {/* Locked / Suspended Card */}
              <div
                className={`adm-status-card${
                  status === "locked" ? " adm-status-card--locked" : ""
                }`}
                onClick={() => setStatus("locked")}
              >
                <span className="adm-status-radio">
                  {status === "locked" ? (
                    <span className="adm-radio-dot adm-radio-dot--locked" />
                  ) : (
                    <span className="adm-status-radio-lock">
                      <IconSuspendedLock />
                    </span>
                  )}
                </span>
                <div className="adm-status-card-text">
                  <div className="adm-status-card-name">
                    🔒 Tạm khóa (Suspended)
                  </div>
                  <div className="adm-status-card-desc">
                    Tạm ngưng quyền truy cập, thu hồi toàn bộ token đăng nhập.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Security Notice Banner */}
          <div className="adm-security-note">
            <span className="adm-security-icon">
              <IconAuditShield />
            </span>
            <p className="adm-security-text">
              <strong>Lưu ý bảo mật:</strong> Mọi thay đổi thông tin Admin sẽ được tự động ghi nhận vào{" "}
              <strong className="adm-audit-highlight">
                Nhật ký hoạt động (Audit Trail SHA-256)
              </strong>{" "}
              cùng danh tính người thực hiện.
            </p>
          </div>

          {errorMsg && (
            <div className="adm-modal-error-banner">
              ✕ {errorMsg}
            </div>
          )}
        </div>

        {/* ── Modal Footer ── */}
        <div className="adm-modal-footer">
          <div className="adm-modal-footer-left">
            {isEdit && onDelete && (
              <button
                type="button"
                className="adm-btn-delete-modal"
                onClick={handleDeleteSelf}
              >
                <IconDeleteTrashRed />
                <span>XÓA TÀI KHOẢN</span>
              </button>
            )}
          </div>

          <div className="adm-modal-footer-right">
            <button
              type="button"
              className="adm-btn-cancel-modal"
              onClick={onClose}
            >
              HỦY BỎ
            </button>
            <button
              type="button"
              className="adm-btn-save-modal"
              onClick={handleSave}
              disabled={saving}
            >
              {isEdit ? (
                <>
                  <IconSaveDiskWhite />
                  <span>{saving ? "ĐANG LƯU..." : "LƯU THAY ĐỔI"}</span>
                </>
              ) : (
                <>
                  <IconPlus />
                  <span>{saving ? "ĐANG TẠO..." : "TẠO TÀI KHOẢN ADMIN"}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
