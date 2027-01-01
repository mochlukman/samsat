from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import SqlServerSessionLocal
from app.infrastructure.repositories.sqlserver.tbluser_repository_impl import TblUserRepositoryImpl
from app.usecases.sqlserver.auth_usecase import SqlServerAuthUseCase
from app.schemas.sqlserver.auth_schema import SqlServerAuthResponse, UpdatePasswordRequest
from app.schemas.appuser_schema import AppUserLoginRequest, AppUserValidateRequest
from datetime import timedelta
from app.core.api_key import verify_api_key

router = APIRouter(
    prefix="/api/v1/sidolabatagi",
    tags=["SidolaBatagiAuth"],
    dependencies=[Depends(verify_api_key)]
)

def get_db():
    db = SqlServerSessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_auth_usecase(db: Session = Depends(get_db)):
    repo = TblUserRepositoryImpl(db)
    return SqlServerAuthUseCase(repo)

@router.post("/validate_login", response_model=SqlServerAuthResponse)
def validate_login_endpoint(payload: AppUserLoginRequest, uc: SqlServerAuthUseCase = Depends(get_auth_usecase)):
    user = uc.validate_login(payload.userid, payload.pwd)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid userid or password")
    
    return SqlServerAuthResponse(
        uid=user.UID,
        code_group=user.code_group,
        nama_group=user.nama_group,
        flag_active=user.flag_active,
        date_exp=user.date_exp,
        pegawai_id=user.PegawaiID,
        nama=user.Nama,
        upt_id=user.UPTID,
        pegawai_status=user.PegawaiStatus,
        upt=user.UPT,
        singkat_upt=user.SingkatUPT,
        upt_status=user.UPTStatus
    )

@router.post("/validate_user", response_model=SqlServerAuthResponse)
def validate_user(payload: AppUserValidateRequest, uc: SqlServerAuthUseCase = Depends(get_auth_usecase)):
    user = uc.validate_user(payload.userid)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid userid")

    if user.flag_active == 0:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is not active")
    
    if user.date_exp < datetime.now():
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User is expired")
    
    return SqlServerAuthResponse(
        uid=user.UID,
        code_group=user.code_group,
        nama_group=user.nama_group,
        flag_active=user.flag_active,
        date_exp=user.date_exp,
        pegawai_id=user.PegawaiID,
        nama=user.Nama,
        upt_id=user.UPTID,
        pegawai_status=user.PegawaiStatus,
        upt=user.UPT,
        singkat_upt=user.SingkatUPT,
        upt_status=user.UPTStatus
    )

@router.put("/update_password")
def update_password_endpoint(payload: UpdatePasswordRequest, uc: SqlServerAuthUseCase = Depends(get_auth_usecase)):
    try:
        success = uc.update_password(payload.userid, payload.new_password)
        if not success:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    
    return {"message": "Password updated successfully"}
