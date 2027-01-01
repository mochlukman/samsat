from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.exceptions import AccessDeniedError
from app.core.normalization import normalize_kdgroup
from app.infrastructure.orm.models import AppOtor, AppRole
from app.interfaces.api.appuser import get_current_appuser
from app.infrastructure.repositories.report_repository_impl import ReportRepositoryImpl
from app.usecases.report_usecase import ReportUseCase

router = APIRouter(prefix="/api/v1/report", tags=["Report"])

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_usecase(db: Session = Depends(get_db)) -> ReportUseCase:
    repo = ReportRepositoryImpl(db)
    return ReportUseCase(repo)


@router.get("/dashboard/upt")
def get_upt_summary(
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db),
    uc: ReportUseCase = Depends(get_usecase),
):
    group = normalize_kdgroup(user.kdgroup or "")
    menus = {
        "kendaraan": ("/kendaraan/kendaraan-master",),
        "menunggak": ("/laporan/laporan-induk/semua-tunggakan",
                       "/laporan/laporan-induk/data-tunggakan", "/laporan/laporan-tunggakan"),
        "setoran": ("/setoran/setoran-pajak",),
    }
    if group in {"adm", "admin", "administrator", "superadmin", "root"}:
        return uc.get_upt_summary(set(menus))
    links = {
        "/" + link.strip().strip("/").lower()
        for (link,) in db.query(AppRole.link).join(AppOtor, AppOtor.roleid == AppRole.roleid)
        .filter(AppOtor.kdgroup == group) if link and link.strip("/")
    }
    allowed = {
        key for key, paths in menus.items()
        if any(path == link or path.startswith(link + "/") for path in paths for link in links)
    }
    if not allowed:
        raise AccessDeniedError("Tidak ada akses ringkasan UPT.")
    return uc.get_upt_summary(allowed)


@router.get("/sample-laporan")
def get_sample_report(uc: ReportUseCase = Depends(get_usecase)):
    try:
        return uc.get_sample_report()
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error (JOIN): {str(e)}"
        )


@router.get("/sample-laporan-masterwp")
def get_sample_report_masterwp(
    idkabkota: int | None = None,
    uc: ReportUseCase = Depends(get_usecase),
):
    try:
        return uc.get_sample_report_masterwp(idkabkota=idkabkota)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error (masterwp): {str(e)}"
        )

@router.get("/{idwp}")
def get_report_by_idwp(idwp: int, uc: ReportUseCase = Depends(get_usecase)):
    try:
        result = uc.get_report_by_idwp(idwp)
        if result is None:
            raise HTTPException(
                status_code=404,
                detail=f"Data dengan idwp {idwp} tidak ditemukan"
            )
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Database Error (get by idwp): {str(e)}"
        )
