import hashlib

import bcrypt

_BCRYPT_PREFIXES = (b"$2a$", b"$2b$", b"$2y$")
_BCRYPT_MAX_PASSWORD_BYTES = 72


def _normalize_password(password: str) -> bytes:
    data = password.encode("utf-8")
    if len(data) <= _BCRYPT_MAX_PASSWORD_BYTES:
        return data
    return hashlib.sha256(data).digest()


def hash_password(password: str) -> str:
    pw = _normalize_password(password)
    hashed = bcrypt.hashpw(pw, bcrypt.gensalt())
    return hashed.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    pw = _normalize_password(plain_password)
    try:
        return bcrypt.checkpw(pw, password_hash.encode("utf-8"))
    except ValueError:
        return False


def is_password_hash(value: str) -> bool:
    if not value:
        return False
    v = value.encode("utf-8", errors="ignore")
    return v.startswith(_BCRYPT_PREFIXES)
