import unittest

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.database import local_db
from app.database.local_db import AccountRepo, Base, FbAccount


class AccountProfileStatusTests(unittest.TestCase):
    def test_status_is_unchecked_until_result_is_saved(self):
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        with Session(engine) as db:
            account = FbAccount(uid="123", password="", profile_path="test")
            db.add(account)
            db.commit()
            db.refresh(account)
            self.assertIsNone(account.status)
            self.assertIsNone(account.status_checked_at)

            AccountRepo.update_profile_statuses(db, {"123": "die"})
            db.refresh(account)
            self.assertEqual(account.status, "die")
            self.assertIsNotNone(account.status_checked_at)
        engine.dispose()

    def test_unknown_result_does_not_overwrite_last_profile_status(self):
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        with Session(engine) as db:
            account = FbAccount(uid="123", password="", profile_path="test", status="die")
            db.add(account)
            db.commit()
            AccountRepo.update_profile_statuses(db, {"123": None})
            db.refresh(account)
            self.assertEqual(account.status, "die")
            self.assertIsNone(account.status_checked_at)
        engine.dispose()

    def test_successful_login_marks_account_live(self):
        engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(engine)
        with Session(engine) as db:
            account = FbAccount(uid="123", password="", profile_path="test", status="die")
            db.add(account)
            db.commit()
            AccountRepo.update_login_status(db, "123", "logged_in")
            db.refresh(account)
            self.assertEqual(account.status, "live")
            self.assertIsNotNone(account.status_checked_at)
        engine.dispose()

    def test_migration_does_not_treat_legacy_default_die_as_checked(self):
        engine = create_engine("sqlite:///:memory:")
        with engine.begin() as conn:
            conn.execute(text("CREATE TABLE fb_accounts (id INTEGER PRIMARY KEY, uid VARCHAR(50), status VARCHAR(10) NOT NULL DEFAULT 'die', proxy VARCHAR(255))"))
            conn.execute(text("INSERT INTO fb_accounts (uid, status) VALUES ('123', 'die'), ('456', 'live')"))
        original_engine = local_db.engine
        try:
            local_db.engine = engine
            local_db.init_db()
        finally:
            local_db.engine = original_engine
        with engine.connect() as conn:
            rows = conn.execute(text("SELECT uid, status_checked_at FROM fb_accounts ORDER BY uid")).all()
        self.assertIsNone(rows[0].status_checked_at)
        self.assertIsNotNone(rows[1].status_checked_at)
        engine.dispose()


if __name__ == "__main__":
    unittest.main()
