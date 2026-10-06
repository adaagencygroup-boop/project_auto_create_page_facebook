import asyncio
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from unittest.mock import patch

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.local_db import Base, FbAccount
from app.local_api.routes import (
    AccountImportItem, ImportRequest, SingleAccountItem,
    add_or_update_single_account, import_accounts,
)


class AccountDuplicateGuardTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(self.engine)
        self.Session = sessionmaker(bind=self.engine)
        self.db = self.Session()
        self.makedirs = patch("app.local_api.routes.os.makedirs").start()
        patch("app.local_api.routes.broadcast").start()
        self.addCleanup(patch.stopall)

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def seed(self, owner=None):
        self.db.add(FbAccount(uid="12345", owner_username=owner, password="old-password",
            two_fa="old-2fa", cookie="old-cookie", email="old-email", proxy="old-proxy",
            profile_path="old-profile", profile_name="old-name", login_status="logged_in", status="live",
            status_checked_at=datetime(2025, 1, 1), last_login_at=datetime(2025, 1, 2)))
        self.db.commit()

    def snapshot(self):
        account = self.db.query(FbAccount).filter_by(uid="12345").first()
        data = {column.name: getattr(account, column.name) for column in FbAccount.__table__.columns}
        self.db.rollback()
        return data

    async def test_duplicate_preflight_preserves_all_fields_and_blocks_new_rows(self):
        self.seed()
        before = self.snapshot()
        tasks = BackgroundTasks()
        with self.assertRaises(HTTPException) as error:
            await import_accounts(ImportRequest(accounts=[AccountImportItem(uid="67890"),
                AccountImportItem(uid="12345", password="new-password")], check_status=True), tasks, db=self.db)
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(error.exception.detail["duplicate_uids"], ["12345"])
        self.assertEqual(self.snapshot(), before)
        self.assertEqual(self.db.query(FbAccount).count(), 1)
        self.makedirs.assert_not_called()
        self.assertEqual(tasks.tasks, [])

    async def test_confirmed_overwrite_keeps_empty_fields_and_profile_state(self):
        self.seed()
        before = self.snapshot()
        with patch("app.local_api.routes.encrypt", side_effect=lambda value, _: "encrypted:" + value):
            result = await import_accounts(ImportRequest(accounts=[AccountImportItem(uid="12345",
                password="new-password", proxy="new-proxy", cookie="", two_fa="  ")],
                overwrite_uids=["12345"]), BackgroundTasks(), db=self.db)
        self.assertEqual((result["updated"], result["created"]), (1, 0))
        self.assertEqual(self.snapshot(), {**before, "password": "encrypted:new-password", "proxy": "new-proxy"})
        self.makedirs.assert_not_called()

    async def test_skip_and_repeated_rows_only_check_successful_uid(self):
        self.seed()
        before = self.snapshot()
        tasks = BackgroundTasks()
        result = await import_accounts(ImportRequest(accounts=[AccountImportItem(uid="12345"),
            AccountImportItem(uid="67890", email="first"), AccountImportItem(uid="67890", email="second")],
            duplicate_policy="skip", check_status=True), tasks, db=self.db)
        self.assertEqual((result["created"], result["updated"], result["skipped"]), (1, 0, 2))
        self.assertEqual(tasks.tasks[0].args[0], ["67890"])
        self.assertEqual(self.snapshot(), before)
        self.assertEqual(self.db.query(FbAccount).filter_by(uid="67890").first().email, "first")

    async def test_single_duplicate_requires_confirmation(self):
        self.seed()
        before = self.snapshot()
        with self.assertRaises(HTTPException) as error:
            await add_or_update_single_account(SingleAccountItem(uid="12345", cookie="new"), db=self.db)
        self.assertEqual(error.exception.status_code, 409)
        self.assertEqual(self.snapshot(), before)
        result = await add_or_update_single_account(SingleAccountItem(uid="12345", cookie="new",
            overwrite_confirmed=True), db=self.db)
        self.assertTrue(result["updated"])
        self.assertEqual(self.snapshot(), {**before, "cookie": "new"})

    async def test_edit_can_clear_fields_and_missing_edit_returns_404(self):
        self.seed()
        await add_or_update_single_account(SingleAccountItem(uid="12345", mode="update", cookie=""), db=self.db)
        after = self.snapshot()
        self.assertEqual(after["cookie"], "")
        self.assertEqual(after["login_status"], "logged_in")
        with self.assertRaises(HTTPException) as error:
            await add_or_update_single_account(SingleAccountItem(uid="67890", mode="update"), db=self.db)
        self.assertEqual(error.exception.status_code, 404)

    async def test_unconfirmed_new_conflict_rejects_whole_batch(self):
        self.seed()
        self.db.add(FbAccount(uid="67890", password="other", profile_path="other-profile"))
        self.db.commit()
        before = self.snapshot()
        with self.assertRaises(HTTPException) as error:
            await import_accounts(ImportRequest(accounts=[AccountImportItem(uid="12345", cookie="new"),
                AccountImportItem(uid="67890")], overwrite_uids=["12345"]), BackgroundTasks(), db=self.db)
        self.assertEqual(error.exception.detail["duplicate_uids"], ["67890"])
        self.assertEqual(self.snapshot(), before)

    async def test_owner_scope_and_legacy_account(self):
        self.seed("bob")
        before = self.snapshot()
        result = await import_accounts(ImportRequest(owner_username="alice", accounts=[
            AccountImportItem(uid="12345", owner_username="bob")]), BackgroundTasks(), db=self.db)
        self.assertEqual(result["created"], 1)
        self.assertEqual(self.snapshot(), before)
        self.db.query(FbAccount).delete()
        self.db.commit()
        self.seed()
        with self.assertRaises(HTTPException):
            await add_or_update_single_account(SingleAccountItem(uid="12345", owner_username="alice"), db=self.db)

    async def test_concurrent_creation_cannot_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            engine = create_engine("sqlite:///" + str(Path(directory) / "accounts.db"),
                                   connect_args={"check_same_thread": False, "timeout": 10})
            Base.metadata.create_all(engine)
            sessions = sessionmaker(bind=engine)
            def create(cookie):
                with sessions() as db:
                    try:
                        asyncio.run(add_or_update_single_account(SingleAccountItem(uid="12345", cookie=cookie), db=db))
                        return 200
                    except HTTPException as error:
                        return error.status_code
            try:
                with ThreadPoolExecutor(max_workers=2) as executor:
                    results = list(executor.map(create, ["first", "second"]))
                self.assertEqual(sorted(results), [200, 409])
                with sessions() as db:
                    self.assertEqual(db.query(FbAccount).count(), 1)
            finally:
                engine.dispose()

    async def test_request_without_owner_cannot_overwrite_owned_account(self):
        self.seed("bob")
        before = self.snapshot()
        result = await add_or_update_single_account(SingleAccountItem(uid="12345", cookie="new",
            overwrite_confirmed=True), db=self.db)
        self.assertFalse(result["updated"])
        self.assertEqual(self.snapshot(), before)

    async def test_failed_item_does_not_prevent_later_successful_import(self):
        def encrypt(value, _):
            if value == "bad":
                raise ValueError("invalid data")
            return "encrypted:" + value
        with patch("app.local_api.routes.encrypt", side_effect=encrypt):
            result = await import_accounts(ImportRequest(accounts=[AccountImportItem(uid="12345", password="bad"),
                AccountImportItem(uid="67890", password="good")]), BackgroundTasks(), db=self.db)
        self.assertEqual(result["created"], 1)
        self.assertEqual(result["errors"][0]["uid"], "12345")
        self.assertEqual(self.db.query(FbAccount).one().uid, "67890")
