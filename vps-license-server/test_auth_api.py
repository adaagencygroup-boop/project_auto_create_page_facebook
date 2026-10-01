"""
test_auth_api.py — Kiểm tra toàn bộ luồng Backend API trực tiếp không cần httpx:
1. Endpoint register_user (Validation tên đăng nhập, mật khẩu, SĐT)
2. Endpoint verify_license:
   - Sai tên đăng nhập -> 401 ACCOUNT_NOT_FOUND
   - Sai mật khẩu -> 401 INVALID_PASSWORD
   - Tài khoản rejected -> 403 ACCOUNT_REJECTED
   - Tài khoản pending -> 403 ACCOUNT_PENDING
   - Tài khoản approved + đúng HWID -> 200 + access_token
"""
import sys
import os
import asyncio
from unittest.mock import MagicMock

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

# Add vps-license-server to python path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.core.security import hash_password
from app.models.user import User
from app.schemas.auth_schema import LicenseVerifyRequest, RegisterRequest
from app.api.v1.auth import verify_license, register

# Sử dụng database sqlite in-memory cho test
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base.metadata.create_all(bind=engine)

def setup_test_users(db):
    # Tạo user approved
    user_approved = User(
        username="approved_user",
        password_hash=hash_password("Pass123!@#"),
        contact_info="0987654321",
        hwid="HWID-TEST-001",
        status="approved",
        role="user",
    )
    # Tạo user rejected
    user_rejected = User(
        username="rejected_user",
        password_hash=hash_password("Pass123!@#"),
        contact_info="0987654322",
        hwid="HWID-TEST-002",
        status="rejected",
        role="user",
    )
    # Tạo user pending
    user_pending = User(
        username="pending_user",
        password_hash=hash_password("Pass123!@#"),
        contact_info="0987654323",
        hwid="HWID-TEST-003",
        status="pending",
        role="user",
    )
    db.add_all([user_approved, user_rejected, user_pending])
    db.commit()

async def run_async_tests():
    db = TestingSessionLocal()
    print("=== Khởi tạo dữ liệu kiểm thử ===")
    setup_test_users(db)

    mock_request = MagicMock()
    mock_request.headers = {"user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}
    mock_request.client.host = "127.0.0.1"

    print("\n--- Test 1: Đăng nhập với tài khoản không tồn tại ---")
    try:
        req = LicenseVerifyRequest(username="non_existing_user", password="Password123!", hwid="HWID-TEST")
        await verify_license(req, mock_request, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 401, f"Expected 401, got {e.status_code}"
        assert e.detail == "ACCOUNT_NOT_FOUND", f"Expected ACCOUNT_NOT_FOUND, got {e.detail}"
        print("=> PASS: Trả về ACCOUNT_NOT_FOUND (401)")

    print("\n--- Test 2: Đăng nhập với tài khoản tồn tại nhưng sai mật khẩu ---")
    try:
        req = LicenseVerifyRequest(username="approved_user", password="WrongPassword123!", hwid="HWID-TEST-001")
        await verify_license(req, mock_request, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 401, f"Expected 401, got {e.status_code}"
        assert e.detail == "INVALID_PASSWORD", f"Expected INVALID_PASSWORD, got {e.detail}"
        print("=> PASS: Trả về INVALID_PASSWORD (401)")

    print("\n--- Test 3: Đăng nhập với tài khoản bị từ chối (rejected) ---")
    try:
        req = LicenseVerifyRequest(username="rejected_user", password="Pass123!@#", hwid="HWID-TEST-002")
        await verify_license(req, mock_request, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 403, f"Expected 403, got {e.status_code}"
        assert e.detail == "ACCOUNT_REJECTED", f"Expected ACCOUNT_REJECTED, got {e.detail}"
        print("=> PASS: Trả về ACCOUNT_REJECTED (403)")

    print("\n--- Test 4: Đăng nhập với tài khoản chờ duyệt (pending) ---")
    try:
        req = LicenseVerifyRequest(username="pending_user", password="Pass123!@#", hwid="HWID-TEST-003")
        await verify_license(req, mock_request, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 403, f"Expected 403, got {e.status_code}"
        assert e.detail == "ACCOUNT_PENDING", f"Expected ACCOUNT_PENDING, got {e.detail}"
        print("=> PASS: Trả về ACCOUNT_PENDING (403)")

    print("\n--- Test 5: Đăng nhập thành công với tài khoản approved ---")
    req = LicenseVerifyRequest(username="approved_user", password="Pass123!@#", hwid="HWID-TEST-001")
    token_resp = await verify_license(req, mock_request, db)
    assert token_resp.access_token and len(token_resp.access_token) > 20, "Thiếu access_token"
    assert token_resp.username == "approved_user"
    assert token_resp.status == "approved"
    print("=> PASS: Đăng nhập thành công, trả về access_token và status approved")

    print("\n--- Test 6: Đăng ký - Username không bắt đầu bằng chữ cái ---")
    try:
        req = RegisterRequest(username="123user", password="Pass123!@#", contact_info="0987654321")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        assert "bắt đầu bằng chữ" in e.detail
        print("=> PASS: Chặn username bắt đầu bằng số/ký tự đặc biệt")

    print("\n--- Test 7: Đăng ký - Username chứa ký tự đặc biệt ---")
    try:
        req = RegisterRequest(username="user@test", password="Pass123!@#", contact_info="0987654321")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        assert "ký tự đặc biệt" in e.detail
        print("=> PASS: Chặn username chứa ký tự đặc biệt")

    print("\n--- Test 8: Đăng ký - Password không đủ chuẩn BA ---")
    # Quá ngắn
    try:
        req = RegisterRequest(username="newuser1", password="P1!", contact_info="0987654321")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
    # Thiếu ký tự đặc biệt
    try:
        req = RegisterRequest(username="newuser1", password="Password123", contact_info="0987654321")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        print("=> PASS: Validate password theo đúng chuẩn BA (8-12 ký tự, hoa, thường, số, đặc biệt)")

    print("\n--- Test 9: Đăng ký - SĐT không đủ 10 số hoặc không bắt đầu bằng 0 ---")
    try:
        req = RegisterRequest(username="newuser2", password="Pass123!@#", contact_info="1234567890")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        assert "bắt đầu bằng số 0" in e.detail

    try:
        req = RegisterRequest(username="newuser2", password="Pass123!@#", contact_info="012345678")
        await register(req, db)
        assert False, "Should have raised HTTPException"
    except HTTPException as e:
        assert e.status_code == 400
        assert "đủ 10 chữ số" in e.detail
        print("=> PASS: Validate SĐT bắt buộc đúng 10 số và bắt đầu bằng 0")

    print("\n--- Test 10: Đăng ký thành công hợp lệ ---")
    req = RegisterRequest(username="validuser", password="Pass123!@#", contact_info="0912345678")
    reg_resp = await register(req, db)
    assert reg_resp["status"] == "pending"
    print("=> PASS: Đăng ký thành công, tài khoản ở trạng thái pending")

    print("\n==============================================")
    print("  ALL 10/10 BACKEND AUTH API TESTS PASSED!    ")
    print("==============================================")
    db.close()

if __name__ == "__main__":
    asyncio.run(run_async_tests())
