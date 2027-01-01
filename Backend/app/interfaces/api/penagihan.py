from fastapi import APIRouter, Depends, HTTPException, status, File, Form, UploadFile
from typing import Optional
from datetime import datetime
from sqlalchemy.orm import Session
from app.core.database import SqlServerSessionLocal
from app.infrastructure.repositories.sqlserver.penagihan_repository_impl import PenagihanRepositoryImpl
from app.usecases.sqlserver.penagihan_usecase import PenagihanUseCase
from app.schemas.sqlserver.penagihan_schema import PenagihanDetailResponse
from app.core.api_key import verify_api_key

router = APIRouter(
    prefix="/api/v1/penagihan",
    tags=["Penagihan"],
    dependencies=[Depends(verify_api_key)]
)

def get_sqlserver_db():
    db = SqlServerSessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_usecase(db: Session = Depends(get_sqlserver_db)):
    repo = PenagihanRepositoryImpl(db)
    return PenagihanUseCase(repo)

@router.get("/petugas/{petugas}", response_model=list[PenagihanDetailResponse])
def get_penagihan_by_petugas(
    petugas: str, 
    is_not_processed: bool = False,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    uc: PenagihanUseCase = Depends(get_usecase)
):
    return uc.get_by_petugas(petugas, is_not_processed, start_date, end_date)

@router.get("/petugas/{petugas}/ids", response_model=list[int])
def get_penagihan_ids_by_petugas(
    petugas: str,
    uc: PenagihanUseCase = Depends(get_usecase)
):
    """
    Returns only the PenagihanIDs for a specific petugas.
    Used for local database synchronization/cleanup of deleted records.
    """
    return uc.get_all_ids_by_petugas(petugas)

@router.get("/reward/summary/{petugas_id}")
def get_reward_summary(
    petugas_id: str,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    uc: PenagihanUseCase = Depends(get_usecase)
):
    """
    Calculate reward points for a specific petugas based on entries in the Penagihan table.

    Response: 
    - unpaid_reward: Rewards where TglReward is fillled but TglPaid is empty.
    - paid_reward: Rewards where both TglReward and TglPaid are filled.
    - data: List of rewards data ordered by date.
    """
    return uc.get_reward_summary(petugas_id, start_date, end_date)

@router.get("/{penagihan_id}", response_model=PenagihanDetailResponse)
def get_penagihan_by_id(
    penagihan_id: int,
    uc: PenagihanUseCase = Depends(get_usecase)
):
    res = uc.get_by_id(penagihan_id)
    if not res:
        raise HTTPException(status_code=404, detail="Penagihan not found")
    return res

@router.get("/{penagihan_id}/check-lock")
def check_penagihan_lock(
    penagihan_id: int,
    uc: PenagihanUseCase = Depends(get_usecase)
):
    """
    Validates whether a penagihan record is still allowed to be updated.
    Returns is_locked=True (with a reason) when:
      - Penagihan.Status == '06', OR
      - TglReward is not null
    """
    result = uc.check_is_locked(penagihan_id)
    
    return {
        "penagihan_id": penagihan_id,
        "found": result["found"],
        "is_locked": result["is_locked"],
        "reason": result["reason"]
    }

@router.patch("/{penagihan_id}")
async def update_penagihan(
    penagihan_id: int,
    user_upd: Optional[str] = Form(None),
    date_upd: datetime = Form(...),
    dokumen: Optional[UploadFile] = File(None),
    ekstensi: Optional[str] = Form(None),
    status_id: Optional[str] = Form(None),
    tgl_status: Optional[datetime] = Form(None),
    koordinat: Optional[str] = Form(None),
    uc: PenagihanUseCase = Depends(get_usecase)
):
    dokumen_bytes = await dokumen.read() if dokumen else None
    
    try:
        success = uc.update_penagihan(
            penagihan_id=penagihan_id,
            user_upd=user_upd,
            date_upd=date_upd,
            dokumen=dokumen_bytes,
            ekstensi=ekstensi,
            status_id=status_id,
            tgl_status=tgl_status,
            koordinat=koordinat,
        )
        if not success:
            raise HTTPException(status_code=404, detail=f"Penagihan with ID {penagihan_id} not found or no changes were made")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    return {"message": "Penagihan updated successfully"}
