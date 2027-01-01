from datetime import date

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.domain.entities.masterwp import MasterWp
from app.domain.repositories.masterwp_repository import MasterWpRepository
from app.infrastructure.orm.models import (
    MasterKabKota,
    MasterKecamatan,
    MasterKelurahan,
    MasterKtp,
    MasterWp as MasterWpModel,
)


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
        for master_wp, nmkelurahan, nmkecamatan, nmkabkota in rows:
            setattr(master_wp, "nmkelurahan", nmkelurahan)
            setattr(master_wp, "nmkecamatan", nmkecamatan)
            setattr(master_wp, "nmkabkota", nmkabkota)
            results.append(master_wp)
        return results

    def _apply_filters(self, query, filters: dict | None = None):
        if filters:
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
            if objekbadanno:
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
            if status is not None:
                query = query.filter(MasterWpModel.status == status)
            if idkabkokta is not None:
                query = query.filter(MasterWpModel.idkabkokta == idkabkokta)
            if tglvalidpolin_not_null:
                query = query.filter(MasterWpModel.tglvalidpolin.isnot(None))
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
                        MasterWpModel.tglvalidpolout.isnot(None),
                        MasterWpModel.tglvaliduptout.isnot(None),
                    )
                )
            if is_mutasi_masuk:
                query = query.filter(MasterWpModel.tglvalidpolin.isnot(None))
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
        query = self._base_query_with_names()
        query = self._apply_filters(query, filters=filters)
        total = query.order_by(None).with_entities(func.count(func.distinct(MasterWpModel.idwp))).scalar()
        return int(total or 0)

    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
    ):
        query = self._base_query_with_names()
        query = self._apply_filters(query, filters=filters)

        query = query.distinct(MasterWpModel.idwp)

        query = query.order_by(MasterWpModel.idwp.desc())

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
        master_wp, nmkelurahan, nmkecamatan, nmkabkota = row
        setattr(master_wp, "nmkelurahan", nmkelurahan)
        setattr(master_wp, "nmkecamatan", nmkecamatan)
        setattr(master_wp, "nmkabkota", nmkabkota)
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
        master_wp, nmkelurahan, nmkecamatan, nmkabkota = row
        setattr(master_wp, "nmkelurahan", nmkelurahan)
        setattr(master_wp, "nmkecamatan", nmkecamatan)
        setattr(master_wp, "nmkabkota", nmkabkota)
        return master_wp

    def deactivate_by_objekbadanno(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        query = self.db.query(MasterWpModel).filter(
            MasterWpModel.objekbadanno == objekbadanno,
        )
        values = {"status": "0"}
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

    def create(self, master_wp: MasterWp):
        db_master_wp = MasterWpModel(**self._to_model_kwargs(master_wp))
        self.db.add(db_master_wp)
        self.db.commit()
        self.db.refresh(db_master_wp)
        return db_master_wp

    def update(
        self,
        idwp: int,
        master_wp: MasterWp,
        fields_set: set[str] | None = None,
    ):
        db_master_wp = self.get_by_id(idwp)
        if not db_master_wp:
            return None

        fields_set = fields_set or set()
        for key, value in self._to_model_kwargs(master_wp).items():
            if key == "idwp":
                continue
            if value is not None:
                setattr(db_master_wp, key, value)
            elif key in fields_set:
                setattr(db_master_wp, key, None)

        self.db.commit()
        self.db.refresh(db_master_wp)
        return db_master_wp

    def delete(self, idwp: int):
        db_master_wp = self.get_by_id(idwp)
        if not db_master_wp:
            return False
        self.db.delete(db_master_wp)
        self.db.commit()
        return True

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
