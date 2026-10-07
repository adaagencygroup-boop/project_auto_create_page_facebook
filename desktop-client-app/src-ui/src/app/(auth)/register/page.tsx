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
  const [hwid, setHwid] = useState(() => localApi.getCachedHwid());
  const [hwidLoading, setHwidLoading] = useState(!localApi.getCachedHwid());
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [serverError, setServerError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});

  useEffect(() => {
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

  const validateUsername = (val: string): string | undefined => {
    const trimmed = val.replace(/\s+/g, "");
    if (!trimmed) {
      return "Vui lòng nhập tên đăng nhập.";
    }
    if (trimmed.length > 25) {
      return "Tên đăng nhập không được vượt quá 25 ký tự.";
    }
    if (!/[a-zA-Z0-9]/.test(trimmed)) {
      return "Tên đăng nhập phải chứa chữ cái hoặc chữ số.";
    }
    if (/[^a-zA-Z0-9]/.test(trimmed)) {
      return "Tên đăng nhập không được chứa ký tự đặc biệt hoặc dấu cách.";
    }
    if (!/^[a-zA-Z]/.test(trimmed)) {
      return "Tên đăng nhập phải bắt đầu bằng chữ cái.";
    }
    if (trimmed.length < 3) {
      return "Tên đăng nhập phải có tối thiểu 3 ký tự.";
    }
    return undefined;
  };

  const validatePassword = (val: string): string | undefined => {
    if (!val || val.trim().length === 0) {
      return "Mật khẩu không được để trống hoặc chỉ chứa khoảng trắng.";
    }
    if (val.length > 12) {
      return "Mật khẩu không được vượt quá 12 ký tự.";
    }
    const hasUpper = /[A-Z]/.test(val);
    const hasLower = /[a-z]/.test(val);
    const hasDigit = /[0-9]/.test(val);
    const hasSpecial = /[^a-zA-Z0-9]/.test(val);

    if (val.length < 8 || !hasUpper || !hasLower || !hasDigit || !hasSpecial) {
      return "Mật khẩu phải từ 8 đến 12 ký tự, bao gồm ít nhất 1 chữ hoa, 1 chữ thường, 1 chữ số và 1 ký tự đặc biệt.";
    }
    return undefined;
  };

  const validateConfirmPassword = (confirmVal: string, passwordVal: string): string | undefined => {
    if (!confirmVal) {
      return "Vui lòng xác nhận lại mật khẩu.";
    }
    if (confirmVal !== passwordVal) {
      return "Mật khẩu xác nhận không trùng khớp.";
    }
    return undefined;
  };

  const validateContactInfo = (val: string): string | undefined => {
    const digits = val.replace(/\D/g, "");
    if (!digits) {
      return "Vui lòng nhập số điện thoại liên hệ.";
    }
    if (!digits.startsWith("0")) {
      return "Số điện thoại phải bắt đầu bằng số 0.";
    }
    if (digits.length < 10) {
      return "Số điện thoại phải có đủ 10 chữ số.";
    }
    if (digits.length > 10) {
      return "Số điện thoại không được vượt quá 10 chữ số.";
    }
    return undefined;
  };

  const handleUsernameChange = (rawVal: string) => {
    const val = rawVal.replace(/\s+/g, "");
    setUsername(val);
    const err = validateUsername(val);
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (err) {
        updated.username = err;
      } else {
        delete updated.username;
      }
      return updated;
    });
    if (serverError) setServerError("");
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    const err = validatePassword(val);
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (err) {
        updated.password = err;
      } else {
        delete updated.password;
      }
      // Đồng thời cập nhật lại validate xác nhận mật khẩu nếu đã nhập
      if (confirmPassword) {
        const cpErr = validateConfirmPassword(confirmPassword, val);
        if (cpErr) {
          updated.confirmPassword = cpErr;
        } else {
          delete updated.confirmPassword;
        }
      }
      return updated;
    });
    if (serverError) setServerError("");
  };

  const handleConfirmPasswordChange = (val: string) => {
    setConfirmPassword(val);
    const err = validateConfirmPassword(val, password);
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (err) {
        updated.confirmPassword = err;
      } else {
        delete updated.confirmPassword;
      }
      return updated;
    });
    if (serverError) setServerError("");
  };

  const handleContactInfoChange = (rawVal: string) => {
    const val = rawVal.replace(/\D/g, "").slice(0, 10);
    setContactInfo(val);
    const err = validateContactInfo(val);
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (err) {
        updated.contactInfo = err;
      } else {
        delete updated.contactInfo;
      }
      return updated;
    });
    if (serverError) setServerError("");
  };

  const handleAgreedChange = (val: boolean) => {
    setAgreed(val);
    setFieldErrors((prev) => {
      const updated = { ...prev };
      if (val) {
        delete updated.agreed;
      } else {
        updated.agreed = "Bạn cần đồng ý với Điều khoản dịch vụ và bảo mật HWID.";
      }
      return updated;
    });
  };

  const validate = (): boolean => {
    const errors: RegisterFieldErrors = {};

    const uErr = validateUsername(username);
    if (uErr) errors.username = uErr;

    const pErr = validatePassword(password);
    if (pErr) errors.password = pErr;

    const cpErr = validateConfirmPassword(confirmPassword, password);
    if (cpErr) errors.confirmPassword = cpErr;

    const cErr = validateContactInfo(contactInfo);
    if (cErr) errors.contactInfo = cErr;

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

      const res = await vpsApi.register(username.trim(), password, contactInfo.trim(), currentHwid);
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
    <div className="w-full min-h-screen lg:h-screen flex flex-col bg-[#51535B] select-none font-jakarta text-white overflow-y-auto lg:overflow-hidden">
      {/* TitleBar & Navigation Header */}
      <RegisterHeader />

      {/* Content Area */}
      <div className="flex flex-col lg:flex-row flex-1 lg:overflow-hidden bg-auth-container">
        {/* Left Branding Hero Section */}
        <RegisterHeroBanner />

        {/* Right Section - Registration Form Card */}
        <RegisterForm
          username={username}
          setUsername={handleUsernameChange}
          password={password}
          setPassword={handlePasswordChange}
          confirmPassword={confirmPassword}
          setConfirmPassword={handleConfirmPasswordChange}
          contactInfo={contactInfo}
          setContactInfo={handleContactInfoChange}
          hwid={hwid}
          hwidLoading={hwidLoading}
          showPassword={showPassword}
          setShowPassword={setShowPassword}
          showConfirmPassword={showConfirmPassword}
          setShowConfirmPassword={setShowConfirmPassword}
          agreed={agreed}
          setAgreed={handleAgreedChange}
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

