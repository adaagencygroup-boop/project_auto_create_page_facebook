"use client";

import React, { useState, useEffect } from "react";
import { vpsApi } from "@/lib/api_client";
import { UserProfile, SupportInfo } from "@/types/auth";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { ProfileAccountInfo } from "./_components/ProfileAccountInfo";
import { ProfileSecurityAndLicense } from "./_components/ProfileSecurityAndLicense";
import { ProfileSupportCard } from "./_components/ProfileSupportCard";

export default function ProfilePage() {
  const [username, setUsername] = useState<string>("john123");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [supportInfo, setSupportInfo] = useState<SupportInfo | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Password fields state
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [confirmPassword, setConfirmPassword] = useState<string>("");

  const [showCurrentPassword, setShowCurrentPassword] = useState<boolean>(false);
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("username") || "john123";
    setUsername(storedUser);

    // Fetch user profile from VPS
    vpsApi
      .getMyProfile(storedUser)
      .then((data) => {
        if (data) {
          setProfile(data);
          if (data.username) setUsername(data.username);
        }
      })
      .catch((err) => {
        console.warn("Could not fetch real profile data:", err);
      });

    // Fetch support info from VPS
    vpsApi
      .getSupportInfo()
      .then((data) => {
        if (data) setSupportInfo(data);
      })
      .catch(() => {});

    // Listen to realtime VPS events
    const handleRealtimeEvent = () => {
      vpsApi
        .getMyProfile(storedUser)
        .then((data) => {
          if (data) setProfile(data);
        })
        .catch(() => {});
    };

    window.addEventListener("vps_realtime_event", handleRealtimeEvent);
    return () => {
      window.removeEventListener("vps_realtime_event", handleRealtimeEvent);
    };
  }, []);

  const handleCopyUsername = () => {
    navigator.clipboard.writeText(username);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // 1. Validate form fields before prompting confirmation dialog
  const handleValidateAndPromptConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (!currentPassword.trim()) {
      setMessage({ type: "error", text: "Vui lòng nhập mật khẩu hiện tại!" });
      return;
    }
    if (!newPassword.trim()) {
      setMessage({ type: "error", text: "Vui lòng nhập mật khẩu mới!" });
      return;
    }
    if (newPassword.length < 6) {
      setMessage({ type: "error", text: "Mật khẩu mới phải có ít nhất 6 ký tự!" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "Mật khẩu xác nhận không khớp với mật khẩu mới!" });
      return;
    }

    // Mở ConfirmDialog
    setIsConfirmOpen(true);
  };

  // 2. Thực hiện đổi mật khẩu khi người dùng bấm xác nhận trong ConfirmDialog
  const handleExecuteChangePassword = async () => {
    setIsSubmitting(true);
    try {
      await vpsApi.changePassword(currentPassword, newPassword, username);
      setMessage({ type: "success", text: "Đã cập nhật mật khẩu thành công!" });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setIsConfirmOpen(false);
      setTimeout(() => setMessage(null), 5000);
    } catch (err: any) {
      const errMsg = err?.message || "Lỗi khi cập nhật mật khẩu. Vui lòng thử lại!";
      setMessage({ type: "error", text: errMsg });
      setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setMessage(null);
  };

  return (
    <div className="space-y-6 select-none animate-fadeIn w-full">
      {/* 1. Header & Thông tin tài khoản */}
      <ProfileAccountInfo
        username={username}
        userId={profile?.id}
        contactInfo={profile?.contact_info}
        role={profile?.role}
        status={profile?.status}
        copied={copied}
        onCopyUsername={handleCopyUsername}
      />

      {/* 2. Bản quyền & Gói cước + 3. Bảo mật */}
      <ProfileSecurityAndLicense
        expiredAt={profile?.expired_at}
        daysRemaining={profile?.days_remaining}
        status={profile?.status}
        currentPassword={currentPassword}
        setCurrentPassword={setCurrentPassword}
        newPassword={newPassword}
        setNewPassword={setNewPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        showCurrentPassword={showCurrentPassword}
        setShowCurrentPassword={setShowCurrentPassword}
        showNewPassword={showNewPassword}
        setShowNewPassword={setShowNewPassword}
        showConfirmPassword={showConfirmPassword}
        setShowConfirmPassword={setShowConfirmPassword}
        message={message}
        isSubmitting={isSubmitting}
        onSavePassword={handleValidateAndPromptConfirm}
        onResetForm={handleResetForm}
      />

      {/* 4. Hỗ trợ kỹ thuật */}
      <ProfileSupportCard
        telegram={supportInfo?.telegram}
        hotline={supportInfo?.hotline}
        zalo={supportInfo?.zalo}
      />

      {/* 5. Popup Xác nhận Đổi Mật khẩu */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={() => !isSubmitting && setIsConfirmOpen(false)}
        onConfirm={handleExecuteChangePassword}
        title="Xác nhận đổi mật khẩu"
        description="Bạn có chắc chắn muốn đổi mật khẩu mới cho tài khoản không? Hãy lưu lại mật khẩu mới để đăng nhập cho các phiên tiếp theo."
        confirmText="Đổi mật khẩu"
        cancelText="Hủy bỏ"
        variant="primary"
        loading={isSubmitting}
      />
    </div>
  );
}

