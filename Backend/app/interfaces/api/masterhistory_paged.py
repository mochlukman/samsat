from typing import Literal
from time import perf_counter

from fastapi import APIRouter, Depends, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.interfaces.api.appuser import get_current_appuser
from app.infrastructure.repositories.masterhistory_repository_impl import history_scope
from app.infrastructure.repositories.masterhistory_query import query_history
from app.schemas.masterhistory_schema import MasterHistoryResponse

router = APIRouter()

SearchField = Literal['nopol', 'noLama', 'pemilik', 'nik', 'alamat', 'kelurahan',
                      'kecamatan', 'wilayah', 'noStnk', 'noBpkb', 'tglFaktur',
                      'tglDaftar', 'noRangka', 'noMesin', 'warna']
SortField = Literal['nopol', 'tnk', 'pemilik', 'wilayah', 'noLama', 'jenis',
                    'update', 'rangka', 'mesin', 'blokir']


class HistoryItem(MasterHistoryResponse):
    nmhist: str | None = None


class HistoryPageResponse(BaseModel):
    items: list[HistoryItem]
    total: int | None
    has_more: bool
    page: int
    limit: int


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.get('/data/page', response_model=HistoryPageResponse)
def get_history_page(
    response: Response,
    page: int = Query(1, ge=1),
    limit: int = Query(5, ge=1, le=200),
    search: str = Query('', max_length=200),
    search_field: SearchField = 'nopol',
    match_exact: bool = False,
    sort_by: SortField = 'update',
    sort_direction: Literal['asc', 'desc'] = 'desc',
    nopol: str | None = Query(None, max_length=30),
    latest_per_nopol: bool = False,
    include_total: bool = True,
    count_only: bool = False,
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
):
    started = perf_counter()
    total, records = query_history(
        db, scope=history_scope(user), page=page, limit=limit, search=search, search_field=search_field,
        match_exact=match_exact, sort_by=sort_by, sort_direction=sort_direction, nopol=nopol,
        latest_per_nopol=latest_per_nopol,
        include_total=include_total, count_only=count_only,
    )
    items = []
    has_more = False if count_only else (page * limit < total if total is not None else len(records) > limit)
    for history, name in records[:limit]:
        item = HistoryItem.model_validate(history)
        item.nmhist = name
        items.append(item)
    response.headers['X-History-Pagination'] = 'split-count-v1'
    response.headers['X-History-Count-Mode'] = 'count' if count_only else 'combined' if include_total else 'data'
    response.headers['Server-Timing'] = f'history;dur={(perf_counter() - started) * 1000:.1f}'
    return HistoryPageResponse(items=items, total=total, page=page, limit=limit, has_more=has_more)
