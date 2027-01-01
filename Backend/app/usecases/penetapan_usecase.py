from fastapi import HTTPException, status

from app.domain.repositories.penetapan_repository import PenetapanRepository
from app.schemas.penetapan_schema import (
    PaginatedResponse,
    PenetapanPendingDTO,
    PenetapanDetailDTO,
    PendataanSptDTO,
    ProcessPenetapanRequest,
    ProcessPenetapanResponse
)

class PenetapanUsecase:
    def __init__(self, penetapan_repository: PenetapanRepository):
        self.penetapan_repository = penetapan_repository

    def get_pending_list(
        self, nopol: str | None = None, is_match: bool = False, page: int = 1,
        limit: int = 10, *, idupt: int,
    ) -> PaginatedResponse[PenetapanPendingDTO]:
        return self.penetapan_repository.get_pending_penetapan(
            nopol=nopol, is_match=is_match, page=page, limit=limit, idupt=idupt,
        )

    def get_penetapan_detail(self, idpendataan: int) -> PenetapanDetailDTO:
        if not idpendataan:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide idpendataan."
            )
        detail = self.penetapan_repository.get_penetapan_detail(idpendataan=idpendataan)
        if not detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Detail not found"
            )
        return detail

    def get_pending_spt_by_nopol(self, nopol: str, *, idupt: int) -> list[PendataanSptDTO]:
        return self.penetapan_repository.get_pending_spt_by_nopol(nopol, idupt=idupt)

    def delete_pendataan_by_nopol(
        self, nopol: str, *, idpendataan: int, idupt: int, current_user: str,
    ) -> list[PendataanSptDTO]:
        result = self.penetapan_repository.delete_pendataan_by_nopol(
            nopol, idpendataan=idpendataan, idupt=idupt, current_user=current_user,
        )
        if result == "not_found":
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pendataan not found.",
            )
        if result == "conflict":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete the transaction because one or more pendataan records are no longer pending.",
            )
        return result

    def process_and_save_penetapan(
        self, request: ProcessPenetapanRequest, current_user: str,
    ) -> ProcessPenetapanResponse:
        idpenetapan, idkohir, nokohir = self.penetapan_repository.save_penetapan(
            request=request, current_user=current_user,
        )
        return ProcessPenetapanResponse(idpenetapan=idpenetapan, idkohir=idkohir, nokohir=nokohir)
