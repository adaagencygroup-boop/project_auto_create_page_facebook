"use client";

import React, { useState, useEffect } from "react";
import { User, api } from "@/lib/api";
import { X, User as UserIcon, Contact, Cpu, Calendar, Copy, CheckCircle2, XCircle } from "lucide-react";
import "./ApprovalModal.css";

interface Props {
  user: User | null;
  onClose: () => void;
  onSuccess: () => void;
  mode?: "approve" | "extend";
}

export default function ApprovalModal({ user, onClose, onSuccess, mode }: Props) {
  const [days, setDays] = useState(30);
  const [customDaysInput, setCustomDaysInput] = useState("");
  const [loadingApprove, setLoadingApprove] = useState(false);
  const [loadingReject, setLoadingReject] = useState(false);
  const [error, setError] = useState("");
  const [copiedHwid, setCopiedHwid] = useState(false);
  const datePickerRef = React.useRef<HTMLInputElement>(null);

  const isExtend = mode === "extend" || (user && user.status === "approved");

  useEffect(() => {
    if (user) {
      setDays(30);
      setCustomDaysInput("");
      setError("");
      setCopiedHwid(false);
    }
  }, [user]);

  if (!user) return null;

  const handleSelectDays = (d: number) => {
    setDays(d);
    setCustomDaysInput("");
  };

  const handleCustomDaysChange = (val: string) => {
    setCustomDaysInput(val);
    if (val === "" || val === "-") {
      setDays(0);
      return;
    }
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed)) {
      setDays(parsed);
    }
  };

  const handleDatePickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value; // Format YYYY-MM-DD
    if (!val) return;
    const selectedDate = new Date(val);
    let base = new Date();
    if (isExtend && user.expired_at) {
      const curExp = parseUtcDate(user.expired_at);
      if (curExp && curExp > new Date()) {
        base = new Date(curExp);
      }
    }
    base.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);

    const diffTime = selectedDate.getTime() - base.getTime();
    const calculatedDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    setDays(calculatedDays);
    setCustomDaysInput(String(calculatedDays));
  };

  const handleConfirm = async () => {
    if (days === 0) {
      setError("Vui lòng nhập số ngày khác 0");
      return;
    }
    setLoadingApprove(true);
    setError("");
    try {
      if (isExtend) {
        await api.extendUser(user.id, days);
      } else {
        await api.approveUser(user.id, days);
      }
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.message || (isExtend ? "Cập nhật thời hạn thất bại" : "Phê duyệt thất bại"));
    } finally {
      setLoadingApprove(false);
    }
  };

  const handleReject = async () => {
    setLoadingReject(true);
    setError("");
    try {
      await api.rejectUser(user.id);
      onSuccess();
      onClose();
    } catch (e: any) {
      setError(e.message || "Từ chối thất bại");
    } finally {
      setLoadingReject(false);
    }
  };

  const copyHwid = (hwidStr: string) => {
    if (!hwidStr) return;
    navigator.clipboard.writeText(hwidStr);
    setCopiedHwid(true);
    setTimeout(() => setCopiedHwid(false), 2000);
  };

  const parseUtcDate = (dateStr: string | null) => {
    if (!dateStr) return null;
    const isoStr = dateStr.endsWith("Z") || dateStr.includes("+") ? dateStr : `${dateStr}Z`;
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? new Date(dateStr) : d;
  };

  // Tính ngày hết hạn dự kiến từ số ngày được chọn
  const calcExpiryDate = () => {
    let exp = new Date();
    if (isExtend && user.expired_at) {
      const curExp = parseUtcDate(user.expired_at);
      if (curExp && curExp > new Date()) {
        exp = new Date(curExp);
      }
    }
    exp.setDate(exp.getDate() + (days || 0));
    const d = String(exp.getDate()).padStart(2, "0");
    const m = String(exp.getMonth() + 1).padStart(2, "0");
    const y = exp.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const formattedCreatedAt = (() => {
    const d = parseUtcDate(user.created_at);
    return d
      ? d.toLocaleString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "—";
  })();

  const displayUid = `UID: #USR-${String(user.id).padStart(5, "0")}-VN`;
  const displayStatus =
    user.status === "pending"
      ? "Pending"
      : user.status === "approved"
      ? "Đã duyệt"
      : user.status === "banned"
      ? "Đã khóa"
      : user.status;

  return (
    <div className="apm-backdrop">
      <div className="apm-modal">
        {/* Close Button Top Right */}
        <button type="button" onClick={onClose} className="apm-close-btn" title="Đóng">
          <X className="w-5 h-5" />
        </button>

        {/* Main 2-Column Grid */}
        <div className="apm-body-grid">
          {/* LEFT COLUMN: USER DETAILS */}
          <div className="apm-left-card">
            <div>
              {/* User Avatar & Status */}
              <div className="apm-user-header">
                <div className="apm-user-profile">
                  <div className="apm-avatar-wrap">
                    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M5.775 22.65C7.05 21.675 8.475 20.9062 10.05 20.3438C11.625 19.7812 13.275 19.5 15 19.5C16.725 19.5 18.375 19.7812 19.95 20.3438C21.525 20.9062 22.95 21.675 24.225 22.65C25.1 21.625 25.7812 20.4625 26.2687 19.1625C26.7562 17.8625 27 16.475 27 15C27 11.675 25.8312 8.84375 23.4937 6.50625C21.1562 4.16875 18.325 3 15 3C11.675 3 8.84375 4.16875 6.50625 6.50625C4.16875 8.84375 3 11.675 3 15C3 16.475 3.24375 17.8625 3.73125 19.1625C4.21875 20.4625 4.9 21.625 5.775 22.65ZM15 16.5C13.525 16.5 12.2812 15.9937 11.2688 14.9812C10.2563 13.9688 9.75 12.725 9.75 11.25C9.75 9.775 10.2563 8.53125 11.2688 7.51875C12.2812 6.50625 13.525 6 15 6C16.475 6 17.7188 6.50625 18.7313 7.51875C19.7438 8.53125 20.25 9.775 20.25 11.25C20.25 12.725 19.7438 13.9688 18.7313 14.9812C17.7188 15.9937 16.475 16.5 15 16.5ZM15 30C12.925 30 10.975 29.6063 9.15 28.8188C7.325 28.0312 5.7375 26.9625 4.3875 25.6125C3.0375 24.2625 1.96875 22.675 1.18125 20.85C0.39375 19.025 0 17.075 0 15C0 12.925 0.39375 10.975 1.18125 9.15C1.96875 7.325 3.0375 5.7375 4.3875 4.3875C5.7375 3.0375 7.325 1.96875 9.15 1.18125C10.975 0.39375 12.925 0 15 0C17.075 0 19.025 0.39375 20.85 1.18125C22.675 1.96875 24.2625 3.0375 25.6125 4.3875C26.9625 5.7375 28.0312 7.325 28.8188 9.15C29.6063 10.975 30 12.925 30 15C30 17.075 29.6063 19.025 28.8188 20.85C28.0312 22.675 26.9625 24.2625 25.6125 25.6125C24.2625 26.9625 22.675 28.0312 20.85 28.8188C19.025 29.6063 17.075 30 15 30Z"
                        fill="#2563EB"
                      />
                    </svg>
                    <span className="apm-status-dot-bottom" />
                  </div>
                  <div className="apm-user-info">
                    <h3 className="apm-username">{user.username}</h3>
                    <p className="apm-uid">{displayUid}</p>
                  </div>
                </div>

                <div className="apm-status-badge">
                  <span className="apm-status-dot" />
                  <span>{displayStatus}</span>
                </div>
              </div>

              {/* Details list */}
              <div className="apm-details-list">
                {/* Username */}
                <div className="apm-detail-item">
                  <div className="apm-detail-left">
                    <UserIcon className="apm-detail-icon" />
                    <span>Username</span>
                  </div>
                  <div className="apm-detail-val-badge">{user.username}</div>
                </div>

                {/* Contact Info */}
                <div className="apm-detail-item">
                  <div className="apm-detail-left">
                    <Contact className="apm-detail-icon" />
                    <span>Thông tin liên hệ</span>
                  </div>
                  <div>
                    <div className="apm-detail-val-text">{user.contact_info || "Chưa cập nhật"}</div>
                  </div>
                </div>

                {/* HWID */}
                <div className="apm-detail-item">
                  <div className="apm-detail-left">
                    <Cpu className="apm-detail-icon" />
                    <span>Mã phần cứng (HWID)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {user.hwid ? (
                      <div className="apm-hwid-badge">
                        {user.hwid.length > 14 ? `${user.hwid.slice(0, 14)}...` : user.hwid}
                        <button
                          type="button"
                          onClick={() => copyHwid(user.hwid!)}
                          className="apm-copy-btn"
                          title="Copy HWID"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs italic text-slate-400">Tự gán ở lần đầu login</span>
                    )}
                  </div>
                </div>

                {/* Registration Date */}
                <div className="apm-detail-item">
                  <div className="apm-detail-left">
                    <Calendar className="apm-detail-icon" />
                    <span>Ngày đăng ký</span>
                  </div>
                  <div className="apm-detail-val-text font-mono">{formattedCreatedAt}</div>
                </div>
              </div>
            </div>

            {/* Left Footer Info */}
            <div className="apm-left-footer">
              <span className="flex items-center gap-1.5">
                <span className="apm-ip-dot" />
                IP: 118.69.182.204 (Hà Nội, VN)
              </span>
              <span>Phiên bản Client: v2.3.9</span>
            </div>
          </div>

          {/* RIGHT COLUMN: LICENSE ALLOCATION */}
          <div className="apm-right-card">
            <div>
              {/* Header */}
              <div className="apm-right-header">
                <div className="apm-right-title-wrap">
                  <div className="apm-key-icon-box">
                    <svg width="19" height="10" viewBox="0 0 19 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path
                        d="M5 10C3.61111 10 2.43056 9.51389 1.45833 8.54167C0.486111 7.56944 0 6.38889 0 5C0 3.61111 0.486111 2.43056 1.45833 1.45833C2.43056 0.486111 3.61111 0 5 0C5.91667 0 6.75694 0.229167 7.52083 0.6875C8.28472 1.14583 8.88889 1.75 9.33333 2.5H18.3333V7.5H16.6667V10H11.6667V7.5H9.33333C8.88889 8.25 8.28472 8.85417 7.52083 9.3125C6.75694 9.77083 5.91667 10 5 10ZM5 8.33333C5.91667 8.33333 6.65278 8.05208 7.20833 7.48958C7.76389 6.92708 8.09722 6.375 8.20833 5.83333H13.3333V8.33333H15V5.83333H16.6667V4.16667H8.20833C8.09722 3.625 7.76389 3.07292 7.20833 2.51042C6.65278 1.94792 5.91667 1.66667 5 1.66667C4.08333 1.66667 3.29861 1.99306 2.64583 2.64583C1.99306 3.29861 1.66667 4.08333 1.66667 5C1.66667 5.91667 1.99306 6.70139 2.64583 7.35417C3.29861 8.00694 4.08333 8.33333 5 8.33333ZM5 6.66667C5.45833 6.66667 5.85069 6.50347 6.17708 6.17708C6.50347 5.85069 6.66667 5.45833 6.66667 5C6.66667 4.54167 6.50347 4.14931 6.17708 3.82292C5.85069 3.49653 5.45833 3.33333 5 3.33333C4.54167 3.33333 4.14931 3.49653 3.82292 3.82292C3.49653 4.14931 3.33333 4.54167 3.33333 5C3.33333 5.45833 3.49653 5.85069 3.82292 6.17708C4.14931 6.50347 4.54167 6.66667 5 6.66667Z"
                        fill="#2563EB"
                      />
                    </svg>
                  </div>
                  <h3 className="apm-right-title">{isExtend ? "Gia hạn license" : "Cấp license"}</h3>
                </div>
                <span className="apm-tier-badge">PRO TIER</span>
              </div>

              {/* Section: Thời hạn sử dụng */}
              <label className="apm-section-label">Thời hạn sử dụng</label>
              <div className="apm-durations-stack">
                {/* 30 ngày */}
                <div
                  onClick={() => handleSelectDays(30)}
                  className={`apm-duration-radio-card ${
                    days === 30 && !customDaysInput ? "apm-duration-radio-card--active" : "apm-duration-radio-card--inactive"
                  }`}
                >
                  <div className="apm-duration-card-left">
                    <div className={days === 30 && !customDaysInput ? "apm-radio-circle-active" : "apm-radio-circle-inactive"} />
                    <span className="apm-duration-card-title">30 ngày</span>
                  </div>
                  <span className="apm-badge-recommend">Khuyên dùng</span>
                </div>

                {/* 90 ngày */}
                <div
                  onClick={() => handleSelectDays(90)}
                  className={`apm-duration-radio-card ${
                    days === 90 && !customDaysInput ? "apm-duration-radio-card--active" : "apm-duration-radio-card--inactive"
                  }`}
                >
                  <div className="apm-duration-card-left">
                    <div className={days === 90 && !customDaysInput ? "apm-radio-circle-active" : "apm-radio-circle-inactive"} />
                    <span className="apm-duration-card-title">90 ngày</span>
                  </div>
                  <span className="apm-badge-quarter">Gói quý</span>
                </div>

                {/* 365 ngày */}
                <div
                  onClick={() => handleSelectDays(365)}
                  className={`apm-duration-radio-card ${
                    days === 365 && !customDaysInput ? "apm-duration-radio-card--active" : "apm-duration-radio-card--inactive"
                  }`}
                >
                  <div className="apm-duration-card-left">
                    <div className={days === 365 && !customDaysInput ? "apm-radio-circle-active" : "apm-radio-circle-inactive"} />
                    <span className="apm-duration-card-title">365 ngày</span>
                  </div>
                  <span className="apm-badge-save">Tiết kiệm 25%</span>
                </div>
              </div>

              {/* Custom time */}
              <label className="apm-section-label">Nhập thời gian</label>
              <div className="apm-input-time-wrap">
                <input
                  type="number"
                  value={customDaysInput}
                  onChange={(e) => handleCustomDaysChange(e.target.value)}
                  placeholder={isExtend ? "Nhập số ngày (VD: 30 hoặc -10 để trừ)" : "Nhập số ngày sử dụng"}
                  className="apm-input-time"
                />
                <span className="apm-input-time-suffix">Ngày</span>
              </div>

              {/* Expected Expiry Date */}
              <div className="apm-exp-header">
                <label className="apm-section-label" style={{ marginBottom: 0 }}>
                  Ngày hết hạn dự kiến
                </label>
                <span className="apm-exp-auto">Tự động tính</span>
              </div>
              <div
                className="apm-exp-input-wrap cursor-pointer"
                onClick={() => datePickerRef.current?.showPicker ? datePickerRef.current.showPicker() : datePickerRef.current?.focus()}
              >
                <input
                  type="text"
                  readOnly
                  value={calcExpiryDate()}
                  className="apm-exp-input cursor-pointer"
                />
                <svg className="apm-exp-icon cursor-pointer" width="14" height="15" viewBox="0 0 14 15" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M1.5 15C1.0875 15 0.734375 14.8531 0.440625 14.5594C0.146875 14.2656 0 13.9125 0 13.5V3C0 2.5875 0.146875 2.23438 0.440625 1.94062C0.734375 1.64687 1.0875 1.5 1.5 1.5H2.25V0H3.75V1.5H9.75V0H11.25V1.5H12C12.4125 1.5 12.7656 1.64687 13.0594 1.94062C13.3531 2.23438 13.5 2.5875 13.5 3V13.5C13.5 13.9125 13.3531 14.2656 13.0594 14.5594C12.7656 14.8531 12.4125 15 12 15H1.5ZM1.5 13.5H12V6H1.5V13.5ZM1.5 4.5H12V3H1.5V4.5ZM1.5 4.5V3V4.5ZM6.75 9C6.5375 9 6.35938 8.92813 6.21562 8.78438C6.07187 8.64062 6 8.4625 6 8.25C6 8.0375 6.07187 7.85938 6.21562 7.71562C6.35938 7.57187 6.5375 7.5 6.75 7.5C6.9625 7.5 7.14062 7.57187 7.28438 7.71562C7.42813 7.85938 7.5 8.0375 7.5 8.25C7.5 8.4625 7.42813 8.64062 7.28438 8.78438C7.14062 8.92813 6.9625 9 6.75 9ZM3.75 9C3.5375 9 3.35938 8.92813 3.21563 8.78438C3.07188 8.64062 3 8.4625 3 8.25C3 8.0375 3.07188 7.85938 3.21563 7.71562C3.35938 7.57187 3.5375 7.5 3.75 7.5C3.9625 7.5 4.14062 7.57187 4.28438 7.71562C4.42813 7.85938 4.5 8.0375 4.5 8.25C4.5 8.4625 4.42813 8.64062 4.28438 8.78438C4.14062 8.92813 3.9625 9 3.75 9ZM9.75 9C9.5375 9 9.35938 8.92813 9.21562 8.78438C9.07187 8.64062 9 8.4625 9 8.25C9 8.0375 9.07187 7.85938 9.21562 7.71562C9.35938 7.57187 9.5375 7.5 9.75 7.5C9.9625 7.5 10.1406 7.57187 10.2844 7.71562C10.4281 7.85938 10.5 8.0375 10.5 8.25C10.5 8.4625 10.4281 8.64062 10.2844 8.78438C10.1406 8.92813 9.9625 9 9.75 9ZM6.75 12C6.5375 12 6.35938 11.9281 6.21562 11.7844C6.07187 11.6406 6 11.4625 6 11.25C6 11.0375 6.07187 10.8594 6.21562 10.7156C6.35938 10.5719 6.5375 10.5 6.75 10.5C6.9625 10.5 7.14062 10.5719 7.28438 10.7156C7.42813 10.8594 7.5 11.0375 7.5 11.25C7.5 11.4625 7.42813 11.6406 7.28438 11.7844C7.14062 11.9281 6.9625 12 6.75 12ZM3.75 12C3.5375 12 3.35938 11.9281 3.21563 11.7844C3.07188 11.6406 3 11.4625 3 11.25C3 11.0375 3.07188 10.8594 3.21563 10.7156C3.35938 10.5719 3.5375 10.5 3.75 10.5C3.9625 10.5 4.14062 10.5719 4.28438 10.7156C4.42813 10.8594 4.5 11.0375 4.5 11.25C4.5 11.4625 4.42813 11.6406 4.28438 11.7844C4.14062 11.9281 3.9625 12 3.75 12ZM9.75 12C9.5375 12 9.35938 11.9281 9.21562 11.7844C9.07187 11.6406 9 11.4625 9 11.25C9 11.0375 9.07187 10.8594 9.21562 10.7156C9.35938 10.5719 9.5375 10.5 9.75 10.5C9.9625 10.5 10.1406 10.5719 10.2844 10.7156C10.4281 10.8594 10.5 11.0375 10.5 11.25C10.5 11.4625 10.4281 11.6406 10.2844 11.7844C10.1406 11.9281 9.9625 12 9.75 12Z" fill="currentColor"/>
                </svg>
                <input
                  ref={datePickerRef}
                  type="date"
                  onChange={handleDatePickerChange}
                  className="sr-only absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                />
              </div>

              {error && <div className="apm-error">{error}</div>}
            </div>

            {/* Bottom Actions */}
            <div className="apm-actions-grid">
              <button
                type="button"
                onClick={handleConfirm}
                disabled={loadingApprove || loadingReject}
                className="apm-approve-btn"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {loadingApprove
                    ? isExtend
                      ? days < 0
                        ? "Đang trừ ngày..."
                        : "Đang gia hạn..."
                      : "Đang duyệt..."
                    : isExtend
                    ? days < 0
                      ? "Trừ ngày"
                      : "Gia hạn"
                    : "Duyệt"}
                </span>
              </button>

              {isExtend ? (
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loadingApprove}
                  className="apm-cancel-btn"
                >
                  <X className="w-4 h-4" />
                  <span>Hủy</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={loadingApprove || loadingReject}
                  className="apm-reject-btn"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{loadingReject ? "Đang xử lý..." : "Từ chối"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
