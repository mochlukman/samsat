import hashlib
import re
from datetime import timedelta
from typing import Optional, Tuple
from app.domain.repositories.sqlserver.tbluser_repository import TblUserRepository, TblUser
from app.core.session_store import APPUSER_SESSIONS

class SqlServerAuthUseCase:
    def __init__(self, repository: TblUserRepository):
        self.repository = repository

    def encode_password(self, password: str) -> str:
        """
        Replicates the C# Encode logic:
        MD5 hash of CP1252 encoded string, then decoded back to string using CP1252.
        (In C#, UTF8Encoding.Default inherits the Default property from Encoding, 
         which resolves to the system's active ANSI code page, usually Windows-1252/cp1252.
         C# replaces unmappable bytes with '?' by default)
        """
        md5_hash = hashlib.md5(password.encode('cp1252')).digest()
        return md5_hash.decode('cp1252', errors='replace').replace('\ufffd', '?')

    def validate_login(self, userid: str, password: str) -> Optional[TblUser]:
        user = self.repository.get_by_uid(userid)
        if not user or not user.password:
            return None

        # 1. Check if active
        if user.flag_active != '1':
            return None

        # 2. Generate the "Sanitized" string from input
        # This replicates the C# behavior: MD5 -> Decode CP1252 -> Replace errors with '?'
        encoded_input_str = self.encode_password(password)

        # 3. Convert BOTH to Hex using cp1252 for comparison
        # This ensures that a '?' in Python matches a '?' in the SQL Server column.
        input_hex = encoded_input_str.encode('cp1252').hex()
        db_hex = user.password.encode('cp1252', errors='replace').hex()

        # 4. Compare the Hex strings instead of the raw strings
        if input_hex != db_hex:
            return None
        return user

    def update_password(self, userid: str, new_password: str) -> bool:
        # Validation: 7 characters, alphanumeric, with symbol
        if len(new_password) < 7:
            raise ValueError("Password must be at least 7 characters long")
        if not re.search(r"[A-Za-z]", new_password) or not re.search(r"[0-9]", new_password):
            raise ValueError("Password must be alphanumeric (contain both letters and numbers)")
        if not re.search(r"[^A-Za-z0-9]", new_password):
            raise ValueError("Password must contain at least one symbol")

        user = self.repository.get_by_uid(userid)
        if not user:
            return False
            
        encoded_password = self.encode_password(new_password)
        self.repository.update_password(userid, encoded_password)
        return True
