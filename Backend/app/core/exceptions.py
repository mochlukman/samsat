# app/core/exceptions.py
from typing import Dict, Any

class UnprocessableEntityError(Exception):
    def __init__(self, field_errors: Dict[str, str], 
                 message: str = "Validasi gagal. Isian formulir belum lengkap atau tidak sesuai"):
        self.field_errors = field_errors
        self.message = message
        super().__init__(self.message)

class NotFoundError(Exception):
    def __init__(self, resource_name: str, identifier: Any, *, message: str | None = None):
        self.resource_name = resource_name
        self.identifier = identifier
        self.message = message if message is not None else f"{resource_name} dengan ID '{identifier}' tidak ditemukan"
        super().__init__(self.message)

class DatabaseConflictError(Exception):
    """Raised when a database operation violates a constraint (e.g., foreign key conflicts)."""
    def __init__(self, message: str = "Data tidak dapat diproses karena masih terikat dengan data lain"):
        self.message = message
        super().__init__(self.message)

class AccessDeniedError(Exception):
    """Raised when a user's role or group does not permit an operation."""
    def __init__(self, message: str = "Anda tidak memiliki izin untuk mengakses sumber daya ini"):
        self.message = message
        super().__init__(self.message)

class PaymentValidationDenied(AccessDeniedError):
    def __init__(self):
        super().__init__("Anda tidak memiliki Hak Akses")


class UnauthorizedError(Exception):
    """Raised when authentication is missing or invalid."""
    def __init__(self, message: str = "Autentikasi diperlukan"):
        self.message = message
        super().__init__(self.message)
