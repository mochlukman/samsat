from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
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
