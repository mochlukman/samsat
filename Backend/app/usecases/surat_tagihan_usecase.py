from datetime import date
from typing import List, Optional
from decimal import Decimal

from app.core.exceptions import NotFoundError, UnprocessableEntityError

from app.domain.repositories.transpenagihan_repository import TransPenagihanRepository
from app.domain.repositories.masterwp_repository import MasterWpRepository
from app.domain.repositories.masterpegawai_repository import MasterPegawaiRepository
from app.schemas.surat_tagihan_schema import (
    EligibleTaxpayersDTO,
    PaginatedResponse,
    SuratTagihanCreateRequest,
    SuratTagihanCreateResponse,
    SuratTagihanListItemDTO,
    TaxPayerDetailDTO,
    SuratTagihanDetailResponse,
    SuratTagihanUpdateRequest,
    TaxPayerVehicleDetailDTO,
    CetakLaporanBaseResponse,
    CetakLaporanRewardHeader,
    CetakLaporanRewardDetail,
    CetakLaporanRincianHeader,
    CetakLaporanRincianDetail,
    CetakLaporanRekapResponse,
    CetakLaporanRewardResponse,
    CetakLaporanRincianResponse,
)


class SuratTagihanUsecase:
    def __init__(self, trans_penagihan_repository: TransPenagihanRepository, masterwp_repository: MasterWpRepository, masterpegawai_repository: MasterPegawaiRepository):
        self.trans_penagihan_repository = trans_penagihan_repository
        self.masterwp_repository = masterwp_repository
        self.masterpegawai_repository = masterpegawai_repository

    def get_eligible_taxpayers_for_tax_collection(
            self,
            search_key: Optional[str] = None,
            search_value: Optional[str] = None,
            roda: Optional[str] = None,
            page: int = 1,
            limit: int = 10,
            current_user: str = "sysadmin",
    ) -> PaginatedResponse[EligibleTaxpayersDTO] :
        if page < 1 or limit < 1:
            raise UnprocessableEntityError(
                {"page": "page and limit must be greater than zero"},
                message="Invalid pagination parameters",
            )
        return self.trans_penagihan_repository.get_eligible_taxpayers(
            search_key=search_key,
            search_value=search_value,
            roda=roda,
            page=page,
            limit=limit,
            current_user=current_user,
        )
        

    def get_taxpayer_detail(
            self,
            idwp: int,
            current_user: str = "sysadmin",
    ) -> TaxPayerVehicleDetailDTO:
        if idwp < 1:
            raise UnprocessableEntityError(
                {"idwp": "idwp must be greater than zero"},
                message="Invalid taxpayer ID",
            )
        result = self.trans_penagihan_repository.get_taxpayer_detail(
            idwp=idwp,
            current_user=current_user,
        )
        if result is None:
            raise NotFoundError("Taxpayer", idwp)
        return result

    def get_surat_tagihan_statuses(self) -> list[dict[str, Optional[str]]]:
        return self.trans_penagihan_repository.get_surat_tagihan_statuses()

    def has_surat_tagihan(self, idwp: int) -> bool:
        return self.trans_penagihan_repository.has_surat_tagihan(idwp)

    def create_surat_tagihan(
        self,
        request: SuratTagihanCreateRequest,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        if request.idwp < 1:
            raise UnprocessableEntityError(
                {"idwp": "idwp must be greater than zero"},
                message="Invalid taxpayer ID",
            )
        return self.trans_penagihan_repository.create_surat_tagihan(
            request=request,
            current_user=current_user,
        )

    def update_surat_tagihan(
        self,
        id_penagihan: int,
        request: SuratTagihanUpdateRequest,
        current_user: str,
    ) -> None:
        if id_penagihan < 1:
            raise UnprocessableEntityError(
                {"id_penagihan": "id_penagihan must be greater than zero"},
                message="Invalid surat tagihan ID",
            )
        self.trans_penagihan_repository.update_surat_tagihan(
            id_penagihan=id_penagihan,
            request=request,
            current_user=current_user,
        )

    def get_surat_tagihan_list(
            self,
            search_key: Optional[str] = None,
            search_value: Optional[str] = None,
            start_date: Optional[date] = None,
            end_date: Optional[date] = None,
            roda: Optional[str] = None,
            page: int = 1,
            limit: int = 10,
            current_user: str = "sysadmin",
            status_filter: Optional[str] = None,
    ) -> PaginatedResponse[SuratTagihanListItemDTO]:
        if page < 1 or limit < 1:
            raise UnprocessableEntityError(
                {"page": "page and limit must be greater than zero"},
                message="Invalid pagination parameters",
            )
        return self.trans_penagihan_repository.get_surat_tagihan_list(
            search_key=search_key,
            search_value=search_value,
            start_date=start_date,
            end_date=end_date,
            roda=roda,
            page=page,
            limit=limit,
            current_user=current_user,
            status_filter=status_filter,
        )

    def get_surat_tagihan_detail(
        self,
        id_penagihan: int,
        current_user: str = "sysadmin",
    ) -> SuratTagihanDetailResponse:
        if id_penagihan < 1:
            raise UnprocessableEntityError(
                {"id_penagihan": "id_penagihan must be greater than zero"},
                message="Invalid surat tagihan ID",
            )
        result = self.trans_penagihan_repository.get_surat_tagihan_detail(
            id_penagihan=id_penagihan,
            current_user=current_user,
        )
        if result is None:
            raise NotFoundError("Surat tagihan", id_penagihan)
        return result

    def get_surat_tagihan_cetak(
        self,
        id_penagihan: int,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        if id_penagihan < 1:
            raise UnprocessableEntityError(
                {"idpenagihan": "idpenagihan must be greater than zero"},
                message="Invalid surat tagihan ID",
            )
        return self.trans_penagihan_repository.get_surat_tagihan_cetak(
            id_penagihan=id_penagihan,
            current_user=current_user,
        )

    def get_cetak_laporan_data(
        self,
        tipe: str, 
        is_paid: bool, 
        tglsurat_start: date, 
        tglsurat_end: date, 
        idpenandatangan: int, 
        idwilayah: Optional[int]
    ) -> CetakLaporanBaseResponse:
        if tipe not in ('rekap', 'rincian', 'reward'):
            raise UnprocessableEntityError(
                {"tipe": "tipe harus diantara : rekap / rincian / reward"},
                message="Invalid tipe",
            )

        nama_penandatanganan = None
        nip_penandatanganan = None
        if idpenandatangan:
            pegawai = self.masterpegawai_repository.get_by_id(idpenandatangan)
            if pegawai:
                nama_penandatanganan = pegawai.nama
                nip_penandatanganan = pegawai.nip

        detail_data = None

        if tipe == 'rekap':
            detail_data = self.trans_penagihan_repository.get_laporan_rekap(tglsurat_start, tglsurat_end, idwilayah, is_paid)
            details = []
            total_stpd_penagihan = 0
            total_stpd_terbayar = 0
            total_skp_terbayar_r2 = 0
            total_skp_terbayar_r4 = 0
            total_reward_r2 = 0
            total_reward_r4 = 0
            if detail_data:
                for idx, detail in enumerate(detail_data):
                    detail_res = CetakLaporanRewardDetail(
                        no=idx+1,
                        penagih=detail.penagih,
                        stpd_penagihan=detail.stpd_penagihan if detail.stpd_penagihan else 0,
                        stpd_terbayar=detail.stpd_terbayar if detail.stpd_terbayar else 0,
                        skp_terbayar_r2=detail.skp_terbayar_r2 if detail.skp_terbayar_r2 else 0,
                        skp_terbayar_r4=detail.skp_terbayar_r4 if detail.skp_terbayar_r4 else 0,
                        skp_terbayar_jumlah=(detail.skp_terbayar_r2 or 0) + (detail.skp_terbayar_r4 or 0),
                        reward_r2=detail.reward_r2 if detail.reward_r2 else 0,
                        reward_r4=detail.reward_r4 if detail.reward_r4 else 0,
                        reward_jumlah=(detail.reward_r2 or 0) + (detail.reward_r4 or 0),
                    )
                    details.append(detail_res)
                    total_stpd_penagihan += detail_res.stpd_penagihan
                    total_stpd_terbayar += detail_res.stpd_terbayar
                    total_skp_terbayar_r2 += detail_res.skp_terbayar_r2
                    total_skp_terbayar_r4 += detail_res.skp_terbayar_r4
                    total_reward_r2 += detail_res.reward_r2
                    total_reward_r4 += detail_res.reward_r4
                    
            header = CetakLaporanRewardHeader(
                nama_penandatanganan=nama_penandatanganan,
                nip_penandatanganan=nip_penandatanganan,
                tglsurat_start=tglsurat_start.isoformat(),
                tglsurat_end=tglsurat_end.isoformat(),
                namaupt="",
                header_text="Daftar Rekapitulasi STPD Terbayar" if is_paid else "Daftar Rekapitulasi STPD",
                stpd_penagihan_total=total_stpd_penagihan,
                stpd_terbayar_total=total_stpd_terbayar,
                skp_terbayar_r2_total=total_skp_terbayar_r2,
                skp_terbayar_r4_total=total_skp_terbayar_r4,
                skp_terbayar_jumlah_total=total_skp_terbayar_r2+total_skp_terbayar_r4,
                reward_r2_total=total_reward_r2,
                reward_r4_total=total_reward_r4,
                reward_jumlah_total=total_reward_r4+total_reward_r2,
            )

            return CetakLaporanRekapResponse(
                header=header,
                detail=details
            )
        elif tipe == 'rincian':
            detail_data = self.trans_penagihan_repository.get_laporan_rincian(tglsurat_start, tglsurat_end, idwilayah, is_paid)
            details = []
            total_tagihan_masa = 0
            total_tagihan_jumlah = Decimal("0")
            total_bayar_masa = 0
            total_bayar_jumlah = Decimal("0")
            if detail_data:
                for idx, detail in enumerate(detail_data):
                    detail_res = CetakLaporanRincianDetail(
                        no=idx+1,
                        no_stpd=detail.no_stpd,
                        nopol=detail.nopol,
                        tagihan_tanggal=detail.tagihan_tanggal,
                        tagihan_masa=detail.tagihan_masa,
                        tagihan_jumlah=detail.tagihan_jumlah,
                        bayar_tanggal=detail.bayar_tanggal,
                        bayar_masa=detail.bayar_masa,
                        bayar_jumlah=detail.bayar_jumlah,
                        petugas=detail.petugas,
                    )
                    details.append(detail_res)
                    total_tagihan_masa = len(details)
                    total_tagihan_jumlah += detail_res.tagihan_jumlah
                    total_bayar_masa = sum(1 for item in details if item.bayar_tanggal != date.min)
                    total_bayar_jumlah += detail_res.bayar_jumlah
                    
            header = CetakLaporanRincianHeader(
                nama_penandatangan=nama_penandatanganan,
                nip_penandatanganan=nip_penandatanganan,
                tglsurat_start=tglsurat_start.isoformat(),
                tglsurat_end=tglsurat_end.isoformat(),
                namaupt="",
                header_text="Daftar Rincian STPD Terbayar" if is_paid else "Daftar Rincian STPD",
                tagihan_total_masa=total_tagihan_masa,
                tagihan_total_jumlah=total_tagihan_jumlah,
                bayar_total_masa=total_bayar_masa,
                bayar_total_jumlah=total_bayar_jumlah,
            )

            return CetakLaporanRincianResponse(
                header=header,
                detail=details
            )
        elif tipe == 'reward':
            detail_data = self.trans_penagihan_repository.get_laporan_reward(tglsurat_start, tglsurat_end, idwilayah, is_paid)
            details = []
            total_stpd_penagihan = 0
            total_stpd_terbayar = 0
            total_skp_terbayar_r2 = 0
            total_skp_terbayar_r4 = 0
            total_reward_r2 = 0
            total_reward_r4 = 0
            if detail_data:
                for idx, detail in enumerate(detail_data):
                    detail_res = CetakLaporanRewardDetail(
                        no=idx+1,
                        penagih=detail.penagih,
                        stpd_penagihan=detail.stpd_penagihan if detail.stpd_penagihan else 0,
                        stpd_terbayar=detail.stpd_terbayar if detail.stpd_terbayar else 0,
                        skp_terbayar_r2=detail.skp_terbayar_r2 if detail.skp_terbayar_r2 else 0,
                        skp_terbayar_r4=detail.skp_terbayar_r4 if detail.skp_terbayar_r4 else 0,
                        skp_terbayar_jumlah=detail.skp_terbayar_r2 if detail.skp_terbayar_r2 else 0 + detail.skp_terbayar_r4 if detail.skp_terbayar_r4 else 0,
                        reward_r2=detail.reward_r2 if detail.reward_r2 else 0,
                        reward_r4=detail.reward_r4 if detail.reward_r4 else 0,
                        reward_jumlah=detail.reward_r2 if detail.reward_r2 else 0 + detail.reward_r4 if detail.reward_r4 else 0,
                    )
                    details.append(detail_res)
                    total_stpd_penagihan += detail_res.stpd_penagihan
                    total_stpd_terbayar += detail_res.stpd_terbayar
                    total_skp_terbayar_r2 += detail_res.skp_terbayar_r2
                    total_skp_terbayar_r4 += detail_res.skp_terbayar_r4
                    total_reward_r2 += detail_res.reward_r2
                    total_reward_r4 += detail_res.reward_r4
                    
            header = CetakLaporanRewardHeader(
                nama_penandatanganan=nama_penandatanganan,
                nip_penandatanganan=nip_penandatanganan,
                tglsurat_start=tglsurat_start.isoformat(),
                tglsurat_end=tglsurat_end.isoformat(),
                namaupt="",
                header_text="Daftar Reward Terbayar" if is_paid else "Daftar Pengajuan Reward",
                stpd_penagihan_total=total_stpd_penagihan,
                stpd_terbayar_total=total_stpd_terbayar,
                skp_terbayar_r2_total=total_skp_terbayar_r2,
                skp_terbayar_r4_total=total_skp_terbayar_r4,
                skp_terbayar_jumlah_total=total_skp_terbayar_r2+total_skp_terbayar_r4,
                reward_r2_total=total_reward_r2,
                reward_r4_total=total_reward_r4,
                reward_jumlah_total=total_reward_r4+total_reward_r2,
            )

            return CetakLaporanRewardResponse(
                header=header,
                detail=details
            )

