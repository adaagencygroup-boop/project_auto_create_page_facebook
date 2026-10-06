//auth.ts — Quản lý phiên xác thực, kiểm tra JWT, và bảo mật đăng xuất / chặn truy cập trái phép.
import { DecodedToken } from "@/types/auth";

export type { DecodedToken };

//Giải mã payload của JWT token ở phía Client an toàn
export function decodeJwt(token: string): DecodedToken | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

//Kiểm tra xem token có hợp lệ và còn hạn sử dụng hay không
export function isTokenValid(token: string | null | undefined): boolean {
  if (!token || typeof token !== "string" || !token.trim()) {
    return false;
  }

  const payload = decodeJwt(token);
  if (!payload) {
    // Nếu token không đúng cấu trúc JWT
    return false;
  }

  // Kiểm tra thời hạn hết hạn (exp) tính theo giây
  if (payload.exp) {
    const nowInSeconds = Math.floor(Date.now() / 1000);
    // Cho phép dung sai 5 giây
    if (payload.exp <= nowInSeconds - 5) {
      return false;
    }
  }

  return true;
}

//Lấy Access Token hiện tại từ Storage
export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  const token = sessionStorage.getItem("user_token") || localStorage.getItem("user_token");
  if (!isTokenValid(token)) {
    return null;
  }
  return token;
}

//Lấy Username hiện tại
export function getAuthUser(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem("username") || localStorage.getItem("username");
}

//Lưu phiên đăng nhập mới
export function clearUserWorkspaceState() {
  if (typeof window === "undefined") return;
  try {
    const clearWorkspaceKeys = (storage: Storage) => {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith("pageforge_")) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => storage.removeItem(key));
    };

    clearWorkspaceKeys(localStorage);
    clearWorkspaceKeys(sessionStorage);
  } catch (e) {
    console.error("Error clearing user workspace state:", e);
  }
}

export function saveAuthSession(token: string, username: string, rememberSession = false) {
  if (typeof window === "undefined") return;
  const oldUser = getAuthUser();
  if (oldUser && oldUser !== username) {
    clearUserWorkspaceState();
  }
  if (rememberSession) {
    localStorage.setItem("user_token", token);
    localStorage.setItem("username", username);
    localStorage.setItem("remembered_username", username);
    sessionStorage.removeItem("user_token");
    sessionStorage.removeItem("username");
  } else {
    sessionStorage.setItem("user_token", token);
    sessionStorage.setItem("username", username);
    localStorage.removeItem("user_token");
    localStorage.removeItem("username");
    localStorage.removeItem("remembered_username");
  }
}

//Xóa sạch toàn bộ phiên đăng nhập, thu hồi quyền và chặn Back URL
export function clearAuthSession(redirectToLogin = true) {
  if (typeof window === "undefined") return;

  const token = getAuthToken();
  if (token) {
    try {
      const vpsBase = process.env.NEXT_PUBLIC_VPS_API_URL?.trim().replace(/\/$/, "") || "https://vps-license-server.onrender.com";
      fetch(`${vpsBase}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }).catch((e) => console.error("Logout API error:", e));
    } catch (e) {
      console.error("Logout notification error:", e);
    }
  }

  // Xóa sạch token và thông tin phiên đăng nhập ở cả localStorage và sessionStorage
  localStorage.removeItem("user_token");
  localStorage.removeItem("username");
  localStorage.removeItem("pending_username");
  localStorage.removeItem("locked_username");
  localStorage.removeItem("rejected_username");
  sessionStorage.removeItem("user_token");
  sessionStorage.removeItem("username");
  clearUserWorkspaceState();

  if (redirectToLogin) {
    // Sử dụng location.replace để xóa bỏ trang bảo mật khỏi stack lịch sử của trình duyệt
    // Ngăn chặn nút Back của trình duyệt quay lại trang Dashboard
    window.location.replace("/login");
  }
}

