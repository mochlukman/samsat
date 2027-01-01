import os
import hmac
from fastapi import HTTPException, Security, status
from fastapi.security import APIKeyHeader
from app.core.config import load_env

load_env()

API_KEY_HEADER = "X-API-Key"
APP_API_KEY = os.getenv("APP_API_KEY")

api_key_header = APIKeyHeader(name=API_KEY_HEADER, auto_error=False)


def verify_api_key(
    api_key: str = Security(api_key_header),
) -> str:
    """
    Verify the API key sent by the mobile app.
    Uses hmac.compare_digest to prevent timing attacks.
    """
    if api_key is None or APP_API_KEY is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing API key.",
        )
    if not hmac.compare_digest(api_key, APP_API_KEY):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid API key.",
        )
    return api_key
