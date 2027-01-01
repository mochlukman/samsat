from typing import List, Optional

from fastapi import HTTPException, status

from app.domain.repositories.setoran_pajak_repository import SetoranPajakRepository
from app.schemas.setoran_pajak_schema import (
    AvailablePaymentDTO,
    BendaharaDTO,
    CetakDTO,
    PaginatedResponse,
    PegawaiDTO,
    SaveDetailRequest,
    SaveDetailResponse,
    SetoranPajakCreateRequest,
    SetoranPajakCreateResponse,
    SetoranPajakDetailDTO,
    SetoranPajakListItemDTO,
    SetoranPajakUpdateRequest,
    SetoranPajakUpdateResponse,
    UpdateDetailRequest,
)


class SetoranPajakUsecase:
    def __init__(self, repository: SetoranPajakRepository):
        self.repository = repository

    def get_list(
        self,
        *,
        session_unit: int | tuple[int, ...] | None,
        tahun: Optional[int] = None,
        idupt: Optional[int] = None,
        nosts: Optional[str] = None,
        penyetor: Optional[str] = None,
        tglsts: Optional[str] = None,
        kdrek: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
        sort_by: Optional[str] = None,
        sort_dir: Optional[str] = None,
        current_user: str = "sysadmin",
    ) -> PaginatedResponse[SetoranPajakListItemDTO]:
        if isinstance(session_unit, tuple) and idupt is not None:
            if idupt not in session_unit:
                raise HTTPException(403, "UPT di luar wilayah koordinasi.")
            session_unit = idupt
        return self.repository.get_list(
            tahun=tahun,
            idupt=session_unit if session_unit is not None else idupt,
            nosts=nosts,
            penyetor=penyetor,
            tglsts=tglsts,
            kdrek=kdrek,
            is_match=is_match,
            page=page,
            limit=limit,
            sort_by=sort_by,
            sort_dir=sort_dir,
            current_user=current_user,
        )

    def create_sts(
        self,
        request: SetoranPajakCreateRequest,
        current_user: str,
    ) -> SetoranPajakCreateResponse:
        try:
            return self.repository.create_sts(
                request=request,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to create STS: {str(e)}",
            )

    def update_sts(
        self,
        idsts: int,
        request: SetoranPajakUpdateRequest,
        current_user: str,
    ) -> SetoranPajakUpdateResponse:
        try:
            return self.repository.update_sts(
                idsts=idsts,
                request=request,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update STS: {str(e)}",
            )

    def delete_sts(self, idsts: int, current_user: str) -> None:
        try:
            self.repository.delete_sts(idsts=idsts, current_user=current_user)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to delete STS: {str(e)}",
            )

    def get_detail(self, idsts: int) -> SetoranPajakDetailDTO:
        try:
            return self.repository.get_detail(idsts=idsts)
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to get STS detail: {str(e)}",
            )

    def get_available_payments(self, idsts: int, tglbayar: Optional[str] = None) -> List[AvailablePaymentDTO]:
        try:
            return self.repository.get_available_payments(idsts=idsts, tglbayar=tglbayar)
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to get available payments: {str(e)}",
            )

    def save_details(
        self,
        idsts: int,
        request: SaveDetailRequest,
        current_user: str,
    ) -> SaveDetailResponse:
        try:
            return self.repository.save_details(
                idsts=idsts,
                request=request,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to save details: {str(e)}",
            )

    def update_detail(
        self,
        idsts: int,
        idstsdet: int,
        request: UpdateDetailRequest,
        current_user: str,
    ) -> None:
        try:
            self.repository.update_detail(
                idsts=idsts,
                idstsdet=idstsdet,
                request=request,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update detail: {str(e)}",
            )

    def delete_detail(self, idsts: int, idstsdet: int) -> None:
        try:
            self.repository.delete_detail(idsts=idsts, idstsdet=idstsdet)
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to delete detail: {str(e)}",
            )

    def get_bendahara_list(self, unit: int | tuple[int, ...] | None) -> List[BendaharaDTO]:
        return self.repository.get_bendahara_list(unit)

    def get_pegawai_list(self, unit: int | tuple[int, ...] | None) -> List[PegawaiDTO]:
        return self.repository.get_pegawai_list(unit)

    def get_cetak_data(
        self,
        idsts: int,
        format: str,
        is_add_an: bool,
        user_signature_id: Optional[int],
    ) -> CetakDTO:
        try:
            return self.repository.get_cetak_data(
                idsts=idsts,
                format=format,
                is_add_an=is_add_an,
                user_signature_id=user_signature_id,
            )
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to get cetak data: {str(e)}",
            )
