import unittest
from unittest.mock import Mock, patch

from fastapi import BackgroundTasks

from app.local_api.routes import (
    AccountStatusCheckRequest,
    AccountImportItem,
    ImportRequest,
    _check_imported_account_statuses,
    check_account_statuses,
    import_accounts,
)


class ImportStatusTests(unittest.IsolatedAsyncioTestCase):
    async def test_check_status_checks_only_selected_uids(self):
        accounts = [
            Mock(uid="123", cookie="c_user=123"),
            Mock(uid="456", cookie="c_user=456"),
        ]
        request = AccountStatusCheckRequest(uids=["456", "not-owned"])
        with patch("app.local_api.routes.get_owner_username", return_value="alice"), \
             patch("app.local_api.routes.AccountRepo.get_all", return_value=accounts), \
             patch("app.local_api.routes.check_profile_status", side_effect=lambda uid: "live" if uid == "456" else "die") as check, \
             patch("app.local_api.routes.AccountRepo.update_profile_statuses") as update_status, \
             patch("app.local_api.routes.broadcast"):
            result = await check_account_statuses(request, Mock(), db=Mock())

        check.assert_called_once_with("456")
        self.assertEqual(result, {"statuses": {"456": "live"}, "live": 1, "die": 0})
        update_status.assert_called_once()

    async def test_check_status_persists_die_for_non_profile_response(self):
        accounts = [Mock(uid="123", cookie="")]
        request = AccountStatusCheckRequest(uids=["123"])
        with patch("app.local_api.routes.get_owner_username", return_value="alice"), \
             patch("app.local_api.routes.AccountRepo.get_all", return_value=accounts), \
             patch("app.local_api.routes.check_profile_status", return_value="die"), \
             patch("app.local_api.routes.AccountRepo.update_profile_statuses") as update_status, \
             patch("app.local_api.routes.broadcast"):
            result = await check_account_statuses(request, Mock(), db=Mock())

        self.assertEqual(result, {"statuses": {"123": "die"}, "live": 0, "die": 1})
        update_status.assert_called_once()
        self.assertEqual(update_status.call_args.args[1], {"123": "die"})

    async def test_checked_import_queues_only_successful_uids(self):
        request = ImportRequest(
            accounts=[AccountImportItem(uid="123"), AccountImportItem(uid="456")],
            check_status=True,
        )
        tasks = BackgroundTasks()

        def upsert(_db, data):
            if data["uid"] == "456":
                raise ValueError("invalid account")

        with patch("app.local_api.routes.os.makedirs"), \
             patch("app.local_api.routes.AccountRepo.upsert", side_effect=upsert), \
             patch("app.local_api.routes.broadcast"):
            result = await import_accounts(request, tasks, Mock())

        self.assertEqual(result["imported"], 1)
        self.assertEqual(result["checking"], 1)
        self.assertEqual(len(tasks.tasks), 1)
        self.assertEqual(tasks.tasks[0].args[0], ["123"])

    async def test_unchecked_import_does_not_queue_status_check(self):
        request = ImportRequest(accounts=[AccountImportItem(uid="123")], check_status=False)
        tasks = BackgroundTasks()
        with patch("app.local_api.routes.os.makedirs"), \
             patch("app.local_api.routes.AccountRepo.upsert"), \
             patch("app.local_api.routes.broadcast"):
            result = await import_accounts(request, tasks, Mock())
        self.assertEqual(result["checking"], 0)
        self.assertEqual(tasks.tasks, [])

    async def test_background_check_saves_live_and_die(self):
        with patch("app.database.local_db.SessionLocal") as session_local, \
             patch("app.local_api.routes.AccountRepo.get_all", return_value=[Mock(uid="123", cookie="c_user=123"), Mock(uid="456", cookie="c_user=456")]), \
             patch("app.local_api.routes.check_profile_status", side_effect=lambda uid: "live" if uid == "123" else "die"), \
             patch("app.local_api.routes.AccountRepo.update_profile_statuses") as update_status, \
             patch("app.local_api.routes.broadcast"):
            await _check_imported_account_statuses(["123", "456"])
        update_status.assert_called_once_with(session_local.return_value, {"123": "live", "456": "die"})
        session_local.return_value.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
