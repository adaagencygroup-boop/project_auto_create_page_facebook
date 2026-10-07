import sys
from pathlib import Path
from sqlalchemy import text

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

# Thêm đường dẫn project root vào sys.path
sys.path.insert(0, str(Path(__file__).parent))

from app.core.config import settings
from app.core.database import engine, SessionLocal, Base
from app.models.user import User
from app.models.notification import SystemNotification
from app.models.user_session import UserSession
from app.models.admin_activity_log import AdminActivityLog


def run_test():
    print("=" * 60)
    print("  KIỂM TRA KẾT NỐI SUPABASE POSTGRESQL & KHỞI TẠO BẢNG")
    print("=" * 60)
    
    masked_url = settings.DATABASE_URL
    if "@" in masked_url:
        prefix, host_part = masked_url.split("@", 1)
        scheme, creds = prefix.split("://", 1)
        if ":" in creds:
            user, _ = creds.split(":", 1)
            masked_url = f"{scheme}://{user}:******@{host_part}"
    print(f">> DATABASE_URL: {masked_url}")

    # 1. Test kết nối thô
    print("\n[1/4] Kiểm tra kết nối mạng tới Supabase PostgreSQL...")
    try:
        with engine.connect() as conn:
            res = conn.execute(text("SELECT version();")).scalar()
            print("  ✅ Kết nối thành công!")
            print(f"  📌 PostgreSQL Version: {res[:80]}...")
    except Exception as e:
        print(f"  ❌ Lỗi kết nối: {e}")
        return False

    # 2. Tạo toàn bộ bảng DB
    print("\n[2/4] Đang đồng bộ và tạo bảng DB (Base.metadata.create_all)...")
    try:
        Base.metadata.create_all(bind=engine)
        print("  ✅ Đã tạo/đồng bộ xong toàn bộ cấu trúc bảng!")
    except Exception as e:
        print(f"  ❌ Lỗi tạo bảng: {e}")
        return False

    # 3. Kiểm tra danh sách bảng thực tế trên Supabase
    print("\n[3/4] Kiểm tra danh sách bảng đã tồn tại trên Supabase...")
    try:
        with engine.connect() as conn:
            tables_query = text("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                ORDER BY table_name;
            """)
            tables = [row[0] for row in conn.execute(tables_query).fetchall()]
            print(f"  ✅ Các bảng hiện có trên public schema ({len(tables)} bảng):")
            for t in tables:
                print(f"     ├── 📋 {t}")
    except Exception as e:
        print(f"  ❌ Lỗi kiểm tra danh sách bảng: {e}")
        return False

    # 4. Kiểm tra truy vấn bảng Users
    print("\n[4/4] Thử nghiệm truy vấn Session SQLAlchemy...")
    db = SessionLocal()
    try:
        user_count = db.query(User).count()
        print(f"  ✅ Truy vấn ORM User thành công! Số lượng user hiện tại: {user_count}")
    except Exception as e:
        print(f"  ❌ Lỗi truy vấn ORM: {e}")
        return False
    finally:
        db.close()

    print("\n" + "=" * 60)
    print("  🎉 HOÀN TẤT: SUPABASE POSTGRESQL ĐÃ SẴN SÀNG 100%!")
    print("=" * 60)
    return True


if __name__ == "__main__":
    success = run_test()
    sys.exit(0 if success else 1)
