import asyncio
import unittest
from datetime import datetime
from unittest.mock import MagicMock, patch

from fastapi import Request
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.core.security import (
    create_access_token,
    hash_password,
    revoke_active_sessions,
    token_fingerprint,
    token_has_active_session,
    verify_password,
)
from app.models.user import User
from app.models.user_session import UserSession
from app.schemas.admin_schema import ResetHwidPayload, UserEditPayload
from app.schemas.auth_schema import ChangePasswordRequest
from app.api.v1 import admin, auth


class SessionRevocationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        cls.Session = sessionmaker(autocommit=False, autoflush=False, bind=cls.engine)
        Base.metadata.create_all(bind=cls.engine)

    def setUp(self):
        self.db = self.Session()
        self.db.query(UserSession).delete()
        self.db.query(User).delete()
        self.db.commit()
        self.user = User(
            username="session_user",
            password_hash=hash_password("OldPass123!"),
            contact_info="0123456789",
            hwid="old-device-hwid",
            role="user",
            status="approved",
        )
        self.db.add(self.user)
        self.db.commit()
        self.db.refresh(self.user)
        self.tokens = [create_access_token({"sub": self.user.username, "uid": self.user.id}) for _ in range(2)]
        for token in self.tokens:
            self.db.add(UserSession(
                user_id=self.user.id,
                is_active=True,
                token_hash=token_fingerprint(token),
                login_at=datetime.utcnow(),
                last_active_at=datetime.utcnow(),
            ))
        self.db.commit()
        self.request = MagicMock(spec=Request)
        self.request.headers = {"user-agent": "test"}
        self.request.client = MagicMock()
        self.request.client.host = "127.0.0.1"

    def tearDown(self):
        self.db.close()

    def test_fingerprint_matches_only_active_session_and_revoke_disables_all(self):
        self.assertTrue(token_has_active_session(self.db, self.tokens[0], self.user.username))
        unrelated_token = create_access_token({"sub": self.user.username, "uid": self.user.id})
        self.assertFalse(token_has_active_session(self.db, unrelated_token, self.user.username))

        self.assertEqual(revoke_active_sessions(self.db, self.user.id), 2)
        self.db.commit()
        self.assertFalse(token_has_active_session(self.db, self.tokens[0], self.user.username))
        self.assertFalse(token_has_active_session(self.db, self.tokens[1], self.user.username))

    def test_admin_login_token_is_bound_to_new_active_session(self):
        admin_user = User(
            username="db_admin",
            password_hash=hash_password("AdminPass123!"),
            contact_info="0123456788",
            role="admin",
            status="approved",
        )
        self.db.add(admin_user)
        self.db.commit()

        response = asyncio.run(admin.admin_login(
            username="db_admin",
            password="AdminPass123!",
            request=self.request,
            db=self.db,
        ))

        self.assertTrue(token_has_active_session(self.db, response["access_token"], "db_admin"))

    def test_user_password_change_revokes_all_sessions_and_publishes_event(self):
        with patch("app.api.v1.admin.broadcast_client_event") as broadcast:
            result = asyncio.run(auth.change_password(
                ChangePasswordRequest(
                    username=self.user.username,
                    old_password="OldPass123!",
                    new_password="NewPass123!",
                ),
                authorization=f"Bearer {self.tokens[0]}",
                db=self.db,
            ))

        self.assertTrue(result["success"])
        self.assertTrue(verify_password("NewPass123!", self.user.password_hash))
        self.assertFalse(token_has_active_session(self.db, self.tokens[0], self.user.username))
        self.assertFalse(token_has_active_session(self.db, self.tokens[1], self.user.username))
        broadcast.assert_called_once()
        self.assertEqual(broadcast.call_args.kwargs["action"], "password_reset")

    def test_admin_password_reset_revokes_all_sessions_and_publishes_event(self):
        with patch.object(admin, "broadcast_client_event") as broadcast:
            asyncio.run(admin.edit_user_by_admin(
                self.request,
                self.user.id,
                UserEditPayload(password="AdminNew123!"),
                db=self.db,
            ))

        self.assertTrue(verify_password("AdminNew123!", self.user.password_hash))
        self.assertFalse(token_has_active_session(self.db, self.tokens[0], self.user.username))
        self.assertFalse(token_has_active_session(self.db, self.tokens[1], self.user.username))
        broadcast.assert_any_call(
            self.user.username,
            action="password_reset",
            message=unittest.mock.ANY,
        )

    def test_admin_hwid_reset_clears_hwid_revokes_sessions_and_publishes_event(self):
        with patch.object(admin, "broadcast_client_event") as broadcast:
            asyncio.run(admin.reset_hwid(
                self.request,
                self.user.id,
                ResetHwidPayload(reason="test"),
                db=self.db,
            ))

        self.assertIsNone(self.user.hwid)
        self.assertFalse(token_has_active_session(self.db, self.tokens[0], self.user.username))
        self.assertFalse(token_has_active_session(self.db, self.tokens[1], self.user.username))
        broadcast.assert_any_call(
            self.user.username,
            action="hwid_reset",
            message=unittest.mock.ANY,
            extra=unittest.mock.ANY,
        )


if __name__ == "__main__":
    unittest.main()
