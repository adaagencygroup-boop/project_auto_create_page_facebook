"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { vpsApi, localApi } from "@/lib/api_client";
import { useToast } from "@/components/common/Alert";
import { RegisterHeader } from "./_components/RegisterHeader";
import { RegisterHeroBanner } from "./_components/RegisterHeroBanner";
import { RegisterForm, RegisterFieldErrors } from "./_components/RegisterForm";

export default function DesktopRegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [hwid, setHwid] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  useEffect(() => {
    localApi
      .getHwid()
      .then((data) => {
        if (data && data.hwid) {
          setHwid(data.hwid);
        } else {
          setHwid("HWID-8F3K44-B902-99FA-2C9B");
        }
      })
      .catch(() => {
        setHwid("HWID-8F3K44-B902-99FA-2C9B");
      });
  }, []);

  const handleCopyHwid = () => {
    if (!hwid) return;
    navigator.clipboard.writeText(hwid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const clearFieldError = (fieldName: keyof RegisterFieldErrors) => {
    if (fieldErrors[fieldName]) {
      setFieldErrors((prev) => {
        const updated = { ...prev };
        delete updated[fieldName];
        return updated;
      });
    }
    if (serverError) setServerError("");
  };

  const validate = (): boolean => {
    const errors: RegisterFieldErrors = {};

    // Validate Username
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      errors.username = "Vui lòng nhập tên đăng nhập.";
    } else if (trimmedUsername.length < 3) {
      errors.username = "Tên đăng nhập phải có tối thiểu 3 ký tự.";
    } else if (!/^[a-zA-Z0-9_.-]+$/.test(trimmedUsername)) {
      errors.username = "Tên đăng nhập không được chứa dấu cách hoặc ký tự đặc biệt.";
    }

    // Validate Password
    if (!password) {
      errors.password = "Vui lòng nhập mật khẩu.";
    } else if (password.length < 6) {
      errors.password = "Mật khẩu phải có độ dài tối thiểu 6 ký tự.";
    }

    // Validate Confirm Password
    if (!confirmPassword) {
      errors.confirmPassword = "Vui lòng xác nhận lại mật khẩu.";
    } else if (password !== confirmPassword) {
      errors.confirmPassword = "Mật khẩu xác nhận không trùng khớp.";
    }

    // Validate Contact Info
    const trimmedContact = contactInfo.trim();
    if (!trimmedContact) {
      errors.contactInfo = "Vui lòng nhập SĐT, Zalo hoặc Telegram liên hệ.";
    } else if (trimmedContact.length < 3) {
      errors.contactInfo = "Thông tin liên hệ quá ngắn.";
    }

    // Validate Terms Agreement
    if (!agreed) {
      errors.agreed = "Bạn cần đồng ý với Điều khoản dịch vụ và bảo mật HWID.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    setSuccessMsg("");

    if (!validate()) {
      return;
    }

    setLoading(true);

    try {
      const res = await vpsApi.register(username.trim(), password, contactInfo.trim(), hwid);
      if (res && (res.user_id || res.message || res.status === "pending")) {
        setSuccessMsg("Đăng ký tài khoản thành công! Đang chuyển hướng...");
        toast.success("Đăng ký tài khoản thành công! Đang chuyển hướng đến trang chờ kích hoạt...", "ĐĂNG KÝ THÀNH CÔNG");
        localStorage.setItem("pending_username", username.trim());
        setTimeout(() => {
          router.push("/pending");
        }, 1000);
      } else {
        const msg = "Đăng ký không thành công. Vui lòng thử lại sau.";
        setServerError(msg);
        toast.error(msg, "ĐĂNG KÝ THẤT BẠI");
      }
    } catch (err: any) {
      let errorMsg =
        typeof err?.message === "string"
          ? err.message
          : String(err || "Không thể kết nối tới máy chủ xác thực VPS");

      if (
        errorMsg.toLowerCase().includes("user already exists") ||
        errorMsg.toLowerCase().includes("username already registered")
      ) {
        errorMsg = "Tên đăng nhập đã tồn tại. Vui lòng chọn tên khác.";
        setFieldErrors((prev) => ({ ...prev, username: errorMsg }));
        toast.error(errorMsg, "ĐĂNG KÝ THẤT BẠI");
      } else {
        setServerError(errorMsg);
        toast.error(errorMsg, "ĐĂNG KÝ THẤT BẠI");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen lg:h-screen flex flex-col bg-[#51535B] select-none font-['Plus_Jakarta_Sans',sans-serif] text-white overflow-y-auto lg:overflow-hidden">
      {/* TitleBar & Navigation Header */}
      <RegisterHeader />

      {/* Content Area */}
      <div className="flex flex-col lg:flex-row flex-1 lg:overflow-hidden bg-[radial-gradient(101.32%_174.17%_at_10%_20%,rgba(14,165,233,0.12)_0%,rgba(14,165,233,0)_50%),radial-gradient(101.32%_174.17%_at_90%_80%,rgba(37,99,235,0.1)_0%,rgba(37,99,235,0)_60%)]">
        {/* Left Branding Hero Section */}
        <RegisterHeroBanner />

        {/* Right Section - Registration Form Card */}
        <RegisterForm
          username={username}
          setUsername={setUsername}
          password={password}
          setPassword={setPassword}
          confirmPassword={confirmPassword}
          setConfirmPassword={setConfirmPassword}
          contactInfo={contactInfo}
          setContactInfo={setContactInfo}
          hwid={hwid}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          showConfirmPassword={showConfirmPassword}
          setShowConfirmPassword={setShowConfirmPassword}
          agreed={agreed}
          setAgreed={setAgreed}
          copied={copied}
          onCopyHwid={handleCopyHwid}
          loading={loading}
          fieldErrors={fieldErrors}
          clearFieldError={clearFieldError}
          onSubmit={handleRegister}
        />
      </div>
    </div>
  );
}
