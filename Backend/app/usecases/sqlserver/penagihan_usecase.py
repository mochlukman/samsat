from typing import List
from app.domain.entities.sqlserver.penagihan import PenagihanEnhanced
from app.domain.repositories.sqlserver.penagihan_repository import PenagihanRepository
from app.schemas.sqlserver.penagihan_schema import PenagihanDetailResponse, DataWP, DataTunggakan
from datetime import datetime
import base64

class PenagihanUseCase:
    def __init__(self, repository: PenagihanRepository):
        """
        Initializes the use case with the repository.
        """
        self.repository = repository

    def _format_date_id(self, dt: datetime | None) -> str:
        if not dt:
            return ""
        bulan_indo = {
            1: "Januari", 2: "Februari", 3: "Maret",
            4: "April", 5: "Mei", 6: "Juni",
            7: "Juli", 8: "Agustus", 9: "September",
            10: "Oktober", 11: "November", 12: "Desember"
        }
        tanggal = dt.strftime("%d")
        bulan = bulan_indo[dt.month]
        tahun = dt.year
        return f"{tanggal} {bulan} {tahun}"

    def _map_entity_to_response(self, e: PenagihanEnhanced) -> PenagihanDetailResponse:
        # Safely handle null dates using Indonesian formatting
        tgl_stnk_str = self._format_date_id(e.tgl_stnk)
        sd_stnk_str = self._format_date_id(e.sd_stnk)
        masa_pajak_str = f"{tgl_stnk_str} - {sd_stnk_str}" if tgl_stnk_str or sd_stnk_str else ""
        alamat_lengkap = f"{e.kelurahan}, {e.kecamatan}, {e.kota}".strip(", ") if e.kelurahan or e.kecamatan or e.kota else ""
        
        # Map DataWP
        data_wp = DataWP(
            nomor_stpd="",
            nomor_polisi=e.nomor_polisi or "",
            pemilik=e.pemilik or "",
            alamat=alamat_lengkap,
            telepon=e.telepon or "",
            jenis=e.jenis or "",
            merk=e.merk or "",
            model=e.model or "",
            masa_pajak=masa_pajak_str
        )

        # Map DataTunggakan handling nulls
        pkb = e.pokok_pkb or 0
        denda_pkb = e.denda_pkb or 0
        bbn = e.pokok_bbn or 0
        denda_bbn = e.denda_bbn or 0
        swd = e.pokok_swd or 0
        denda_swd = e.denda_swd or 0
        total = pkb + denda_pkb + bbn + denda_bbn + swd + denda_swd

        data_tunggakan = DataTunggakan(
            pkb=pkb,
            denda_pkb=denda_pkb,
            bbn=bbn,
            denda_bbn=denda_bbn,
            swd=swd,
            denda_swd=denda_swd,
            total=total
        )

        # Base64 encode document if exists to avoid serialization issues
        dokumen_b64 = None
        if e.dokumen:
            dokumen_b64 = base64.b64encode(e.dokumen).decode('utf-8')

        return PenagihanDetailResponse(
            id=e.penagihan_id or 0,
            data_wp=data_wp, 
            data_tunggakan=data_tunggakan,
            status_id=e.status_id,
            status_name=e.status_name,
            dokumen=dokumen_b64,
            ekstensi=e.ekstensi,
            updated_at=e.date_upd,
            tgl_reward=e.tgl_reward,
            tgl_paid=e.tgl_paid,
            reward_point=e.reward_point,
            tgl_stpd=e.tgl_stpd,
            tgl_status=e.date_upd_surat,
            koordinat=e.koordinat
        )

    def get_by_petugas(self, petugas: str, is_not_processed: bool = False, start_date: datetime | None = None, end_date: datetime | None = None) -> List[PenagihanDetailResponse]:
        """
        Retrieves penagihan data filtered by the given 'petugas' via repository and maps it to specific objects.
        """
        entities = self.repository.get_by_petugas(petugas, is_not_processed, start_date, end_date)
        return [self._map_entity_to_response(e) for e in entities]

    def get_by_id(self, penagihan_id: int) -> PenagihanDetailResponse | None:
        """
        Retrieves a single penagihan record by its ID.
        """
        entity = self.repository.get_by_id(penagihan_id)
        if not entity:
            return None
        return self._map_entity_to_response(entity)

    def check_is_locked(self, penagihan_id: int) -> dict:
        """
        Returns whether a penagihan record is locked for updates.
        Locked conditions: Status == '06' OR TglReward is not null.
        """
        return self.repository.check_is_locked(penagihan_id)

    def update_penagihan(
        self, 
        penagihan_id: int, 
        user_upd: str | None, 
        date_upd: datetime, 
        dokumen: bytes | None, 
        ekstensi: str | None,
        status_id: str | None = None,
        tgl_status: datetime | None = None,
        koordinat: str | None = None,
    ) -> bool:
        """
        Updates specific penagihan fields via form data safely and structurally.
        If user_upd is null or empty, the update is skipped.
        """
        if status_id is not None:
            if not self.repository.check_status_penagihan_exists(status_id):
                raise ValueError(f"Status '{status_id}' not registered in MsStatPenagihan.")
                
        return self.repository.update(penagihan_id, user_upd, date_upd, dokumen, ekstensi, status_id, tgl_status, koordinat)

    def get_reward_summary(self, petugas: str, start_date: datetime | None = None, end_date: datetime | None = None) -> dict:
        """
        Calculates the total reward points for a specific 'petugas'.
        Rewards are categorized into 'paid_reward' and 'unpaid_reward' 
        based on whether 'TglPaid' is filled or not in the Penagihan table.
        Also returns a list of data ordered by date asc.
        """
        return self.repository.get_reward_summary(petugas, start_date, end_date)

    def get_all_ids_by_petugas(self, petugas: str) -> List[int]:
        """
        Retrieves all PenagihanIDs for a specific petugas.
        """
        return self.repository.get_all_ids_by_petugas(petugas)

