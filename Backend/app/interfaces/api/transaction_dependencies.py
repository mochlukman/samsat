from fastapi import Depends, HTTPException

from app.core.exceptions import AccessDeniedError, DatabaseConflictError, NotFoundError, UnprocessableEntityError
from app.infrastructure.repositories.appgroupuser_repository_impl import AppGroupUserRepositoryImpl
from app.interfaces.api.appuser import get_current_appuser
from app.interfaces.api.hitung_tarif import get_db


def get_current_group(user=Depends(get_current_appuser), db=Depends(get_db)):
    return AppGroupUserRepositoryImpl(db).get_by_id(user.kdgroup)


def detail_errors():
    """Preserve the detail-only response expected by these routes."""
    try:
        yield
    except AccessDeniedError as exc:
        raise HTTPException(403, exc.message) from exc
    except NotFoundError as exc:
        raise HTTPException(404, exc.message) from exc
    except DatabaseConflictError as exc:
        raise HTTPException(409, exc.message) from exc
    except UnprocessableEntityError as exc:
        raise HTTPException(422, exc.message) from exc
