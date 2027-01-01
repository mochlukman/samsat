from datetime import date, datetime, time, timedelta
from decimal import Decimal
from types import SimpleNamespace

from sqlalchemy import String, and_, case, cast, func
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session, aliased

from app.core.exceptions import (
    AccessDeniedError,
    DatabaseConflictError,
    NotFoundError,
    UnprocessableEntityError,
)

from app.domain.entities.transpenagihan import TransPenagihan
from app.domain.repositories.transpenagihan_repository import (
    TransPenagihanRepository,
)
from app.infrastructure.orm.models import (
    AppUser,
    JnsJr,
    JnsKendaraan,
    JnsModel,
    JnsGuna,
    JnsStatPenagihan,
    MasterKabKota,
    MasterKecamatan,
    MasterKelurahan,
    MasterKtp,
    MasterHistory as MasterHistoryModel,
    MasterJnsPendapatan,
    MasterMerk,
    MasterPegawai,
    MasterReward,
    MasterRt,
    MasterRw,
    MasterTarif,
    MasterUpt,
    MasterWp as MasterWpModel,
    TransDataKohir as TransDataKohirModel,
    TransPenagihan as TransPenagihanModel,
)
from app.schemas.surat_tagihan_schema import (
    EligibleTaxpayersDTO,
    PaginatedResponse,
    SuratTagihanDetailResponse,
    SuratTagihanHeaderDTO,
    SuratTagihanCreateRequest,
    SuratTagihanCreateResponse,
    SuratTagihanDTO,
    SuratTagihanListItemDTO,
    SuratTagihanUpdateRequest,
    TaxPayerDetailDTO,
    TaxPayerVehicleDetailDTO,
    VehicleDetailDTO,
)
from app.services.masa_pajak import build_masa_pajak


