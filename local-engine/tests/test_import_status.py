import unittest
from unittest.mock import Mock, patch

from fastapi import BackgroundTasks

from app.local_api.routes import (
    AccountImportItem,
    ImportRequest,
    _check_imported_account_statuses,
    import_accounts,
)


class ImportStatusTests(unittest.IsolatedAsyncioTestCase):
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
             patch("app.local_api.routes.check_profile_status", side_effect=lambda uid: "live" if uid == "123" else "die"), \
             patch("app.local_api.routes.AccountRepo.update_profile_statuses") as update_status, \
             patch("app.local_api.routes.broadcast"):
            await _check_imported_account_statuses(["123", "456"])
        update_status.assert_called_once_with(session_local.return_value, {"123": "live", "456": "die"})
        session_local.return_value.close.assert_called_once()


if __name__ == "__main__":
    unittest.main()
