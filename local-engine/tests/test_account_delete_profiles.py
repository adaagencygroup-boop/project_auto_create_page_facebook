import unittest
from unittest.mock import Mock, patch

from fastapi import HTTPException

from app.local_api.routes import BulkDeleteRequest, bulk_delete_accounts, delete_account


class AccountDeleteProfileTests(unittest.IsolatedAsyncioTestCase):
    async def test_single_delete_removes_profile_when_account_was_already_deleted(self):
        db = Mock()
        with patch("app.local_api.routes.AccountRepo.get_by_uid", return_value=None), \
             patch("app.local_api.routes.AccountRepo.delete") as delete_row, \
             patch("app.local_api.routes.delete_profiles_by_uid", return_value=["profile-a", "profile-b"]) as delete_profiles, \
             patch("app.local_api.routes.broadcast"):
            result = await delete_account("123", db)

        self.assertEqual(result, {"deleted": False, "profiles_deleted": ["profile-a", "profile-b"]})
        delete_profiles.assert_called_once_with("123")
        delete_row.assert_not_called()

    async def test_single_delete_rejects_uid_with_no_account_or_profile(self):
        with patch("app.local_api.routes.AccountRepo.get_by_uid", return_value=None), \
             patch("app.local_api.routes.delete_profiles_by_uid", return_value=[]):
            with self.assertRaises(HTTPException) as raised:
                await delete_account("123", Mock())
        self.assertEqual(raised.exception.status_code, 404)

    async def test_bulk_delete_cleans_orphan_profile_without_reporting_failure(self):
        with patch("app.local_api.routes.AccountRepo.get_by_uid", return_value=None), \
             patch("app.local_api.routes.AccountRepo.delete") as delete_row, \
             patch("app.local_api.routes.delete_profiles_by_uid", return_value=["profile-a", "profile-b"]), \
             patch("app.local_api.routes.broadcast"):
            result = await bulk_delete_accounts(BulkDeleteRequest(uids=["123"]), Mock())

        self.assertEqual(result, {"deleted": 0, "profiles_deleted": 2, "errors": []})
        delete_row.assert_not_called()


if __name__ == "__main__":
    unittest.main()
