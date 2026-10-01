/**
 * auth_flow.test.mjs
 * Comprehensive Test Suite cho toàn bộ Luồng Xác Thực, Phiên Đăng Nhập & Validation:
 *  1. JWT Decoding & Validation Logic (decodeJwt, isTokenValid)
 *  2. Session Lifecycle & Storage Routing (sessionStorage vs localStorage)
 *  3. Logout & Workspace Cleanup (clearAuthSession, clearUserWorkspaceState)
 *  4. Registration Validation Rules (Username, Password, Phone Number, Checkbox)
 *  5. Login Validation & Error Mapping (ACCOUNT_NOT_FOUND, INVALID_PASSWORD)
 *  6. Account Status Routing (Rejected, Pending, Banned/Locked, Approved)
 *  7. Navigation Guard & bfcache Protection (getAuthToken in popstate/pageshow)
 */

import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

// ── Mock Browser Storage Environment ──
class MockStorage {
  constructor() {
    this.store = new Map();
  }
  getItem(key) {
    return this.store.get(String(key)) ?? null;
  }
  setItem(key, value) {
    this.store.set(String(key), String(value));
  }
  removeItem(key) {
    this.store.delete(String(key));
  }
  clear() {
    this.store.clear();
  }
  get length() {
    return this.store.size;
  }
  key(index) {
    return Array.from(this.store.keys())[index] ?? null;
  }
}

let mockLocalStorage = new MockStorage();
let mockSessionStorage = new MockStorage();

// ── Recreated / Extracted Pure Logic from auth.ts ──

function decodeJwt(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = Buffer.from(base64, "base64").toString("utf8");
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function isTokenValid(token) {
  if (!token || typeof token !== "string" || !token.trim()) {
    return false;
  }
  const payload = decodeJwt(token);
  if (!payload) {
    return false;
  }
  if (payload.exp) {
    const nowInSeconds = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowInSeconds - 5) {
      return false;
    }
  }
  return true;
}

function getAuthToken() {
  const token = mockSessionStorage.getItem("user_token") || mockLocalStorage.getItem("user_token");
  if (!isTokenValid(token)) {
    return null;
  }
  return token;
}

function getAuthUser() {
  return mockSessionStorage.getItem("username") || mockLocalStorage.getItem("username");
}

function clearUserWorkspaceState() {
  const clearWorkspaceKeys = (storage) => {
    const keysToRemove = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith("pageforge_")) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => storage.removeItem(key));
  };
  clearWorkspaceKeys(mockLocalStorage);
  clearWorkspaceKeys(mockSessionStorage);
}

function saveAuthSession(token, username, rememberSession = false) {
  const oldUser = getAuthUser();
  if (oldUser && oldUser !== username) {
    clearUserWorkspaceState();
  }
  if (rememberSession) {
    mockLocalStorage.setItem("user_token", token);
    mockLocalStorage.setItem("username", username);
    mockLocalStorage.setItem("remembered_username", username);
    mockSessionStorage.removeItem("user_token");
    mockSessionStorage.removeItem("username");
  } else {
    mockSessionStorage.setItem("user_token", token);
    mockSessionStorage.setItem("username", username);
    mockLocalStorage.removeItem("user_token");
    mockLocalStorage.removeItem("username");
    mockLocalStorage.removeItem("remembered_username");
  }
}

function clearAuthSession() {
  mockLocalStorage.removeItem("user_token");
  mockLocalStorage.removeItem("username");
  mockLocalStorage.removeItem("pending_username");
  mockLocalStorage.removeItem("locked_username");
  mockLocalStorage.removeItem("rejected_username");
  mockSessionStorage.removeItem("user_token");
  mockSessionStorage.removeItem("username");
  clearUserWorkspaceState();
}

