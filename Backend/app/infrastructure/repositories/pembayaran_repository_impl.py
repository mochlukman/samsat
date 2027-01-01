from datetime import datetime, date
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import Integer, cast, func, or_, String
from sqlalchemy.orm import Session, aliased

from app.core.normalization import normalize_kdgroup
from app.domain.repositories.pembayaran_repository import PembayaranRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsGuna,
    JnsKendaraan,
    MasterBendahara,
    MasterFlow,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterPegawai,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransPembayaran,
    TransDataKohir,
    TransPendataan,
    TransPenetapan,
    JnsModel,
)

MasterUptUser = aliased(MasterUpt, flat=True)

from app.schemas.pembayaran_schema import (
    PaginatedResponse,
    PembayaranDetailDTO,
    PembayaranListItemDTO,
    ProcessPembayaranRequest,
    ProcessPembayaranResponse,
    ValidasiResponse,
    CetakPembayaranRequest,
    SynchronizePembayaranRequest,
    UpdateNoseriRequest,
)
from app.schemas.pendataan_schema import PendataanStatus

import uuid

class PembayaranRepositoryImpl(PembayaranRepository):
    KODE_BAYAR_KABKOTA = {
        "1": "8201",
        "2": "8202",
        "3": "8203",
        "4": "8204",
        "5": "8205",
        "6": "8206",
        "7": "8207",
        "8": "8208",
        "9": "8271",
        "10": "8272",
    }

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _base_query(self):
        """Base joined query used by both list and detail."""
        return (
            self.db.query(
                TransPenetapan, # 0
                TransDataKohir, # 1
                MasterWp, # 2
                MasterFlow, # 3
                MasterUpt, # 4
                JnsGuna, # 5
                MasterKabKota, # 6
                JnsKendaraan, # 7
                MasterUptUser, # 8
                MasterJnsPendapatan, # 9
                TransPembayaran, # 10
                JnsModel, # 11
            )
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .outerjoin(TransPembayaran, TransPenetapan.idkohir == TransPembayaran.idkohir)
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterUpt, TransDataKohir.idupt == MasterUpt.idupt)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterKabKota, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(AppUser, AppUser.userid == TransPenetapan.created_by)
            .outerjoin(MasterUptUser, MasterUptUser.idupt == AppUser.idupt)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWp.idjnsd)
            .outerjoin(JnsModel, MasterWp.modelid == JnsModel.modelid)
        )

    def _resolve_pendataan(self, idwpdata: int) -> Optional[TransPendataan]:
        """Find the most recent TransPendataan for a given idwpdata."""
        return (
            self.db.query(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .filter(MasterWpData.idwpdata == idwpdata)
            .order_by(TransPendataan.created_at.desc())
            .first()
        )

    def _get_penetapan_with_kohir(self, idpenetapan: int):
        return (
            self.db.query(TransPenetapan, TransDataKohir, MasterWpData, MasterWp)
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
    
    def _get_all_penetapan_with_kohir(self, kodebayar: int):
        return (
            self.db.query(TransPenetapan, TransDataKohir, MasterWpData, MasterWp)
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(TransDataKohir.kohirinfo == kodebayar)
            .all()
        )

    def _get_all_skp_ketetapan_by_idwp(self, idwp: int):
        return (
            self.db.query(TransPenetapan, TransDataKohir, MasterWpData, MasterWp)
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(
                MasterWpData.idwp == idwp,
                TransPenetapan.status == PendataanStatus.SKP_KETETAPAN.value,
            )
            .order_by(TransPenetapan.idpenetapan.asc())
            .all()
        )

    @staticmethod
    def _calculate_penetapan_amount(pen: TransPenetapan, swd: Decimal) -> Decimal:
        return (
            (pen.tarifpajak or Decimal("0"))
            + (pen.denda or Decimal("0"))
            + (swd or Decimal("0"))
            + (pen.opsprov or Decimal("0"))
        )

    def _validate_process_pembayaran_prerequisites(
        self,
        pen: TransPenetapan,
        kohir: TransDataKohir,
    ) -> None:
        if kohir.validjr != "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"JR validation must be completed before payment for idpenetapan={pen.idpenetapan}.",
            )
        if kohir.validpol != "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Polisi validation must be completed before payment for idpenetapan={pen.idpenetapan}.",
            )
        if pen.statbayar and pen.statbayar != "0":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Payment already processed for idpenetapan={pen.idpenetapan}.",
            )
        if pen.status != PendataanStatus.SKP_KETETAPAN.value:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "All vehicles must complete Ketetapan "
                    f"(status=SKP_KETETAPAN) before payment. Invalid idpenetapan={pen.idpenetapan}."
                ),
            )

    def _apply_pembayaran_update(
        self,
        pen: TransPenetapan,
        kohir: TransDataKohir,
        jmlbayar: Decimal,
        kode_bayar: str,
        current_user: str,
        now: datetime,
        swd: Decimal,
    ) -> None:
        pen.jmlbayar = jmlbayar
        pen.jmlkurangbayar = self._calculate_penetapan_amount(pen, swd) - jmlbayar
        pen.status = PendataanStatus.KB.value
        pen.updated_by = current_user
        pen.updated_at = now

        kohir.idbank = "1"
        kohir.kohirinfo = kode_bayar
        kohir.updated_by = current_user
        kohir.updated_at = now

        pendataan = self._resolve_pendataan(pen.idwpdata)
        if pendataan:
            pendataan.status = PendataanStatus.KB.value
            pendataan.updated_by = current_user
            pendataan.updated_at = now

    def _get_user_kdgroup(self, userid: str) -> str:
        """Get normalized kdgroup for a user."""
        user = self.db.query(AppUser).filter(AppUser.userid == userid).first()
        if not user:
            return ""
        return normalize_kdgroup(getattr(user, "kdgroup", "") or "")

    def _resolve_upt_name_by_userid(self, userid: Optional[str]) -> Optional[str]:
        """Resolve UPT name (masterupt.nmupt) from appuser.userid."""
        if not userid:
            return None
        row = (
            self.db.query(MasterUpt.nmupt)
            .join(AppUser, AppUser.idupt == MasterUpt.idupt)
            .filter(AppUser.userid == userid)
            .first()
        )
        return row[0] if row else None

    def _get_next_transpembayaran_idbayar(self) -> int:
        latest_id = self.db.query(func.max(TransPembayaran.idbayar)).scalar()
        return (latest_id or 0) + 1

    def _get_next_transpembayaran_nourut(self, idkohir: int) -> int:
        latest_nourut = (
            self.db.query(func.max(TransPembayaran.nourut))
            .filter(TransPembayaran.idkohir == idkohir)
            .scalar()
        )
        return (latest_nourut or 0) + 1
    

    def _resolve_kode_bayar_kabkota(self, idkabkota: Optional[int]) -> str:
        if not idkabkota:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Cannot generate kode bayar because idkabkota in masterwp is missing.",
            )

        kode_kabkota = self.KODE_BAYAR_KABKOTA.get(str(idkabkota))
        if not kode_kabkota:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Cannot generate kode bayar because kabkota code is invalid.",
            )
        return kode_kabkota

    def _resolve_target_rows_kode_kabkota(self, target_rows) -> str:
        idkabkota_values = {
            str(target_wp.idkabkokta)
            for _, _, _, target_wp in target_rows
            if getattr(target_wp, "idkabkokta", None)
        }
        if not idkabkota_values:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Cannot generate kode bayar because all target rows are missing idkabkokta.",
            )
        if len(idkabkota_values) > 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot generate one kode bayar for records from multiple kabkota.",
            )
        return self._resolve_kode_bayar_kabkota(next(iter(idkabkota_values)))

    def _get_next_kode_bayar_increment(self, kode_kabkota: str) -> str:
        prefix = f"20{kode_kabkota}"
        latest_increment = (
            self.db.query(
                func.max(cast(func.substr(TransDataKohir.kohirinfo, 7, 6), Integer))
            )
            .filter(TransDataKohir.kohirinfo.like(f"{prefix}%"))
            .scalar()
        )
        return f"{(latest_increment or 0) + 1:06d}"

    @staticmethod
    def _generate_kode_bayar(kode_kabkota: str, incremental: str, generated_at: datetime) -> str:
        """Generate a 16-digit payment code: 20 + kabkota + incremental + HHmm."""
        hhmm = generated_at.strftime("%H%M")
        return f"20{kode_kabkota}{incremental}{hhmm}"
    
    @staticmethod
    def _generate_ntb() -> str:
        return str(uuid.uuid4()).upper()
    
    @staticmethod
    def _generate_ntpd() -> str:
        return str(uuid.uuid4()).upper()
    
    def _generate_nama_bendahara(self, idbend) -> str:
        if not idbend or idbend == 0:
            return None
        
        row = (
            self.db.query(MasterPegawai.nama)
            .join(MasterBendahara, MasterBendahara.idpegawai == MasterPegawai.idpegawai)
            .filter(MasterBendahara.idbend == idbend)
            .first()
        )
        return row[0] if row else None

    @staticmethod
    def _to_list_dto(
        pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None, bayar=None, model=None
    ) -> PembayaranListItemDTO:
        # Resolve frontend status from transpendataan (not available here, use pen.status)
        try:
            fe_status = PendataanStatus(pen.status).pembayaran_label if pen.status else None
        except ValueError:
            fe_status = pen.status

        return PembayaranListItemDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=wp.objekbadanno or "-",
            pemilik=wp.namabadan or wp.namapemilik or "-",
            jenis=jnskend.jnskend if jnskend else None,
            tgljatuhtempo=pen.tgljatuhtempo,
            skp=pen.nokohir,
            statbayar=pen.statbayar,
            status=fe_status,
            validjr=kohir.validjr if kohir else None,
            validpol=kohir.validpol if kohir else None,
            lokasi=kabkota.akronim if kabkota else None,
            noseri=bayar.keterangan if bayar else None,  # TBD
            idbank=kohir.idbank if kohir else None,
            ntpd=kohir.ntpd,
            kodebayar=kohir.kohirinfo
        )

    @staticmethod
    def _to_detail_dto(
        pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None, bayar=None, model=None,
        pokok_swdkllj=None,
        pembayaran_di: Optional[str] = None,
        namabendahara: Optional[str] = None,
    ) -> PembayaranDetailDTO:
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

        # Tax breakdown
        pkb = pen.tarifpajak or Decimal("0")
        bbnkb = Decimal("0")  # placeholder
        opsen_pkb = pen.opsprov or Decimal("0")
        opsen_bbnkb = pen.opskota or Decimal("0")
        total_provinsi = pkb + bbnkb
        total_opsen = opsen_pkb + opsen_bbnkb
        grand_total_provinsi = total_provinsi + total_opsen

        # Denda breakdown
        denda_pkb = pen.denda or Decimal("0")
        denda_bbnkb = Decimal("0")
        denda_swdkllj = Decimal("0")
        denda_pnbp = Decimal("0")
        total_denda = denda_pkb + denda_bbnkb + denda_swdkllj + denda_pnbp

        # Pajak pokok defaults
        if pokok_swdkllj is None:
            pokok_swdkllj = Decimal("35000")
        pokok_pnbp = Decimal("0")

        total_bayar = grand_total_provinsi + total_denda + pokok_swdkllj + pokok_pnbp

        # Fe status
        try:
            fe_status = PendataanStatus(pen.status).pembayaran_label if pen.status else None
        except ValueError:
            fe_status = pen.status

        return PembayaranDetailDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=wp.objekbadanno or "-",
            pemilik=wp.namabadan or wp.namapemilik or "-",
            alamat=wp.alamat,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            nostnk=wp.nostnkb,
            tglpenetapan=pen.tglpenetapan,
            tgljatuhtempo=pen.tgljatuhtempo,
            masaawal=pen.masaawal,
            masaakhir=pen.masaakhir,
            validjr=kohir.validjr if kohir else None,
            validpol=kohir.validpol if kohir else None,
            pajakprovinsi={
                "pkb": float(pkb),
                "bbnkb": float(bbnkb),
                "opsen_pkb": float(opsen_pkb),
                "opsen_bbnkb": float(opsen_bbnkb),
                "total_provinsi": float(total_provinsi),
                "total_opsen": float(total_opsen),
                "grand_total": float(grand_total_provinsi),
            },
            pajakpokok={
                "pokok_pkb": float(pkb + opsen_pkb),
                "pokok_bbnkb": float(bbnkb + opsen_bbnkb),
                "pokok_swdkllj": float(pokok_swdkllj),
                "pokok_pnbp": float(pokok_pnbp),
                "grand_total": float((pkb + opsen_pkb) + (bbnkb + opsen_bbnkb) + pokok_swdkllj + pokok_pnbp),
            },
            denda={
                "denda_pkb": float(denda_pkb),
                "denda_bbnkb": float(denda_bbnkb),
                "denda_swdkllj": float(denda_swdkllj),
                "denda_pnbp": float(denda_pnbp),
                "total_denda": float(total_denda),
            },
            total_bayar=total_bayar,
            statbayar=pen.statbayar,
            kdflow=pen.kdflow,
            nmflow=flow.nmflow if flow else None,
            lokasi=kabkota.akronim if kabkota else None,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            data_kendaraan=data_kendaraan,
            penetapan_oleh=upt_user.nmupt if upt_user else None,
            pembayaran_di=pembayaran_di,
            status=fe_status,
            kodebayar=kohir.kohirinfo,
            ntpd=kohir.ntpd,
            idbayar=bayar.idbayar if bayar else None,
            model=model.model if model else None,
            guna=guna.guna if guna else None,
            jmlbayar=bayar.jmlbayar if bayar else None,
            nosspd=bayar.nosspd if bayar else None,
            penyetor=bayar.namapenyetor if bayar else None,
            bendahara=namabendahara if namabendahara else None,
            ketuaupt=upt.kepala if upt else None,
        )

    # ------------------------------------------------------------------
    # LIST
    # ------------------------------------------------------------------

    def get_pembayaran_list(
        self,
        nopol: Optional[str] = None,
        nokohir: Optional[str] = None,
        nomor_lama: Optional[str] = None,
        nama_pemilik: Optional[str] = None,
        tglpenetapan: Optional[str] = None,
        tgljatuhtempo: Optional[str] = None,
        tglbayar: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PembayaranListItemDTO]:
        query = self._base_query()

        # Filter: status IN ('SKP_KETETAPAN', 'KB') — ready for payment or already paid
        query = query.filter(
            TransPenetapan.status.in_([
                PendataanStatus.SKP_KETETAPAN.value,
                PendataanStatus.KB.value,
                PendataanStatus.NTPD.value,
            ])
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

        if nokohir:
            if is_match:
                query = query.filter(TransPenetapan.nokohir == nokohir)
            else:
                query = query.filter(TransPenetapan.nokohir.ilike(f"%{nokohir}%"))

        if tglpenetapan:
            query = query.filter(TransPenetapan.tglpenetapan == tglpenetapan)

        if tgljatuhtempo:
            query = query.filter(TransPenetapan.tgljatuhtempo == tgljatuhtempo)

        if tglbayar:
            query = query.filter(TransPenetapan.tglbayar == tglbayar)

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

    def get_pembayaran_detail(
        self,
        idpenetapan: int,
        current_user: Optional[str] = None,
        is_calculate_all_skp: bool = False,
    ) -> Optional[PembayaranDetailDTO]:
        row = (
            self._base_query()
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not row:
            return None

        # Unpack to get wp for hitung_swdkllj
        pen, kohir, wp, bayar, pendapatan = row[0], row[1], row[2], row[10], row[9]

        # Calculate months from masaawal/masaakhir
        months = 12
        if pen.masaawal and pen.masaakhir:
            delta = (pen.masaakhir.year - pen.masaawal.year) * 12 + (pen.masaakhir.month - pen.masaawal.month)
            if delta > 0:
                months = delta

        swdkllj, nm_swd = self.hitung_swdkllj(wp, months=months)
        pembayaran_di = self._resolve_upt_name_by_userid(current_user)
        detail = self._to_detail_dto(
            *row,
            pokok_swdkllj=swdkllj,
            pembayaran_di=pembayaran_di,
        )

        # pkb
        pkb_detail = dict(
            tanggal=None,
            tbp=bayar.tglbayar if bayar else None,
            jenis=pendapatan.nmjnspendapatan,
            pokok=pen.tarifpajak,
            denda=pen.denda,
            noseri=bayar.keterangan if bayar else None,
        )

        # swdkljj
        swdkllj_detail = dict(
            tanggal=None,
            tbp=bayar.tglbayar if bayar else None,
            jenis=nm_swd if nm_swd else "",
            pokok=swdkllj,
            denda=Decimal("0"),
            noseri=bayar.keterangan if bayar else None,
        )
        detail.pajakdetail = [pkb_detail, swdkllj_detail]

        if not is_calculate_all_skp:
            detail
            return detail

        all_rows = (
            self._base_query()
            .filter(
                MasterWp.idwp == wp.idwp,
                TransPenetapan.status == PendataanStatus.SKP_KETETAPAN.value,
            )
            .all()
        )
        if not all_rows:
            return detail

        total_pkb = Decimal("0")
        total_opsen_pkb = Decimal("0")
        total_opsen_bbnkb = Decimal("0")
        total_denda_pkb = Decimal("0")
        total_pokok_swdkllj = Decimal("0")
        total_pokok_pnbp = Decimal("0")

        for aggregate_row in all_rows:
            aggregate_pen = aggregate_row[0]
            aggregate_wp = aggregate_row[2]

            aggregate_months = 12
            if aggregate_pen.masaawal and aggregate_pen.masaakhir:
                aggregate_delta = (
                    (aggregate_pen.masaakhir.year - aggregate_pen.masaawal.year) * 12
                    + (aggregate_pen.masaakhir.month - aggregate_pen.masaawal.month)
                )
                if aggregate_delta > 0:
                    aggregate_months = aggregate_delta
            swdkllj, _ = self.hitung_swdkllj(aggregate_wp, months=aggregate_months)
            total_pkb += aggregate_pen.tarifpajak or Decimal("0")
            total_opsen_pkb += aggregate_pen.opsprov or Decimal("0")
            total_opsen_bbnkb += aggregate_pen.opskota or Decimal("0")
            total_denda_pkb += aggregate_pen.denda or Decimal("0")
            total_pokok_swdkllj += swdkllj

        total_provinsi = total_pkb
        total_opsen = total_opsen_pkb + total_opsen_bbnkb
        grand_total_provinsi = total_provinsi + total_opsen
        total_denda = total_denda_pkb
        total_bayar = grand_total_provinsi + total_denda + total_pokok_swdkllj + total_pokok_pnbp

        detail.pajakprovinsi = {
            "pkb": float(total_pkb),
            "bbnkb": 0.0,
            "opsen_pkb": float(total_opsen_pkb),
            "opsen_bbnkb": float(total_opsen_bbnkb),
            "total_provinsi": float(total_provinsi),
            "total_opsen": float(total_opsen),
            "grand_total": float(grand_total_provinsi),
        }
        detail.pajakpokok = {
            "pokok_pkb": float(total_pkb + total_opsen_pkb),
            "pokok_bbnkb": float(total_opsen_bbnkb),
            "pokok_swdkllj": float(total_pokok_swdkllj),
            "pokok_pnbp": float(total_pokok_pnbp),
            "grand_total": float(
                (total_pkb + total_opsen_pkb) + total_opsen_bbnkb + total_pokok_swdkllj + total_pokok_pnbp
            ),
        }
        detail.denda = {
            "denda_pkb": float(total_denda_pkb),
            "denda_bbnkb": 0.0,
            "denda_swdkllj": 0.0,
            "denda_pnbp": 0.0,
            "total_denda": float(total_denda),
        } 
        detail.total_bayar = total_bayar

        return detail

    # ------------------------------------------------------------------
    # VALIDASI POLISI
    # ------------------------------------------------------------------

    def validasi_polisi(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> ValidasiResponse:
        # Check kdgroup
        kdgroup = self._get_user_kdgroup(current_user)
        if kdgroup != "polisi":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only users with kdgroup='polisi' can validate Polisi.",
            )

        pen = (
            self.db.query(TransPenetapan)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )

        if pen.status not in (PendataanStatus.SKP.value, PendataanStatus.SKP_KETETAPAN.value):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Record status must be SKP or SKP_KETETAPAN for Polisi validation.",
            )

        kohir = (
            self.db.query(TransDataKohir)
            .filter(TransDataKohir.idkohir == pen.idkohir)
            .first()
        )
        if not kohir:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="TransDataKohir record not found.",
            )
        if kohir.validpol == "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Polisi validation already completed.",
            )

        now = datetime.now()
        kohir.validpol = "1"
        kohir.validpolby = current_user
        kohir.updated_by = current_user
        kohir.updated_at = now

        self.db.commit()
        self.db.refresh(kohir)

        return ValidasiResponse(
            idpenetapan=idpenetapan,
            field="validpol",
            value="1",
            validated_by=current_user,
        )

    # ------------------------------------------------------------------
    # PROCESS PEMBAYARAN
    # ------------------------------------------------------------------

    def process_pembayaran(
        self,
        request: ProcessPembayaranRequest,
        current_user: str,
    ) -> ProcessPembayaranResponse:
        root_row = self._get_penetapan_with_kohir(request.idpenetapan)
        if not root_row:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )
        pen, kohir, wpdata, wp = root_row

        if pen.idkohir != request.idkohir:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Request idkohir does not match the selected penetapan.",
            )

        target_rows = [(pen, kohir, wpdata, wp)]
        if request.is_calculate_all_skp:
            target_rows = self._get_all_skp_ketetapan_by_idwp(wpdata.idwp)

        if not target_rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No SKP_KETETAPAN records found for this wajib pajak.",
            )

        for target_pen, target_kohir, _, target_wp in target_rows:
            self._validate_process_pembayaran_prerequisites(target_pen, target_kohir)

        now = datetime.now()
        kode_kabkota = self._resolve_target_rows_kode_kabkota(target_rows)
        incremental = self._get_next_kode_bayar_increment(kode_kabkota)
        kode_bayar = self._generate_kode_bayar(
            kode_kabkota,
            incremental,
            now,
        )

        next_idbayar = self._get_next_transpembayaran_idbayar()
        tglbayar_ts = datetime.combine(request.tglbayar, now.time())

        for target_pen, target_kohir, _, target_wp in target_rows:
            target_jmlbayar = request.jmlbayar
            aggregate_months = 12
            if target_pen.masaawal and target_pen.masaakhir:
                aggregate_delta = (
                    (target_pen.masaakhir.year - target_pen.masaawal.year) * 12
                    + (target_pen.masaakhir.month - target_pen.masaawal.month)
                )
                if aggregate_delta > 0:
                    aggregate_months = aggregate_delta
            swd, _ = self.hitung_swdkllj(target_wp, months=aggregate_months)
            if request.is_calculate_all_skp:
                target_jmlbayar = self._calculate_penetapan_amount(target_pen, swd)
            self._apply_pembayaran_update(
                pen=target_pen,
                kohir=target_kohir,
                jmlbayar=target_jmlbayar,
                kode_bayar=kode_bayar,
                current_user=current_user,
                now=now,
                swd=swd
            )

            # Write payment journal row for each processed kohir.
            nokohir_value = (target_pen.nokohir or "").strip()
            if not nokohir_value:
                nokohir_value = str(target_kohir.idkohir)

            namapenyetor_value = (
                (wp.namabadan or wp.namapemilik or current_user or "-").strip() or "-"
            )
            keterangan_value = f"process_pembayaran by {current_user}".strip() or "process_pembayaran"

            self.db.add(
                TransPembayaran(
                    idbayar=next_idbayar,
                    nokohir=nokohir_value[:30],
                    nourut=self._get_next_transpembayaran_nourut(target_kohir.idkohir),
                    idkohir=target_kohir.idkohir,
                    tglbayar=tglbayar_ts,
                    jmlbayar=target_jmlbayar,
                    jmlbayardenda=(target_pen.denda or Decimal("0")),
                    transaksi="T",
                    nosspd="",
                    ssrdupt=None,
                    namapenyetor=namapenyetor_value[:256],
                    sts=None,
                    stsdenda=None,
                    keterangan=(request.noseri or ""),
                    idbend=(request.idbendahara or 0),
                    created_by=current_user,
                    updated_by=current_user,
                )
            )
            next_idbayar += 1

        self.db.commit()

        return ProcessPembayaranResponse(
            idpenetapan=pen.idpenetapan,
            kodebayar=kode_bayar,
            tglbayar=request.tglbayar,
            jmlbayar=request.jmlbayar,
            statbayar="0",
        )

    # ------------------------------------------------------------------
    # BATAL PEMBAYARAN
    # ------------------------------------------------------------------

    def batal_pembayaran(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> None:
        pen = (
            self.db.query(TransPenetapan)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )
        if not pen.status or pen.status != PendataanStatus.KB.value:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Payment has not been processed yet.",
            )

        now = datetime.now()

        # All plates revert to SKP_KETETAPAN (ketetapan is required for all)
        revert_status = PendataanStatus.SKP_KETETAPAN.value

        # Revert transpenetapan
        pen.statbayar = "0"
        pen.tglbayar = None
        pen.jmlbayar = None
        pen.status = revert_status
        pen.updated_by = current_user
        pen.updated_at = now

        # Revert transpendataan status
        pendataan = self._resolve_pendataan(pen.idwpdata)
        if pendataan:
            pendataan.status = revert_status
            pendataan.updated_by = current_user
            pendataan.updated_at = now

        # Delete associated TransPembayaran record
        self.db.query(TransPembayaran).filter(TransPembayaran.idkohir == pen.idkohir).delete()

        self.db.commit()

    def hitung_swdkllj(self, wp: MasterWp, months: int = 12) -> tuple[Decimal, str]:
        """
        Calculate SWDKLLJ tariff by looking up:
          1. wp.jnskendid → JnsKendaraan.jnsjrid
          2. jnsjrid → JnsJr.keterangan
          3. JnsJr.keterangan == JnsTarif.nmjnstarif → kdjnstarif
          4. MasterTarif filter by kdjnstarif AND namatarif = 'MM bulan'
          5. Return mastertarif.nilaitarif, else default 0
        """
        from app.infrastructure.orm.models import JnsJr, JnsTarif, MasterTarif

        default = Decimal("0")

        if not wp or not wp.jnskendid:
            return default, None

        # Step 1: wp.jnskendid → JnsKendaraan → jnsjrid
        jns_kend = (
            self.db.query(JnsKendaraan)
            .filter(JnsKendaraan.jnskendid == wp.jnskendid)
            .first()
        )
        if not jns_kend or not jns_kend.jnsjrid:
            return default, None

        # Step 2: jnsjrid → JnsJr.keterangan
        jns_jr = (
            self.db.query(JnsJr)
            .filter(JnsJr.jnsjrid == jns_kend.jnsjrid)
            .first()
        )
        if not jns_jr or not jns_jr.keterangan:
            return default, None

        # Step 3: JnsJr.keterangan == JnsTarif.nmjnstarif → kdjnstarif
        jns_tarif = (
            self.db.query(JnsTarif)
            .filter(JnsTarif.nmjnstarif == jns_jr.keterangan)
            .first()
        )
        if not jns_tarif or not jns_tarif.kdjnstarif:
            return default, None
        
        nmtarif = jns_tarif.nmjnstarif

        # Step 4: MasterTarif filter by kdjnstarif AND namatarif = 'MM bulan'
        month_label = f"{months:02d} Bulan"
        tarif = (
            self.db.query(MasterTarif)
            .filter(
                MasterTarif.kdjnstarif == jns_tarif.kdjnstarif,
                MasterTarif.namatarif == month_label,
            )
            .first()
        )
        if tarif and tarif.nilaitarif is not None:
            return Decimal(str(tarif.nilaitarif)), nmtarif

        return default, nmtarif
    
    # ------------------------------------------------------------------
    # Cetak PEMBAYARAN
    # ------------------------------------------------------------------

    def cetak_pembayaran(
        self,
        request: CetakPembayaranRequest,
    ) -> PembayaranDetailDTO:
        row = (
            self._base_query()
            .filter(TransDataKohir.kohirinfo == request.kodebayar)
            .first()
        )
        if not row:
            return None

        # Unpack to get wp for hitung_swdkllj
        pen, kohir, wp, bayar = row[0], row[1], row[2], row[10]

        # Calculate months from masaawal/masaakhir
        months = 12
        if pen.masaawal and pen.masaakhir:
            delta = (pen.masaakhir.year - pen.masaawal.year) * 12 + (pen.masaakhir.month - pen.masaawal.month)
            if delta > 0:
                months = delta

        swdkllj, _ = self.hitung_swdkllj(wp, months=months)

        nama_bendahara = None
        if bayar:
            nama_bendahara = self._generate_nama_bendahara(idbend=bayar.idbend)

        detail = self._to_detail_dto(
            *row,
            pokok_swdkllj=swdkllj,
            namabendahara=nama_bendahara,
        )

        all_rows = (
            self._base_query()
            .filter(
                TransDataKohir.kohirinfo == request.kodebayar,
            )
            .all()
        )
        if not all_rows:
            return detail

        total_pkb = Decimal("0")
        total_opsen_pkb = Decimal("0")
        total_opsen_bbnkb = Decimal("0")
        total_denda_pkb = Decimal("0")
        total_pokok_swdkllj = Decimal("0")
        total_pokok_pnbp = Decimal("0")

        for aggregate_row in all_rows:
            aggregate_pen = aggregate_row[0]
            aggregate_wp = aggregate_row[2]

            aggregate_months = 12
            if aggregate_pen.masaawal and aggregate_pen.masaakhir:
                aggregate_delta = (
                    (aggregate_pen.masaakhir.year - aggregate_pen.masaawal.year) * 12
                    + (aggregate_pen.masaakhir.month - aggregate_pen.masaawal.month)
                )
                if aggregate_delta > 0:
                    aggregate_months = aggregate_delta

            swd, _ = self.hitung_swdkllj(aggregate_wp, months=aggregate_months)

            total_pkb += aggregate_pen.tarifpajak or Decimal("0")
            total_opsen_pkb += aggregate_pen.opsprov or Decimal("0")
            total_opsen_bbnkb += aggregate_pen.opskota or Decimal("0")
            total_denda_pkb += aggregate_pen.denda or Decimal("0")
            total_pokok_swdkllj += swd

        total_provinsi = total_pkb
        total_opsen = total_opsen_pkb + total_opsen_bbnkb
        grand_total_provinsi = total_provinsi + total_opsen
        total_denda = total_denda_pkb
        total_bayar = grand_total_provinsi + total_denda + total_pokok_swdkllj + total_pokok_pnbp

        detail.pajakprovinsi = {
            "pkb": total_pkb,
            "bbnkb": Decimal("0"),
            "opsen_pkb": total_opsen_pkb,
            "opsen_bbnkb": total_opsen_bbnkb,
            "total_provinsi": total_provinsi,
            "total_opsen": total_opsen,
            "grand_total": grand_total_provinsi,
        }
        detail.pajakpokok = {
            "pokok_pkb": total_pkb + total_opsen_pkb,
            "pokok_bbnkb": total_opsen_bbnkb,
            "pokok_swdkllj": total_pokok_swdkllj,
            "pokok_pnbp": total_pokok_pnbp,
            "grand_total": 
                (total_pkb + total_opsen_pkb) + total_opsen_bbnkb + total_pokok_swdkllj + total_pokok_pnbp,
        }
        detail.denda = {
            "denda_pkb": total_denda_pkb,
            "denda_bbnkb": Decimal("0"),
            "denda_swdkllj": Decimal("0"),
            "denda_pnbp": Decimal("0"),
            "denda_opsen_pkb": Decimal("0"),
            "denda_opsen_bbnkb": Decimal("0"),
            "total_denda": total_denda,
        }
        detail.total_bayar = total_bayar
        detail.tglkodebayar = kohir.updated_at.date()

        return detail
    
    # ------------------------------------------------------------------
    # SINKRONISASI PEMBAYARAN
    # ------------------------------------------------------------------

    def sinkronisasi_bank(
        self,
        request: SynchronizePembayaranRequest,
    ) -> None:
        row_all = (
            self.db.query(TransPenetapan, TransDataKohir)
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .filter(TransDataKohir.kohirinfo == request.kodebayar)
            .all()
        )

        now = datetime.now()

        kohirinfo = self._generate_ntb()
        ntpd = self._generate_ntpd()

        if not row_all:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )
        
        for row in row_all:
            pen, kohir = row
            
            # update transkohir
            kohir.kohirinfo = kohirinfo
            kohir.ntpd = ntpd
            kohir.tglntpd = now
        
            if not pen.statbayar or pen.statbayar == "1":
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Payment has been synchronized.",
                )
            
            # Update transpenetapan
            pen.statbayar = "1"
            pen.tglbayar = now
            pen.status = PendataanStatus.NTPD.value

            # Update transpendataan status
            pendataan = self._resolve_pendataan(pen.idwpdata)
            if pendataan:
                pendataan.status = PendataanStatus.NTPD.value

        self.db.commit()

    def update_noseri(
            self, 
            request: UpdateNoseriRequest,
            current_user: str,
    ) -> None:
        bayar = (
            self.db.query(TransPembayaran)
            .filter(TransPembayaran.idbayar == request.idbayar)
            .first()
        )
        if not bayar:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )
        
        now = datetime.now()
        
        bayar.keterangan = request.noseri
        bayar.updated_at = now
        bayar.updated_by = current_user

        self.db.commit()