class TransPenagihanRepositoryImpl(TransPenagihanRepository):

    def __init__(self, db: Session):
        self.db = db

    def _get_user_kabkota(self, current_user: str) -> int:
        idkabkota = (
            self.db.query(MasterUpt.idkabkota)
            .join(AppUser, AppUser.idupt == MasterUpt.idupt)
            .filter(AppUser.userid == current_user)
            .scalar()
        )
        if idkabkota is None:
            raise AccessDeniedError(
                "Current user is not assigned to a UPT with a kabkota"
            )
        return idkabkota

    @staticmethod
    def _format_taxpayer_address(
        kdrw: str | None,
        kdrt: str | None,
        nmkelurahan: str | None,
        akronim: str | None,
    ) -> str:
        address_parts = []
        if kdrw:
            address_parts.append(f"RW.{kdrw}")
        if kdrt:
            address_parts.append(f"RT.{kdrt}")
        locality = ", ".join(part for part in (nmkelurahan, akronim) if part)
        if locality:
            address_parts.append(locality)
        return " ".join(address_parts)

    @staticmethod
    def _format_surat_tagihan_address(
        kdrt: str | None,
        kdrw: str | None,
        nmkelurahan: str | None,
        nmkecamatan: str | None,
        nmkabkota: str | None,
        kodepos: str | None,
    ) -> str:
        address_parts = []
        if kdrt or kdrw:
            address_parts.append(f"RT/RW {kdrt or '-'}/{kdrw or '-'}")
        address_parts.extend(
            part for part in (nmkelurahan, nmkecamatan) if part
        )
        kabkota = " ".join(part for part in (nmkabkota, kodepos) if part)
        if kabkota:
            address_parts.append(kabkota)
        return ", ".join(address_parts)

    @staticmethod
    def _format_surat_tagihan_merktype(
        jnskend: str | None,
        nmmerk: str | None,
        namatarif: str | None,
    ) -> str:
        vehicle_type = " - ".join(part for part in (jnskend, nmmerk) if part)
        return " ".join(part for part in (vehicle_type, namatarif) if part)

    def _get_status_bayar(
        self,
        idwp: int,
        penagihan_masaakhir: date | datetime | None,
    ) -> str:
        if penagihan_masaakhir is None:
            return "Tunggakan"

        kohir = (
            self.db.query(TransDataKohirModel)
            .filter(TransDataKohirModel.idwp == idwp)
            .order_by(
                TransDataKohirModel.masaakhir.desc().nullslast(),
                TransDataKohirModel.idkohir.desc(),
            )
            .first()
        )
        if kohir is None or kohir.masaakhir is None:
            return "Tunggakan"

        penagihan_date = (
            penagihan_masaakhir.date()
            if isinstance(penagihan_masaakhir, datetime)
            else penagihan_masaakhir
        )
        if penagihan_date >= kohir.masaakhir and kohir.ntpd is not None:
            ntpd_date = kohir.tglntpd.strftime("%d/%m/%Y") if kohir.tglntpd else ""
            return f"NTPD - {kohir.ntpd} - {ntpd_date}"
        return "Tunggakan"

    def get_eligible_taxpayers(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        roda: str | None = None,
        page: int = 1,
        limit: int = 10,
        current_user: str = "sysadmin",
    ) -> PaginatedResponse[EligibleTaxpayersDTO]:
        user_kabkota = self._get_user_kabkota(current_user)
        today = date.today()
        try:
            cutoff = today.replace(year=today.year - 1)
        except ValueError:
            cutoff = today.replace(year=today.year - 1, day=28)

        detail_counts = (
            self.db.query(
                TransPenagihanModel.idwp.label("idwp"),
                func.count(TransPenagihanModel.idpenagihan).label("detail_count"),
            )
            .group_by(TransPenagihanModel.idwp)
            .subquery()
        )
        query = (
            self.db.query(
                MasterWpModel,
                JnsKendaraan.jnskend,
                MasterKelurahan.nmkelurahan,
                MasterKecamatan.nmkecamatan,
                detail_counts.c.detail_count,
            )
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(detail_counts, detail_counts.c.idwp == MasterWpModel.idwp)
            .filter(
                MasterWpModel.akhirskp < cutoff,
                MasterWpModel.idkabkokta == user_kabkota,
                func.coalesce(detail_counts.c.detail_count, 0) == 0,
            )
        )
        if roda is not None:
            roda_lookup = (
                self.db.query(JnsJr.roda)
                .select_from(JnsKendaraan)
                .join(JnsJr, JnsKendaraan.jnsjrid == JnsJr.jnsjrid)
                .join(JnsModel, JnsModel.katid == JnsKendaraan.katid)
                .filter(JnsModel.modelid == MasterWpModel.modelid)
                .limit(1)
                .scalar_subquery()
            )
            query = query.filter(cast(roda_lookup, String) == roda)

        search_fields = {
            "objekbadanno": MasterWpModel.objekbadanno,
            "nopollama": MasterWpModel.nopollama,
            "namapemilik": MasterWpModel.namabadan,
            "nik": MasterKtp.nik,
            "alamat": MasterWpModel.alamat,
            "kelurahan": MasterKelurahan.nmkelurahan,
            "kecamatan": MasterKecamatan.nmkecamatan,
            "akhirskp": MasterWpModel.akhirskp,
        }
        if search_value and search_key:
            field = search_fields.get(search_key.lower())
            if field is None:
                raise UnprocessableEntityError(
                    {"search_key": "Invalid search_key"},
                    message="Invalid search parameters",
                )
            if field is MasterKtp.nik:
                query = query.outerjoin(MasterKtp, MasterWpModel.idktp == MasterKtp.idktp)
            query = query.filter(cast(field, String).ilike(f"%{search_value}%"))

        total = query.count()
        rows = (
            query.order_by(MasterWpModel.idwp.asc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )
        items = [
            EligibleTaxpayersDTO(
                nopol=wp.objekbadanno,
                pemilik=wp.namabadan,
                jenis=jenis or "-",
                wilayah=" - ".join(part for part in (kecamatan, kelurahan) if part) or "-",
                masaakhir=wp.akhirskp,
                idwp=wp.idwp,
                count=detail_count or 0,
            )
            for wp, jenis, kelurahan, kecamatan, detail_count in rows
        ]
        return PaginatedResponse(total=total, page=page, limit=limit, data=items)

    def get_taxpayer_detail(
        self,
        idwp: int,
        current_user: str = "sysadmin",
    ) -> TaxPayerVehicleDetailDTO | None:
        user_kabkota = self._get_user_kabkota(current_user)
        row = (
            self.db.query(
                MasterWpModel,
                JnsKendaraan.jnskend,
                JnsGuna.guna,
                MasterTarif.namatarif,
                MasterJnsPendapatan.kdrek,
                MasterJnsPendapatan.nmjnspendapatan,
                MasterRw.kdrw,
                MasterRt.kdrt,
                MasterKelurahan.nmkelurahan,
                MasterKabKota.akronim,
            )
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(JnsGuna, MasterWpModel.kdguna == JnsGuna.kdguna)
            .outerjoin(
                MasterTarif,
                and_(
                    MasterWpModel.idmerk == MasterTarif.idmerk,
                    MasterWpModel.tipe == MasterTarif.tipe,
                    MasterWpModel.tahunbuat == MasterTarif.thnbuat,
                ),
            )
            .outerjoin(
                MasterJnsPendapatan,
                MasterWpModel.idjnsd == MasterJnsPendapatan.idjnsd,
            )
            .outerjoin(MasterRw, MasterWpModel.idrw == MasterRw.idrw)
            .outerjoin(MasterRt, MasterWpModel.idrt == MasterRt.idrt)
            .outerjoin(
                MasterKelurahan,
                MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan,
            )
            .outerjoin(
                MasterKabKota,
                MasterWpModel.idkabkokta == MasterKabKota.idkabkota,
            )
            .filter(
                MasterWpModel.idwp == idwp,
                MasterWpModel.idkabkokta == user_kabkota,
            )
            .first()
        )
        if row is None:
            return None

        latest_penagihan_masaakhir = (
            self.db.query(TransPenagihanModel.masaakhir)
            .filter(TransPenagihanModel.idwp == idwp)
            .order_by(
                TransPenagihanModel.masaakhir.desc(),
                TransPenagihanModel.idpenagihan.desc(),
            )
            .limit(1)
            .scalar()
        )
        status_bayar = self._get_status_bayar(idwp, latest_penagihan_masaakhir)

        (
            wp,
            jenis,
            nama_guna,
            namatarif,
            kdrek,
            nmjnspendapatan,
            kdrw,
            kdrt,
            nmkelurahan,
            akronim,
        ) = row
        koderekening = (
            f"{kdrek} - {nmjnspendapatan}"
            if kdrek and nmjnspendapatan
            else None
        )
        return TaxPayerVehicleDetailDTO(
            nopol=wp.objekbadanno,
            nopollama=wp.nopollama,
            masa_pajak=build_masa_pajak(wp),
            vehicle_detail=VehicleDetailDTO(
                jnskendid=wp.jnskendid or "",
                jnskend=jenis or "",
                cylinder=str(wp.cylinder or ""),
                thnbuat=str(wp.tahunbuat or ""),
                warna=wp.warna or "",
                bbm=wp.bbm or "",
                kendke=wp.kendke or 0,
                jnsguna=nama_guna or "",
                merk=wp.merk or "",
                namatarif=namatarif or "",
            ),
            masaakhir=wp.akhirskp.isoformat() if wp.akhirskp else "",
            pemilik=wp.namabadan,
            alamat=self._format_taxpayer_address(
                kdrw,
                kdrt,
                nmkelurahan,
                akronim,
            ),
            koderekening=koderekening,
            statusbayar=status_bayar,
        )

    def get_surat_tagihan_list(
        self,
        search_key: str | None = None,
        search_value: str | None = None,
        start_date: date | None = None,
        end_date: date | None = None,
        roda: str | None = None,
        page: int = 1,
        limit: int = 10,
        current_user: str = "sysadmin",
        status_filter: str | None = None,
    ) -> PaginatedResponse[SuratTagihanListItemDTO]:
        user_kabkota = self._get_user_kabkota(current_user)
        query = (
            self.db.query(MasterWpModel.idwp)
            .join(TransPenagihanModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .outerjoin(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .filter(MasterWpModel.idkabkokta == user_kabkota)
        )
        if roda is not None:
            roda_lookup = (
                self.db.query(JnsJr.roda)
                .select_from(JnsKendaraan)
                .join(JnsJr, JnsKendaraan.jnsjrid == JnsJr.jnsjrid)
                .join(JnsModel, JnsModel.katid == JnsKendaraan.katid)
                .filter(JnsModel.modelid == MasterWpModel.modelid)
                .limit(1)
                .scalar_subquery()
            )
            query = query.filter(cast(roda_lookup, String) == roda)
        if status_filter is not None:
            status_code = (
                self.db.query(JnsStatPenagihan.kdststagih)
                .filter(JnsStatPenagihan.statustagih == status_filter)
                .order_by(JnsStatPenagihan.kdststagih.asc())
                .limit(1)
                .scalar()
            )
            if status_code is None or status_filter == "00":
                query = query.filter(TransPenagihanModel.status.is_(None))
            else:
                query = query.filter(TransPenagihanModel.status == status_code)

        search_fields = {
            "objekbadanno": MasterWpModel.objekbadanno,
            "nopollama": MasterWpModel.nopollama,
            "nomorsurat": TransPenagihanModel.nourut,
            "namapetugas": MasterPegawai.nama,
            "tanggalsurat": TransPenagihanModel.tglteguran,
            "tglteguran": TransPenagihanModel.tglteguran,
            "tglreward": TransPenagihanModel.tglreward,
            "tgltreward": TransPenagihanModel.tglreward,
            "namapemilik": MasterWpModel.namabadan,
            "nik": MasterKtp.nik,
            "alamat": MasterWpModel.alamat,
            "kelurahan": MasterKelurahan.nmkelurahan,
            "kecamatan": MasterKecamatan.nmkecamatan,
            "akhirskp": MasterWpModel.akhirskp,
        }
        date_search_fields = {
            "tanggalsurat": TransPenagihanModel.tglteguran,
            "tglteguran": TransPenagihanModel.tglteguran,
            "tglreward": TransPenagihanModel.tglreward,
            "tgltreward": TransPenagihanModel.tglreward,
            "akhirskp": MasterWpModel.akhirskp,
        }
        normalized_search_key = search_key.lower() if search_key else None
        if start_date and end_date and start_date > end_date:
            raise UnprocessableEntityError(
                {"end_date": "start_date must be on or before end_date"},
                message="Invalid date range",
            )
        if start_date or end_date:
            if normalized_search_key not in date_search_fields:
                raise UnprocessableEntityError(
                    {"search_key": "Date ranges are only supported for date search keys"},
                    message="Invalid date range search",
                )
        if normalized_search_key:
            field = search_fields.get(normalized_search_key)
            if field is None:
                raise UnprocessableEntityError(
                    {"search_key": "Invalid search_key"},
                    message="Invalid search parameters",
                )
            if normalized_search_key in date_search_fields:
                if search_value is not None:
                    raise UnprocessableEntityError(
                        {"search_value": "Use start_date and/or end_date for date searches"},
                        message="Invalid date search",
                    )
                if not start_date and not end_date:
                    raise UnprocessableEntityError(
                        {"start_date": "Provide start_date and/or end_date for date searches"},
                        message="Invalid date search",
                    )
                date_field = date_search_fields[normalized_search_key]
                is_date_column = normalized_search_key == "akhirskp"
                if start_date:
                    lower_bound = (
                        start_date
                        if is_date_column
                        else datetime.combine(start_date, time.min)
                    )
                    query = query.filter(date_field >= lower_bound)
                if end_date:
                    upper_bound = (
                        end_date
                        if is_date_column
                        else datetime.combine(end_date, time.max)
                    )
                    query = query.filter(date_field <= upper_bound)
            elif search_value:
                if field is MasterKtp.nik:
                    query = query.outerjoin(MasterKtp, MasterWpModel.idktp == MasterKtp.idktp)
                elif field is MasterKelurahan.nmkelurahan:
                    query = query.outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
                elif field is MasterKecamatan.nmkecamatan:
                    query = query.outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
                query = query.filter(cast(field, String).ilike(f"%{search_value}%"))

        taxpayer_ids_query = query.with_entities(MasterWpModel.idwp).distinct()
        total = self.db.query(func.count()).select_from(taxpayer_ids_query.subquery()).scalar() or 0
        taxpayer_ids = [
            row.idwp
            for row in taxpayer_ids_query.order_by(MasterWpModel.idwp.asc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        ]
        if not taxpayer_ids:
            return PaginatedResponse(total=total, page=page, limit=limit, data=[])

        detail_counts = (
            self.db.query(
                TransPenagihanModel.idwp.label("idwp"),
                func.count(TransPenagihanModel.idpenagihan).label("detail_count"),
            )
            .group_by(TransPenagihanModel.idwp)
            .subquery()
        )
        latest_tagihan = (
            self.db.query(
                TransPenagihanModel.idwp.label("idwp"),
                TransPenagihanModel.status.label("status"),
                TransPenagihanModel.idpenagihan.label("idpenagihan"),
                func.row_number()
                .over(
                    partition_by=TransPenagihanModel.idwp,
                    order_by=(
                        TransPenagihanModel.tglteguran.desc(),
                        TransPenagihanModel.idpenagihan.desc(),
                    ),
                )
                .label("row_number"),
            )
            .subquery()
        )
        rows = (
            self.db.query(
                MasterWpModel,
                JnsKendaraan.jnskend,
                MasterKabKota.nmkabkota,
                MasterKecamatan.nmkecamatan,
                MasterKelurahan.nmkelurahan,
                JnsStatPenagihan.statustagih,
                detail_counts.c.detail_count,
                latest_tagihan.c.idpenagihan,
            )
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(MasterKabKota, MasterWpModel.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(
                latest_tagihan,
                (latest_tagihan.c.idwp == MasterWpModel.idwp)
                & (latest_tagihan.c.row_number == 1),
            )
            .outerjoin(JnsStatPenagihan, latest_tagihan.c.status == JnsStatPenagihan.kdststagih)
            .outerjoin(detail_counts, detail_counts.c.idwp == MasterWpModel.idwp)
            .filter(MasterWpModel.idwp.in_(taxpayer_ids))
            .order_by(MasterWpModel.idwp.asc())
            .all()
        )
        items = [
            SuratTagihanListItemDTO(
                nopol=wp.objekbadanno,
                pemilik=wp.namabadan,
                jenis=jenis or "-",
                wilayah=" - ".join(
                    part for part in (kabkota, kecamatan, kelurahan) if part
                ) or "-",
                status=statustagih or "",
                akhirskp=wp.akhirskp,
                count=detail_count or 0,
                idpenagihan=idpenagihan,
            )
            for wp, jenis, kabkota, kecamatan, kelurahan, statustagih, detail_count, idpenagihan in rows
        ]
        return PaginatedResponse(total=total, page=page, limit=limit, data=items)

    def get_surat_tagihan_detail(
        self,
        id_penagihan: int,
        current_user: str = "sysadmin",
    ) -> SuratTagihanDetailResponse | None:
        user_kabkota = self._get_user_kabkota(current_user)
        penandatangan_pegawai = aliased(MasterPegawai)
        row = (
            self.db.query(
                TransPenagihanModel,
                MasterWpModel,
                JnsKendaraan.jnskend,
                JnsGuna.guna,
                MasterTarif.namatarif,
                MasterJnsPendapatan.kdrek,
                MasterJnsPendapatan.nmjnspendapatan,
                MasterRw.kdrw,
                MasterRt.kdrt,
                MasterKelurahan.nmkelurahan,
                MasterKabKota.akronim,
                penandatangan_pegawai.nama,
                MasterPegawai.nama,
            )
            .join(MasterWpModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(JnsGuna, MasterWpModel.kdguna == JnsGuna.kdguna)
            .outerjoin(
                MasterTarif,
                and_(
                    MasterWpModel.idmerk == MasterTarif.idmerk,
                    MasterWpModel.tipe == MasterTarif.tipe,
                    MasterWpModel.tahunbuat == MasterTarif.thnbuat,
                ),
            )
            .outerjoin(
                MasterJnsPendapatan,
                MasterWpModel.idjnsd == MasterJnsPendapatan.idjnsd,
            )
            .outerjoin(MasterRw, MasterWpModel.idrw == MasterRw.idrw)
            .outerjoin(MasterRt, MasterWpModel.idrt == MasterRt.idrt)
            .outerjoin(
                MasterKelurahan,
                MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan,
            )
            .outerjoin(
                MasterKabKota,
                MasterWpModel.idkabkokta == MasterKabKota.idkabkota,
            )
            .outerjoin(
                penandatangan_pegawai,
                cast(penandatangan_pegawai.idpegawai, String)
                == TransPenagihanModel.penandatangan,
            )
            .outerjoin(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .filter(
                TransPenagihanModel.idpenagihan == id_penagihan,
                MasterWpModel.idkabkokta == user_kabkota,
            )
            .first()
        )
        if row is None:
            return None

        (
            tagihan,
            wp,
            jenis,
            nama_guna,
            namatarif,
            kdrek,
            nmjnspendapatan,
            kdrw,
            kdrt,
            nmkelurahan,
            akronim,
            nama_penandatanganan,
            nama_petugas,
        ) = row
        koderekening = (
            f"{kdrek} - {nmjnspendapatan}"
            if kdrek and nmjnspendapatan
            else None
        )
        total_tagihan = sum(
            (value or Decimal("0"))
            for value in (
                tagihan.pokokpkb,
                tagihan.pokokbbn,
                tagihan.pokokswd,
                tagihan.dendapkb,
                tagihan.dendabbn,
                tagihan.dendaswd,
            )
        )
        header = SuratTagihanHeaderDTO(
            idpenagihan=tagihan.idpenagihan,
            nopol=wp.objekbadanno,
            vehicle_detail=VehicleDetailDTO(
                jnskendid=wp.jnskendid or "",
                jnskend=jenis or "",
                cylinder=str(wp.cylinder or ""),
                thnbuat=str(wp.tahunbuat or ""),
                warna=wp.warna or "",
                bbm=wp.bbm or "",
                kendke=wp.kendke or 0,
                jnsguna=nama_guna or "",
                merk=wp.merk or "",
                namatarif=namatarif or "",
            ),
            masaakhir=wp.akhirskp.isoformat() if wp.akhirskp else "",
            pemilik=wp.namabadan,
            alamat=self._format_taxpayer_address(
                kdrw,
                kdrt,
                nmkelurahan,
                akronim,
            ),
            koderekening=koderekening,
            statusbayar=self._get_status_bayar(wp.idwp, tagihan.masaakhir),
        )
        detail = SuratTagihanDTO(
            no=tagihan.nourut,
            masaawal=tagihan.masaawal,
            masaakhir=tagihan.masaakhir,
            tglteguran=tagihan.tglteguran,
            tglreward=tagihan.tglreward,
            penandatanganan=nama_penandatanganan or "",
            petugas=nama_petugas or "",
            tagihan=total_tagihan,
            tglbuat=tagihan.created_at,
            status=tagihan.status or "",
        )
        return SuratTagihanDetailResponse(
            surat_tagihan_header=header,
            surat_tagihan_details=[detail],
        )

    def get_surat_tagihan_statuses(self) -> list[dict[str, str | None]]:
        rows = (
            self.db.query(
                JnsStatPenagihan.kdststagih,
                JnsStatPenagihan.statustagih,
            )
            .order_by(JnsStatPenagihan.kdststagih.asc())
            .all()
        )
        statuses = [{"kdststagih": "00", "statustagih": "Dibuat"}]
        db_statuses = [
            {"kdststagih": row[0], "statustagih": row[1]}
            for row in rows
        ]

        return statuses + db_statuses

    def _build_surat_tagihan_create_response(
        self,
        tagihan: TransPenagihanModel,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        user_kabkota = self._get_user_kabkota(current_user)
        penandatangan_pegawai = aliased(MasterPegawai)
        petugas_pegawai = aliased(MasterPegawai)
        response_row = (
            self.db.query(
                MasterWpModel.objekbadanno,
                MasterWpModel.namabadan,
                MasterWpModel.telepon,
                MasterRt.kdrt,
                MasterRw.kdrw,
                MasterKelurahan.nmkelurahan,
                MasterKelurahan.kodepos,
                MasterKecamatan.nmkecamatan,
                MasterKabKota.nmkabkota,
                JnsKendaraan.jnskend,
                MasterMerk.nmmerk,
                MasterTarif.namatarif,
                penandatangan_pegawai.nama,
                penandatangan_pegawai.nip,
                petugas_pegawai.nama,
                MasterUpt.nmupt,
            )
            .select_from(MasterWpModel)
            .outerjoin(MasterRt, MasterWpModel.idrt == MasterRt.idrt)
            .outerjoin(MasterRw, MasterWpModel.idrw == MasterRw.idrw)
            .outerjoin(
                MasterKelurahan,
                MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan,
            )
            .outerjoin(
                MasterKecamatan,
                MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan,
            )
            .outerjoin(
                MasterKabKota,
                MasterWpModel.idkabkokta == MasterKabKota.idkabkota,
            )
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(MasterMerk, MasterWpModel.idmerk == MasterMerk.idmerk)
            .outerjoin(
                MasterTarif,
                and_(
                    MasterWpModel.idmerk == MasterTarif.idmerk,
                    MasterWpModel.tipe == MasterTarif.tipe,
                    MasterWpModel.tahunbuat == MasterTarif.thnbuat,
                ),
            )
            .outerjoin(
                penandatangan_pegawai,
                cast(penandatangan_pegawai.idpegawai, String)
                == tagihan.penandatangan,
            )
            .outerjoin(
                petugas_pegawai,
                cast(petugas_pegawai.idpegawai, String) == tagihan.petugas,
            )
            .join(AppUser, AppUser.userid == current_user)
            .join(MasterUpt, MasterUpt.idupt == AppUser.idupt)
            .filter(
                MasterWpModel.idwp == tagihan.idwp,
                MasterWpModel.idkabkokta == user_kabkota,
            )
            .first()
        )
        if response_row is None:
            raise NotFoundError("Surat tagihan", tagihan.idpenagihan)

        (
            objekbadanno,
            namabadan,
            telepon,
            kdrt,
            kdrw,
            nmkelurahan,
            kodepos,
            nmkecamatan,
            nmkabkota,
            jnskend,
            nmmerk,
            namatarif,
            nama_penandatanganan,
            nip_penandatangan,
            nama_petugas,
            namaupt,
        ) = response_row
        total = sum(
            (
                tagihan.pokokpkb or Decimal("0"),
                tagihan.dendapkb or Decimal("0"),
                tagihan.pokokswd or Decimal("0"),
                tagihan.dendaswd or Decimal("0"),
            ),
            Decimal("0"),
        )
        return SuratTagihanCreateResponse(
            objekbadanno=objekbadanno,
            namabadan=namabadan,
            alamat=self._format_surat_tagihan_address(
                kdrt,
                kdrw,
                nmkelurahan,
                nmkecamatan,
                nmkabkota,
                kodepos,
            ),
            telepon=telepon or "-",
            merktype=self._format_surat_tagihan_merktype(
                jnskend,
                nmmerk,
                namatarif,
            ),
            masapajak=(
                f"{tagihan.masaawal:%d %b %Y} s.d. "
                f"{tagihan.masaakhir:%d %b %Y}"
            ),
            pokokpkb=tagihan.pokokpkb or Decimal("0"),
            dendapkb=tagihan.dendapkb or Decimal("0"),
            pokokswd=tagihan.pokokswd or Decimal("0"),
            dendaswd=tagihan.dendaswd or Decimal("0"),
            total=total,
            tglteguran=tagihan.tglteguran.strftime("%d %b %Y"),
            nama_penandatanganan=nama_penandatanganan or "",
            nip_penandatangan=nip_penandatangan or "",
            nama_petugas=nama_petugas or "",
            namaupt=namaupt,
        )

    def get_surat_tagihan_cetak(
        self,
        id_penagihan: int,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        tagihan = self.get_by_id(id_penagihan)
        if tagihan is None:
            raise NotFoundError("Surat tagihan", id_penagihan)
        result = self._build_surat_tagihan_create_response(tagihan, current_user)
        if tagihan.status == "06" or tagihan.tglpaid is not None:
            raise DatabaseConflictError("Surat tagihan nonaktif atau lunas tidak dapat dicetak.")
        return result

    def create_surat_tagihan(
        self,
        request: SuratTagihanCreateRequest,
        current_user: str,
    ) -> SuratTagihanCreateResponse:
        user_kabkota = self._get_user_kabkota(current_user)
        wp = (
            self.db.query(MasterWpModel)
            .filter(
                MasterWpModel.idwp == request.idwp,
                MasterWpModel.idkabkokta == user_kabkota,
            )
            .with_for_update()
            .first()
        )
        if wp is None:
            raise NotFoundError("Taxpayer", request.idwp)

        if self.has_surat_tagihan(request.idwp):
            raise DatabaseConflictError("Surat tagihan sudah terdaftar.")
        now = datetime.now()
        wp_columns = set(MasterWpModel.__table__.columns.keys())
        history_values = {
            column.name: getattr(wp, column.name)
            for column in MasterHistoryModel.__table__.columns
            if column.name in wp_columns
            and column.name
            not in {"created_at", "created_by", "updated_at", "updated_by"}
        }
        history_values.update(
            kdhist="tgh",
            userupdhist=current_user,
            dateupdhist=now,
            created_at=now,
            created_by=current_user,
        )

        try:
            history = MasterHistoryModel(**history_values)
            self.db.add(history)
            self.db.flush()

            tagihan = TransPenagihanModel(
                idhistory=history.idhistory,
                idwp=request.idwp,
                nourut=1,
                masaawal=datetime.combine(request.masawal, time.min),
                masaakhir=datetime.combine(request.masaakhir, time.min),
                tglteguran=datetime.combine(request.tglhitung, time.min),
                pokokpkb=request.pokokpkb,
                pokokbbn=request.pokokbbn,
                pokokswd=request.pokokswd,
                dendapkb=request.dendapkb,
                dendabbn=request.dendabbn,
                dendaswd=request.dendaswd,
                penandatangan=str(request.idpenandatanganan),
                petugas=str(request.idpetugas),
                userupd=current_user,
                dateupd=now,
                status=None,
                created_at=now,
                created_by=current_user,
            )
            self.db.add(tagihan)
            self.db.flush()
            response = self._build_surat_tagihan_create_response(
                tagihan,
                current_user,
            )
            self.db.commit()
            self.db.refresh(tagihan)
        except IntegrityError as exc:
            self.db.rollback()
            raise DatabaseConflictError(
                "Surat tagihan conflicts with existing data"
            ) from exc
        except DataError as exc:
            self.db.rollback()
            raise UnprocessableEntityError(
                {"request": "One or more values are outside the allowed database range"},
                message="Invalid surat tagihan data",
            ) from exc
        except Exception:
            self.db.rollback()
            raise

        return response

    def update_surat_tagihan(
        self,
        id_penagihan: int,
        request: SuratTagihanUpdateRequest,
        current_user: str,
    ) -> None:
        tagihan = self.get_by_id(id_penagihan)
        if tagihan is None:
            raise NotFoundError("Surat tagihan", id_penagihan)
        if tagihan.tglreward is not None and tagihan.tglpaid is not None:
            raise UnprocessableEntityError(
                {"tglreward": "Reward sudah dibayarkan"},
                message="Reward sudah dibayarkan",
            )
        if tagihan.tglreward is not None:
            raise UnprocessableEntityError(
                {"tglreward": "Data sudah divalidasi memperoleh reward"},
                message="Data sudah divalidasi memperoleh reward",
            )

        effective_tglsurat = request.tglsurat or tagihan.dateupdsurat
        effective_tglstatus = request.tglstatus or tagihan.tglstatus
        if (
            effective_tglsurat is not None
            and effective_tglstatus is not None
            and effective_tglstatus.date() < effective_tglsurat.date()
        ):
            raise UnprocessableEntityError(
                {"tglstatus": "tglstatus must be on or after tglsurat"},
                message="Invalid surat date order",
            )

        updates = {
            "status": request.status if request.status != "00" else None,
            "dateupdsurat": request.tglsurat,
            "tglstatus": request.tglstatus,
            "penandatangan": request.penandatanganan,
            "petugas": request.petugas,
            "dokumen": request.dokumen,
            "ekstensi": request.ekstensi,
            "tglreward": request.tglreward,
            "tglpaid": request.tglpaid,
        }
        now = datetime.now()
        try:
            for field, value in updates.items():
                if value is not None:
                    setattr(tagihan, field, value)
            tagihan.updated_by = current_user
            tagihan.updated_at = now
            self.db.commit()
        except IntegrityError as exc:
            self.db.rollback()
            raise DatabaseConflictError(
                "Surat tagihan conflicts with existing data"
            ) from exc
        except DataError as exc:
            self.db.rollback()
            raise UnprocessableEntityError(
                {"request": "One or more values are outside the allowed database range"},
                message="Invalid surat tagihan data",
            ) from exc
        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        return (
            self.db.query(TransPenagihanModel)
            .order_by(TransPenagihanModel.idpenagihan.asc())
            .all()
        )

    def get_by_id(self, idpenagihan: int):
        return (
            self.db.query(TransPenagihanModel)
            .filter(TransPenagihanModel.idpenagihan == idpenagihan)
            .first()
        )

    def has_surat_tagihan(self, idwp: int) -> bool:
        return (
            self.db.query(TransPenagihanModel.idpenagihan)
            .filter(TransPenagihanModel.idwp == idwp)
            .first()
            is not None
        )

    def create(self, trans_penagihan: TransPenagihan):
        db_trans_penagihan = TransPenagihanModel(**trans_penagihan.__dict__)
        self.db.add(db_trans_penagihan)
        self.db.commit()
        self.db.refresh(db_trans_penagihan)
        return db_trans_penagihan

    def update(self, idpenagihan: int, trans_penagihan: TransPenagihan):
        db_trans_penagihan = self.get_by_id(idpenagihan)
        if not db_trans_penagihan:
            return None

        for key, value in trans_penagihan.__dict__.items():
            if key == "idpenagihan":
                continue
            if value is not None:
                setattr(db_trans_penagihan, key, value)

        self.db.commit()
        self.db.refresh(db_trans_penagihan)
        return db_trans_penagihan

    def delete(self, idpenagihan: int):
        db_trans_penagihan = self.get_by_id(idpenagihan)
        if not db_trans_penagihan:
            return False
        self.db.delete(db_trans_penagihan)
        self.db.commit()
        return True

    def get_laporan_rekap_legacy(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int,
        is_paid: bool,
    ):
        """Unused backup of the original Rekap implementation."""
        query = (
            self.db.query(
                MasterPegawai.idpegawai.label("pegawai_id"),
                MasterPegawai.nama.label("penagih"),
                func.count(TransPenagihanModel.idpenagihan).label("stpd_penagihan"),
                func.count(
                    case((TransPenagihanModel.tglpaid.is_not(None), 1))
                ).label("stpd_terbayar"),
                func.count(
                    case((and_(TransPenagihanModel.tglpaid.is_not(None), JnsJr.roda == 2), 1))
                ).label("skp_terbayar_r2"),
                func.count(
                    case((and_(TransPenagihanModel.tglpaid.is_not(None), JnsJr.roda == 4), 1))
                ).label("skp_terbayar_r4"),
                func.count(
                    case((and_(TransPenagihanModel.tglreward.is_not(None), JnsJr.roda == 2), 1))
                ).label("reward_r2"),
                func.count(
                    case((and_(TransPenagihanModel.tglreward.is_not(None), JnsJr.roda == 4), 1))
                ).label("reward_r4"),
            )
            .select_from(TransPenagihanModel)
            .join(MasterWpModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .join(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == MasterWpModel.jnskendid)
            .outerjoin(JnsJr, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .filter(
                TransPenagihanModel.tglteguran >= datetime.combine(tglsurat_start, time.min),
                TransPenagihanModel.tglteguran < datetime.combine(tglsurat_end, time.min),
                MasterPegawai.idupt == idwilayah,
            )
            .group_by(MasterPegawai.idpegawai, MasterPegawai.nama)
            .order_by(MasterPegawai.nama.asc())
        )
        return query.all()

    def _get_latest_kohir_subquery(self):
        return (
            self.db.query(
                TransDataKohirModel.idwp.label("idwp"),
                TransDataKohirModel.idkohir.label("idkohir"),
                TransDataKohirModel.ntpd.label("ntpd"),
                TransDataKohirModel.tglntpd.label("tglntpd"),
                TransDataKohirModel.masaawal.label("masaawal"),
                TransDataKohirModel.masaakhir.label("masaakhir"),
                func.row_number()
                .over(
                    partition_by=TransDataKohirModel.idwp,
                    order_by=(
                        TransDataKohirModel.masaakhir.desc().nullslast(),
                        TransDataKohirModel.idkohir.desc(),
                    ),
                )
                .label("row_number"),
            )
            .subquery()
        )

    def _get_report_kabkota(self, idwilayah: int | None) -> int | None:
        if idwilayah is None:
            return None
        return (
            self.db.query(MasterUpt.idkabkota)
            .filter(MasterUpt.idupt == idwilayah)
            .scalar()
        )

    def get_laporan_rekap(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int | None,
        is_paid: bool,
    ):
        latest_kohir = self._get_latest_kohir_subquery()
        report_kabkota = self._get_report_kabkota(idwilayah)

        query = (
            self.db.query(
                MasterPegawai.idpegawai.label("pegawai_id"),
                MasterPegawai.nama.label("penagih"),
                func.count(TransPenagihanModel.idpenagihan).label("stpd_penagihan"),
                func.count(
                    case((latest_kohir.c.ntpd.is_not(None), 1))
                ).label("stpd_terbayar"),
                func.sum(
                    case(
                        (
                            and_(
                                latest_kohir.c.ntpd.is_not(None),
                                JnsJr.roda == 2,
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ).label("skp_terbayar_r2"),
                func.sum(
                    case(
                        (
                            and_(
                                latest_kohir.c.ntpd.is_not(None),
                                JnsJr.roda == 4,
                            ),
                            1,
                        ),
                        else_=0,
                    )
                ).label("skp_terbayar_r4"),
                func.sum(
                    case(
                        (
                            and_(
                                TransPenagihanModel.tglreward.is_not(None),
                                JnsJr.roda == 2,
                            ),
                            func.coalesce(MasterReward.reward, 0)
                            * func.coalesce(JnsStatPenagihan.reward, 0),
                        ),
                        else_=0,
                    )
                ).label("reward_r2"),
                func.sum(
                    case(
                        (
                            and_(
                                TransPenagihanModel.tglreward.is_not(None),
                                JnsJr.roda == 4,
                            ),
                            func.coalesce(MasterReward.reward, 0)
                            * func.coalesce(JnsStatPenagihan.reward, 0),
                        ),
                        else_=0,
                    )
                ).label("reward_r4"),
            )
            .select_from(TransPenagihanModel)
            .join(MasterWpModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .join(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == MasterWpModel.jnskendid)
            .outerjoin(JnsJr, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .outerjoin(
                JnsStatPenagihan,
                JnsStatPenagihan.kdststagih == TransPenagihanModel.status,
            )
            .outerjoin(MasterReward, MasterReward.idreward == JnsJr.roda)
            .outerjoin(
                latest_kohir,
                and_(
                    latest_kohir.c.idwp == TransPenagihanModel.idwp,
                    latest_kohir.c.row_number == 1,
                ),
            )
            .filter(
                TransPenagihanModel.tglteguran >= datetime.combine(tglsurat_start, time.min),
                TransPenagihanModel.tglteguran
                < datetime.combine(tglsurat_end + timedelta(days=1), time.min),
            )
            .group_by(MasterPegawai.idpegawai, MasterPegawai.nama)
            .order_by(MasterPegawai.nama.asc())
        )

        if idwilayah is not None:
            query = query.filter(
                MasterPegawai.idupt == idwilayah,
                MasterWpModel.idkabkokta == report_kabkota,
            )

        if is_paid:
            query = query.filter(latest_kohir.c.ntpd.is_not(None))

        return query.all()

    def get_laporan_rincian_legacy(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int,
        is_paid: bool,
    ):
        """Unused backup of the original Rincian implementation."""
        return

    def get_laporan_rincian(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int | None,
        is_paid: bool,
    ):
        latest_kohir = self._get_latest_kohir_subquery()
        report_kabkota = self._get_report_kabkota(idwilayah)

        query = (
            self.db.query(
                TransPenagihanModel,
                MasterWpModel.objekbadanno.label("nopol"),
                MasterPegawai.nama.label("petugas"),
                latest_kohir.c.ntpd.label("ntpd"),
                latest_kohir.c.tglntpd.label("bayar_tanggal"),
                latest_kohir.c.masaawal.label("bayar_masa_awal"),
                latest_kohir.c.masaakhir.label("bayar_masa_akhir"),
            )
            .join(MasterWpModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .outerjoin(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .outerjoin(
                latest_kohir,
                and_(
                    latest_kohir.c.idwp == TransPenagihanModel.idwp,
                    latest_kohir.c.row_number == 1,
                ),
            )
            .filter(
                TransPenagihanModel.tglteguran >= datetime.combine(tglsurat_start, time.min),
                TransPenagihanModel.tglteguran
                < datetime.combine(tglsurat_end + timedelta(days=1), time.min),
            )
            .order_by(TransPenagihanModel.tglteguran.asc(), TransPenagihanModel.idpenagihan.asc())
        )

        if idwilayah is not None:
            query = query.filter(
                MasterPegawai.idupt == idwilayah,
                MasterWpModel.idkabkokta == report_kabkota,
            )

        if is_paid:
            query = query.filter(latest_kohir.c.ntpd.is_not(None))

        result = []
        for index, row in enumerate(query.all(), start=1):
            tagihan = row[0]
            tagihan_jumlah = sum(
                (
                    tagihan.pokokpkb or Decimal("0"),
                    tagihan.pokokbbn or Decimal("0"),
                    tagihan.dendapkb or Decimal("0"),
                    tagihan.dendabbn or Decimal("0"),
                ),
                Decimal("0"),
            )
            tagihan_tanggal = (
                tagihan.tglteguran.date()
                if isinstance(tagihan.tglteguran, datetime)
                else tagihan.tglteguran
            )
            bayar_tanggal = row.bayar_tanggal
            if isinstance(bayar_tanggal, datetime):
                bayar_tanggal = bayar_tanggal.date()
            if bayar_tanggal is None:
                bayar_tanggal = date.min

            result.append(
                SimpleNamespace(
                    no=index,
                    no_stpd=str(tagihan.nourut or tagihan.idpenagihan),
                    nopol=row.nopol,
                    tagihan_tanggal=tagihan_tanggal,
                    tagihan_masa=self._format_masa_pajak(tagihan.masaawal, tagihan.masaakhir),
                    tagihan_jumlah=tagihan_jumlah,
                    bayar_tanggal=bayar_tanggal,
                    bayar_masa=self._format_masa_pajak(row.bayar_masa_awal, row.bayar_masa_akhir),
                    bayar_jumlah=tagihan_jumlah,
                    petugas=row.petugas or "",
                )
            )
        return result

    @staticmethod
    def _format_masa_pajak(masa_awal: date | datetime | None, masa_akhir: date | datetime | None) -> str:
        if masa_awal is None or masa_akhir is None:
            return ""
        awal = masa_awal.strftime("%d/%m/%Y")
        akhir = masa_akhir.strftime("%d/%m/%Y")
        return f"{awal} - {akhir}"

    def get_laporan_reward_legacy(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int,
        is_paid: bool,
    ):
        """Unused backup of the original Reward implementation."""
        return

    def get_laporan_reward(
        self,
        tglsurat_start: date,
        tglsurat_end: date,
        idwilayah: int | None,
        is_paid: bool,
    ):
        latest_kohir = self._get_latest_kohir_subquery()
        report_kabkota = self._get_report_kabkota(idwilayah)

        query = (
            self.db.query(
                MasterPegawai.idpegawai.label("pegawai_id"),
                MasterPegawai.nama.label("penagih"),
                func.count(TransPenagihanModel.idpenagihan).label("stpd_penagihan"),
                func.count(
                    case((latest_kohir.c.ntpd.is_not(None), 1))
                ).label("stpd_terbayar"),
                func.sum(
                    case(
                        (
                            and_(latest_kohir.c.ntpd.is_not(None), JnsJr.roda == 2),
                            1,
                        ),
                        else_=0,
                    )
                ).label("skp_terbayar_r2"),
                func.sum(
                    case(
                        (
                            and_(latest_kohir.c.ntpd.is_not(None), JnsJr.roda == 4),
                            1,
                        ),
                        else_=0,
                    )
                ).label("skp_terbayar_r4"),
                func.sum(
                    case(
                        (
                            and_(TransPenagihanModel.tglreward.is_not(None), JnsJr.roda == 2),
                            func.coalesce(MasterReward.reward, 0)
                            * func.coalesce(JnsStatPenagihan.reward, 0),
                        ),
                        else_=0,
                    )
                ).label("reward_r2"),
                func.sum(
                    case(
                        (
                            and_(TransPenagihanModel.tglreward.is_not(None), JnsJr.roda == 4),
                            func.coalesce(MasterReward.reward, 0)
                            * func.coalesce(JnsStatPenagihan.reward, 0),
                        ),
                        else_=0,
                    )
                ).label("reward_r4"),
            )
            .select_from(TransPenagihanModel)
            .join(MasterWpModel, MasterWpModel.idwp == TransPenagihanModel.idwp)
            .join(
                MasterPegawai,
                cast(MasterPegawai.idpegawai, String) == TransPenagihanModel.petugas,
            )
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == MasterWpModel.jnskendid)
            .outerjoin(JnsJr, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .outerjoin(
                JnsStatPenagihan,
                JnsStatPenagihan.kdststagih == TransPenagihanModel.status,
            )
            .outerjoin(MasterReward, MasterReward.idreward == JnsJr.roda)
            .outerjoin(
                latest_kohir,
                and_(
                    latest_kohir.c.idwp == TransPenagihanModel.idwp,
                    latest_kohir.c.row_number == 1,
                ),
            )
            .filter(
                TransPenagihanModel.tglteguran >= datetime.combine(tglsurat_start, time.min),
                TransPenagihanModel.tglteguran
                < datetime.combine(tglsurat_end + timedelta(days=1), time.min),
                TransPenagihanModel.tglreward.is_not(None),
            )
            .group_by(MasterPegawai.idpegawai, MasterPegawai.nama)
            .order_by(MasterPegawai.nama.asc())
        )

        if idwilayah is not None:
            query = query.filter(
                MasterPegawai.idupt == idwilayah,
                MasterWpModel.idkabkokta == report_kabkota,
            )

        if is_paid:
            query = query.filter(latest_kohir.c.ntpd.is_not(None))

        return query.all()
