from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, aliased

from app.domain.repositories.ketetapan_repository import KetetapanRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsGuna,
    JnsKendaraan,
    MasterFlow,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransDataKohir,
    TransPendataan,
    TransPenetapan,
)

# Alias for the second MasterUpt join (user's UPT, resolved from pen.created_by)
MasterUptUser = aliased(MasterUpt, flat=True)
from app.schemas.ketetapan_schema import (
    KetetapanDetailDTO,
    KetetapanListItemDTO,
    PaginatedResponse,
    UpdateDendaResponse,
)
from app.schemas.pendataan_schema import PendataanStatus


class KetetapanRepositoryImpl(KetetapanRepository):
    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _base_query(self):
        """Base joined query used by both list and detail."""
        return (
            self.db.query(
                TransPenetapan,
                TransDataKohir,
                MasterWp,
                MasterFlow,
                MasterUpt,
                JnsGuna,
                MasterKabKota,
                JnsKendaraan,
                MasterUptUser,
                MasterJnsPendapatan,
            )
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterUpt, TransDataKohir.idupt == MasterUpt.idupt)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterKabKota, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(AppUser, AppUser.userid == TransPenetapan.created_by)
            .outerjoin(MasterUptUser, MasterUptUser.idupt == AppUser.idupt)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWp.idjnsd)
        )

    @staticmethod
    def _to_list_dto(pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None) -> KetetapanListItemDTO:
        return KetetapanListItemDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=wp.objekbadanno or "-",
            tnk=guna.guna if guna else None,
            pemilik=wp.namabadan or wp.namapemilik or "-",
            jenis=jnskend.jnskend if jnskend else None,
            tglpenetapan=pen.tglpenetapan,
            tgljatuhtempo=pen.tgljatuhtempo,
            lokasi=kabkota.akronim if kabkota else None,
            denda=pen.denda or Decimal("0"),
        )

    @staticmethod
    def _to_detail_dto(pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None) -> KetetapanDetailDTO:
        data_kendaraan = {
            "jnskendid": wp.jnskendid,
            "jnskend": jnskend.jnskend if jnskend else None,
            "cylinder": wp.cylinder,
            "bbm": wp.bbm,
            "tahunbuat": wp.tahunbuat,
            "warna": wp.warna,
            "merk": wp.merk,
            "tipe": wp.tipe,
        }

        return KetetapanDetailDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=wp.objekbadanno or "-",
            pemilik=wp.namabadan or wp.namapemilik or "-",
            tglpenetapan=pen.tglpenetapan,
            tgljatuhtempo=pen.tgljatuhtempo,
            masaawal=pen.masaawal,
            masaakhir=pen.masaakhir,
            tarifpajak=pen.tarifpajak,
            denda=pen.denda or Decimal("0"),
            opsprov=pen.opsprov,
            opskota=pen.opskota,
            kdflow=pen.kdflow,
            nmflow=flow.nmflow if flow else None,
            lokasi=kabkota.akronim if kabkota else None,
            statbayar=pen.statbayar,
            nostnk=wp.nostnkb,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            alamat=wp.alamat,
            skp=pen.nokohir,
            user_penetapan=upt_user.nmupt if upt_user else pen.created_by,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            data_kendaraan=data_kendaraan,
        )

    # ------------------------------------------------------------------
    # LIST
    # ------------------------------------------------------------------

    def get_ketetapan_list(
        self,
        nopol: Optional[str] = None,
        idkohir: Optional[str] = None,
        nokohir: Optional[str] = None,
        nomor_lama: Optional[str] = None,
        nama_pemilik: Optional[str] = None,
        tglpenetapan: Optional[str] = None,
        tgljatuhtempo: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[KetetapanListItemDTO]:
        query = self._base_query()
        query = query.filter(
            TransPenetapan.status == PendataanStatus.SKP.value,
        )

        if nopol:
            if is_match:
                query = query.filter(MasterWp.objekbadanno == nopol)
            else:
                query = query.filter(MasterWp.objekbadanno.ilike(f"%{nopol}%"))

        if nomor_lama:
            if is_match:
                query = query.filter(MasterWp.nopollama == nomor_lama)
            else:
                query = query.filter(MasterWp.nopollama.ilike(f"%{nomor_lama}%"))

        if nama_pemilik:
            if is_match:
                query = query.filter(
                    or_(
                        MasterWp.namabadan == nama_pemilik,
                        MasterWp.namapemilik == nama_pemilik,
                    )
                )
            else:
                query = query.filter(
                    or_(
                        MasterWp.namabadan.ilike(f"%{nama_pemilik}%"),
                        MasterWp.namapemilik.ilike(f"%{nama_pemilik}%"),
                    )
                )
        
        if idkohir:
            query = query.filter(TransPenetapan.idkohir == idkohir)

        if nokohir:
            if is_match:
                query = query.filter(TransPenetapan.nokohir == nokohir)
            else:
                query = query.filter(TransPenetapan.nokohir.ilike(f"%{nokohir}%"))

        if tglpenetapan:
            query = query.filter(TransPenetapan.tglpenetapan == tglpenetapan)

        if tgljatuhtempo:
            query = query.filter(TransPenetapan.tgljatuhtempo == tgljatuhtempo)

        total = query.count()
        results = (
            query.order_by(TransPenetapan.tglpenetapan.desc())
            .offset((page - 1) * limit)
            .limit(limit)
            .all()
        )

        items = [self._to_list_dto(*row) for row in results]
        return PaginatedResponse(total=total, page=page, limit=limit, data=items)

    # ------------------------------------------------------------------
    # DETAIL
    # ------------------------------------------------------------------

    def get_ketetapan_detail(
        self, idpenetapan: int
    ) -> Optional[KetetapanDetailDTO]:
        row = (
            self._base_query()
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not row:
            return None
        return self._to_detail_dto(*row)

    # ------------------------------------------------------------------
    # UPDATE DENDA
    # ------------------------------------------------------------------

    def update_denda(
        self,
        idpenetapan: int,
        denda,
        tgldenda,
        keterangan=None,
        current_user: str = "",
    ) -> UpdateDendaResponse:
        pen = (
            self.db.query(TransPenetapan)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ketetapan not found.",
            )
        if pen.statbayar and pen.statbayar != "0":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Denda cannot be updated: SKP has already been paid.",
            )

        now = datetime.now()

        # Update TransPenetapan denda
        pen.denda = denda
        pen.tglkurangbayar = tgldenda
        pen.updated_by = current_user
        pen.updated_at = now

        # Update TransDataKohir
        kohir = (
            self.db.query(TransDataKohir)
            .filter(TransDataKohir.idkohir == pen.idkohir)
            .first()
        )
        if kohir:
            kohir.tglkurangbayar = tgldenda
            if keterangan is not None:
                kohir.keterangan = keterangan
            # JR validation is merged into update_denda
            kohir.validjr = "1"
            kohir.validjrby = current_user
            kohir.updated_by = current_user
            kohir.updated_at = now

        # Update transpenetapan status to SKP_KETETAPAN
        pen.status = PendataanStatus.SKP_KETETAPAN.value

        # Update transpendataan status to SKP_KETETAPAN
        pendataan = (
            self.db.query(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .filter(MasterWpData.idwpdata == pen.idwpdata)
            .order_by(TransPendataan.created_at.desc())
            .first()
        )
        if pendataan:
            pendataan.status = PendataanStatus.SKP_KETETAPAN.value
            pendataan.updated_by = current_user
            pendataan.updated_at = now

        self.db.commit()
        self.db.refresh(pen)

        return UpdateDendaResponse(
            idpenetapan=pen.idpenetapan,
            denda=pen.denda,
        )

    # ------------------------------------------------------------------
    # DELETE
    # ------------------------------------------------------------------

    def delete_ketetapan(self, idpenetapan: int, current_user: str) -> None:
        pen = (
            self.db.query(TransPenetapan)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ketetapan not found.",
            )
        if pen.statbayar and pen.statbayar != "0":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete: SKP has already been paid.",
            )

        idkohir = pen.idkohir
        idwpdata = pen.idwpdata

        # 1. Delete TransPenetapan
        self.db.delete(pen)
        self.db.flush()

        # 2. Delete TransDataKohir if no remaining paid penetapan reference it
        kohir = (
            self.db.query(TransDataKohir)
            .filter(TransDataKohir.idkohir == idkohir)
            .first()
        )
        if kohir:
            self.db.delete(kohir)
            self.db.flush()

        # 3. Revert TransPendataan status back to TERDATA ("1")
        now = datetime.now()
        pendataan = (
            self.db.query(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .filter(MasterWpData.idwpdata == idwpdata)
            .filter(TransPendataan.status == PendataanStatus.SKP.value)
            .order_by(TransPendataan.created_at.desc())
            .first()
        )
        if pendataan:
            pendataan.status = PendataanStatus.TERDATA.value
            pendataan.updated_by = current_user
            pendataan.updated_at = now

        self.db.commit()
