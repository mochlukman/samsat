from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel


class JnsModelCreate(BaseModel):
    modelid: str
    model: str
    katid: str
    kdranmor: Optional[str] = None
    created_by: Optional[str] = None
    updated_by: Optional[str] = None


class JnsModelUpdate(BaseModel):
    model: Optional[str] = None
    katid: Optional[str] = None
    kdranmor: Optional[str] = None
    updated_by: Optional[str] = None


class JnsModelResponse(BaseModel):
    modelid: str
    model: str
    katid: str
    kdranmor: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True


class JnsModelPaginatedResponse(BaseModel):
    total: int
    items: List[JnsModelResponse]
