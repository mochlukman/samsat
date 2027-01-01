from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class JnsHistCreate(BaseModel):
    kdhist: str = Field(min_length=1, max_length=3)
    nmhist: str = Field(max_length=50)
    kdflow: Optional[str] = Field(default=None, max_length=2)
    status: Optional[str] = Field(default=None, max_length=1)
    created_by: Optional[str] = Field(default=None, max_length=50)
    updated_by: Optional[str] = Field(default=None, max_length=50)


class JnsHistUpdate(BaseModel):
    nmhist: Optional[str] = Field(default=None, max_length=50)
    kdflow: Optional[str] = Field(default=None, max_length=2)
    status: Optional[str] = Field(default=None, max_length=1)
    updated_by: Optional[str] = Field(default=None, max_length=50)


class JnsHistResponse(BaseModel):
    kdhist: str
    nmhist: str
    kdflow: Optional[str]
    status: Optional[str]
    created_at: datetime
    created_by: Optional[str]
    updated_at: datetime
    updated_by: Optional[str]

    class Config:
        from_attributes = True