// Helper to create test JWT tokens
function createTestToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.mockSignature`;
}

// ── Validation logic extracted from register/page.tsx & login/page.tsx ──

function validateRegistration({ username, password, contactInfo, termsAccepted }) {
  const errors = {};

  // 1. Username
  const trimmedUser = username.trim();
  if (!trimmedUser) {
    errors.username = "Vui lòng nhập tên đăng nhập.";
  } else if (!/^[a-zA-Z]/.test(trimmedUser)) {
    errors.username = "Tên đăng nhập phải bắt đầu bằng chữ cái.";
  } else if (!/^[a-zA-Z0-9]+$/.test(trimmedUser)) {
    errors.username = "Tên đăng nhập không được chứa ký tự đặc biệt hoặc khoảng trắng.";
  } else if (trimmedUser.length > 25) {
    errors.username = "Tên đăng nhập không được vượt quá 25 ký tự.";
  }

  // 2. Password (8-12 ký tự, hoa, thường, số, ký tự đặc biệt)
  if (!password) {
    errors.password = "Mật khẩu không được để trống hoặc chỉ chứa khoảng trắng.";
  } else if (password.length < 8 || password.length > 12) {
    errors.password = "Mật khẩu phải từ 8 đến 12 ký tự.";
  } else {
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasDigit = /[0-9]/.test(password);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    if (!hasUpper || !hasLower || !hasDigit || !hasSpecial) {
      errors.password = "Mật khẩu phải có ít nhất 1 chữ hoa, 1 chữ thường, 1 số và 1 ký tự đặc biệt.";
    }
  }

  // 3. Contact (10 chữ số, bắt đầu bằng số 0)
  const trimmedContact = contactInfo.trim();
  if (!trimmedContact) {
    errors.contactInfo = "Vui lòng nhập thông tin liên hệ (số điện thoại).";
  } else if (!/^\d+$/.test(trimmedContact)) {
    errors.contactInfo = "Thông tin liên hệ chỉ được chứa số điện thoại.";
  } else if (!trimmedContact.startsWith("0")) {
    errors.contactInfo = "Số điện thoại phải bắt đầu bằng số 0.";
  } else if (trimmedContact.length !== 10) {
    errors.contactInfo = "Số điện thoại phải có đúng 10 số.";
  }

  // 4. Terms Checkbox
  if (!termsAccepted) {
    errors.terms = "Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật.";
  }

  return { isValid: Object.keys(errors).length === 0, errors };
}

function mapLoginError(errorMessage) {
  if (errorMessage.includes("ACCOUNT_NOT_FOUND") || errorMessage.includes("Tài khoản không tồn tại")) {
    return { field: "username", message: "Tài khoản không tồn tại trên hệ thống." };
  }
  if (errorMessage.includes("INVALID_PASSWORD") || errorMessage.includes("Mật khẩu không chính xác")) {
    return { field: "password", message: "Mật khẩu không chính xác." };
  }
  if (errorMessage.includes("ACCOUNT_REJECTED") || errorMessage.toLowerCase().includes("từ chối")) {
    return { action: "redirect", route: "/rejected" };
  }
  if (errorMessage.includes("ACCOUNT_PENDING") || errorMessage.toLowerCase().includes("chờ duyệt")) {
    return { action: "redirect", route: "/pending" };
  }
  if (errorMessage.includes("ACCOUNT_BANNED") || errorMessage.toLowerCase().includes("bị khóa")) {
    return { action: "redirect", route: "/lock-account" };
  }
  return { field: "server", message: errorMessage };
}

// ── TEST SUITES ──

describe("1. JWT Decoding & Validation Suite", () => {
  it("Xác thực token hợp lệ có thời hạn tương lai", () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600; // Còn hạn 1 giờ
    const token = createTestToken({ sub: "user1", exp: futureExp });
    assert.equal(isTokenValid(token), true);
    const decoded = decodeJwt(token);
    assert.equal(decoded.sub, "user1");
  });

  it("Từ chối token đã hết hạn", () => {
    const pastExp = Math.floor(Date.now() / 1000) - 60; // Hết hạn 1 phút trước
    const token = createTestToken({ sub: "user1", exp: pastExp });
    assert.equal(isTokenValid(token), false);
  });

  it("Từ chối token rỗng, null, hoặc sai cấu trúc", () => {
    assert.equal(isTokenValid(""), false);
    assert.equal(isTokenValid(null), false);
    assert.equal(isTokenValid(undefined), false);
    assert.equal(isTokenValid("invalid.token"), false);
    assert.equal(isTokenValid("abc.def.ghi.extra"), false);
  });
});

describe("2. Session Lifecycle & Storage Routing Suite (Remember Me)", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    mockSessionStorage.clear();
  });

  it("Mặc định Không chọn 'Ghi nhớ đăng nhập': Token lưu ở sessionStorage, xóa sạch localStorage", () => {
    const token = createTestToken({ sub: "testuser", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "testuser", false /* rememberSession */);

    assert.equal(mockSessionStorage.getItem("user_token"), token);
    assert.equal(mockSessionStorage.getItem("username"), "testuser");
    assert.equal(mockLocalStorage.getItem("user_token"), null);
    assert.equal(mockLocalStorage.getItem("username"), null);
    assert.equal(mockLocalStorage.getItem("remembered_username"), null);

    // getAuthToken đọc được từ sessionStorage
    assert.equal(getAuthToken(), token);
    assert.equal(getAuthUser(), "testuser");
  });

  it("Khi chọn 'Ghi nhớ đăng nhập': Token lưu ở localStorage, xóa sessionStorage", () => {
    const token = createTestToken({ sub: "remembered_user", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "remembered_user", true /* rememberSession */);

    assert.equal(mockLocalStorage.getItem("user_token"), token);
    assert.equal(mockLocalStorage.getItem("username"), "remembered_user");
    assert.equal(mockLocalStorage.getItem("remembered_username"), "remembered_user");
    assert.equal(mockSessionStorage.getItem("user_token"), null);

    // getAuthToken đọc được từ localStorage
    assert.equal(getAuthToken(), token);
    assert.equal(getAuthUser(), "remembered_user");
  });

  it("Mô phỏng Đóng và Mở lại Trình duyệt khi KHÔNG chọn ghi nhớ: Phiên tự động kết thúc", () => {
    const token = createTestToken({ sub: "ephemeral_user", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "ephemeral_user", false);

    // Mô phỏng tắt trình duyệt: sessionStorage bị xóa hoàn toàn, localStorage giữ nguyên
    mockSessionStorage.clear();

    // Mở lại trình duyệt -> getAuthToken trả về null -> yêu cầu đăng nhập lại
    assert.equal(getAuthToken(), null);
    assert.equal(getAuthUser(), null);
  });

  it("Mô phỏng Đóng và Mở lại Trình duyệt khi CÓ chọn ghi nhớ: Phiên được duy trì", () => {
    const token = createTestToken({ sub: "persistent_user", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "persistent_user", true);

    // Mô phỏng tắt trình duyệt: sessionStorage bị xóa nhưng localStorage còn nguyên
    mockSessionStorage.clear();

    // Mở lại trình duyệt -> getAuthToken vẫn lấy được token từ localStorage
    assert.equal(getAuthToken(), token);
    assert.equal(getAuthUser(), "persistent_user");
  });

  it("F5 / Reload trang: sessionStorage không bị mất, duy trì trạng thái đăng nhập bình thường", () => {
    const token = createTestToken({ sub: "user_f5", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "user_f5", false);

    // F5: Cả sessionStorage và localStorage đều được trình duyệt giữ lại
    assert.equal(getAuthToken(), token);
  });
});

describe("3. Logout & Security Cleanup Suite", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    mockSessionStorage.clear();
  });

  it("clearAuthSession dọn sạch hoàn toàn cả localStorage và sessionStorage", () => {
    mockLocalStorage.setItem("user_token", "jwt1");
    mockLocalStorage.setItem("username", "u1");
    mockLocalStorage.setItem("pending_username", "u1");
    mockLocalStorage.setItem("locked_username", "u1");
    mockLocalStorage.setItem("rejected_username", "u1");
    mockLocalStorage.setItem("pageforge_tasks", "[]");
    mockSessionStorage.setItem("user_token", "jwt2");
    mockSessionStorage.setItem("username", "u2");

    clearAuthSession();

    assert.equal(mockLocalStorage.getItem("user_token"), null);
    assert.equal(mockLocalStorage.getItem("username"), null);
    assert.equal(mockLocalStorage.getItem("pending_username"), null);
    assert.equal(mockLocalStorage.getItem("locked_username"), null);
    assert.equal(mockLocalStorage.getItem("rejected_username"), null);
    assert.equal(mockLocalStorage.getItem("pageforge_tasks"), null);
    assert.equal(mockSessionStorage.getItem("user_token"), null);
    assert.equal(mockSessionStorage.getItem("username"), null);
    assert.equal(getAuthToken(), null);
  });

  it("Dọn workspace không xóa phiên đăng nhập không ghi nhớ", () => {
    const token = createTestToken({ sub: "session_user", exp: Math.floor(Date.now() / 1000) + 3600 });
    mockSessionStorage.setItem("user_token", token);
    mockSessionStorage.setItem("username", "session_user");
    mockSessionStorage.setItem("pageforge_creator_task_list", "[]");
    mockLocalStorage.setItem("pageforge_creator_page_names", "[]");
    mockSessionStorage.setItem("unrelated_session_data", "keep");

    clearUserWorkspaceState();

    assert.equal(getAuthToken(), token);
    assert.equal(getAuthUser(), "session_user");
    assert.equal(mockSessionStorage.getItem("pageforge_creator_task_list"), null);
    assert.equal(mockLocalStorage.getItem("pageforge_creator_page_names"), null);
    assert.equal(mockSessionStorage.getItem("unrelated_session_data"), "keep");
  });
});

describe("4. Registration Form Validation Suite", () => {
  it("Bắt buộc Tên đăng nhập phải bắt đầu bằng chữ cái", () => {
    const res1 = validateRegistration({ username: "123user", password: "Password123!", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(res1.isValid, false);
    assert.equal(res1.errors.username, "Tên đăng nhập phải bắt đầu bằng chữ cái.");

    const res2 = validateRegistration({ username: "_user", password: "Password123!", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(res2.isValid, false);
    assert.equal(res2.errors.username, "Tên đăng nhập phải bắt đầu bằng chữ cái.");
  });

  it("Chặn Tên đăng nhập chứa ký tự đặc biệt hoặc khoảng trắng", () => {
    const res = validateRegistration({ username: "user@123", password: "Password123!", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(res.isValid, false);
    assert.equal(res.errors.username, "Tên đăng nhập không được chứa ký tự đặc biệt hoặc khoảng trắng.");
  });

  it("Giới hạn Tên đăng nhập không quá 25 ký tự", () => {
    const tooLong = "abcdefghijklmnopqrstuvwxyz1"; // 27 ký tự
    const res = validateRegistration({ username: tooLong, password: "Password123!", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(res.isValid, false);
    assert.equal(res.errors.username, "Tên đăng nhập không được vượt quá 25 ký tự.");
  });

  it("Validate mật khẩu theo chuẩn BA: 8-12 ký tự, đủ Hoa, Thường, Số, Ký tự đặc biệt", () => {
    // Quá ngắn (< 8)
    const shortPwd = validateRegistration({ username: "testuser", password: "P1!a", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(shortPwd.errors.password, "Mật khẩu phải từ 8 đến 12 ký tự.");

    // Quá dài (> 12)
    const longPwd = validateRegistration({ username: "testuser", password: "LongPassword123!@", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(longPwd.errors.password, "Mật khẩu phải từ 8 đến 12 ký tự.");

    // Thiếu ký tự đặc biệt
    const noSpecial = validateRegistration({ username: "testuser", password: "Password123", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(noSpecial.errors.password, "Mật khẩu phải có ít nhất 1 chữ hoa, 1 chữ thường, 1 số và 1 ký tự đặc biệt.");

    // Thiếu số
    const noDigit = validateRegistration({ username: "testuser", password: "Password!@#", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(noDigit.errors.password, "Mật khẩu phải có ít nhất 1 chữ hoa, 1 chữ thường, 1 số và 1 ký tự đặc biệt.");

    // Hợp lệ
    const valid = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(valid.errors.password, undefined);
  });

  it("Validate thông tin liên hệ: đúng 10 số, bắt đầu bằng 0", () => {
    // Chứa chữ cái
    const hasChar = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "098765432a", termsAccepted: true });
    assert.equal(hasChar.errors.contactInfo, "Thông tin liên hệ chỉ được chứa số điện thoại.");

    // Không bắt đầu bằng 0
    const notStart0 = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "1987654321", termsAccepted: true });
    assert.equal(notStart0.errors.contactInfo, "Số điện thoại phải bắt đầu bằng số 0.");

    // Không đủ 10 số (9 số hoặc 11 số)
    const len9 = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "098765432", termsAccepted: true });
    assert.equal(len9.errors.contactInfo, "Số điện thoại phải có đúng 10 số.");

    // Hợp lệ (10 số bắt đầu bằng 0)
    const valid = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "0987654321", termsAccepted: true });
    assert.equal(valid.errors.contactInfo, undefined);
  });

  it("Bắt buộc đồng ý Điều khoản dịch vụ", () => {
    const notChecked = validateRegistration({ username: "testuser", password: "Pass123!@#", contactInfo: "0987654321", termsAccepted: false });
    assert.equal(notChecked.isValid, false);
    assert.equal(notChecked.errors.terms, "Vui lòng đồng ý với Điều khoản dịch vụ và Chính sách bảo mật.");
  });
});

describe("5. Login Error Mapping & Specific Feedback Suite", () => {
  it("Báo lỗi riêng biệt: Tài khoản không tồn tại khi sai username", () => {
    const res = mapLoginError("ACCOUNT_NOT_FOUND");
    assert.equal(res.field, "username");
    assert.equal(res.message, "Tài khoản không tồn tại trên hệ thống.");
  });

  it("Báo lỗi riêng biệt: Mật khẩu không chính xác khi sai password", () => {
    const res = mapLoginError("INVALID_PASSWORD");
    assert.equal(res.field, "password");
    assert.equal(res.message, "Mật khẩu không chính xác.");
  });
});

describe("6. Account Status & Screen Routing Suite", () => {
  it("Tài khoản bị từ chối duyệt: Chuyển hướng sang màn hình /rejected", () => {
    const res = mapLoginError("ACCOUNT_REJECTED");
    assert.equal(res.action, "redirect");
    assert.equal(res.route, "/rejected");
  });

  it("Tài khoản chờ duyệt: Chuyển hướng sang màn hình /pending", () => {
    const res = mapLoginError("ACCOUNT_PENDING");
    assert.equal(res.action, "redirect");
    assert.equal(res.route, "/pending");
  });

  it("Tài khoản bị khóa: Chuyển hướng sang màn hình /lock-account", () => {
    const res = mapLoginError("ACCOUNT_BANNED");
    assert.equal(res.action, "redirect");
    assert.equal(res.route, "/lock-account");
  });
});

describe("7. Navigation Guard & bfcache Protection Suite", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
    mockSessionStorage.clear();
  });

  it("Khi không chọn ghi nhớ (token ở sessionStorage): popstate/pageshow kiểm tra getAuthToken() KHÔNG làm văng người dùng", () => {
    const token = createTestToken({ sub: "active_user", exp: Math.floor(Date.now() / 1000) + 3600 });
    saveAuthSession(token, "active_user", false /* không ghi nhớ */);

    // Kiểm tra logic mới: getAuthToken()
    const validToken = getAuthToken();
    assert.ok(validToken, "Token phải tồn tại qua getAuthToken()");
    assert.equal(isTokenValid(validToken), true, "Token phải hợp lệ");

    // So sánh với logic cũ: localStorage.getItem('user_token') sẽ trả về null và gây văng app
    assert.equal(mockLocalStorage.getItem("user_token"), null);
    // Nhờ dùng getAuthToken(), người dùng KHÔNG bị văng!
  });
});
