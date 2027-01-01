from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict, Field

from app.core.access_policy import is_superadmin, permits
from app.infrastructure.repositories.penagihan_repository_impl import PenagihanRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.hitung_tarif import get_db
from app.interfaces.api.transaction_dependencies import detail_errors, get_current_group
from app.usecases.penagihan_usecase import PenagihanUsecase

router = APIRouter(prefix="/api/v1/transaksi-penagihan", tags=["Penagihan"],
                   dependencies=[Depends(detail_errors)])


class Surat(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    nomor: str = Field(min_length=1, max_length=50)
    tanggal: date
    jenis: Literal["P", "T"]
    nourut: int = Field(ge=1, le=99)


def get_usecase(user=Depends(get_current_appuser), db=Depends(get_db)):
    today = date.today()
    repo = PenagihanRepositoryImpl(db, user.idupt, is_superadmin(user.kdgroup), today)
    return PenagihanUsecase(repo, today)


@router.get("/")
def listing(field: Literal["nopol", "lama", "pemilik", "alamat", "skp", "penetapan", "tempo"] = "nopol",
            value: str = "", page: int = Query(1, ge=1), limit: int = Query(20, ge=1, le=200),
            exact: bool = False, usecase: PenagihanUsecase = Depends(get_usecase), user=Depends(get_current_appuser)):
    result = usecase.search(field, value, page, limit, exact)
    return {**result, "canPrint": permits(user.kdgroup, "GET", router.prefix + "/laporan")}


@router.get("/pegawai")
def employees(usecase: PenagihanUsecase = Depends(get_usecase)):
    return usecase.employees()


@router.get("/laporan")
def report(month: date, usecase: PenagihanUsecase = Depends(get_usecase)):
    return usecase.report(month)


@router.get("/{key}")
def detail(key: int, usecase: PenagihanUsecase = Depends(get_usecase), user=Depends(get_current_appuser),
           group=Depends(get_current_group)):
    path = f"{router.prefix}/{key}/surat"
    return {
        **usecase.detail(key),
        "create": group.stinsert == "Y" and permits(user.kdgroup, "POST", path),
        "edit": group.stupdate == "Y" and permits(user.kdgroup, "PUT", path),
        "delete": group.stdelete == "Y" and permits(user.kdgroup, "DELETE", path),
        "canPrint": permits(user.kdgroup, "GET", router.prefix + "/pegawai"),
    }


@router.post("/{key}/surat")
def create(key: int, payload: Surat,
           usecase: PenagihanUsecase = Depends(get_usecase), user=Depends(get_current_appuser)):
    return usecase.save(key, None, payload.model_dump(), user.userid)


@router.put("/{key}/surat/{letter_id}")
def update(key: int, letter_id: int, payload: Surat,
           usecase: PenagihanUsecase = Depends(get_usecase), user=Depends(get_current_appuser)):
    return usecase.save(key, letter_id, payload.model_dump(), user.userid)


@router.delete("/{key}/surat/{letter_id}")
def delete(key: int, letter_id: int,
           usecase: PenagihanUsecase = Depends(get_usecase), user=Depends(get_current_appuser)):
    return usecase.save(key, letter_id, None, user.userid)
