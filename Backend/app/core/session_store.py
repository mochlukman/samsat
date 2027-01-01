from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import secrets
import threading


@dataclass(frozen=True)
class SessionData:
    userid: str
    expires_at: datetime


class InMemorySessionStore:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._sessions: dict[str, SessionData] = {}

    def create(self, userid: str, ttl: timedelta) -> str:
        token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + ttl
        with self._lock:
            self._sessions[token] = SessionData(userid=userid, expires_at=expires_at)
        return token

    def revoke(self, token: str) -> None:
        with self._lock:
            self._sessions.pop(token, None)

    def get_userid(self, token: str) -> str | None:
        now = datetime.now(timezone.utc)
        with self._lock:
            data = self._sessions.get(token)
            if data is None:
                return None
            if data.expires_at <= now:
                self._sessions.pop(token, None)
                return None
            return data.userid


APPUSER_SESSIONS = InMemorySessionStore()

