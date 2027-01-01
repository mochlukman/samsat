from datetime import date
from fastapi import HTTPException, status

from app.domain.repositories.penetapan_repository import PenetapanRepository
from app.schemas.penetapan_schema import (
    PaginatedResponse,
    PenetapanPendingDTO,
    PenetapanDetailDTO,
    ProcessPenetapanRequest,
    ProcessPenetapanResponse
)

class PenetapanUsecase:
    def __init__(self, penetapan_repository: PenetapanRepository):
        self.penetapan_repository = penetapan_repository

    def get_pending_list(self, nopol: str = None, is_match: bool = False, page: int = 1, limit: int = 10) -> PaginatedResponse[PenetapanPendingDTO]:
        return self.penetapan_repository.get_pending_penetapan(nopol=nopol, is_match=is_match, page=page, limit=limit)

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

    def generate_skp(self) -> str:
        yy = date.today().strftime("%y")  # e.g. "26"
        latest = self.penetapan_repository.get_latest_skp_for_year(yy)

        if latest:
            latest_str = str(latest).zfill(8)  # ensure 8 digits
            try:
                last_num = int(latest_str[2:])  # last 6 digits
                next_num = last_num + 1
            except ValueError:
                next_num = 1
        else:
            next_num = 1

        return f"{yy}{next_num:06d}"

    def process_and_save_penetapan(self, request: ProcessPenetapanRequest, current_user: str) -> ProcessPenetapanResponse:
        if not request.pajakpokok or not request.pajakprovinsi:
             raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Pajak Pokok and Pajak Provinsi details are required to finalize transactions"
            )

        try:
            skp = self.generate_skp()

            idpenetapan, idkohir, nokohir = self.penetapan_repository.save_penetapan(
                request=request, 
                current_user=current_user,
                skp=skp
            )

            return ProcessPenetapanResponse(
                idpenetapan=idpenetapan,
                idkohir=idkohir,
                nokohir=nokohir
            )
        except Exception as e:
            import traceback

            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to process and save penetapan: {str(e)}"
            )
