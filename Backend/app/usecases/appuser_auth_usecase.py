from datetime import timedelta

from app.core.security import hash_password, is_password_hash, verify_password
from app.domain.entities.appuser import AppUserRead, is_account_active
from app.domain.repositories.appuser_repository import AppUserRepository


_DUMMY = hash_password("dummy-login-check")


class AppUserAuthUseCase:
    def __init__(self, repository: AppUserRepository):
        self.repository = repository

    def login(self, userid: str, password: str, ttl: timedelta) -> tuple[str, AppUserRead] | None:
        user = self.repository.get_by_id(userid)
        stored = getattr(user, "pwd", None)
        hashed = is_password_hash(stored)
        valid = verify_password(password, stored if hashed else _DUMMY)
        if not hashed or not valid:
            return None
        if not is_account_active(user.status, user.kdtahap, user.masaaktif):
            return None

        token = self.repository.issue_session(userid, stored, ttl)
        return (token, user) if token else None

