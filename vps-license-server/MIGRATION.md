# Migration Guide

## Tổng quan

File migration nằm trong thư mục `app/migrations/`. Mỗi migration là một script độc lập có thể chạy an toàn nhiều lần (idempotent).

---

## Chạy Migration

### Cách 1: Chạy toàn bộ migrations (Khuyến nghị)

```bash
# Di chuyển vào thư mục project
cd vps-license-server

# Kích hoạt venv (nếu chưa kích hoạt)
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

# Chạy toàn bộ migrations tự động:
python -m app.migrations
```

### Cách 2: Chạy qua file script tự động

```bash
# Windows
.\run_migrations.bat

# Linux/Mac
./run_migrations.sh
```

### Cách 3: Chạy từng migration thủ công theo thứ tự

```bash
python -m app.migrations.add_login_sessions
python -m app.migrations.add_notification_target
python -m app.migrations.add_hwid_reset_fields
python -m app.migrations.add_admin_activity_logs
```

---

## Danh sách Migration

### 1. add_login_sessions.py
**Mục đích:** Thêm tính năng tracking login sessions
**Thay đổi:**
- Thêm cột `last_login_at` vào bảng `users`
- Thêm cột `last_login_ip` vào bảng `users`
- Tạo bảng mới `user_sessions` và indexes

### 2. add_notification_target.py
**Mục đích:** Thêm cột target vào `system_notifications` để phân tách thông báo admin và user
**Thay đổi:**
- Thêm cột `target` (`VARCHAR(20)`, default `'admin'`) vào `system_notifications`
- Tạo index `idx_notifications_target` và `idx_notifications_user_target`
- Tự động map dữ liệu cũ `target='user'` cho các thông báo của user

### 3. add_hwid_reset_fields.py
**Mục đích:** Theo dõi thời điểm reset mã máy HWID của người dùng
**Thay đổi:**
- Thêm cột `last_hwid_reset_at` (`DATETIME NULL`) vào bảng `users`

### 4. add_admin_activity_logs.py
**Mục đích:** Bảng ghi nhật ký toàn bộ hoạt động của admin (duyệt, gia hạn, ban/unban, reset HWID...)
**Thay đổi:**
- Tạo bảng `admin_activity_logs`
- Tạo indexes: `admin_username`, `action_type`, `created_at`

---

## Xử lý lỗi thường gặp

### Lỗi: `Module not found`

```bash
# Đảm bảo đang ở đúng thư mục project
cd vps-license-server

# Cài đặt dependencies
pip install -r requirements.txt
```

### Lỗi: `Database is locked`

```bash
# Kill process đang dùng database
# Windows:
taskkill /F /IM python.exe

# Hoặc restart server trước khi chạy migration
```

### Lỗi: `Permission denied`

```bash
# Windows: Chạy PowerShell as Administrator
# Hoặc chmod file database:
chmod 666 vps_license.db
```

### Lỗi: Unicode/Emoji không hiển thị

Đã được fix - script sử dụng ký hiệu `[OK]` thay vì emoji.

---

## Tạo Migration mới

1. Tạo file trong `app/migrations/`

```python
"""
Migration: <mô tả ngắn gọn>

Chạy: python -m app.migrations.<tên_file>
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent.parent))

from app.core.database import engine, SessionLocal
from sqlalchemy import text

def run_migration():
    db = SessionLocal()
    try:
        # TODO: Thêm code migration ở đây
        
        db.commit()
        print("[OK] Migration completed!")
    except Exception as e:
        db.rollback()
        print(f"[FAIL] Migration failed: {e}")
        raise
    finally:
        db.close()

if __name__ == "__main__":
    run_migration()
```

2. **Quy tắc quan trọng:**
   - Sử dụng `CREATE TABLE IF NOT EXISTS` để tránh lỗi khi chạy lại
   - Sử dụng `ALTER TABLE ADD COLUMN IF NOT EXISTS` hoặc kiểm tra cột trước khi thêm
   - Luôn có `db.commit()` và `db.close()` trong finally
   - In log rõ ràng để dev biết tiến trình

3. Cập nhật file này (`MIGRATION.md`) để thêm hướng dẫn

---

## Kiểm tra Database Schema

```bash
# Mở SQLite
sqlite3 vps_license.db

# Xem tất cả bảng
sqlite> .tables

# Xem cấu trúc bảng users
sqlite> .schema users

# Xem cấu trúc bảng user_sessions
sqlite> .schema user_sessions

# Thoát
sqlite> .exit
```

---

## Rollback (Không khuyến khích)

Nếu cần rollback, phải làm thủ công:

```sql
-- Xóa bảng user_sessions
DROP TABLE IF EXISTS user_sessions;

-- Xóa cột (SQLite không hỗ trợ, cần tạo bảng mới)
-- Không nên xóa cột vì có thể mất dữ liệu
```

**Khuyến nghị:** Thay vì rollback, hãy thêm migration mới để fix vấn đề.
