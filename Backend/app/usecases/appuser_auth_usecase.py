from datetime import timedelta

from app.core.security import hash_password, is_password_hash, verify_password
from app.core.session_store import APPUSER_SESSIONS
from app.domain.entities.appuser import AppUser, AppUserRead
from app.domain.repositories.appuser_repository import AppUserRepository


class AppUserAuthUseCase:
    def __init__(self, repository: AppUserRepository):
        self.repository = repository

    def login(self, userid: str, password: str, ttl: timedelta) -> tuple[str, AppUserRead] | None:
        user = self.repository.get_by_id(userid)
        if not user or not getattr(user, "pwd", None):
            return None

        stored = user.pwd
        if is_password_hash(stored):
            if not verify_password(password, stored):
                return None
        else:
            if stored != password:
                return None
            new_hash = hash_password(password)
            self.repository.update(
                userid,
                AppUser(userid=userid, pwd=new_hash),
            )

        token = APPUSER_SESSIONS.create(userid=userid, ttl=ttl)
        return token, user

