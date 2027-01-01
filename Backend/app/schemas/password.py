from typing import Annotated

from pydantic import AfterValidator, Field

from app.core.security import is_password_hash


def validate_password(value: str) -> str:
    common = {"password", "qwerty", "admin", "administrator", "esamsat", "katasandi"}
    normalized = "".join(c for c in value.casefold() if c.isalnum())
    if (len(value.strip()) < 12 or is_password_hash(value) or len(set(value)) < 4
            or not normalized or normalized.rstrip("0123456789") in common or normalized.isdigit()):
        raise ValueError("Gunakan minimal 12 karakter dan hindari kata sandi umum.")
    return value


NewPassword = Annotated[str, Field(max_length=256), AfterValidator(validate_password)]
