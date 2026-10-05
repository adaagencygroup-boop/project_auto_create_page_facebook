/**
 * auth_status_navigation.test.mjs
 * Kiểm tra điều hướng trạng thái tài khoản khi đăng nhập (Bug 10, Bug 11)
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";

// Hàm mô phỏng logic xử lý routing sau đăng nhập từ login/page.tsx
function resolvePostLoginRoute(res) {
  if (res.status === "pending") {
    return { route: "/pending", action: "redirect_status" };
  }
  if (res.status === "rejected") {
    return { route: "/rejected", action: "redirect_status" };
  }
  if (res.status === "banned" || res.status === "locked") {
    return { route: "/lock-account", action: "redirect_status" };
  }
  if (res.access_token) {
    if (res.status === "expired") {
      // Hiện tại trong login/page.tsx:
      // localStorage.setItem("user_status", "expired");
      // router.push("/dashboard");
      return { route: "/dashboard", action: "redirect_dashboard", userStatus: "expired" };
    }
    return { route: "/dashboard", action: "redirect_dashboard", userStatus: res.status || "approved" };
  }
  return { route: "/login", action: "error" };
}

describe("Kiểm tra điều hướng màn hình trạng thái tài khoản", () => {
  it("Bug 11: Tài khoản bị từ chối duyệt chuyển hướng chính xác đến /rejected", () => {
    const outcome = resolvePostLoginRoute({ status: "rejected" });
    assert.equal(outcome.route, "/rejected");
  });

  it("Bug 10: Tài khoản ở trạng thái hết hạn: Phải hiển thị màn hình trạng thái /expired hay vào /dashboard?", () => {
    const outcome = resolvePostLoginRoute({ access_token: "mock_jwt", status: "expired" });
    // Bug 10 báo cáo: "Tài khoản ở trạng thái hết hạn, khi đăng nhập không hiển thị màn hình trạng thái"
    // Mong muốn BA: "Hệ thống hiển thị màn hình trạng thái thông báo tài khoản đã hết hạn (/expired)"
    // Thực tế code hiện tại: Đang chuyển hướng vào /dashboard
    assert.equal(
      outcome.route,
      "/expired",
      `LỖI BUG 10: Tài khoản hết hạn nhưng đăng nhập lại điều hướng vào ${outcome.route} thay vì màn hình trạng thái /expired!`
    );
  });
});
