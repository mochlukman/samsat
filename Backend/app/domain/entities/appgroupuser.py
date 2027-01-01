from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class AppGroupUser:
    kdgroup: str
    nmgroup: str
    ket: Optional[str] = None
    stinsert: Optional[str] = None
    stupdate: Optional[str] = None
    stdelete: Optional[str] = None
    stview: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
