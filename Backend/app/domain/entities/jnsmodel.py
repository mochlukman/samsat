from dataclasses import dataclass
from datetime import datetime
from typing import Optional


@dataclass
class JnsModel:
    modelid: str
    model: str
    katid: str
    kdranmor: Optional[str] = None
    created_at: Optional[datetime] = None
    created_by: Optional[str] = None
    updated_at: Optional[datetime] = None
    updated_by: Optional[str] = None
