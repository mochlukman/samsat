from datetime import date

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field

from app.infrastructure.repositories.pengajuan_repository_impl import PengajuanRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.hitung_tarif import get_db
from app.interfaces.api.transaction_dependencies import detail_errors, get_current_group
from app.usecases.pengajuan_usecase import PengajuanUsecase

router = APIRouter(prefix="/api/v1/pengajuan", tags=["Pengajuan"],
                   dependencies=[Depends(detail_errors)])


class Submission(BaseModel):
    nopol: str = Field(min_length=1, max_length=30)


def get_usecase(user=Depends(get_current_appuser), db=Depends(get_db)):
    return PengajuanUsecase(PengajuanRepositoryImpl(db, user.idupt, user.userid))


@router.get("/")
def outgoing(usecase: PengajuanUsecase = Depends(get_usecase), group=Depends(get_current_group)):
    return {**usecase.outgoing(),
            "create": group.stinsert == "Y", "delete": group.stdelete == "Y"}


@router.get("/kendaraan")
def search(field: str, value: str = Query("", max_length=30), start: date | None = None,
           end: date | None = None, usecase: PengajuanUsecase = Depends(get_usecase)):
    return usecase.search(field, value, start, end)


@router.get("/kendaraan/{idwp}")
def review(idwp: int, usecase: PengajuanUsecase = Depends(get_usecase)):
    return usecase.review(idwp)


@router.post("/kendaraan/{idwp}", status_code=201)
def submit(idwp: int, payload: Submission, usecase: PengajuanUsecase = Depends(get_usecase)):
    return {"idpengajuan": usecase.submit(idwp, payload.nopol)}


@router.delete("/{idpengajuan}")
def cancel(idpengajuan: int, usecase: PengajuanUsecase = Depends(get_usecase)):
    usecase.cancel(idpengajuan)
    return {"idpengajuan": idpengajuan}
