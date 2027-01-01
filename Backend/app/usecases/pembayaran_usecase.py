from fastapi import HTTPException, status

from app.core.exceptions import AccessDeniedError
from app.domain.repositories.pembayaran_repository import PembayaranRepository
from app.schemas.ketetapan_schema import KetetapanDetailDTO
from app.schemas.pembayaran_schema import (
    PaginatedResponse,
    PembayaranCalculationDTO,
    PembayaranDetailDTO,
    PembayaranListItemDTO,
    ProcessPembayaranRequest,
    ProcessPembayaranResponse,
    ValidasiResponse,
    CetakPembayaranRequest,
    SynchronizePembayaranRequest,
    SynchronizePembayaranV2Request,
    SynchronizePembayaranV2Response,
    UpdateNoseriRequest,
)


class PembayaranUsecase:
    def __init__(self, pembayaran_repository: PembayaranRepository):
        self.pembayaran_repository = pembayaran_repository

    def get_list(
        self,
        nopol=None,
        nokohir=None,
        nomor_lama=None,
        nama_pemilik=None,
        tglpenetapan=None,
        tgljatuhtempo=None,
        tglbayar=None,
        is_match: bool = False,
        is_skp_lokal: bool = True,
        idupt: int | None = None,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PembayaranListItemDTO]:
        return self.pembayaran_repository.get_pembayaran_list(
            nopol=nopol,
            nokohir=nokohir,
            nomor_lama=nomor_lama,
            nama_pemilik=nama_pemilik,
            tglpenetapan=tglpenetapan,
            tgljatuhtempo=tgljatuhtempo,
            tglbayar=tglbayar,
            is_match=is_match,
            is_skp_lokal=is_skp_lokal,
            idupt=idupt,
            page=page,
            limit=limit,
        )

    def calculate(self, nopol: str) -> list[PembayaranCalculationDTO]:
        nopol = nopol.strip()
        if not nopol:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Nopol wajib diisi.")
        return self.pembayaran_repository.calculate_pembayaran(nopol)

    def get_detail(
        self,
        idpenetapan: int,
        current_user: str = "sysadmin",
        is_calculate_all_skp: bool = True,
    ) -> PembayaranDetailDTO:
        if not idpenetapan:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide idpenetapan.",
            )
        detail = self.pembayaran_repository.get_pembayaran_detail(
            idpenetapan=idpenetapan,
            current_user=current_user,
            is_calculate_all_skp=is_calculate_all_skp,
        )
        if not detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran detail not found.",
            )
        return detail

    def validasi_jr(self, idpenetapan: int, current_user: str) -> KetetapanDetailDTO:
        try:
            return self.pembayaran_repository.validasi_jr(idpenetapan, current_user)
        except (HTTPException, AccessDeniedError):
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to validate Jr: {str(e)}",
            )

    def change_validation(
        self, idpenetapan: int, current_user: str, component: str, cancel: bool,
    ) -> ValidasiResponse:
        return self.pembayaran_repository.change_validation(idpenetapan, current_user, component, cancel)

    def validasi_polisi(
        self, idpenetapan: int, current_user: str,
    ) -> ValidasiResponse:
        try:
            return self.pembayaran_repository.validasi_polisi(
                idpenetapan=idpenetapan,
                current_user=current_user,
            )
        except (HTTPException, AccessDeniedError):
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to validate Polisi: {str(e)}",
            )

    def process_pembayaran(
        self, request: ProcessPembayaranRequest, current_user: str,
    ) -> ProcessPembayaranResponse:
        try:
            return self.pembayaran_repository.process_pembayaran(
                request=request,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to process payment: {str(e)}",
            )

    def batal_pembayaran(
        self, idpenetapan: int, current_user: str,
    ) -> None:
        try:
            self.pembayaran_repository.batal_pembayaran(
                idpenetapan=idpenetapan,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to cancel payment: {str(e)}",
            )

    def cetak_pembayaran(
        self, request: CetakPembayaranRequest, current_user: str,
    ) -> PembayaranDetailDTO:
        try:
            return self.pembayaran_repository.cetak_pembayaran(
                request=request, current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to print payment: {str(e)}",
            )
        
    def sinkronisasi_bank_v2(
        self, request: SynchronizePembayaranV2Request, current_user: str,
    ) -> SynchronizePembayaranV2Response:
        return self.pembayaran_repository.sinkronisasi_bank_v2(request, current_user)

    def sinkronisasi_bank(
            self, request: SynchronizePembayaranRequest,
    ) -> None:
        try:
            self.pembayaran_repository.sinkronisasi_bank(
                request=request,
            )
        except HTTPException:
            raise
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to payment sync: {str(e)}",
            )
        
    def update_noseri(
            self, payload: UpdateNoseriRequest,
            current_user: str
    ) -> None:
        
        try:
            self.pembayaran_repository.update_noseri(
                request=payload,
                current_user=current_user,
            )
        except HTTPException:
            raise
        except Exception as e:
            import traceback
            traceback.print_exc()
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to update no seri payment: {str(e)}",
            )
