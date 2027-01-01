from datetime import datetime, timedelta, timezone
from hashlib import sha256
import secrets
import hmac

from sqlalchemy import Column, DateTime, String, delete, select, update

from app.core.database import Base, SessionLocal
from app.core.exceptions import UnauthorizedError


class LoginSession(Base):
    __tablename__ = "app_login_session"

    digest = Column(String(64), primary_key=True)
    userid = Column(String(100), nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False, index=True)


def _digest(token: str) -> str:
    return sha256(token.encode()).hexdigest()


COOKIE = "__Host-samsat"


def browser_proof(token: str) -> str:
    # This value cannot authorize a browser request without its HttpOnly cookie.
    return "csrf-" + hmac.digest(token.encode(), b"samsat-browser", "sha256").hex()


class DatabaseSessionStore:
    def create(self, userid: str, ttl: timedelta) -> str:
        with SessionLocal.begin() as db:
            return self.issue(db, userid, ttl)

    def issue(self, db, userid: str, ttl: timedelta) -> str:
        now = datetime.now(timezone.utc)
        # The digest binds the absolute deadline to the random secret.
        token = f"{int((now + ttl).timestamp())}.{secrets.token_urlsafe(32)}"
        db.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
        db.add(LoginSession(digest=_digest(token), userid=userid, expires_at=now + min(ttl, timedelta(minutes=30))))
        return token

    def revoke(self, token: str) -> None:
        with SessionLocal.begin() as db:
            db.execute(delete(LoginSession).where(LoginSession.digest == _digest(token)))

    def revoke_user(self, userid: str) -> None:
        with SessionLocal.begin() as db:
            db.execute(delete(LoginSession).where(LoginSession.userid == userid))

    def require_userid(self, token: str) -> str:
        userid = self.get_userid(token)
        if not userid:
            raise UnauthorizedError()
        return userid

    def get_userid(self, token: str) -> str | None:
        stamp, separator, _ = token.partition(".")
        if not separator or not stamp.isascii() or not stamp.isdigit() or len(stamp) > 11:
            return None
        now = datetime.now(timezone.utc)
        absolute = datetime.fromtimestamp(int(stamp), timezone.utc)
        if absolute <= now:
            return None
        with SessionLocal.begin() as db:
            valid = (LoginSession.digest == _digest(token), LoginSession.expires_at > now)
            # Avoid writing on every request, especially repeated auth dependencies.
            deadline = min(absolute, now + timedelta(minutes=30))
            db.execute(update(LoginSession).where(
                *valid, LoginSession.expires_at < deadline - timedelta(seconds=30)
            ).values(expires_at=deadline))
            return db.scalar(select(LoginSession.userid).where(*valid))


APPUSER_SESSIONS = DatabaseSessionStore()
