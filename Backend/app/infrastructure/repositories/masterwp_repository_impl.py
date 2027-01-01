from datetime import date

from sqlalchemy import column, func, or_, select, table
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from app.domain.entities.masterwp import MasterWp
from app.domain.repositories.masterwp_repository import MasterWpRepository
from app.infrastructure.orm.models import (
    JnsJr,
    JnsKendaraan,
    JnsPlat,
    MappingRekd,
    MasterHistory,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKabKotaAll,
    MasterProvinsi,
    MasterKecamatan,
    MasterKelurahan,
    MasterKtp,
    MasterRekd,
    MasterWp as MasterWpModel,
    MasterWpData,
    TransPembayaran,
    TransPendataan,
    TransPenetapan,
)
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries

from app.core.exceptions import DatabaseConflictError, NotFoundError

class MasterWpRepositoryImpl(MasterWpRepository):

    def __init__(self, db: Session):
        self.db = db
        self._model_fields = set(MasterWpModel.__table__.columns.keys())

    def _to_model_kwargs(self, master_wp: MasterWp) -> dict:
        return {
            key: value
            for key, value in master_wp.__dict__.items()
            if key in self._model_fields
        }

    def count_total(self, idprovinsi: int | None = None) -> int:
        query = self.db.query(func.count(MasterWpModel.idwp)).filter(
            MasterWpModel.idkabkokta.isnot(None)
        )
        if idprovinsi is not None:
            query = query.join(
                MasterKabKota,
                MasterWpModel.idkabkokta == MasterKabKota.idkabkota,
            ).filter(MasterKabKota.idprovinsi == idprovinsi)
        return int(query.scalar() or 0)

    def count_by_kabkota(self, idprovinsi: int | None = None) -> list[tuple[int, int]]:
        query = (
            self.db.query(
                MasterWpModel.idkabkokta.label("idkabkota"),
                func.count(MasterWpModel.idwp).label("objek_pajak"),
            )
            .filter(MasterWpModel.idkabkokta.isnot(None))
            .group_by(MasterWpModel.idkabkokta)
        )
        if idprovinsi is not None:
            query = query.join(
                MasterKabKota,
                MasterWpModel.idkabkokta == MasterKabKota.idkabkota,
            ).filter(MasterKabKota.idprovinsi == idprovinsi)

        rows = query.all()
        return [(int(row.idkabkota), int(row.objek_pajak)) for row in rows]

    def _base_query_with_names(self):
        return (
            self.db.query(
                MasterWpModel,
                MasterKelurahan.nmkelurahan.label("nmkelurahan"),
                MasterKecamatan.nmkecamatan.label("nmkecamatan"),
                MasterKabKota.nmkabkota.label("nmkabkota"),
                MasterWpModel.idjnsd.label("idjnsd"),
            )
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
        )

    def _attach_location_names(self, rows):
        results = []
        for row in rows:
            master_wp, nmkelurahan, nmkecamatan, nmkabkota, idjnsd = row[:5]
            setattr(master_wp, "nmkelurahan", nmkelurahan)
            setattr(master_wp, "nmkecamatan", nmkecamatan)
            setattr(master_wp, "nmkabkota", nmkabkota)
            setattr(master_wp, "idjnsd", idjnsd)
            if hasattr(row, "jnskend"):
                master_wp.jnskend = row.jnskend
                master_wp.plat = row.plat
            if hasattr(row, "idwpdata"):
                idwpdata, idjnsd, parentid, koderekening = row[5:9]
                setattr(master_wp, "idwpdata", idwpdata)
                setattr(master_wp, "idjnsd", idjnsd)
                setattr(master_wp, "parentid", parentid)
                setattr(master_wp, "koderekening", koderekening)
            results.append(master_wp)
        return results

    def _apply_filters(self, query, filters: dict | None = None):
        if filters:
            for field in ("kodepolisi", "kodelokasi"):
                if filters.get(field):
                    query = query.filter(getattr(MasterWpModel, field) == filters[field])
            if filters.get("tglhapus") == "null":
                query = query.filter(MasterWpModel.tglhapus.is_(None))
            elif filters.get("tglhapus") is not None:
                query = query.filter(MasterWpModel.tglhapus == filters["tglhapus"])
            nopollama = filters.get("nopollama")
            namabadan = filters.get("namabadan")
            nikpemilik = filters.get("nikpemilik")
            alamat = filters.get("alamat")
            kelurahan = filters.get("kelurahan")
            kecamatan = filters.get("kecamatan")
            nmkabkota = filters.get("nmkabkota")
            objekbadanno = filters.get("objekbadanno")
            nostnkb = filters.get("nostnkb")
            nobpkb = filters.get("nobpkb")
            tgljualbeli = filters.get("tgljualbeli")
            tgldaftar = filters.get("tgldaftar")
            norangka = filters.get("norangka")
            nomesin = filters.get("nomesin")
            warna = filters.get("warna")
            stblokir = filters.get("stblokir")
            groupblokir = filters.get("groupblokir")
            status = filters.get("status")
            idkabkokta = filters.get("idkabkokta")
            is_match = bool(filters.get("is_match"))
            tglvalidpolout_not_null = filters.get("tglvalidpolout_not_null")
            tglvaliduptout_not_null = filters.get("tglvaliduptout_not_null")
            tglvalidpolin_not_null = filters.get("tglvalidpolin_not_null")
            tglvalidpolin_is_null = filters.get("tglvalidpolin_is_null")
            is_mutasi_keluar = filters.get("is_mutasi_keluar")
            is_mutasi_masuk = filters.get("is_mutasi_masuk")
            is_not_blokir = filters.get("is_not_blokir")

            if nopollama:
                if is_match:
                    query = query.filter(MasterWpModel.nopollama == nopollama)
                else:
                    query = query.filter(MasterWpModel.nopollama.ilike(f"%{nopollama}%"))
            if namabadan:
                if is_match:
                    query = query.filter(MasterWpModel.namabadan == namabadan)
                else:
                    query = query.filter(MasterWpModel.namabadan.ilike(f"%{namabadan}%"))
            if nikpemilik:
                query = query.outerjoin(MasterKtp, MasterWpModel.idktp == MasterKtp.idktp)
                idktp_value = None
                try:
                    idktp_value = int(nikpemilik)
                except ValueError:
                    idktp_value = None
                if is_match:
                    conditions = [MasterKtp.nik == nikpemilik]
                else:
                    conditions = [MasterKtp.nik.ilike(f"%{nikpemilik}%")]
                if idktp_value is not None:
                    conditions.append(MasterWpModel.idktp == idktp_value)
                query = query.filter(or_(*conditions))
            if alamat:
                if is_match:
                    query = query.filter(MasterWpModel.alamat == alamat)
                else:
                    query = query.filter(MasterWpModel.alamat.ilike(f"%{alamat}%"))
            if kelurahan:
                if is_match:
                    query = query.filter(MasterKelurahan.nmkelurahan == kelurahan)
                else:
                    query = query.filter(MasterKelurahan.nmkelurahan.ilike(f"%{kelurahan}%"))
            if kecamatan:
                if is_match:
                    query = query.filter(MasterKecamatan.nmkecamatan == kecamatan)
                else:
                    query = query.filter(MasterKecamatan.nmkecamatan.ilike(f"%{kecamatan}%"))
            if nmkabkota:
                if is_match:
                    query = query.filter(MasterKabKota.nmkabkota == nmkabkota)
                else:
                    query = query.filter(MasterKabKota.nmkabkota.ilike(f"%{nmkabkota}%"))
            if objekbadanno and not is_mutasi_masuk:
                if is_match:
                    query = query.filter(MasterWpModel.objekbadanno == objekbadanno)
                else:
                    query = query.filter(MasterWpModel.objekbadanno.ilike(f"%{objekbadanno}%"))
            if nostnkb:
                if is_match:
                    query = query.filter(MasterWpModel.nostnkb == nostnkb)
                else:
                    query = query.filter(MasterWpModel.nostnkb.ilike(f"%{nostnkb}%"))
            if nobpkb:
                if is_match:
                    query = query.filter(MasterWpModel.nobpkb == nobpkb)
                else:
                    query = query.filter(MasterWpModel.nobpkb.ilike(f"%{nobpkb}%"))
            if tgljualbeli:
                query = query.filter(MasterWpModel.tgljualbeli == tgljualbeli)
            if tgldaftar:
                query = query.filter(MasterWpModel.tgldaftar == tgldaftar)
            if norangka:
                if is_match:
                    query = query.filter(MasterWpModel.norangka == norangka)
                else:
                    query = query.filter(MasterWpModel.norangka.ilike(f"%{norangka}%"))
            if nomesin:
                if is_match:
                    query = query.filter(MasterWpModel.nomesin == nomesin)
                else:
                    query = query.filter(MasterWpModel.nomesin.ilike(f"%{nomesin}%"))
            if warna:
                if is_match:
                    query = query.filter(MasterWpModel.warna == warna)
                else:
                    query = query.filter(MasterWpModel.warna.ilike(f"%{warna}%"))
            if stblokir is not None:
                if stblokir == "0":
                    query = query.filter(
                        or_(
                            MasterWpModel.stblokir == "0",
                            MasterWpModel.stblokir.is_(None),
                        )
                    )
                else:
                    query = query.filter(MasterWpModel.stblokir == stblokir)
            if groupblokir:
                if is_match:
                    query = query.filter(MasterWpModel.groupblokir == groupblokir)
                else:
                    query = query.filter(MasterWpModel.groupblokir.ilike(f"%{groupblokir}%"))
            if filters.get("is_master_kendaraan"):
                query = query.filter(MasterWpModel.insidentil.in_(("N", "0")))
            if status is not None:
                query = query.filter(MasterWpModel.status == status)
            if idkabkokta is not None:
                query = query.filter(MasterWpModel.idkabkokta == idkabkokta)
            if tglvalidpolin_not_null:
                query = query.filter(MasterWpModel.tglvalidpolin.isnot(None))
            if tglvalidpolin_is_null:
                query = query.filter(MasterWpModel.tglvalidpolin.is_(None))
            if tglvalidpolout_not_null and tglvaliduptout_not_null:
                query = query.filter(
                    or_(
                        MasterWpModel.tglvalidpolout.isnot(None),
                        MasterWpModel.tglvaliduptout.isnot(None),
                    )
                )
            if is_mutasi_keluar:
                query = query.filter(
                    or_(
                        MasterWpModel.idklasifikasi == "00",
                        MasterWpModel.tglvalidpolout.isnot(None),
                        MasterWpModel.tglvaliduptout.isnot(None),
                    )
                )
            if is_mutasi_masuk:
                query = (
                    query.join(MasterWpData, MasterWpData.idwp == MasterWpModel.idwp)
                    .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
                    .filter(
                        MasterWpModel.insidentil == "N",
                    )
                )
                query = self._incoming_query(query, objekbadanno)
            if is_not_blokir:
                query = query.filter(
                    or_(
                        MasterWpModel.stblokir == None,
                        MasterWpModel.stblokir == "0",
                    )
                )
            else:
                if tglvalidpolout_not_null:
                    query = query.filter(MasterWpModel.tglvalidpolout.isnot(None))
                if tglvaliduptout_not_null:
                    query = query.filter(MasterWpModel.tglvaliduptout.isnot(None))

        return query

    def count_with_filters(self, filters: dict | None = None) -> int:
        query = self.db.query(MasterWpModel)
        # Join reference tables only when a filter actually refers to their names.
        if filters and filters.get("kelurahan"):
            query = query.outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
        if filters and filters.get("kecamatan"):
            query = query.outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
        if filters and filters.get("nmkabkota"):
            query = query.outerjoin(MasterKabKota, MasterWpModel.idkabkokta == MasterKabKota.idkabkota)
        query = self._apply_filters(query, filters=filters)
        total = query.order_by(None).with_entities(func.count(MasterWpModel.idwp)).scalar()
        return int(total or 0)

    @staticmethod
    def normalized_plate():
        plate = func.upper(MasterWpModel.objekbadanno)
        for separator in " .,-/":
            plate = func.replace(plate, separator, "")
        return plate

    def _incoming_query(self, query, nopol):
        wp = MasterWpModel
        destination = select(MasterKecamatan.idkecamatan).where(
            MasterKecamatan.idkecamatan == wp.idkecamatan,
            MasterKecamatan.idkabkota == wp.idkabkokta,
            func.substr(MasterKecamatan.kdkecamatan, 1, 2) == wp.idklasifikasi,
        ).correlate(wp).exists()
        if nopol:
            query = query.filter(self.normalized_plate().contains(nopol, autoescape=True))
        return query.filter(
            wp.idklasifikasi.notin_(("", "00")), destination,
            MasterJnsPendapatan.kdrek.like("4.1.1.01%"),
            func.trim(wp.jnskendid) != "", wp.tglstnk.isnot(None), wp.sdstnk.isnot(None),
        )

    def incoming_vehicle(self, idwp, area, *, lock=False):
        wp = MasterWpModel
        query = self.db.query(wp, MasterWpData.idwpdata, MasterWpData.idjnsd).join(
            MasterWpData, MasterWpData.idwp == wp.idwp
        ).join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd).filter(
            wp.idwp == idwp, wp.idkabkokta == area, wp.insidentil == "N",
        )
        if lock:
            query = query.populate_existing().with_for_update(of=wp)
        return self._incoming_query(query, "").order_by(MasterJnsPendapatan.kdrek, MasterWpData.idwpdata).first()

    def search_mutasi_keluar(self, nopol: str, idkabkota: int) -> list[MasterWp]:
        wp = MasterWpModel
        plate = self.normalized_plate()
        # Mirror vw_obyekbadan: each vehicle can have several revenue accounts.
        query = (
            self._base_query_with_names()
            .join(MasterWpData, MasterWpData.idwp == wp.idwp)
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .filter(
                wp.idkabkokta == idkabkota,
                plate.contains(nopol, autoescape=True),
                # Local records also use 0 for N and NULL for empty classification.
                wp.insidentil.in_(("N", "0")),
                or_(wp.idklasifikasi.is_(None), wp.idklasifikasi.in_(("", "00"))),
                MasterJnsPendapatan.kdrek.like("4.1.1.01%"),
                func.trim(wp.jnskendid) != "",
                wp.tglstnk.isnot(None),
                wp.sdstnk.isnot(None),
            )
            .order_by(wp.idwp.desc(), MasterJnsPendapatan.kdrek)
            .limit(10)
        )
        return self._attach_location_names(query.all())

    def lock_mutasi_keluar(self, idwp: int) -> MasterWp | None:
        return self.lock_vehicle(idwp)

    def lock_vehicle(self, idwp: int) -> MasterWp | None:
        return self.db.scalar(
            select(MasterWpModel)
            .where(MasterWpModel.idwp == idwp)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

    def save_mutasi_keluar_upt(self, idwp: int, userid: str, cancel: bool) -> MasterWp:
        # The use case holds the row lock. Never copy the vehicle form into this update.
        wp = self.db.get(MasterWpModel, idwp)
        wp.idklasifikasi = "" if cancel else "00"
        wp.tglvaliduptout = None if cancel else func.current_date()
        wp.validoutbyupt = None if cancel else userid
        wp.updated_by = userid
        wp.updated_at = func.now()
        self.db.commit()
        return self.get_by_id(idwp)

    def _origin_province(self, origin: int) -> int | None:
        return self.db.scalar(select(MasterKabKota.idprovinsi).where(MasterKabKota.idkabkota == origin))

    def mutasi_destinations(self, origin: int) -> list[dict]:
        province = self._origin_province(origin)
        if province is None:
            raise NotFoundError("Wilayah UPT", origin)
        destinations = []
        for model, key, external in (
            (MasterKabKota, MasterKabKota.idkabkota, False),
            (MasterKabKotaAll, MasterKabKotaAll.idkabkotaall, True),
        ):
            scope = model.idprovinsi != province if external else model.idprovinsi == province
            rows = self.db.execute(
                select(key, model.nmkabkota, MasterProvinsi.nmprovinsi)
                .join(MasterProvinsi, MasterProvinsi.idprovinsi == model.idprovinsi)
                .where(scope, model.status == "1")
                .order_by(MasterProvinsi.nmprovinsi, model.nmkabkota)
            )
            destinations.extend(dict(row, luar_provinsi=external) for row in rows.mappings())
        return destinations

    def external_mutasi_allowed(self, origin: int, idkabkotaall: int) -> bool:
        province = self._origin_province(origin)
        return province is not None and self.db.scalar(
            select(MasterKabKotaAll.idkabkotaall).where(
                MasterKabKotaAll.idkabkotaall == idkabkotaall,
                MasterKabKotaAll.idprovinsi != province,
                MasterKabKotaAll.status == "1",
            )
        ) is not None

    def local_mutasi_code(self, origin: int, idkabkota: int, idkecamatan: int, idkelurahan: int) -> str | None:
        return self.db.scalar(
            select(MasterKecamatan.kdkecamatan)
            .select_from(MasterKabKota)
            .join(MasterKecamatan, MasterKecamatan.idkabkota == MasterKabKota.idkabkota)
            .join(MasterKelurahan, MasterKelurahan.idkecamatan == MasterKecamatan.idkecamatan)
            .where(
                MasterKabKota.idkabkota == idkabkota,
                MasterKabKota.status == "1",
                MasterKabKota.idprovinsi == self._origin_province(origin),
                MasterKecamatan.idkecamatan == idkecamatan,
                MasterKelurahan.idkelurahan == idkelurahan,
            )
        )

    def save_police_mutasi(self, wp: MasterWp, changes: dict, history_code: str, userid: str) -> MasterWp:
        # Snapshot the locked original before replacing its plate or moving its location.
        try:
            self._snapshot(wp, history_code, userid)
            for field, value in changes.items():
                setattr(wp, field, value)
            wp.validoutbypol = userid
            wp.updated_by = userid
            wp.updated_at = func.now()
            self.db.commit()
        except SQLAlchemyError:
            self.db.rollback()
            raise
        return self.get_by_id(wp.idwp)

    def _snapshot(self, wp: MasterWpModel, code: str, userid: str) -> None:
        shared_fields = self._model_fields.intersection(MasterHistory.__table__.columns.keys())
        self.db.add(MasterHistory(
            **{name: getattr(wp, name) for name in shared_fields},
            kdhist=code, userupdhist=userid, dateupdhist=func.now(),
        ))

    def mutasi_keluar_accounts(self, idwp: int) -> list[tuple[int, bool]]:
        # vw_penetapanomzet.objekbadanid is transpenetapan.idwpdata.
        # A missing SetoranHist row must also count as unpaid.
        unpaid = (
            select(1)
            .select_from(TransPenetapan)
            .outerjoin(TransPembayaran, TransPembayaran.nokohir == TransPenetapan.nokohir)
            .where(
                TransPenetapan.idwpdata == MasterWpData.idwpdata,
                TransPembayaran.tglbayar.is_(None),
            )
            .exists()
        )
        rows = self.db.execute(
            select(MasterWpData.idwpdata, unpaid)
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .where(MasterWpData.idwp == idwp, MasterJnsPendapatan.kdrek.like("4.1.1.01%"))
            .order_by(MasterJnsPendapatan.kdrek, MasterWpData.idwpdata)
        )
        return [(key, pending) for key, pending in rows]

    def mutasi_keluar_details(self, wp: MasterWp, idwpdata: int) -> dict:
        # PU and the golongan lookup are not mapped in the shared ORM models.
        revenue = table("masterjnspendapatan", column("idjnsd"), column("parentid"),
                        column("kdrek"), column("pu"))
        group = table("jnsgolongan", column("jnsgolid"), column("jnskendid"), column("viewall"))
        account = self.db.execute(
            select(revenue.c.parentid, revenue.c.pu, group.c.jnskendid, group.c.viewall)
            .select_from(MasterWpData)
            .join(revenue, revenue.c.idjnsd == MasterWpData.idjnsd)
            .outerjoin(group, group.c.jnsgolid == func.substr(revenue.c.kdrek, 10, 2))
            .where(MasterWpData.idwpdata == idwpdata, MasterWpData.idwp == wp.idwp)
        ).one()
        recorded = self.db.scalar(
            select(MasterWpData.idwp)
            .join(TransPendataan, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .where(MasterWpData.idwp == wp.idwp).limit(1)
        )
        category = self.db.scalar(
            select(MasterJnsPendapatan.katid)
            .select_from(MasterWpData)
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .join(JnsKendaraan, JnsKendaraan.katid == MasterJnsPendapatan.katid)
            .join(JnsJr, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .where(MasterWpData.idwp == wp.idwp, JnsJr.roda.isnot(None))
            .order_by(MasterWpData.idwpdata).limit(1)
        )
        tariff = TaxTariffQueries(self.db).get_vehicle_tariff(
            wp.idmerk, wp.tipe, wp.tahunbuat, wp.jnskendid
        )
        blocked_by = ""
        if wp.groupblokir is not None:
            blocked_by = "Blokir Kepolisian" if wp.groupblokir == "POL" else "Blokir UPTD"
        return {
            "idwpdata": idwpdata,
            "cekdata": recorded,
            "parentid": account.parentid,
            "pk": wp.kdplat + account.pu if account.pu is not None else None,
            "blokiroleh": blocked_by,
            "tid": str(tariff.idtarif) if tariff else "",
            "kendid": category or "",
            "golongan": account.jnskendid or "",
            "viewgol": account.viewall or "Y",
        }

    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
        ordering: str = "-idwp",
    ):
        query = self._base_query_with_names()
        query = self._apply_filters(query, filters=filters)
        is_mutasi_masuk = bool(filters and filters.get("is_mutasi_masuk"))
        if is_mutasi_masuk:
            query = query.add_columns(
                MasterWpData.idwpdata,
                MasterWpData.idjnsd,
                MasterJnsPendapatan.parentid,
                MasterJnsPendapatan.kdrek,
            )
        else:
            query = (
                query.outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
                .outerjoin(JnsPlat, MasterWpModel.kdplat == JnsPlat.kdplat)
                .add_columns(JnsKendaraan.jnskend, JnsPlat.plat)
            )

        sort_fields = {
            "idwp": MasterWpModel.idwp, "objekbadanno": MasterWpModel.objekbadanno,
            "kdplat": MasterWpModel.kdplat, "namabadan": MasterWpModel.namabadan,
            "nmkabkota": MasterKabKota.nmkabkota, "nopollama": MasterWpModel.nopollama,
            "jnskendid": MasterWpModel.jnskendid,
        }
        key = ordering.lstrip("-")
        column = sort_fields.get(key, MasterWpModel.idwp)
        descending = ordering.startswith("-") or key not in sort_fields
        order = column.desc() if descending else column.asc()
        if is_mutasi_masuk:
            query = query.order_by(MasterWpModel.idwp.desc(), MasterJnsPendapatan.kdrek.asc())
        else:
            query = query.order_by(order.nullslast(), MasterWpModel.idwp.desc())

        if limit is not None:
            page_number = page or 1
            offset = (page_number - 1) * limit
            query = query.offset(offset).limit(limit)

        rows = query.all()

        return self._attach_location_names(rows)

    def get_by_id(self, idwp: int):
        row = self._base_query_with_names().filter(MasterWpModel.idwp == idwp).first()
        if not row:
            return None
        master_wp, nmkelurahan, nmkecamatan, nmkabkota, idjnsd = row
        setattr(master_wp, "nmkelurahan", nmkelurahan)
        setattr(master_wp, "nmkecamatan", nmkecamatan)
        setattr(master_wp, "nmkabkota", nmkabkota)
        setattr(master_wp, "idjnsd", idjnsd)
        return master_wp

    def get_by_objekbadanno(self, objekbadanno: str):
        row = (
            self._base_query_with_names()
            .filter(MasterWpModel.objekbadanno == objekbadanno)
            .order_by(MasterWpModel.idwp.desc())
            .first()
        )
        if not row:
            return None
        master_wp, nmkelurahan, nmkecamatan, nmkabkota, idjnsd = row
        setattr(master_wp, "nmkelurahan", nmkelurahan)
        setattr(master_wp, "nmkecamatan", nmkecamatan)
        setattr(master_wp, "nmkabkota", nmkabkota)
        setattr(master_wp, "idjnsd", idjnsd)
        return master_wp

    def deactivate_by_objekbadanno_after_registration_transfer(
        self,
        idwp,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        query = self.db.query(MasterWpModel).filter(
            MasterWpModel.objekbadanno == objekbadanno,
        )
        values = {"objekbadanno": idwp}
        if updated_by is not None:
            values["updated_by"] = updated_by
        affected = query.update(values, synchronize_session=False)
        self.db.commit()
        return int(affected or 0)

    def activate_by_objekbadanno_with_inactive_status(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        query = self.db.query(MasterWpModel).filter(
            MasterWpModel.objekbadanno == objekbadanno,
            MasterWpModel.status == "0",
        )
        values = {"status": "1"}
        if updated_by is not None:
            values["updated_by"] = updated_by
        affected = query.update(values, synchronize_session=False)
        self.db.commit()
        return int(affected or 0)

    def has_inactive_by_objekbadanno(self, objekbadanno: str) -> bool:
        row = (
            self.db.query(MasterWpModel.idwp)
            .filter(
                MasterWpModel.objekbadanno == objekbadanno,
                MasterWpModel.status == "0",
            )
            .first()
        )
        return row is not None

    def create(self, master_wp: MasterWp, *, userupdhist: str, kdhist: str | None = "new"):
        db_master_wp = MasterWpModel(**self._to_model_kwargs(master_wp))
        pkb_id = db_master_wp.idjnsd if db_master_wp.idjnsd is not None else 1
        revenue_ids = self._get_wpdata_revenue_ids(pkb_id)
        try:
            self.db.add(db_master_wp)
            self.db.flush()
            # Snapshot the persisted vehicle, including its generated ID and defaults.
            if kdhist:
                self._snapshot(db_master_wp, kdhist, userupdhist)
            self.db.add_all([
                MasterWpData(
                    idwp=db_master_wp.idwp,
                    idjnsd=revenue_id,
                    tglpendataan=None,
                    created_by=db_master_wp.created_by,
                    updated_by=db_master_wp.updated_by,
                )
                for revenue_id in revenue_ids
            ])
            self.db.commit()
        except SQLAlchemyError:
            self.db.rollback()
            raise
        self.db.refresh(db_master_wp)
        return db_master_wp

    def _get_wpdata_revenue_ids(self, pkb_id: int) -> list[int]:
        revenue = MasterJnsPendapatan
        account_names = ("PKB", "BBN-KB", "SWDKLLJ", "PNBP")
        active_revenue = (revenue.status == "1", revenue.stberharga == "N")
        roots = self.db.execute(
            select(revenue.nmjnspendapatan, revenue.kdrek).where(
                *active_revenue, revenue.parentid.is_(None), revenue.nmjnspendapatan.in_(account_names)
            )
        ).all()
        account_codes = dict(roots)
        if len(roots) != len(account_names) or any(not account_codes.get(name) for name in account_names):
            raise DatabaseConflictError("Rekening induk PKB, BBN-KB, SWDKLLJ, dan PNBP harus tersedia masing-masing satu.")

        revenue_ids = [pkb_id]
        for name in ("BBN-KB", "SWDKLLJ"):
            candidates = select(revenue.idjnsd).where(
                *active_revenue, func.left(revenue.kdrek, 8) == account_codes[name][:8]
            )
            matched = self.db.scalars(
                select(MasterRekd.idrekd)
                .join(MappingRekd, MappingRekd.rekid == MasterRekd.idrekd)
                .where(
                    MasterRekd.idrekd.in_(candidates),
                    or_(MappingRekd.pkb1 == pkb_id, MappingRekd.pkb2 == pkb_id),
                )
                .distinct()
            ).all()
            if len(matched) != 1:
                raise DatabaseConflictError(f"Pemetaan rekening {name} untuk PKB {pkb_id} harus tersedia tepat satu.")
            revenue_ids.append(matched[0])

        pnbp_ids = self.db.scalars(
            select(revenue.idjnsd).where(
                *active_revenue,
                revenue.parentid.is_not(None),
                func.left(revenue.kdrek, 8) == "4.9.9.01",
            )
        ).all()
        if len(pnbp_ids) != 1:
            raise DatabaseConflictError("Rekening PNBP dengan awalan 4.9.9.01 harus tersedia tepat satu.")
        return [*revenue_ids, pnbp_ids[0]]

    def update(
        self,
        idwp: int,
        master_wp: MasterWp,
        fields_set: set[str] | None = None,
        change_prefix: str | None = None,
    ):
        # The API already holds the row lock. Avoid enriching the old record
        # with values from masterwpdata before taking its snapshot.
        db_master_wp = self.db.get(MasterWpModel, idwp)
        if not db_master_wp:
            return None

        try:
            if change_prefix:
                self._snapshot(db_master_wp, change_prefix + "1", master_wp.updated_by)
            fields_set = fields_set or set()
            for key, value in self._to_model_kwargs(master_wp).items():
                if key == "idwp":
                    continue
                if value is not None:
                    setattr(db_master_wp, key, value)
                elif key in fields_set:
                    setattr(db_master_wp, key, None)

            if change_prefix:
                self._snapshot(db_master_wp, change_prefix + "2", master_wp.updated_by)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        self.db.refresh(db_master_wp)
        return db_master_wp

    def delete(self, idwp: int) -> bool:
        db_master_wp = self.get_by_id(idwp)
        if not db_master_wp:
            # Better to raise NotFoundError directly or return False
            raise NotFoundError(resource_name="Master WP", identifier=idwp)

        try:
            self.db.delete(db_master_wp)
            self.db.commit()
            return True
        except IntegrityError as exc:
            self.db.rollback()  # 1. ALWAYS rollback failed sessions
            
            # 2. Inspect the driver error message (psycopg2)
            error_msg = str(getattr(exc, "orig", exc))
            if "ForeignKeyViolation" in error_msg:
                raise DatabaseConflictError(
                    message=f"Master WP dengan ID '{idwp}' tidak dapat dihapus karena masih digunakan pada data lain."
                )
            
            # Fallback for other database constraint failures
            raise DatabaseConflictError(
                message="Data tidak dapat dihapus karena kendala integritas database."
            )

    def update_validation_dates(
        self,
        idwp: int,
        tglvaliduptout: date | None = None,
        tglvalidpolout: date | None = None,
        validoutbyupt: str | None = None,
        validoutbypol: str | None = None,
        tglvaliduptin: date | None = None,
        tglvalidpolin: date | None = None,
        validinbyupt: str | None = None,
        validinbypol: str | None = None,
        idkabkokta: int | None = None,
        idkecamatan: int | None = None,
        idkelurahan: int | None = None,
    ):
        db_master_wp = self.get_by_id(idwp)
        if not db_master_wp:
            return None
        if tglvaliduptout is not None:
            db_master_wp.tglvaliduptout = tglvaliduptout
        if tglvalidpolout is not None:
            db_master_wp.tglvalidpolout = tglvalidpolout
        if validoutbyupt is not None:
            db_master_wp.validoutbyupt = validoutbyupt
        if validoutbypol is not None:
            db_master_wp.validoutbypol = validoutbypol
        if tglvaliduptin is not None:
            db_master_wp.tglvaliduptin = tglvaliduptin
        if tglvalidpolin is not None:
            db_master_wp.tglvalidpolin = tglvalidpolin
        if validinbyupt is not None:
            db_master_wp.validinbyupt = validinbyupt
        if validinbypol is not None:
            db_master_wp.validinbypol = validinbypol
        if idkabkokta is not None:
            db_master_wp.idkabkokta = idkabkokta
        if idkecamatan is not None:
            db_master_wp.idkecamatan = idkecamatan
        if idkelurahan is not None:
            db_master_wp.idkelurahan = idkelurahan
        self.db.commit()
        self.db.refresh(db_master_wp)
        return db_master_wp

    def clear_mutasi_masuk_validation(self, idwp: int):
        db_master_wp = self.get_by_id(idwp)
        if not db_master_wp:
            return None
        db_master_wp.tglvalidpolin = None
        db_master_wp.validinbypol = None
        self.db.commit()
        self.db.refresh(db_master_wp)
        return db_master_wp

    def restore_mutasi_masuk_from_history(
        self, idwp: int, objekbadanno: str, updated_by: str
    ):
        try:
            db_master_wp = (
                self.db.query(MasterWpModel)
                .filter(
                    MasterWpModel.idwp == idwp,
                    MasterWpModel.objekbadanno == objekbadanno,
                )
                .with_for_update()
                .first()
            )
            if not db_master_wp:
                return None

            history = (
                self.db.query(MasterHistory)
                .filter(
                    MasterHistory.idwp == idwp,
                    MasterHistory.objekbadanno == objekbadanno,
                    MasterHistory.kdhist == "mk1",
                )
                .order_by(
                    MasterHistory.dateupdhist.desc().nullslast(),
                    MasterHistory.idhistory.desc(),
                )
                .with_for_update()
                .first()
            )
            if not history:
                return None

            if not history.idkabkokta:
                return None
            db_master_wp.idkabkokta = history.idkabkokta
            db_master_wp.idkabkotaall = None
            db_master_wp.tglvaliduptout = db_master_wp.validoutbyupt = None
            db_master_wp.tglvalidpolout = db_master_wp.validoutbypol = None
            db_master_wp.namapemilik = history.namapemilik
            db_master_wp.idkecamatan = history.idkecamatan
            db_master_wp.idkelurahan = history.idkelurahan
            db_master_wp.idrw = history.idrw
            db_master_wp.idrt = history.idrt
            db_master_wp.alamat = history.alamat
            db_master_wp.idklasifikasi = ""
            db_master_wp.updated_by = updated_by
            db_master_wp.updated_at = func.now()
            self.db.delete(history)
            self.db.commit()
            self.db.refresh(db_master_wp)
            return db_master_wp
        except SQLAlchemyError:
            self.db.rollback()
            raise
