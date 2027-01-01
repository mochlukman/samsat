from decimal import Decimal

from fastapi import HTTPException, status

from app.domain.repositories.ketetapan_repository import KetetapanRepository
from app.schemas.ketetapan_schema import (
    KetetapanDetailDTO,
    KetetapanListItemDTO,
    PaginatedResponse,
    UpdateDendaRequest,
    UpdateDendaResponse,
)


class KetetapanUsecase:
    def __init__(self, ketetapan_repository: KetetapanRepository):
        self.ketetapan_repository = ketetapan_repository

    def get_list(
        self,
        nopol=None,
        idkohir=None,
        nokohir=None,
        nomor_lama=None,
        nama_pemilik=None,
        tglpenetapan=None,
        tgljatuhtempo=None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[KetetapanListItemDTO]:
        return self.ketetapan_repository.get_ketetapan_list(
            nopol=nopol,
            idkohir=idkohir,
            nokohir=nokohir,
            nomor_lama=nomor_lama,
            nama_pemilik=nama_pemilik,
            tglpenetapan=tglpenetapan,
            tgljatuhtempo=tgljatuhtempo,
            is_match=is_match,
            page=page,
            limit=limit,
        )

    def get_detail(self, idpenetapan: int) -> KetetapanDetailDTO:
        if not idpenetapan:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide idpenetapan.",
            )
        detail = self.ketetapan_repository.get_ketetapan_detail(
            idpenetapan=idpenetapan
        )
        if not detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ketetapan detail not found.",
            )
        return detail

    def update_denda(
        self,
        idpenetapan: int,
        request: UpdateDendaRequest,
        current_user: str,
    ) -> UpdateDendaResponse:
        if request.denda < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Denda must be >= 0.",
            )
        try:
            return self.ketetapan_repository.update_denda(
                idpenetapan=idpenetapan,
                denda=request.denda,
                tgldenda=request.tgldenda,
                keterangan=request.keterangan,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update denda: {str(e)}",
            )

    def delete_ketetapan(self, idpenetapan: int, current_user: str) -> None:
        try:
            self.ketetapan_repository.delete_ketetapan(
                idpenetapan=idpenetapan,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to delete ketetapan: {str(e)}",
            )
