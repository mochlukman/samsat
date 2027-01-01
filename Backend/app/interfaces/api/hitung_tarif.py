from datetime import date
from typing import Annotated, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.exceptions import AccessDeniedError
from app.interfaces.api.appuser import get_current_appuser
from app.infrastructure.repositories.hitung_tarif_repository_impl import HitungTarifRepositoryImpl
from app.infrastructure.repositories.tax_relief_repository_impl import TaxReliefRepositoryImpl
from app.schemas.hitung_tarif_schema import (
    CalculateRequest,
    CetakHitungTarifRequest,
    PreCalculateRequest,
)
from app.usecases.hitung_tarif_usecase import HitungTarifUseCase

router = APIRouter(prefix="/api/v1/hitung-tarif", tags=["Hitung Tarif"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_usecase(db: Session = Depends(get_db), user=Depends(get_current_appuser)) -> HitungTarifUseCase:
    region = user.idkabkota
    if not region:
        raise AccessDeniedError("Wilayah UPT belum ditentukan.")
    repo = HitungTarifRepositoryImpl(db, region)
    tax_relief_repo = TaxReliefRepositoryImpl(db)
    return HitungTarifUseCase(repo, tax_relief_repo)


@router.get("/kendaraan", response_model=dict)
def list_kendaraan(
    search_key: Optional[str] = Query(None, alias="search_key"),
    search_param: Optional[str] = Query(None, alias="search_param"),
    search_value: Optional[str] = Query(None, alias="search_value"),
    start_date: Optional[date] = Query(None, alias="start_date"),
    end_date: Optional[date] = Query(None, alias="end_date"),
    is_match: bool = False,
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    usecase: HitungTarifUseCase = Depends(get_usecase),
):
    val = search_param if search_param is not None else search_value
    result = usecase.get_kendaraan_list(
        search_key=search_key,
        search_value=val,
        start_date=start_date,
        end_date=end_date,
        is_match=is_match,
        page=page,
        limit=limit,
    )
    return {
        "status": "success",
        "message": "Data retrieved successfully",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": [item.dict() for item in result.items],
        },
    }


@router.get("/flow", response_model=dict)
def list_flow(usecase: HitungTarifUseCase = Depends(get_usecase)):
    flows = usecase.get_flows()
    return {
        "status": "success",
        "data": [f.dict() for f in flows],
    }


@router.post("/pre-calculate", response_model=dict)
def pre_calculate(
    request: PreCalculateRequest,
    usecase: HitungTarifUseCase = Depends(get_usecase),
):
    result = usecase.pre_calculate(request)
    return {
        "status": "success",
        "data": result.dict(),
    }


@router.post("/calculate", response_model=dict)
def calculate(
    request: CalculateRequest,
    usecase: HitungTarifUseCase = Depends(get_usecase),
):
    result = usecase.calculate(request)
    return {
        "status": "success",
        "data": result.dict(),
    }


@router.post("/cetak", response_model=dict)
def cetak(
    request: CetakHitungTarifRequest,
    usecase: HitungTarifUseCase = Depends(get_usecase),
):
    # ponytail: cetak container — logic for PDF/receipt generation provided later
    result = usecase.cetak(request)
    return {
        "status": "success",
        "message": "Cetak data hitung tarif",
        "data": result.dict(),
    }
