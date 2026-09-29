# Migration Guide

## Tổng quan

File migration nằm trong thư mục `app/migrations/`. Mỗi migration là một script độc lập có thể chạy an toàn nhiều lần (idempotent).

---

## Chạy Migration

### Cách 1: Chạy trực tiếp (Khuyến nghị)

```bash
# Di chuyển vào thư mục project
cd vps-license-server

# Chạy với Python từ venv
.\venv\Scripts\python.exe -m app.migrations.add_login_sessions

# Hoặc nếu dùng poetry/conda
python -m app.migrations.add_login_sessions
```

### Cách 2: Chạy qua script

```bash
# Windows
.\run_migrations.bat

# Linux/Mac
./run_migrations.sh
```

---

## Danh sách Migration

### 1. add_login_sessions.py (2024-09-29)

**Mục đích:** Thêm tính năng tracking login sessions

**Thay đổi:**
- Thêm cột `last_login_at` vào bảng `users`
- Thêm cột `last_login_ip` vào bảng `users`
- Tạo bảng mới `user_sessions`

**Chạy thủ công:**
```bash
python -m app.migrations.add_login_sessions
```

**Output kỳ vọng:**
```
============================================================
  Migration: Add Login Sessions Tracking
============================================================
[OK] Added column: last_login_at
[OK] Added column: last_login_ip
[OK] Created table: user_sessions
[OK] Created indexes on user_sessions

Migration completed successfully!
```

**Nếu đã chạy rồi:**
```
[SKIP] Column last_login_at already exists
[SKIP] Column last_login_ip already exists
[OK] Created table: user_sessions
[OK] Created indexes on user_sessions

Migration completed successfully!
```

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
