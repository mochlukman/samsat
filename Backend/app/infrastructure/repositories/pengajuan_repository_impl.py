from datetime import date

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.exceptions import AccessDeniedError, UnprocessableEntityError
from app.domain.repositories.pengajuan_repository import PengajuanRepository
from app.infrastructure.orm.models import (
    JnsGuna, JnsKendaraan, JnsTarif, MasterBbm, MasterJnsPendapatan,
    MasterKabKota, MasterKecamatan, MasterKelurahan, MasterKtp, MasterMerk,
    MasterTarif, MasterUpt, MasterWp as WP, MasterWpData, TransPengajuan as Request,
)
from app.infrastructure.repositories.assessment_queries import COMPONENT_ACCOUNT_PREFIXES

SEARCH = {
    "nopol": WP.objekbadanno, "lama": WP.nopollama, "pemilik": WP.namabadan,
    "nik": func.coalesce(func.nullif(WP.nikpemilik, ""), MasterKtp.nik),
    "alamat": WP.alamat, "kelurahan": MasterKelurahan.nmkelurahan,
    "kecamatan": MasterKecamatan.nmkecamatan, "wilayah": MasterKabKota.nmkabkota,
    "stnk": WP.nostnkb, "bpkb": WP.nobpkb, "rangka": WP.norangka,
    "mesin": WP.nomesin, "warna": WP.warna,
}
SUMMARY = (
    WP.idwp, WP.objekbadanno.label("nopol"), WP.namabadan.label("pemilik"),
    MasterKabKota.nmkabkota.label("wilayah"),
)


class PengajuanRepositoryImpl(PengajuanRepository):
    def __init__(self, db: Session, idupt: int, userid: str):
        self.db = db
        self.userid = userid
        area = db.execute(
            select(MasterKabKota.idkabkota, MasterKabKota.nmkabkota)
            .join(MasterUpt, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .where(MasterUpt.idupt == idupt)
        ).first()
        if not area:
            raise AccessDeniedError("Wilayah UPT pengguna belum ditetapkan.")
        self.area, self.name = area

    def outgoing(self):
        query = (
            select(*SUMMARY, Request.idpengajuan, func.coalesce(Request.notelp, "UPTD").label("diajukan"))
            .select_from(Request)
            .join(WP, WP.idwp == Request.idwp)
            .outerjoin(MasterKecamatan, MasterKecamatan.idkecamatan == WP.idkecamatan)
            .outerjoin(MasterKabKota, MasterKabKota.idkabkota == MasterKecamatan.idkabkota)
            .where(Request.idkabkota == self.area)
            .order_by(Request.created_at.desc(), Request.idpengajuan.desc())
        )
        return self.db.execute(query).mappings().all()

    def candidates(self):
        submitted = select(Request.idpengajuan).where(
            Request.idwp == WP.idwp, Request.idkabkota == self.area
        ).exists()
        pkb = (
            select(MasterJnsPendapatan.nmjnspendapatan)
            .join(MasterWpData, MasterWpData.idjnsd == MasterJnsPendapatan.idjnsd)
            .where(MasterWpData.idwp == WP.idwp,
                   MasterJnsPendapatan.kdrek.startswith(COMPONENT_ACCOUNT_PREFIXES["pkb"]))
            .order_by(MasterWpData.idwpdata.desc()).limit(1).scalar_subquery()
        )
        return (
            select(*SUMMARY, pkb.label("jenis")).select_from(WP)
            .join(MasterKecamatan, MasterKecamatan.idkecamatan == WP.idkecamatan)
            .join(MasterKabKota, MasterKabKota.idkabkota == MasterKecamatan.idkabkota)
            .where(MasterKecamatan.idkabkota != self.area, ~submitted,
                   WP.insidentil.in_(("N", "0")), func.trim(WP.jnskendid) != "",
                   WP.idmerk.is_not(None), func.trim(WP.tipe) != "", pkb.is_not(None))
        )

    def search(self, field: str, value: str, start: date | None, end: date | None):
        query = self.candidates()
        if field == "daftar" and start and end:
            query = query.where(WP.tgldaftar.between(start, end))
        elif field == "akhir" and end:
            query = query.where(WP.akhirskp == end)
        elif field in SEARCH:
            column = SEARCH[field]
            if field == "kelurahan":
                query = query.outerjoin(MasterKelurahan, MasterKelurahan.idkelurahan == WP.idkelurahan)
            if field == "nik":
                query = query.outerjoin(MasterKtp, MasterKtp.idktp == WP.idktp)
            if field in ("nopol", "lama"):
                column = func.replace(column, " ", "")
                value = value.replace(" ", "")
            query = query.where(func.lower(column) == value.lower())
        else:
            raise UnprocessableEntityError({}, "Lengkapi kriteria pencarian.")
        return self.db.execute(query.order_by(WP.idwp.desc()).limit(7)).mappings().all()

    def review(self, key: int, lock: bool = False):
        if lock:
            # Serialize submissions before rechecking the local queue.
            self.db.scalar(select(WP.idwp).where(WP.idwp == key).with_for_update())
        tariff = (
            select(MasterTarif.namatarif)
            .join(JnsTarif, JnsTarif.kdjnstarif == MasterTarif.kdjnstarif)
            .where(JnsTarif.jnskendid == WP.jnskendid, MasterTarif.idmerk == WP.idmerk,
                   MasterTarif.tipe == WP.tipe, MasterTarif.thnbuat == WP.tahunbuat)
            .order_by(MasterTarif.idtarif.desc()).limit(1).scalar_subquery()
        )
        query = (
            self.candidates().where(WP.idwp == key)
            .add_columns(WP.nopollama, WP.namapemilik, WP.alamat, WP.tglmutasi, WP.kdplat,
                         WP.jnskendid, JnsKendaraan.jnskend, WP.cylinder, WP.tahunbuat,
                         WP.warna, WP.kendke, JnsGuna.guna, WP.tipe, tariff.label("tarif"),
                         func.coalesce(MasterMerk.nmmerk, WP.merk).label("merk"),
                         func.coalesce(MasterBbm.namabbm, WP.bbm).label("bbm"),
                         MasterKelurahan.nmkelurahan, MasterKecamatan.nmkecamatan)
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == WP.jnskendid)
            .outerjoin(JnsGuna, JnsGuna.kdguna == WP.kdguna)
            .outerjoin(MasterMerk, MasterMerk.idmerk == WP.idmerk)
            .outerjoin(MasterBbm, MasterBbm.kodebbm == WP.kodebbm)
            .outerjoin(MasterKelurahan, MasterKelurahan.idkelurahan == WP.idkelurahan)
        )
        return self.db.execute(query).mappings().first()

    def account_components(self, key: int) -> set[str]:
        codes = self.db.scalars(
            select(func.substr(MasterJnsPendapatan.kdrek, 1, 8))
            .join(MasterWpData, MasterWpData.idjnsd == MasterJnsPendapatan.idjnsd)
            .where(MasterWpData.idwp == key)
        ).all()
        return {name for name, prefix in COMPONENT_ACCOUNT_PREFIXES.items() if prefix in codes}

    def insert(self, key: int):
        item = Request(idwp=key, idkabkota=self.area, created_by=self.userid, updated_by=self.userid)
        self.db.add(item)
        self.db.flush()
        result = item.idpengajuan
        self.db.commit()
        return result

    def cancel(self, request_id: int):
        removed = self.db.execute(delete(Request).where(
            Request.idpengajuan == request_id, Request.idkabkota == self.area
        ))
        if not removed.rowcount:
            return False
        self.db.commit()
        return True
