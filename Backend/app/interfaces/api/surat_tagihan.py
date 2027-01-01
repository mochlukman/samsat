from datetime import date
from datetime import datetime
from fastapi import APIRouter, Depends, File, Form, Query, Request, UploadFile

from app.core.uploads import read_document
from app.core.exceptions import UnprocessableEntityError
from app.core.session_store import APPUSER_SESSIONS
from typing import Optional

from app.infrastructure.repositories.transpenagihan_repository_impl import (
    TransPenagihanRepositoryImpl,
)
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.infrastructure.repositories.masterpegawai_repository_impl import MasterPegawaiRepositoryImpl
from app.interfaces.api.hitung_tarif import get_db, get_usecase as get_hitung_tarif_usecase
from app.schemas.hitung_tarif_schema import CalculateRequest
from app.schemas.surat_tagihan_schema import (
    SuratTagihanCalculateRequest,
    SuratTagihanCreateRequest,
    SuratTagihanUpdateRequest,
)
from app.usecases.hitung_tarif_usecase import HitungTarifUseCase

from app.usecases.surat_tagihan_usecase import SuratTagihanUsecase

router = APIRouter(prefix="/api/v1/surat-tagihan", tags=["Surat Tagihan"])


def get_usecase(db=Depends(get_db)) -> SuratTagihanUsecase:
    repository = TransPenagihanRepositoryImpl(db)
    return SuratTagihanUsecase(repository, MasterWpRepositoryImpl(db), MasterPegawaiRepositoryImpl(db))


def _extract_user(http_request: Request) -> str:
    auth_header = http_request.headers.get("authorization", "")
    _, _, token = auth_header.partition(" ")
    return APPUSER_SESSIONS.require_userid(token)

@router.get("/eligible-taxpayers", response_model=dict)
def get_eligible_taxpayers(
    search_key: Optional[str] = None,
    search_value: Optional[str] = None,
    roda: Optional[str] = None,
    page: int = 1,
    limit: int = Query(10, ge=1, le=100),
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    result = usecase.get_eligible_taxpayers_for_tax_collection(
        search_key=search_key,
        search_value=search_value,
        roda=roda,
        page=page,
        limit=limit,
        current_user=current_user,
    )
    return {
        "status": "success",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": [item.dict() for item in result.data],
        },
    }


@router.get("/vehicle-detail", response_model=dict)
def get_vehicle_detail(
    idwp: int,
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    result = usecase.get_taxpayer_detail(
        idwp=idwp,
        current_user=current_user,
    )
    return {"status": "success", "data": result.dict()}


@router.get("/detail", response_model=dict)
def get_surat_tagihan_detail(
    id_penagihan: int,
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    result = usecase.get_surat_tagihan_detail(
        id_penagihan=id_penagihan,
        current_user=current_user,
    )
    return {"status": "success", "data": result.dict()}


@router.get("/cetak", response_model=dict)
def get_surat_tagihan_cetak(
    idpenagihan: int,
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    result = usecase.get_surat_tagihan_cetak(
        id_penagihan=idpenagihan,
        current_user=current_user,
    )
    return {"status": "success", "data": result.dict()}


@router.get("/status", response_model=dict)
def get_surat_tagihan_statuses(
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    result = usecase.get_surat_tagihan_statuses()
    return {"status": "success", "data": result}


@router.post("/", response_model=dict)
def create_surat_tagihan(
    request: SuratTagihanCreateRequest,
    http_request: Request,
    tariff: HitungTarifUseCase = Depends(get_hitung_tarif_usecase),
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    if request.masaakhir <= request.masawal:
        raise UnprocessableEntityError({"masaakhir": "Masa akhir harus setelah masa awal."})
    calculated = tariff.calculate(
        CalculateRequest(idwp=request.idwp, kdflow=request.kdflow, yearcount=request.yearcount),
        calculation_date=request.tglhitung,
    )
    request = request.verified(calculated)
    result = usecase.create_surat_tagihan(
        request=request,
        current_user=current_user,
    )
    return {"status": "success", "data": result.dict()}


@router.patch("/{id_penagihan}", response_model=dict)
async def update_surat_tagihan(
    id_penagihan: int,
    status: Optional[str] = Form(None),
    tglsurat: Optional[datetime] = Form(None),
    tglstatus: Optional[datetime] = Form(None),
    penandatanganan: Optional[str] = Form(None),
    petugas: Optional[str] = Form(None),
    dokumen: Optional[UploadFile] = File(None),
    tglreward: Optional[datetime] = Form(None),
    tglpaid: Optional[datetime] = Form(None),
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    dokumen_bytes, ekstensi = await read_document(dokumen)
    request = SuratTagihanUpdateRequest(
        status=status,
        tglsurat=tglsurat,
        tglstatus=tglstatus,
        penandatanganan=penandatanganan,
        petugas=petugas,
        dokumen=dokumen_bytes,
        ekstensi=ekstensi,
        tglreward=tglreward,
        tglpaid=tglpaid,
    )
    current_user = _extract_user(http_request)
    usecase.update_surat_tagihan(
        id_penagihan=id_penagihan,
        request=request,
        current_user=current_user,
    )
    return {
        "status": "success",
        "data": {"idpenagihan": id_penagihan},
    }


@router.get("/list", response_model=dict)
def get_surat_tagihan_list(
    search_key: Optional[str] = None,
    search_value: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    roda: Optional[str] = None,
    status: Optional[str] = None,
    page: int = 1,
    limit: int = Query(10, ge=1, le=100),
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    current_user = _extract_user(http_request)
    result = usecase.get_surat_tagihan_list(
        search_key=search_key,
        search_value=search_value,
        start_date=start_date,
        end_date=end_date,
        roda=roda,
        status_filter=status,
        page=page,
        limit=limit,
        current_user=current_user,
    )
    return {
        "status": "success",
        "data": {
            "total": result.total,
            "page": result.page,
            "limit": result.limit,
            "items": [item.dict() for item in result.data],
        },
    }


@router.post("/hitung-tarif/{idwp}", response_model=dict)
def calculate_surat_tagihan_tarif(
    idwp: int,
    request: SuratTagihanCalculateRequest,
    usecase: HitungTarifUseCase = Depends(get_hitung_tarif_usecase),
    surat_tagihan_usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    calculation_request = CalculateRequest(
        idwp=idwp,
        kdflow=request.kdflow,
        yearcount=request.yearcount,
    )
    result = usecase.calculate(
        calculation_request,
        calculation_date=request.calculation_date,
    )
    if surat_tagihan_usecase.has_surat_tagihan(idwp):
        raise UnprocessableEntityError(
            {"nopol": "Surat Teguran untuk nopol ini sudah terdata"},
            message="Surat Teguran untuk nopol ini sudah terdata",
        )
    return {"status": "success", "data": result.dict()}

@router.get("/cetak-laporan", response_model=dict)
def cetak_laporan_surat_tagihan(
    tipe: str,
    is_paid: bool,
    tglsurat_start: date,
    tglsurat_end: date,
    idpenandatangan: Optional[int] = None,
    idwilayah: Optional[int] = None,
    http_request: Request = None,
    usecase: SuratTagihanUsecase = Depends(get_usecase),
):
    result = usecase.get_cetak_laporan_data(tipe, is_paid, tglsurat_start, tglsurat_end, idpenandatangan, idwilayah)
    return {"status":"success", "data": result.dict()}
    