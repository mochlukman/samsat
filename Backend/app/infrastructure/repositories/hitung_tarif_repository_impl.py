from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session
from sqlalchemy import func, or_, and_

from app.domain.entities.masterflow import MasterFlow
from app.domain.repositories.hitung_tarif_repository import HitungTarifRepository
from app.infrastructure.orm.models import (
    MasterFlow as MasterFlowModel,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKecamatan,
    MasterKelurahan,
    MasterKtp,
    MasterWp as MasterWpModel,
    MasterWpData,
    JnsKendaraan,
    MasterRt,
    MasterRw,
    MasterTarif,
    JnsJr, 
    JnsTarif,
)

from app.core.exceptions import NotFoundError
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries


class HitungTarifRepositoryImpl(HitungTarifRepository):

    def __init__(self, db: Session, region: int):
        self.region = region
        self.db = db
        self.tax_tariff_queries = TaxTariffQueries(db)

    def get_flow_list(self) -> List[MasterFlow]:
        rows = (
            self.db.query(MasterFlowModel)
            .order_by(MasterFlowModel.kdflow.asc())
            .all()
        )
        return [
            MasterFlow(
                kdflow=r.kdflow,
                nmflow=r.nmflow,
                pkb=r.pkb,
                bbn1=r.bbn1,
                bbn2=r.bbn2,
                swd=r.swd,
                atbkend=r.atbkend,
                flowjr=r.flowjr,
                stnkbaru=r.stnkbaru,
                tnkb=r.tnkb,
                sahstnk=r.sahstnk,
                perpanjangstnk=r.perpanjangstnk,
                potongan=r.potongan,
                bataslayanan=r.bataslayanan,
                satuan=r.satuan,
                status=r.status,
            )
            for r in rows
        ]

    def get_flow_by_kdflow(self, kdflow: str) -> Optional[MasterFlow]:
        row = (
            self.db.query(MasterFlowModel)
            .filter(MasterFlowModel.kdflow == kdflow)
            .first()
        )
        if not row:
            return None
        return MasterFlow(
            kdflow=row.kdflow,
            nmflow=row.nmflow,
            pkb=row.pkb,
            bbn1=row.bbn1,
            bbn2=row.bbn2,
            swd=row.swd,
            atbkend=row.atbkend,
            flowjr=row.flowjr,
            stnkbaru=row.stnkbaru,
            tnkb=row.tnkb,
            sahstnk=row.sahstnk,
            perpanjangstnk=row.perpanjangstnk,
            potongan=row.potongan,
            bataslayanan=row.bataslayanan,
            satuan=row.satuan,
            status=row.status,
        )

    def _apply_search(
        self,
        query,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        is_match: bool = False,
    ):
        key = (search_key or "").strip().lower()

        # Handle date range filtering
        if start_date or end_date:
            date_col = MasterWpModel.tgldaftar
            if key and hasattr(MasterWpModel, key):
                attr = getattr(MasterWpModel, key)
                if hasattr(attr, "type") and attr.type.__class__.__name__ in ("Date", "DateTime"):
                    date_col = attr
            if start_date:
                query = query.filter(date_col >= start_date)
            if end_date:
                query = query.filter(date_col <= end_date)

        if not search_value:
            return query

        value = str(search_value).strip()
        if not value:
            return query

        columns_map = {
            "objekbadanno": [MasterWpModel.objekbadanno],
            "nopollama": [MasterWpModel.nopollama],
            "namabadan": [MasterWpModel.namabadan],
            "namapemilik": [MasterWpModel.namapemilik, MasterWpModel.namabadan],
            "nikpemilik": [MasterWpModel.nikpemilik],
            "alamat": [MasterWpModel.alamat],
            "idkabkokta": [MasterWpModel.idkabkokta],
            "idkabkota": [MasterWpModel.idkabkokta],
            "idkecamatan": [MasterWpModel.idkecamatan],
            "idkelurahan": [MasterWpModel.idkelurahan],
            "nostnkb": [MasterWpModel.nostnkb],
            "nobpkb": [MasterWpModel.nobpkb],
            "norangka": [MasterWpModel.norangka],
            "nomesin": [MasterWpModel.nomesin],
            "warna": [MasterWpModel.warna],
            "tipe": [MasterWpModel.tipe],
            "merk": [MasterWpModel.merk],
            "tahunbuat": [MasterWpModel.tahunbuat],
            "cylinder": [MasterWpModel.cylinder],
            "bbm": [MasterWpModel.bbm],
            "kdplat": [MasterWpModel.kdplat],
            "tgldaftar": [MasterWpModel.tgldaftar],
            "awalskp": [MasterWpModel.awalskp],
            "akhirskp": [MasterWpModel.akhirskp],
            # Friendly aliases
            "nopol": [MasterWpModel.objekbadanno],
            "nomorpolisi": [MasterWpModel.objekbadanno],
            "nik": [MasterKtp.nik, MasterWpModel.nikpemilik],
            "kelurahan": [MasterKelurahan.nmkelurahan],
            "nmkelurahan": [MasterKelurahan.nmkelurahan],
            "kecamatan": [MasterKecamatan.nmkecamatan],
            "nmkecamatan": [MasterKecamatan.nmkecamatan],
            "kabkota": [MasterKabKota.nmkabkota],
            "nmkabkota": [MasterKabKota.nmkabkota],
            "wilayah": [
                MasterKabKota.nmkabkota,
                MasterKecamatan.nmkecamatan,
                MasterKelurahan.nmkelurahan,
            ],
        }

        if key and key in columns_map:
            target_columns = columns_map[key]
        else:
            target_columns = [
                MasterWpModel.objekbadanno,
                MasterWpModel.nopollama,
                MasterWpModel.namabadan,
                MasterWpModel.namapemilik,
                MasterKtp.nik,
                MasterWpModel.nikpemilik,
                MasterWpModel.norangka,
                MasterWpModel.nomesin,
                MasterWpModel.nostnkb,
                MasterWpModel.nobpkb,
            ]

        from sqlalchemy import String, cast

        if is_match:
            predicates = [cast(col, String) == value for col in target_columns]
        else:
            predicates = [cast(col, String).icontains(value, autoescape=True) for col in target_columns]

        return query.filter(or_(*predicates))

    def get_kendaraan_list(
        self,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> Tuple[List[Dict[str, Any]], int]:
        query = (
            self.db.query(
                MasterWpModel.idwp,
                MasterWpModel.objekbadanno,
                MasterWpModel.namabadan,
                MasterJnsPendapatan.nmjnspendapatan.label("nmjnspendapatan"),
                MasterKelurahan.nmkelurahan.label("nmkelurahan"),
                MasterKecamatan.nmkecamatan.label("nmkecamatan"),
                MasterKabKota.nmkabkota.label("nmkabkota"),
            )
            .outerjoin(MasterWpData, MasterWpModel.idwp == MasterWpData.idwp)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKabKota, MasterWpModel.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKtp, MasterWpModel.idktp == MasterKtp.idktp)
        )

        query = query.filter(MasterWpModel.idkabkokta == self.region)
        query = self._apply_search(
            query=query,
            search_key=search_key,
            search_value=search_value,
            start_date=start_date,
            end_date=end_date,
            is_match=is_match,
        )
        query = query.distinct(MasterWpModel.idwp)

        total = query.count()
        offset = (page - 1) * limit
        rows = (
            query.order_by(MasterWpModel.idwp.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )

        items: List[Dict[str, Any]] = []
        for idwp, objekbadanno, namabadan, nmjnspendapatan, nmkelurahan, nmkecamatan, nmkabkota in rows:
            wilayah_parts = [p for p in [nmkabkota, nmkecamatan, nmkelurahan] if p]
            items.append({
                "idwp": idwp,
                "objekbadanno": objekbadanno,
                "namabadan": namabadan,
                "nmjnspendapatan": nmjnspendapatan,
                "wilayah": " - ".join(wilayah_parts) if wilayah_parts else None,
            })

        return items, total

    def get_wp_detail_for_hitung(self, idwp: int) -> Optional[Dict[str, Any]]:
        row = (
            self.db.query(
                MasterWpModel,
                MasterJnsPendapatan.nmjnspendapatan.label("nmjnspendapatan"),
                MasterJnsPendapatan.kdrek.label("kdrek"),
                MasterKelurahan.nmkelurahan.label("nmkelurahan"),
                MasterKecamatan.nmkecamatan.label("nmkecamatan"),
                MasterKabKota.nmkabkota.label("nmkabkota"),
                MasterKtp.nik.label("nik"),
                JnsKendaraan.jnskend.label("jnskend"),
                MasterRt.kdrt.label("nmrt"),
                MasterRw.kdrw.label("nmrw"),
                MasterTarif.namatarif.label("nmtarif"),
            )
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpModel.idjnsd)
            .outerjoin(MasterKelurahan, MasterWpModel.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(MasterKecamatan, MasterWpModel.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKabKota, MasterWpModel.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKtp, MasterWpModel.idktp == MasterKtp.idktp)
            .outerjoin(JnsKendaraan, MasterWpModel.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(MasterRt, MasterWpModel.idrt == MasterRt.idrt)
            .outerjoin(MasterRw, MasterWpModel.idrw == MasterRt.idrw)
            .outerjoin(JnsTarif, MasterWpModel.jnskendid == JnsTarif.jnskendid)
            .outerjoin(MasterTarif, and_(
                MasterWpModel.tahunbuat == MasterTarif.thnbuat,
                MasterWpModel.tipe == MasterTarif.tipe,
                JnsTarif.kdjnstarif == MasterTarif.kdjnstarif,
                )
            )
            .filter(MasterWpModel.idwp == idwp, MasterWpModel.idkabkokta == self.region)
            .first()
        )
        if not row:
            return None

        wp, nmjnspendapatan, kdrek, nmkelurahan, nmkecamatan, nmkabkota, nik, jnskend, nmrt, nmrw, nmtarif = row
        return {
            "wp": wp,
            "nmjnspendapatan": nmjnspendapatan,
            "kdrek": kdrek,
            "nmkelurahan": nmkelurahan,
            "nmkecamatan": nmkecamatan,
            "nmkabkota": nmkabkota,
            "nik": nik,
            "jnskend": jnskend,
            "nmrt": nmrt,
            "nmrw": nmrw,
            "nmtarif": nmtarif,
        }
    def get_mastertarif(self, tipe: Optional[str], thnbuat: Optional[int], jnskendid: Optional[str]) -> Optional[Any]:
        if not tipe or not thnbuat or not jnskendid:
            return None
        from app.infrastructure.orm.models import MasterTarif
        return (
            self.db.query(MasterTarif)
            .outerjoin(JnsTarif, MasterTarif.kdjnstarif == JnsTarif.kdjnstarif)
            .filter(
                MasterTarif.tipe == tipe,
                MasterTarif.thnbuat == thnbuat,
                JnsTarif.jnskendid == jnskendid,
            )
            .first()
        )

    def get_swdkllj_tariff(self, wp: Optional[MasterWpModel]) -> dict[str, str | Decimal] | None:
        return self.tax_tariff_queries.get_swdkllj_tariff(wp)

    def get_pkb_rates(self, jnskendid: Optional[str]) -> dict[int, Decimal]:
        return self.tax_tariff_queries.get_pkb_rates(jnskendid)

    def get_jnsjr(self, jnsjrid: Optional[str]) -> Optional[Any]:
        if not jnsjrid:
            return None

        from app.infrastructure.orm.models import JnsJr
        return (
            self.db.query(JnsJr)
            .filter(
                JnsJr.jnsjrid == jnsjrid,
            )
            .first()
        )

    def get_pnbp_tariff(self, wp: Optional[MasterWpModel]) -> dict[str, str | Decimal] | None:
        return self.tax_tariff_queries.get_pnbp_tariff(wp)
        