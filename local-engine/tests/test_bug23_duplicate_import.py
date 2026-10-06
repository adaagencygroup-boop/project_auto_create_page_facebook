import unittest
from unittest.mock import Mock, patch
from fastapi import BackgroundTasks
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.local_db import Base, AccountRepo, FbAccount
from app.local_api.routes import import_accounts, ImportRequest, AccountImportItem


class Bug23DuplicateImportTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    async def test_reimport_duplicate_account_must_preserve_logged_in_status(self):
        # 1. Giả lập tài khoản đã tồn tại và đang ở trạng thái 'logged_in' & 'live'
        existing_acc = FbAccount(
            uid="100012345678",
            password="InitialPassword123!",
            login_status="logged_in",
            status="live",
            profile_path="browser_profiles/100012345678"
        )
        self.db.add(existing_acc)
        self.db.commit()

        # 2. Re-import UID này sau khi người dùng xác nhận ghi đè.
        req = ImportRequest(
            accounts=[
                AccountImportItem(
                    uid="100012345678",
                    password="NewPassword123!",
                    proxy="1.2.3.4:8080"
                )
            ],
            check_status=False,
            overwrite_uids=["100012345678"],
        )

        tasks = BackgroundTasks()
        with patch("app.local_api.routes.os.makedirs"), patch("app.local_api.routes.broadcast"):
            result = await import_accounts(req, tasks, request=None, db=self.db)

        self.assertEqual(result["imported"], 1)

        # 3. Kiểm tra xem login_status có bị reset về 'not_logged_in' không
        updated_acc = self.db.query(FbAccount).filter(FbAccount.uid == "100012345678").first()
        
        # Bug 23: Mong đợi hệ thống giữ nguyên trạng thái logged_in chứ KHÔNG reset về 'not_logged_in'
        self.assertEqual(
            updated_acc.login_status,
            "logged_in",
            f"LỖI BUG 23: Re-import làm mất trạng thái đăng nhập! (Kỳ vọng: 'logged_in', Thực tế: '{updated_acc.login_status}')"
        )


if __name__ == "__main__":
    unittest.main()
