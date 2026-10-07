"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { vpsApi, localApi } from "@/lib/api_client";
import { saveAuthSession, getAuthToken, isTokenValid } from "@/lib/auth";
import { useToast } from "@/components/common/Alert";
import { ForgotPasswordModal } from "@/app/(auth)/forgot-password/page";
import { LoginHeader } from "./_components/LoginHeader";
import { LoginHeroBanner } from "./_components/LoginHeroBanner";
import { LoginForm, FieldErrors } from "./_components/LoginForm";

export default function DesktopLoginPage() {
  const router = useRouter();
  const toast = useToast();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [hwid, setHwid] = useState(() => localApi.getCachedHwid());
  const [hwidLoading, setHwidLoading] = useState(!localApi.getCachedHwid());
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [serverError, setServerError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    // If user already has valid session, redirect directly to dashboard
    const existingToken = getAuthToken();
    if (existingToken && isTokenValid(existingToken)) {
      router.replace("/dashboard");
      return;
    }

    // Load remembered username if available
    const savedUser = localStorage.getItem("remembered_username");
    if (savedUser) {
      setUsername(savedUser);
      setRememberMe(true);
    }

    // Collect HWID from Local Python Engine with retry loop
    let isMounted = true;
    localApi
      .getHwid(40, 300)
      .then((data) => {
        if (isMounted && data && data.hwid) {
          setHwid(data.hwid);
          setHwidLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.warn("Chưa kết nối được Local Engine để lấy HWID:", err);
          setHwidLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleCopyHwid = () => {
    if (!hwid) return;
    navigator.clipboard.writeText(hwid);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const clearFieldError = (fieldName: keyof FieldErrors) => {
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
    const errors: FieldErrors = {};

    if (!username.trim()) {
      errors.username = "Vui lòng nhập tên đăng nhập.";
    }

    if (!password) {
      errors.password = "Vui lòng nhập mật khẩu.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    setSuccessMsg("");

    if (!validate()) {
      return;
    }

    setLoading(true);

    try {
      let currentHwid = hwid;
      if (!currentHwid) {
        try {
          setHwidLoading(true);
          const hwidData = await localApi.getHwid(15, 300);
          if (hwidData && hwidData.hwid) {
            currentHwid = hwidData.hwid;
            setHwid(currentHwid);
          }
          setHwidLoading(false);
        } catch {
          setHwidLoading(false);
          const errMsg = "Đang khởi động dịch vụ phần cứng (Local Engine), vui lòng chờ vài giây rồi thử lại...";
          setServerError(errMsg);
          toast.warning(errMsg, "KẾT NỐI PHẦN CỨNG");
          setLoading(false);
          return;
        }
      }

      const trimmedUser = username.trim();
      const res = await vpsApi.verifyLicense(trimmedUser, password, currentHwid);

      if (rememberMe) {
        localStorage.setItem("remembered_username", trimmedUser);
      } else {
        localStorage.removeItem("remembered_username");
      }

      if (res.status === "pending") {
        localStorage.setItem("pending_username", trimmedUser);
        toast.info("Tài khoản đang chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
        setTimeout(() => {
          router.push("/pending");
        }, 400);
        return;
      }

      if (res.status === "rejected") {
        localStorage.setItem("rejected_username", trimmedUser);
        toast.error("Tài khoản đã bị từ chối kích hoạt! Đang chuyển hướng...", "TÀI KHOẢN TỪ CHỐI");
        setTimeout(() => {
          router.push("/rejected");
        }, 400);
        return;
      }

      if (res.status === "banned" || res.status === "locked") {
        localStorage.setItem("locked_username", trimmedUser);
        toast.error("Tài khoản đang bị khóa! Đang chuyển hướng...", "TÀI KHOẢN KHÓA");
        setTimeout(() => {
          router.push("/lock-account");
        }, 400);
        return;
      }

      if (res.access_token) {
        if (res.status === "expired") {
          localStorage.setItem("user_status", "expired");
          setSuccessMsg("Đăng nhập thành công (Bản quyền đã hết hạn).");
          toast.warning("Bản quyền của bạn đã hết hạn! Vui lòng gia hạn để sử dụng đầy đủ tính năng.", "BẢN QUYỀN HẾT HẠN");
        } else {
          localStorage.setItem("user_status", res.status || "approved");
          setSuccessMsg("Đăng nhập thành công! Đang vào phần mềm...");
          toast.success("Đăng nhập thành công! Đang chuyển hướng vào hệ thống...", "XÁC THỰC THÀNH CÔNG");
        }
        saveAuthSession(res.access_token, trimmedUser, rememberMe);
        setTimeout(() => {
          router.push("/dashboard");
        }, 800);
      } else {
        const errMsg = "Mật khẩu không khớp với bản quyền đã đăng ký hoặc tài khoản đã bị khóa do vi phạm chính sách bảo mật.";
        setServerError(errMsg);
        toast.error(errMsg, "ĐĂNG NHẬP THẤT BẠI");
        setLoading(false);
      }
    } catch (err: any) {
      const errorMsg =
        typeof err?.message === "string"
          ? err.message
          : String(err || "Không thể kết nối đến máy chủ xác thực VPS");

      if (
        errorMsg.includes("ACCOUNT_PENDING") ||
        errorMsg.toLowerCase().includes("pending") ||
        errorMsg.toLowerCase().includes("chờ duyệt")
      ) {
        localStorage.setItem("pending_username", username.trim());
        toast.info("Tài khoản đang chờ duyệt! Đang chuyển hướng...", "CHỜ DUYỆT");
        setTimeout(() => {
          router.push("/pending");
        }, 400);
        return;
      }

      if (
        errorMsg.includes("ACCOUNT_REJECTED") ||
        errorMsg.toLowerCase().includes("từ chối")
      ) {
        localStorage.setItem("rejected_username", username.trim());
        toast.error("Tài khoản đã bị từ chối kích hoạt! Đang chuyển hướng...", "TÀI KHOẢN TỪ CHỐI");
        setTimeout(() => {
          router.push("/rejected");
        }, 400);
        return;
      }

      if (
        errorMsg.includes("ACCOUNT_BANNED") ||
        errorMsg.includes("ERR_HWID_MISMATCH") ||
        errorMsg.toLowerCase().includes("bị khóa")
      ) {
        localStorage.setItem("locked_username", username.trim());
        toast.error("Tài khoản đang bị khóa! Đang chuyển hướng...", "TÀI KHOẢN KHÓA");
        setTimeout(() => {
          router.push("/lock-account");
        }, 400);
        return;
      }

      if (
        errorMsg.includes("Tài khoản không tồn tại") ||
        errorMsg.includes("ACCOUNT_NOT_FOUND")
      ) {
        const notFoundMsg = "Tài khoản không tồn tại trên hệ thống.";
        setFieldErrors((prev) => ({ ...prev, username: notFoundMsg }));
        setServerError(notFoundMsg);
        toast.error(notFoundMsg, "ĐĂNG NHẬP THẤT BẠI");
        setLoading(false);
        return;
      }

      if (
        errorMsg.includes("Mật khẩu không chính xác") ||
        errorMsg.includes("INVALID_PASSWORD")
      ) {
        const pwdMsg = "Mật khẩu không chính xác.";
        setFieldErrors((prev) => ({ ...prev, password: pwdMsg }));
        setServerError(pwdMsg);
        toast.error(pwdMsg, "ĐĂNG NHẬP THẤT BẠI");
        setLoading(false);
        return;
      }

      setServerError(errorMsg);
      toast.error(errorMsg, "ĐĂNG NHẬP THẤT BẠI");
      setLoading(false);
    }
  };

  return (
    <div className="w-full min-h-screen lg:h-screen flex flex-col bg-[#51535B] select-none font-jakarta text-white overflow-y-auto lg:overflow-hidden">
      {/* TitleBar & Navigation Header */}
      <LoginHeader />

      {/* Content Area */}
      <div className="flex flex-col lg:flex-row flex-1 lg:overflow-hidden bg-auth-container">
        {/* Left Branding Hero Section */}
        <LoginHeroBanner />

        {/* Right Section - Login Form Card */}
        <LoginForm
          username={username}
          setUsername={setUsername}
          password={password}
          setPassword={setPassword}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          rememberMe={rememberMe}
          setRememberMe={setRememberMe}
          hwid={hwid}
          hwidLoading={hwidLoading}
          copied={copied}
          onCopyHwid={handleCopyHwid}
          loading={loading}
          fieldErrors={fieldErrors}
          clearFieldError={clearFieldError}
          onSubmit={handleLogin}
          onOpenForgotModal={() => setShowForgotModal(true)}
        />
      </div>

      {/* Forgot Password Popup Modal with backdrop blur */}
      <ForgotPasswordModal
        isOpen={showForgotModal}
        onClose={() => setShowForgotModal(false)}
      />
    </div>
  );
}

