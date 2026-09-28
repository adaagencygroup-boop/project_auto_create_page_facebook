import React, { useState, useEffect } from "react";
import { api, User } from "@/lib/api";
import {
  IconModalHeaderUser,
  IconClose,
  IconSectionAccount,
  IconAt,
  IconLockField,
  IconRefreshLock,
  IconEyeModal,
  IconCheckCircle,
  IconSectionContact,
  IconChatField,
  IconTelegramField,
  IconShieldSecurity,
  IconPlus,
} from "./AdminIcons";
import { parseContactInfo } from "../utils";

interface AdminModalProps {
  isOpen: boolean;
  editTarget: User | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function AdminModal({
  isOpen,
  editTarget,
  onClose,
  onSuccess,
}: AdminModalProps) {
  const isEdit = editTarget !== null;

  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [telegram, setTelegram] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState<"active" | "locked">("active");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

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
      setStatus(
        editTarget
          ? editTarget.status === "banned" || editTarget.status === "locked"
            ? "locked"
            : "active"
          : "active"
      );
      setErrorMsg("");
    }
  }, [isOpen, editTarget, isEdit]);

  if (!isOpen) return null;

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
        onSuccess(`Đã cập nhật admin ${editTarget.username}`);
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

  return (
    <div
      className="adm-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="adm-modal">
        {/* Header */}
        <div className="adm-modal-header">
          <div className="adm-modal-header-left">
            <div className="adm-modal-icon-badge">
              <IconModalHeaderUser />
            </div>
            <div>
              <h2 className="adm-modal-title">
                {isEdit ? "Chỉnh sửa Quản trị viên" : "Thêm Quản trị viên mới"}
              </h2>
              <p className="adm-modal-subtitle">
                Tạo tài khoản quản trị hệ thống FB Tool Admin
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

        {/* Body */}
        <div className="adm-modal-body">
          {/* Section 1: Account Info */}
          <div className="adm-modal-section-title">
            <IconSectionAccount />
            <span>1. THÔNG TIN TÀI KHOẢN</span>
            <div className="adm-modal-section-line" />
          </div>

          {/* Username */}
          <div className="adm-form-group">
            <label className="adm-form-label">
              Tên đăng nhập (Username) <span className="adm-req">*</span>
            </label>
            <div className="adm-input-wrap">
              <span className="adm-input-icon">
                <IconAt />
              </span>
              <input
                type="text"
                className="adm-form-input"
                placeholder="admin09"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isEdit}
              />
            </div>
            <span className="adm-form-hint">
              Dùng để đăng nhập vào portal quản trị.
            </span>
          </div>

          {/* Passwords row */}
          <div className="adm-form-row">
            <div className="adm-form-group">
              <label className="adm-form-label">
                {isEdit ? "Mật khẩu mới" : "Mật khẩu khởi tạo"}{" "}
                <span className="adm-req">*</span>
              </label>
              <div className="adm-input-wrap">
                <span className="adm-input-icon">
                  <IconLockField />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className="adm-form-input"
                  placeholder={
                    isEdit
                      ? "Để trống nếu không đổi..."
                      : "FbAdmin@2026!#X"
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="adm-input-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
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
                  placeholder={
                    isEdit
                      ? "Để trống nếu không đổi..."
                      : "FbAdmin@2026!#X"
                  }
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              {password && confirmPassword && password === confirmPassword ? (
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

          {/* Section 2: Contact Info */}
          <div className="adm-modal-section-title">
            <IconSectionContact />
            <span>2. THÔNG TIN LIÊN HỆ &amp; HỖ TRỢ</span>
            <div className="adm-modal-section-line" />
          </div>

          <div className="adm-form-row">
            <div className="adm-form-group">
              <label className="adm-form-label">Số điện thoại / Zalo</label>
              <div className="adm-input-wrap">
                <span className="adm-input-icon">
                  <IconChatField />
                </span>
                <input
                  type="text"
                  className="adm-form-input"
                  placeholder="0918.882.999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="adm-form-group">
              <label className="adm-form-label">Telegram Username</label>
              <div className="adm-input-wrap">
                <span className="adm-input-icon">
                  <IconTelegramField />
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

          {/* Section 3: Initial Status */}
          <div className="adm-form-group">
            <label className="adm-form-label">
              Trạng thái tài khoản ban đầu
            </label>
            <div className="adm-status-cards">
              {/* Active */}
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
                    Hoạt động ngay (Active)
                  </div>
                  <div className="adm-status-card-desc">
                    Được phép đăng nhập ngay lập tức
                  </div>
                </div>
              </div>

              {/* Locked */}
              <div
                className={`adm-status-card${
                  status === "locked" ? " adm-status-card--locked" : ""
                }`}
                onClick={() => setStatus("locked")}
              >
                <span className="adm-status-radio">
                  {status === "locked" ? (
                    <span className="adm-radio-dot adm-radio-dot--locked" />
                  ) : null}
                </span>
                <div className="adm-status-card-text">
                  <div className="adm-status-card-name">Tạm khóa</div>
                  <div className="adm-status-card-desc">
                    Chặn mọi truy cập cho đến khi mở khóa
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Security Notice */}
          <div className="adm-security-note">
            <span className="adm-security-icon">
              <IconShieldSecurity />
            </span>
            <p className="adm-security-text">
              <strong>Lưu ý bảo mật:</strong> Mọi thao tác tạo và cấp tài
              khoản Admin sẽ được tự động ghi nhận vào Nhật ký hoạt động
              (Audit Trail SHA-256) cùng danh tính người thực hiện.
            </p>
          </div>

          {errorMsg && (
            <div
              style={{
                color: "#ef4444",
                fontSize: 13,
                fontWeight: 500,
                padding: "4px 0",
              }}
            >
              ✕ {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="adm-modal-footer">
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
            <IconPlus />
            {saving
              ? "ĐANG LƯU..."
              : isEdit
              ? "CẬP NHẬT ADMIN"
              : "TẠO TÀI KHOẢN ADMIN"}
          </button>
        </div>
      </div>
    </div>
  );
}
