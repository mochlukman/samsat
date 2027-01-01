from datetime import datetime, date, timedelta
from zoneinfo import ZoneInfo
from decimal import Decimal
import os
from typing import List, Optional

from sqlalchemy import ColumnElement, Date, and_, case, cast, column, extract, func, literal, select, table, update
from sqlalchemy.orm import Session
from sqlalchemy.sql.selectable import ScalarSelect

from app.core.exceptions import DatabaseConflictError
from app.domain.entities.mastertarif import ComponentTariff
from app.domain.repositories.pendataan_repository import PendataanComponentRecord, PendataanRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsGuna,
    JnsJr,
    JnsKendaraan,
    JnsPlat,
    JnsProgresif,
    JnsTarif,
    MasterBbm,
    MasterFlow,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKecamatan,
    MasterKelurahan,
    MasterMerk,
    MasterTarif,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransPendataan,
    TransPendataanDet,
    TransPenetapan,
    TransPengajuan, TransDataKohir, TransStsHistory,
)
from app.infrastructure.orm.models import TransactionControl
from app.schemas.pendataan_schema import (
    CalculateTaxVehicleContextDTO,
    CalculateTaxVehicleDataDTO,
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PendataanNopolSearchDTO,
    RecordStatus,
    PendataanTaxPeriodDTO,
    PaginatedResponse,
)
from app.infrastructure.repositories.assessment_queries import assessment_components, component_wpdata_id
from app.infrastructure.repositories.pendataan_wpdata_queries import lock_pendataan_wpdata
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries

