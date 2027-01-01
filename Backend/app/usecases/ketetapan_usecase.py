from decimal import Decimal
from typing import Callable

from fastapi import HTTPException, status

from app.core.exceptions import NotFoundError
from app.domain.repositories.ketetapan_repository import KetetapanRepository
from app.schemas.ketetapan_schema import (
    CalculateAssessmentDendaResponse,
    CalculateDendaRequest,
    CalculateDendaResponse,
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
        limit: int = 30,
        kode_wilayah=None,
        tglproses_awal=None,
        tglproses_akhir=None,
        kdgroup: str | None = None,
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
            kode_wilayah=kode_wilayah,
            tglproses_awal=tglproses_awal,
            tglproses_akhir=tglproses_akhir,
            kdgroup=kdgroup,
        )

    def get_detail(self, idpenetapan: int, *, kdgroup: str | None = None) -> KetetapanDetailDTO:
        if not idpenetapan:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide idpenetapan.",
            )
        detail = self.ketetapan_repository.get_ketetapan_detail(
            idpenetapan=idpenetapan, kdgroup=kdgroup,
        )
        if not detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ketetapan detail not found.",
            )
        return detail

    def calculate_denda_pkb(
        self, idpenetapan: int, request: CalculateDendaRequest
    ) -> CalculateDendaResponse:
        return self.ketetapan_repository.calculate_denda_pkb(
            idpenetapan=idpenetapan,
            tgl_hitung=request.tgl_hitung,
        )

    def calculate_denda_swd(
        self, idpenetapan: int, request: CalculateDendaRequest
    ) -> CalculateDendaResponse:
        return self.ketetapan_repository.calculate_denda_swd(
            idpenetapan=idpenetapan,
            tgl_hitung=request.tgl_hitung,
        )

    def calculate_denda(
        self, idpenetapan: int, request: CalculateDendaRequest, *, kdgroup: str | None = None,
    ) -> CalculateAssessmentDendaResponse:
        return self.ketetapan_repository.calculate_denda(idpenetapan, request.tgl_hitung, kdgroup=kdgroup)

    def update_denda(
        self,
        idpenetapan: int,
        request: UpdateDendaRequest,
        current_user: str,
    ) -> UpdateDendaResponse:
        return self._update_denda(
            self.ketetapan_repository.update_denda,
            idpenetapan,
            request,
            current_user,
        )

    def update_denda_pkb(
        self,
        idpenetapan: int,
        request: UpdateDendaRequest,
        current_user: str,
    ) -> UpdateDendaResponse:
        return self._update_denda(
            self.ketetapan_repository.update_denda_pkb,
            idpenetapan,
            request,
            current_user,
        )

    def _update_denda(
        self,
        repository_update: Callable[..., UpdateDendaResponse],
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
            return repository_update(
                idpenetapan=idpenetapan,
                denda=request.denda,
                tgldenda=request.tgldenda,
                keterangan=request.keterangan,
                current_user=current_user,
                kenaikan=request.kenaikan,
                jmlkurangbayar=request.jmlkurangbayar,
                penagih=request.penagih,
            )
        except (HTTPException, NotFoundError):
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
