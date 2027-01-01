from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.simeri import get_db, get_usecase, pendaftaran_simeri
from app.infrastructure.clients.simeri_client import SimeriClientError
from app.schemas.masterwp_schema import MasterWpResponse, MasterWpUpdate
from app.usecases.perubahan_nopol import change_plate, normalize_plate, validate_plate_payload
from app.usecases.simeri_usecase import SimeriUseCase

router = APIRouter()
bearer = HTTPBearer(auto_error=False)


def missing_simeri_data(message):
    return 'DATA TIDAK DITEMUKAN DALAM DATABASE' in ' '.join(str(message).upper().split())


@router.post('/perubahan-nopol/{idwp}', response_model=MasterWpResponse)
def save_plate_change(
    idwp: int, payload: MasterWpUpdate,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    user=Depends(get_current_appuser),
    db: Session = Depends(get_db), simeri_uc: SimeriUseCase = Depends(get_usecase),
):
    data_payload = payload.model_dump(exclude_unset=True)
    plate, match = validate_plate_payload(data_payload)
    allow_manual = False
    try:
        response = pendaftaran_simeri(' '.join(match.groups()), credentials, db, simeri_uc)
    except HTTPException as exc:
        if exc.status_code not in (400, 404) or not missing_simeri_data(exc.detail):
            raise
        response = {'data': []}
        allow_manual = True
    except SimeriClientError as exc:
        raise HTTPException(502, 'Gagal memeriksa nopol di SIM-ERI. Silakan coba kembali.') from exc
    data = response.get('data') if isinstance(response, dict) else None
    if isinstance(response, dict) and response.get('status_code') not in (None, 200):
        if response.get('status_code') in (400, 404) and missing_simeri_data(response.get('detail', '')):
            allow_manual = True
            data = []
        else:
            raise HTTPException(502, 'Gagal mengambil data SIM-ERI. Silakan coba kembali.')
    if isinstance(data, list):
        if not data:
            allow_manual = True
        data = next((item for item in data if normalize_plate(item.get('objekbadanno')) == plate), None)
    return change_plate(db, idwp, data_payload, data, user, allow_manual=allow_manual)