class PendataanRepositoryImpl(PendataanRepository):
    def __init__(self, db: Session):
        self.db = db
        self.tax_tariff_queries = TaxTariffQueries(db)

    def get_pkb_rates(self, jnskendid: Optional[str]) -> dict[int, Decimal]:
        return self.tax_tariff_queries.get_pkb_rates(jnskendid)

    def get_plate_tax_rates(self, kdplat: str) -> JnsPlat:
        return self.tax_tariff_queries.get_plate_tax_rates(kdplat)

    def get_masterflow(self, kdflow: str) -> Optional[MasterFlow]:
        return self.db.query(MasterFlow).filter(MasterFlow.kdflow == kdflow).first()

    def get_swdkllj_tariff(self, wp: MasterWp) -> dict[str, Decimal]:
        return self.tax_tariff_queries.get_swdkllj_tariff(wp)

    def get_pnbp_tariff(self, wp: MasterWp) -> dict[str, Decimal]:
        return self.tax_tariff_queries.get_pnbp_tariff(wp)

    def get_swdkllj_tariff_entries(self, wp: MasterWp) -> dict[str, ComponentTariff]:
        return self.tax_tariff_queries.get_swdkllj_tariff_entries(wp)

    def get_pnbp_tariff_entries(self, wp: MasterWp) -> dict[str, ComponentTariff]:
        return self.tax_tariff_queries.get_pnbp_tariff_entries(wp)

    @staticmethod
    def _user_kabkota_id(current_user: str) -> ScalarSelect[int]:
        return (
            select(MasterUpt.idkabkota)
            .select_from(AppUser)
            .join(MasterUpt, AppUser.idupt == MasterUpt.idupt)
            .where(AppUser.userid == current_user)
            .scalar_subquery()
        )

    def _matches_user_kabkota(self, current_user: str) -> ColumnElement[bool]:
        return MasterKecamatan.idkabkota == self._user_kabkota_id(current_user)

    def get_antrean(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        kecamatan_ids = select(MasterKecamatan.idkecamatan).where(self._matches_user_kabkota(current_user))
        return self._get_submissions(MasterWp.idkecamatan.in_(kecamatan_ids), page, limit)

    def get_pengajuan_pendataan(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        # Pengajuan routes by the registered kecamatan, as does the antrean list.
        return self.get_antrean(current_user, page, limit)

    def _get_submissions(
        self,
        area_filter: ColumnElement[bool],
        page: int,
        limit: int,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        diajukan = func.coalesce(TransPengajuan.notelp, literal("UPTD ") + MasterKabKota.akronim)
        query = (
            self.db.query(
                TransPengajuan.idwp,
                MasterWp.objekbadanno,
                MasterWp.namabadan,
                MasterKabKota.nmkabkota,
                diajukan.label("diajukan"),
            )
            .select_from(TransPengajuan)
            .join(MasterWp, TransPengajuan.idwp == MasterWp.idwp)
            .outerjoin(MasterKabKota, TransPengajuan.idkabkota == MasterKabKota.idkabkota)
            .filter(area_filter)
            .distinct()
        )
        total_count = query.count()
        results = (
            query.order_by(TransPengajuan.idwp.desc(), MasterKabKota.nmkabkota, diajukan)
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )
        return PaginatedResponse(
            total=total_count,
            page=page,
            limit=limit,
            data=[
                PendataanAntreanDTO(
                    idwp=row.idwp,
                    nopol=row.objekbadanno,
                    pemilik=row.namabadan,
                    lokasi_bayar=row.nmkabkota or "-",
                    diajukan=row.diajukan if row.diajukan is not None else "-",
                )
                for row in results
            ],
        )

    def search_by_nopol(
        self, nopol: str, *, current_user: str, luar_wilayah: bool = False
    ) -> Optional[PendataanNopolSearchDTO]:
        obyekbadan = table(
            "vw_obyekbadan",
            column("idwp"),
            column("obn"),
            column("objekbadanid"),
            column("objekbadanno"),
            column("namabadan"),
            column("namajenispendapatan"),
            column("tgldaftar"),
            column("koderek"),
            column("noktp"),
            column("alamatbadan"),
            column("kelurahan"),
            column("kecamatan"),
            column("vw_wilayah"),
            column("idkecamatan"),
            column("insidentil"),
            column("jnskendid"),
            column("idmerk"),
            column("tipe"),
            column("parentid"),
            column("tglhapus"),
            column("idklasifikasi"),
            column("tglstnk"),
            column("sdstnk"),
            column("nobpkb"),
            column("tgldata"),
            column("akhirskp"),
            column("kdplat"),
            schema="public",
        )
        vehicle = obyekbadan.c
        stat = case(
            (vehicle.tglhapus.is_not(None), "Blokir"),
            (func.trim(func.coalesce(vehicle.idklasifikasi, "")) != "", "Mutasi"),
            (vehicle.tglstnk.is_(None) | vehicle.sdstnk.is_(None), "STNK"),
            (func.length(func.trim(func.coalesce(vehicle.nobpkb, ""))) < 7, "BPKB"),
            (vehicle.tgldata.is_(None) | vehicle.akhirskp.is_(None), "Baru"),
            (extract("year", vehicle.akhirskp) < extract("year", vehicle.sdstnk), "Terdata"),
            else_="STNK",
        )
        query = (
            select(
                vehicle.idwp,
                vehicle.obn,
                vehicle.objekbadanid,
                vehicle.objekbadanno.label("nopol"),
                vehicle.namabadan.label("pemilik"),
                vehicle.namajenispendapatan.label("jenis"),
                vehicle.tgldaftar,
                vehicle.koderek,
                vehicle.noktp,
                vehicle.alamatbadan,
                vehicle.kelurahan,
                vehicle.kecamatan,
                func.coalesce(vehicle.vw_wilayah, "").label("wilayah"),
                stat.label("status_label"),
            )
            .select_from(obyekbadan)
            .join(MasterKecamatan, vehicle.idkecamatan == MasterKecamatan.idkecamatan)
            .where(
                vehicle.objekbadanno.ilike(nopol),
                vehicle.insidentil.in_(("0", "N")),
                vehicle.idmerk != 0,
                vehicle.parentid == 1,
            )
            .order_by(vehicle.idwp.desc(), vehicle.objekbadanid.desc())
            .limit(1)
        )
        if luar_wilayah:
            days_since_akhirskp = func.current_date() - cast(vehicle.akhirskp, Date)
            query = query.where(
                MasterKecamatan.idkabkota != self._user_kabkota_id(current_user),
                func.trim(vehicle.jnskendid) != "",
                func.trim(vehicle.tipe) != "",
                stat == "Terdata",
                days_since_akhirskp.between(-60, 365 * 4),
                vehicle.kdplat != "K",
                func.to_char(vehicle.akhirskp, "DD/MM") == func.to_char(vehicle.sdstnk, "DD/MM"),
            )
        else:
            query = query.where(self._matches_user_kabkota(current_user))

        result = self.db.execute(query).mappings().first()
        return PendataanNopolSearchDTO.model_validate(result) if result is not None else None

    def get_kendaraan(self, idwp: int) -> List[PendataanKendaraanDTO]:
        
        query = (
            self.db.query(MasterWp, MasterKabKota, MasterKecamatan, MasterKelurahan, JnsKendaraan)
            .outerjoin(MasterKabKota, MasterWp.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKecamatan, MasterWp.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKelurahan, MasterWp.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .filter(MasterWp.idwp == idwp)
        )
            
        results = query.all()
        today = date.today()
        
        kendaraan_list = []
        for wp, kabkota, kecamatan, kelurahan, jnskendaraan in results:
            # Simple Status Logic Rule 
            is_blokir = bool(wp.stblokir is not None and wp.stblokir == "1")
            
            is_stnk_valid = wp.sdstnk is not None and wp.sdstnk >= today
            
            # Combine the geographical location format "akronim nmkecamatan nmkelurahan"
            wilayah_parts = []
            if kabkota and kabkota.akronim:
                wilayah_parts.append(kabkota.akronim)
            if kecamatan and kecamatan.nmkecamatan:
                wilayah_parts.append(kecamatan.nmkecamatan)
            if kelurahan and kelurahan.nmkelurahan:
                wilayah_parts.append(kelurahan.nmkelurahan)
                
            wilayah_str = " - ".join(wilayah_parts) if wilayah_parts else "-"
            
            status_label = "Terdata"
            status_code = "1"
            if is_blokir:
                status_label = "Blokir"
                status_code = "2"
            elif not is_stnk_valid:
                status_label = "STNK"
                status_code = "3"
            
            kendaraan_list.append(
                PendataanKendaraanDTO(
                    idwp=wp.idwp,
                    nopol=wp.objekbadanno or "-", 
                    pemilik=wp.namabadan or wp.namapemilik or "-",
                    jenis=jnskendaraan.jnskend if jnskendaraan else "-",
                    wilayah=wilayah_str,
                    status_label=status_label,
                    status_code=status_code,
                    is_blokir=is_blokir,
                    is_stnk_valid=is_stnk_valid,
                )
            )
        return kendaraan_list

    def get_history(
        self,
        id_wp: int,
        page: int = 1,
        limit: int = 10,
        sort: str = "uruttgl",
        order: str = "desc",
        *,
        objekbadanid: int | None = None,
    ) -> PaginatedResponse[PendataanHistoryDTO]:
        query = (
            self.db.query(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .filter(MasterWpData.idwp == id_wp)
        )
        if objekbadanid is not None:
            query = query.filter(MasterWpData.idwpdata == objekbadanid)

        sortable_columns = {
            "idpendataan": TransPendataan.idpendataan,
            "spt": TransPendataan.spt,
            "tglpendataan": TransPendataan.tglpendataan,
            "masaawal": TransPendataan.masaawal,
            "masaakhir": TransPendataan.masaakhir,
            "tarifpjk": TransPendataan.tarifpjk,
            "kdflow": TransPendataan.kdflow,
            "status": TransPendataan.status,
            "uruttgl": TransPendataan.uruttgl,
        }
        sort_column = sortable_columns.get((sort or "uruttgl").lower(), TransPendataan.uruttgl)
        order_value = (order or "desc").lower()
        query = query.order_by(sort_column.asc() if order_value == "asc" else sort_column.desc())

        total = query.count()
        results = query.offset((page - 1) * limit).limit(limit).all()
        
        history_list = []
        for row in results:
            status_name = RecordStatus.label(row.status)
                
            history_list.append(
                PendataanHistoryDTO(
                    idpendataan=row.idpendataan,
                    spt=row.spt,
                    idwpdata=row.idwpdata,
                    tglpendataan=row.tglpendataan,
                    masaawal=row.masaawal,
                    masaakhir=row.masaakhir,
                    tarifpjk=row.tarifpjk,
                    kdflow=row.kdflow,
                    status=status_name
                )
            )
        
        return PaginatedResponse(
            total=total,
            page=page,
            limit=limit,
            data=history_list
        )

    def get_calculation_periods(self, objekbadanid: int) -> list[PendataanTaxPeriodDTO]:
        query = (
            select(
                TransPendataan.masaawal.label("awal"),
                TransPendataan.masaakhir.label("akhir"),
                TransPendataan.tarifpjk.label("pajak"),
                TransPendataan.tglpendataan,
                TransPendataan.spt,
                case((TransPenetapan.tglpenetapan.is_(None), "Terdata"), else_="SKP").label("status"),
            )
            .select_from(TransPendataan)
            .outerjoin(
                TransPenetapan,
                and_(
                    TransPenetapan.idwpdata == TransPendataan.idwpdata,
                    TransPenetapan.masaawal == TransPendataan.masaawal,
                    TransPenetapan.masaakhir == TransPendataan.masaakhir,
                    TransPenetapan.uruttgl == TransPendataan.uruttgl,
                ),
            )
            .where(TransPendataan.idwpdata == objekbadanid)
            .order_by(TransPendataan.masaawal.desc().nulls_last())
        )
        return [PendataanTaxPeriodDTO.model_validate(row) for row in self.db.execute(query).mappings()]

    def get_masterwp(self, idwp: int) -> Optional[MasterWp]:
        return self.db.query(MasterWp).filter(MasterWp.idwp == idwp).first()

    def get_mastertarif(self, idmerk: int, namatarif: str, thnbuat: int, jnskendid: str) -> Optional[MasterTarif]:
        return self.tax_tariff_queries.get_vehicle_tariff(idmerk, namatarif, thnbuat, jnskendid)

    def get_nilaijual_by_jnskendid(self, jnskendid: str) -> Optional[Decimal]:
        if not jnskendid:
            return None

        row = (
            self.db.query(MasterTarif.nilaijual)
            .join(JnsTarif, JnsTarif.kdjnstarif == MasterTarif.kdjnstarif)
            .filter(
                JnsTarif.jnskendid == jnskendid,
                MasterTarif.nilaijual.isnot(None),
            )
            .order_by(MasterTarif.idtarif.desc())
            .first()
        )
        return row[0] if row else None

    def get_calculation_vehicle(
        self, idwp: int | None, objekbadanid: int | None
    ) -> tuple[MasterWp, CalculateTaxVehicleContextDTO] | None:
        vehicle_view = table(
            "vw_obyekbadan",
            column("objekbadanid"),
            column("vw_al_usaha"),
            column("kota"),
            column("kelurahan"),
            column("omzetbase"),
            column("omzetid"),
            column("masapendapatan"),
            column("rodakend"),
            schema="public",
        )
        vehicle = vehicle_view.c
        wpdata_id = objekbadanid
        if wpdata_id is None:
            wpdata_id = (
                select(MasterWpData.idwpdata)
                .where(MasterWpData.idwp == MasterWp.idwp)
                .order_by(
                    (MasterWpData.idjnsd == func.coalesce(MasterWp.idjnsd, 1)).desc(),
                    MasterWpData.idwpdata.desc(),
                )
                .limit(1)
                .correlate(MasterWp)
                .scalar_subquery()
            )

        lokasi = (
            select(MasterUpt.idupt)
            .where(MasterUpt.idkabkota == MasterKecamatan.idkabkota)
            .order_by(MasterUpt.idupt)
            .limit(1)
            .correlate(MasterKecamatan)
            .scalar_subquery()
        )
        idjnsd = func.coalesce(MasterWpData.idjnsd, MasterWp.idjnsd)
        query = (
            self.db.query(
                MasterWp,
                MasterWpData.idwpdata,
                idjnsd.label("idjnsd"),
                MasterJnsPendapatan.kdrek,
                MasterJnsPendapatan.nmjnspendapatan,
                MasterMerk.nmmerk,
                MasterBbm.namabbm,
                JnsKendaraan.jnskend,
                JnsGuna.guna,
                vehicle.vw_al_usaha,
                vehicle.kota,
                vehicle.kelurahan,
                vehicle.omzetbase,
                vehicle.omzetid,
                vehicle.masapendapatan,
                case((MasterWpData.idwpdata.is_(None), JnsJr.roda), else_=vehicle.rodakend).label("rodakend"),
                lokasi.label("lokasi"),
            )
            .select_from(MasterWp)
            .outerjoin(MasterWpData, (MasterWpData.idwp == MasterWp.idwp) & (MasterWpData.idwpdata == wpdata_id))
            .outerjoin(vehicle_view, vehicle.objekbadanid == MasterWpData.idwpdata)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(JnsJr, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == idjnsd)
            .outerjoin(MasterMerk, MasterMerk.idmerk == MasterWp.idmerk)
            .outerjoin(MasterBbm, MasterBbm.kodebbm == MasterWp.kodebbm)
            .outerjoin(MasterKecamatan, MasterKecamatan.idkecamatan == MasterWp.idkecamatan)
        )
        if idwp is not None:
            query = query.filter(MasterWp.idwp == idwp)
        if objekbadanid is not None:
            query = query.filter(MasterWpData.idwpdata == objekbadanid)

        row = query.first()
        if row is None:
            return None

        wp = row.MasterWp
        return wp, CalculateTaxVehicleContextDTO(
            idwp=wp.idwp,
            objekbadanid=row.idwpdata,
            nopol=wp.objekbadanno or "-",
            namabadan=wp.namabadan,
            namapemilik=wp.namapemilik,
            alamat=row.vw_al_usaha if row.vw_al_usaha is not None else wp.alamat,
            kota=row.kota,
            kelurahan=row.kelurahan,
            lokasi=row.lokasi,
            idjnsd=row.idjnsd,
            omzetbase=row.omzetbase,
            omzetid=row.omzetid,
            masapendapatan=row.masapendapatan,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            nostnkb=wp.nostnkb,
            tglskp=wp.tglskp,
            awalskp=wp.awalskp,
            akhirskp=wp.akhirskp,
            tglstnk=wp.tglstnk,
            sdstnk=wp.sdstnk,
            lastskp=wp.lastskp,
            kdrek=row.kdrek,
            nmjnspendapatan=row.nmjnspendapatan,
            data_kendaraan=CalculateTaxVehicleDataDTO(
                jnskendid=wp.jnskendid,
                jnskend=row.jnskend,
                cylinder=wp.cylinder,
                bbm=row.namabbm or wp.bbm,
                tahunbuat=wp.tahunbuat,
                warna=wp.warna,
                kendke=wp.kendke,
                guna=row.guna,
                merk=row.nmmerk or wp.merk,
                tipe=wp.tipe,
                idmerk=wp.idmerk,
                kodebbm=wp.kodebbm,
                kdguna=wp.kdguna,
                kdplat=wp.kdplat,
                nopollama=wp.nopollama,
                rodakend=row.rodakend,
            ),
        )

    def get_calculation_progresif(
        self, wp: MasterWp, *, kdrek: str | None, rodakend: int | None
    ) -> Decimal:
        if (
            (wp.kendke or 0) <= 1
            or (kdrek or "")[:8] != "4.1.1.01"
            or wp.insidentil not in ("0", "N")
            or wp.objekbadanno == str(wp.idwp)
            or wp.kdplat != "H"
            or rodakend not in (2, 4)
        ):
            return Decimal("0")

        rate = JnsProgresif.progresifr2 if rodakend == 2 or wp.jnskendid == "A04" else JnsProgresif.progresifr4
        ownership_rate = select(rate).where(JnsProgresif.kdprogresif == wp.kendke).scalar_subquery()
        max_rate = select(func.max(rate)).scalar_subquery()
        result = self.db.scalar(
            select(func.coalesce(ownership_rate, max_rate) * JnsGuna.progresif)
            .where(JnsGuna.kdguna == wp.kdguna)
        )
        return result if result is not None else Decimal("0")

    def get_masterwpdata_with_wp(self, idwp: int) -> tuple[Optional[MasterWpData], Optional[MasterWp]]:
        # Serialize saves for this WP before resolving its object and checking its periods.
        wp = (
            self.db.query(MasterWp)
            .filter(MasterWp.idwp == idwp)
            .with_for_update()
            .first()
        )
        if wp is None:
            return None, None
        wpdata = (
            self.db.query(MasterWpData)
            .filter(MasterWpData.idwp == idwp)
            .order_by(
                (MasterWpData.idjnsd == (wp.idjnsd if wp.idjnsd is not None else 1)).desc(),
                MasterWpData.idwpdata.desc(),
            )
            .first()
        )
        return wpdata, wp

    def _check_eligibility(self, wp: MasterWp, kdflow: str, start: date) -> None:
        if wp.tglhapus or wp.stblokir == "1" or (wp.idklasifikasi or "").strip():
            raise DatabaseConflictError("Kendaraan diblokir atau dalam proses mutasi.")
        if not wp.tglstnk or not wp.sdstnk or wp.sdstnk < wp.tglstnk or len((wp.nobpkb or "").strip()) < 7:
            raise DatabaseConflictError("Data STNK atau BPKB belum lengkap.")
        if start > datetime.now(ZoneInfo("Asia/Jakarta")).date() + timedelta(days=90):
            raise DatabaseConflictError("Masa pajak belum dapat diproses lebih dari 90 hari sebelumnya.")
        if kdflow[:2] in {"11", "22"} and start != wp.tglstnk:
            raise DatabaseConflictError("Awal masa pajak harus sama dengan awal masa berlaku STNK.")
        outstanding = self.db.scalar(
            select(TransDataKohir.idkohir)
            .outerjoin(TransStsHistory, TransStsHistory.idkohir == TransDataKohir.idkohir)
            .where(
                TransDataKohir.idwp == wp.idwp,
                TransDataKohir.ntpd.is_(None),
                TransStsHistory.idkohir.is_(None) | TransStsHistory.keterangan.endswith("00000000"),
            ).limit(1)
        )
        if outstanding is not None:
            raise DatabaseConflictError("Masih ada SKP yang belum dilunasi.")

    def has_saved_tax_period(self, idwpdata: int, awal: date, akhir: date) -> bool:
        period = (
            select(TransPendataan.idpendataan)
            .where(
                TransPendataan.idwpdata == idwpdata,
                TransPendataan.masaawal == awal,
                TransPendataan.masaakhir == akhir,
            )
        )
        return bool(self.db.scalar(select(period.exists())))

    def create_masterwpdata(self, idwp: int, created_by: str) -> MasterWpData:
        now = datetime.now()
        pkb_id = self.db.scalar(select(MasterWp.idjnsd).where(MasterWp.idwp == idwp))
        new_wpdata = MasterWpData(
            idwp=idwp,
            idjnsd=pkb_id if pkb_id is not None else 1,
            tglpendataan=now.date(),
            created_at=now,
            created_by=created_by,
        )
        self.db.add(new_wpdata)
        self.db.flush()
        return new_wpdata

    def get_flow(self) -> List[PendataanFlowDTO]:
        # Filter for relevant transaction types or return all
        results = self.db.query(MasterFlow).all()
        return [
            PendataanFlowDTO(kdflow=row.kdflow, nmflow=row.nmflow)
            for row in results
        ]

    def _allocate_spt_batch(self, today: date, count: int) -> list[str]:
        database_year = os.getenv("PENDATAAN_SPT_DATABASE_YEAR", str(today.year))
        if len(database_year) != 4 or not database_year.isascii() or not database_year.isdecimal():
            raise ValueError("PENDATAAN_SPT_DATABASE_YEAR must be a four-digit year.")
        year_prefix = database_year[-2:]
        last_num = self.db.execute(
            update(TransactionControl)
            .where(TransactionControl.jenispendapatanid == "NOMORSPT")
            .values(
                lastnum=TransactionControl.lastnum + count,
                lastdate=func.clock_timestamp(),
            )
            .returning(TransactionControl.lastnum)
        ).scalar_one_or_none()

        if last_num is None:
            raise ValueError("NOMORSPT is missing from transactioncontrol.")

        if last_num > 999999:
            raise ValueError("The NOMORSPT counter has reached its six-digit limit.")

        return [f"{year_prefix}{number:06d}" for number in range(last_num - count + 1, last_num + 1)]

    def save_pendataan(
        self,
        idwpdata: int,
        kdflow: str,
        masa_pajak_details: list,
        component_records: list[PendataanComponentRecord],
        status: str,
        created_by: str,
    ) -> list[tuple[int, str]]:
        
        if not masa_pajak_details:
            raise ValueError("No tax details provided to save.")
            
        now = datetime.now()
        tglpendataan = now.date()

        # Get idupt from current_user
        user = self.db.query(AppUser).filter(AppUser.userid == created_by).first()
        if not user or not user.idupt:
            raise DatabaseConflictError("Pengguna belum memiliki UPT.")
        idupt = user.idupt

        saved_headers = []
        try:
            wp = self.db.scalar(
                select(MasterWp)
                .join(MasterWpData, MasterWpData.idwp == MasterWp.idwp)
                .where(MasterWpData.idwpdata == idwpdata)
                .with_for_update(of=MasterWp)
            )
            flow = self.db.get(MasterFlow, kdflow)
            if wp is None or flow is None:
                raise DatabaseConflictError("Objek pajak atau alur pendataan tidak ditemukan.")
            self._check_eligibility(wp, kdflow, masa_pajak_details[0].awal)
            account_ids = []
            for component_group in component_records:
                transids = {detail["transid"] for detail in component_group["components"]}
                components = assessment_components(flow, None, transids)
                if len(components) != 1:
                    raise DatabaseConflictError("Setiap SPT harus menggunakan satu jenis rekening pendapatan.")
                account_ids.append(component_wpdata_id(self.db, wp, next(iter(components))))

            duplicate_period = select(TransPendataan.idpendataan).where(
                TransPendataan.idwpdata.in_(account_ids),
                TransPendataan.masaawal == masa_pajak_details[0].awal,
                TransPendataan.masaakhir == masa_pajak_details[-1].akhir,
            ).exists()
            if self.db.scalar(select(duplicate_period)):
                raise DatabaseConflictError("Masa Pajak sudah terdata")

            spt_list = self._allocate_spt_batch(tglpendataan, len(component_records))
            for component_group, account_id, spt in zip(component_records, account_ids, spt_list, strict=True):
                header = TransPendataan(
                    spt=spt,
                    idwpdata=account_id,
                    tglpendataan=tglpendataan,
                    masaawal=masa_pajak_details[0].awal,
                    masaakhir=masa_pajak_details[-1].akhir,
                    uruttgl=1,
                    tarifpjk=component_group["tarifpjk"],
                    idupt=idupt,
                    kdflow=kdflow,
                    status=status,
                    created_at=now,
                    created_by=created_by,
                    jmlomzetawal=component_group["jmlomzetawal"],
                )
                self.db.add(header)
                self.db.flush()
                saved_headers.append((header.idpendataan, spt))
                for component in component_group["components"]:
                    self.db.add(
                        TransPendataanDet(
                            idpendataan=header.idpendataan,
                            idpenetapan=None,
                            nourut=component["nourut"],
                            nokohir=None,
                            lokasi=None,
                            transid=component["transid"],
                            ket1="",
                            usahaid=component["usahaid"],
                            tarifpajak=component["detail_amount"],
                            status="1",
                            created_at=now,
                            created_by=created_by,
                            updated_at=now,
                            updated_by=created_by,
                        )
                    )
                self.db.flush()
            wpdata_ids = lock_pendataan_wpdata(self.db, [record_id for record_id, _ in saved_headers])
            self.db.execute(
                update(MasterWpData)
                .where(MasterWpData.idwpdata.in_(wpdata_ids), MasterWpData.tglpendataan.is_(None))
                .values(
                    tglpendataan=tglpendataan,
                    updated_by=created_by,
                    updated_at=func.now(),
                )
            )
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return saved_headers
