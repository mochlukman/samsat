import os
from datetime import datetime, date
from decimal import Decimal
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import and_, case, cast, delete, func, or_, select, String, text, true, tuple_
from sqlalchemy.orm import Session, aliased

from app.infrastructure.repositories.payment_history import add_payment, delete_payment, new_history
from app.core.exceptions import PaymentValidationDenied
from app.core.normalization import normalize_kdgroup
from app.infrastructure.repositories.assessment_queries import assessment_components, assessment_pendataan
from app.infrastructure.repositories.ketetapan_repository_impl import KetetapanRepositoryImpl
from app.infrastructure.repositories.penetapan_omzet_view import PENETAPAN_OMZET
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries
from app.services.region_codes import MALUKU_UTARA_KABKOTA_CODES
from app.domain.repositories.pembayaran_repository import PembayaranRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsGuna,
    JnsHist,
    JnsJr,
    JnsKendaraan,
    JnsProgresif,
    MasterBendahara,
    MasterFlow,
    MasterHistory,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKecamatan,
    MasterPegawai,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransactionControl,
    TransPembayaran,
    TransDataKohir,
    TransPendataanDet,
    TransPengajuan,
    TransPenetapan,
    TransStsHistory,
    JnsModel,
)

MasterUptUser = aliased(MasterUpt, flat=True)

from app.schemas.ketetapan_schema import KetetapanDetailDTO
from app.schemas.pembayaran_schema import (
    PaginatedResponse,
    PembayaranCalculationDTO,
    PembayaranDetailDTO,
    PembayaranListItemDTO,
    ProcessPembayaranRequest,
    ProcessPembayaranResponse,
    ValidasiResponse,
    CetakPembayaranRequest,
    SynchronizePembayaranRequest,
    SynchronizePembayaranV2Request,
    SynchronizePembayaranV2Response,
    UpdateNoseriRequest,
)
from app.schemas.pendataan_schema import RecordStatus

import uuid

UNPAID_STATUSES = ("0", "N")


class PembayaranRepositoryImpl(PembayaranRepository):
    KODE_BAYAR_KABKOTA = MALUKU_UTARA_KABKOTA_CODES

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _base_query(self, source_view=None, *, match_component_payment: bool = False):
        """Base joined query used by both list and detail."""
        query = self.db.query(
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
        if source_view is not None:
            # Keep the total row when the requested page has no assessment.
            query = query.select_from(source_view).outerjoin(
                TransPenetapan,
                source_view.c.idpenetapan == TransPenetapan.idpenetapan,
            )
            query = query.outerjoin(
                TransDataKohir,
                TransPenetapan.idkohir == TransDataKohir.idkohir,
            ).outerjoin(
                MasterWpData,
                TransPenetapan.idwpdata == MasterWpData.idwpdata,
            ).outerjoin(
                MasterWp,
                MasterWpData.idwp == MasterWp.idwp,
            )
        else:
            query = query.join(
                TransDataKohir,
                TransPenetapan.idkohir == TransDataKohir.idkohir,
            ).join(
                MasterWpData,
                TransPenetapan.idwpdata == MasterWpData.idwpdata,
            ).join(
                MasterWp,
                MasterWpData.idwp == MasterWp.idwp,
            )

        same_component = TransPenetapan.nokohir == TransPembayaran.nokohir
        if match_component_payment:
            component_match = TransPembayaran.nokohir == func.coalesce(
                func.nullif(func.trim(TransPenetapan.nokohir), ""), cast(TransPenetapan.idkohir, String),
            )
        else:
            component_match = or_(
                TransPenetapan.opsid.is_(None), TransPenetapan.opsid == "",
                same_component,
            )
        payment_match = and_(TransPenetapan.idkohir == TransPembayaran.idkohir, component_match)
        if source_view is not None:
            # The list needs only one serial from payment history for each assessment.
            payment_id = (
                select(TransPembayaran.idbayar)
                .where(payment_match)
                .order_by(TransPembayaran.idbayar)
                .limit(1)
                .correlate(TransPenetapan)
                .scalar_subquery()
            )
            payment_match = TransPembayaran.idbayar == payment_id

        return (
            query
            .outerjoin(TransPembayaran, payment_match)
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterUpt, TransDataKohir.idupt == MasterUpt.idupt)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterKabKota, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(AppUser, AppUser.userid == TransPenetapan.created_by)
            .outerjoin(MasterUptUser, MasterUptUser.idupt == AppUser.idupt)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == func.coalesce(MasterWpData.idjnsd, MasterWp.idjnsd))
            .outerjoin(JnsModel, MasterWp.modelid == JnsModel.modelid)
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
    
    def _payment_targets(self):
        return (
            self.db.query(TransPenetapan, TransDataKohir, MasterWpData, MasterWp)
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
        )

    def _lock_payment_targets(self, query):
        rows = (
            query.order_by(TransPenetapan.idpenetapan)
            .with_for_update(of=TransPenetapan)
            .populate_existing()
            .all()
        )
        # Denda updates take the assessment lock before the kohir lock as well.
        for idkohir in sorted({row[0].idkohir for row in rows}):
            self.db.get(TransDataKohir, idkohir, with_for_update=True, populate_existing=True)
        return rows

    @staticmethod
    def _payment_amounts(pen: TransPenetapan) -> tuple[Decimal, Decimal]:
        return (
            (pen.tarifpajak or Decimal("0")) + (pen.kenaikan or Decimal("0")),
            pen.denda or Decimal("0"),
        )

    def _components_by_assessment(self, kohir_ids: set[int]) -> dict[tuple[int, int], set[str]]:
        if not kohir_ids:
            return {}
        rows = self.db.execute(
            select(TransPenetapan.idkohir, TransPenetapan.idpenetapan, MasterFlow,
                   MasterJnsPendapatan.kdrek, TransPendataanDet.transid)
            .select_from(TransPenetapan)
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .outerjoin(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == func.coalesce(
                MasterWpData.idjnsd, MasterWp.idjnsd,
            ))
            .outerjoin(TransPendataanDet, TransPendataanDet.idpenetapan == TransPenetapan.idpenetapan)
            .where(TransPenetapan.idkohir.in_(kohir_ids))
        )
        recorded = {}
        for kohir_id, pen_id, flow, account, transid in rows:
            codes = recorded.setdefault((kohir_id, pen_id, flow, account), set())
            if transid is not None:
                codes.add(transid)

        return {
            (kohir_id, pen_id): assessment_components(flow, account, codes)
            for (kohir_id, pen_id, flow, account), codes in recorded.items()
        }

    def _kohirs_without_pnbp(self, kohir_ids: set[int]) -> set[int]:
        """Only exempt kohirs whose components are all identified and exclude PNBP."""
        assessments = self._components_by_assessment(kohir_ids)
        exempt = {key[0] for key in assessments}
        for (kohir_id, _), components in assessments.items():
            if not components or "pnbp" in components:
                exempt.discard(kohir_id)
        return exempt

    def _validate_process_pembayaran_prerequisites(
        self,
        pen: TransPenetapan,
        kohir: TransDataKohir,
        *, requires_police: bool,
    ) -> None:
        if kohir.validjr != "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"JR validation must be completed before payment for idpenetapan={pen.idpenetapan}.",
            )
        if requires_police and kohir.validpol != "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Polisi validation must be completed before payment for idpenetapan={pen.idpenetapan}.",
            )
        if pen.statbayar not in ("0", "N") or pen.jmlbayar is not None or pen.tglbayar is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Payment already processed for idpenetapan={pen.idpenetapan}.",
            )
        if pen.status == RecordStatus.INACTIVE.value:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Inactive assessment cannot be paid: idpenetapan={pen.idpenetapan}.",
            )

    def _apply_pembayaran_update(
        self,
        pen: TransPenetapan,
        kohir: TransDataKohir,
        jmlbayar: Decimal,
        kode_bayar: str,
        current_user: str,
        now: datetime,
        tglbayar: date,
    ) -> None:
        pen.jmlbayar = jmlbayar
        pen.jmlkurangbayar = None
        pen.statbayar = "1"
        pen.tglbayar = tglbayar
        pen.status = RecordStatus.ACTIVE.value
        pen.updated_by = current_user
        pen.updated_at = now

        kohir.idbank = "1"
        kohir.kohirinfo = kode_bayar
        kohir.updated_by = current_user
        kohir.updated_at = now

        pendataan = assessment_pendataan(self.db, pen)
        if pendataan:
            pendataan.status = RecordStatus.ACTIVE.value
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

    def _get_next_transpembayaran_nourut(self, idkohir: int, nokohir: str) -> int:
        latest_nourut = (
            self.db.query(func.max(TransPembayaran.nourut))
            .filter(TransPembayaran.idkohir == idkohir, TransPembayaran.nokohir == nokohir)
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

    def _reserve_payment_numbers(self, counter_id: str, count: int, now: datetime) -> int:
        counter = self.db.get(TransactionControl, counter_id, with_for_update=True, populate_existing=True)
        if counter is None:
            raise HTTPException(status.HTTP_409_CONFLICT, f"Counter {counter_id} belum tersedia.")
        first_number = counter.lastnum + 1
        last_number = counter.lastnum + count
        if last_number > 999999:
            raise HTTPException(status.HTTP_409_CONFLICT, f"Counter {counter_id} sudah mencapai batas.")
        counter.lastnum = last_number
        counter.lastdate = now.replace(tzinfo=None)
        return first_number

    @staticmethod
    def _payment_nokohir(assessment: TransPenetapan) -> str:
        return (assessment.nokohir or "").strip() or str(assessment.idkohir)

    def _payment_entries(self, assessments):
        return self.db.query(TransPembayaran).filter(
            tuple_(TransPembayaran.idkohir, TransPembayaran.nokohir).in_([
                (assessment.idkohir, self._payment_nokohir(assessment)) for assessment in assessments
            ]),
        )

    @staticmethod
    def _generate_kode_bayar(kode_kabkota: str, incremental: str, generated_at: datetime) -> str:
        """Generate a 16-digit payment code: 20 + kabkota + incremental + HHmm."""
        hhmm = generated_at.strftime("%H%M")
        return f"20{kode_kabkota}{incremental}{hhmm}"
    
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
    def _payment_status_expression():
        nokohir = func.coalesce(
            func.nullif(func.trim(TransPenetapan.nokohir), ""), cast(TransPenetapan.idkohir, String),
        )
        matching_payments = select(1).select_from(TransPembayaran).where(
            TransPembayaran.idkohir == TransPenetapan.idkohir,
            TransPembayaran.nokohir == nokohir,
        ).correlate(TransPenetapan)
        has_sts_history = select(1).select_from(TransStsHistory).where(
            TransStsHistory.idkohir == TransPenetapan.idkohir,
            TransStsHistory.nokohir == nokohir,
            or_(TransStsHistory.sts.is_not(None), TransStsHistory.stsdenda.is_not(None)),
        ).correlate(TransPenetapan).exists()
        # Imported SetoranHist rows can carry their STS only in transpembayaran.
        has_payment_sts = matching_payments.where(
            or_(TransPembayaran.sts != "", TransPembayaran.stsdenda != ""),
        ).exists()
        return case(
            (or_(has_sts_history, has_payment_sts), "SSPD"),
            (~matching_payments.exists(), "-"),
            (TransDataKohir.ntpd.is_(None), "KB"),
            else_="NTPD",
        ).label("payment_status")

    @staticmethod
    def _to_list_dto(
        pen,
        kohir,
        wp,
        flow,
        upt,
        guna,
        kabkota,
        jnskend,
        upt_user,
        jnspendapatan=None,
        bayar=None,
        model=None,
        *,
        payment_status: str,
        view_nopol=None,
        view_namabadan=None,
        view_namapemilik=None,
        vwvjr=None,
        vwvpol=None,
    ) -> PembayaranListItemDTO:
        return PembayaranListItemDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=(wp.objekbadanno if wp else None) or view_nopol or "-",
            pemilik=(
                (wp.namabadan if wp else None)
                or (wp.namapemilik if wp else None)
                or view_namabadan
                or view_namapemilik
                or "-"
            ),
            jenis=jnskend.jnskend if jnskend else None,
            tgljatuhtempo=pen.tgljatuhtempo,
            skp=pen.nokohir,
            statbayar=pen.statbayar,
            allow_calculate=pen.statbayar in UNPAID_STATUSES,
            status=payment_status,
            validjr=vwvjr,
            validpol=vwvpol,
            police_approved=bool(kohir and kohir.validpol == "1"),
            lokasi=kabkota.akronim if kabkota else None,
            noseri=bayar.keterangan if bayar and not bayar.keterangan.endswith("00000000") else None,
            idbank=kohir.idbank if kohir else None,
            ntpd=kohir.ntpd if kohir else None,
            kodebayar=kohir.kohirinfo if kohir else None
        )

    def _payment_component(self, pen, flow, revenue) -> str:
        recorded = set(self.db.scalars(
            select(TransPendataanDet.transid).where(TransPendataanDet.idpenetapan == pen.idpenetapan)
        ))
        components = assessment_components(flow, revenue.kdrek if revenue else None, recorded)
        if "bbn" in components and "pkb" not in components:
            return "bbn"
        if "swd" in components:
            return "swd"
        if "pnbp" in components:
            return "pnbp"
        return "pkb"

    def _to_detail_dto(
        self, pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None, bayar=None, model=None,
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
            "idwp": wp.idwp,
            "kdplat": wp.kdplat,
            "idmerk": wp.idmerk,
            "kendke": wp.kendke,
            "kodebbm": wp.kodebbm,
            "kdguna": wp.kdguna,
            "nopollama": wp.nopollama,
            "tglstnk": wp.tglstnk,
            "tglmutasi": wp.tglmutasi,
        }

        # Fe status
        try:
            fe_status = RecordStatus.label(pen.status) if pen.status is not None else None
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
            tglntpd=kohir.tglntpd,
            skrupt=kohir.skrupt,
            idbayar=bayar.idbayar if bayar else None,
            model=model.model if model else None,
            guna=guna.guna if guna else None,
            jmlbayar=bayar.jmlbayar if bayar else None,
            nosspd=bayar.nosspd if bayar else None,
            penyetor=bayar.namapenyetor if bayar else None,
            bendahara=namabendahara if namabendahara else None,
            ketuaupt=upt.kepala if upt else None,
        )

    def _apply_legacy_detail_context(self, detail: PembayaranDetailDTO, wp, guna, jnskend) -> None:
        detail.nopol_tampil = detail.nopol
        if wp.objekbadanno == str(wp.idwp):
            history = self.db.execute(
                select(MasterHistory.objekbadanno, JnsHist.nmhist)
                .outerjoin(JnsHist, JnsHist.kdhist == MasterHistory.kdhist)
                .where(MasterHistory.idwp == wp.idwp)
                .order_by(MasterHistory.dateupdhist.desc().nulls_last(), MasterHistory.idhistory.desc())
                .limit(1)
            ).first()
            if history:
                detail.nopol_tampil = " ".join(part for part in history if part)

        if wp.idmerk and wp.tipe and wp.tahunbuat and wp.jnskendid:
            tariff = TaxTariffQueries(self.db).get_vehicle_tariff(
                wp.idmerk, wp.tipe, wp.tahunbuat, wp.jnskendid,
            )
            if tariff:
                detail.namatarif = tariff.namatarif

        detail.progresif = self._legacy_progressive_rate(wp, guna, jnskend)

    def _legacy_progressive_rate(self, wp, guna, jnskend) -> Decimal:
        zero = Decimal("0")
        if (
            (wp.kendke or 0) <= 1 or wp.kdplat != "H" or wp.insidentil not in ("0", "N")
            or wp.objekbadanno == str(wp.idwp) or not guna or guna.progresif is None or not jnskend
        ):
            return zero

        roda = self.db.scalar(select(JnsJr.roda).where(JnsJr.jnsjrid == jnskend.jnsjrid))
        if roda not in (2, 4):
            return zero
        has_pkb = self.db.scalar(select(
            select(1)
            .select_from(MasterWpData)
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .where(MasterWpData.idwp == wp.idwp, MasterJnsPendapatan.kdrek.like("4.1.1.01%"))
            .exists()
        ))
        if not has_pkb:
            return zero

        rate_column = JnsProgresif.progresifr2 if roda == 2 or wp.jnskendid == "A04" else JnsProgresif.progresifr4
        rate = self.db.scalar(select(rate_column).where(JnsProgresif.kdprogresif == wp.kendke))
        if rate is None:
            rate = self.db.scalar(select(func.max(rate_column)))
        return (rate or zero) * guna.progresif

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
        is_skp_lokal: bool = True,
        idupt: Optional[int] = None,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PembayaranListItemDTO]:
        omzet = PENETAPAN_OMZET.c
        query = (
            select(omzet.idpenetapan, TransPenetapan.updated_at)
            .select_from(PENETAPAN_OMZET)
            .join(TransPenetapan, omzet.idpenetapan == TransPenetapan.idpenetapan)
            .filter(omzet.vwins.in_(("N", "Y", "0", "1")), omzet.parentid == 1)
        )

        if is_skp_lokal:
            if idupt is None:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="Pengguna belum memiliki UPT.",
                )

            user_upt = aliased(MasterUpt)
            upt_idkabkota = (
                self.db.query(user_upt.idkabkota)
                .filter(user_upt.idupt == idupt)
                .scalar_subquery()
            )
            qualifying_pengajuan_exists = (
                select(1)
                .select_from(TransPengajuan)
                .where(
                    TransPengajuan.idwp == omzet.wpid,
                    TransPengajuan.updated_at < omzet.tglbayar,
                    TransPengajuan.idkabkota == upt_idkabkota,
                )
                .exists()
            )
            query = query.outerjoin(
                MasterKecamatan,
                MasterKecamatan.idkecamatan == omzet.lokasikend,
            )
            query = query.filter(
                or_(
                    MasterKecamatan.idkabkota == upt_idkabkota,
                    qualifying_pengajuan_exists,
                ),
            )

        if nopol:
            if is_match:
                query = query.filter(omzet.objekbadanno == nopol)
            else:
                query = query.filter(omzet.objekbadanno.ilike(f"%{nopol}%"))

        if nomor_lama:
            query = query.join(MasterWp, MasterWp.idwp == omzet.wpid)
            if is_match:
                query = query.filter(MasterWp.nopollama == nomor_lama)
            else:
                query = query.filter(MasterWp.nopollama.ilike(f"%{nomor_lama}%"))

        if nama_pemilik:
            if is_match:
                query = query.filter(
                    or_(
                        omzet.namabadan == nama_pemilik,
                        omzet.namapemilik == nama_pemilik,
                    )
                )
            else:
                query = query.filter(
                    or_(
                        omzet.namabadan.ilike(f"%{nama_pemilik}%"),
                        omzet.namapemilik.ilike(f"%{nama_pemilik}%"),
                    )
                )

        if nokohir:
            if is_match:
                query = query.filter(omzet.nokohir == nokohir)
            else:
                query = query.filter(omzet.nokohir.ilike(f"%{nokohir}%"))

        if tglpenetapan:
            query = query.filter(omzet.tglpenetapan == tglpenetapan)

        if tgljatuhtempo:
            query = query.filter(omzet.tgljatuhtempo == tgljatuhtempo)

        if tglbayar:
            query = query.filter(omzet.tglbayar == tglbayar)

        # The list represents the shared kohir, while each component has its own NoKohir.
        ranked = query.add_columns(
            func.row_number().over(
                partition_by=TransPenetapan.idkohir,
                order_by=(TransPenetapan.updated_at.desc(), omzet.idpenetapan.asc()),
            ).label("position"),
        ).subquery()
        # Count and paginate the same representatives before reading their display fields.
        transactions = (
            select(ranked.c.idpenetapan, ranked.c.updated_at)
            .where(ranked.c.position == 1)
            .cte("pembayaran_transactions")
            .prefix_with("MATERIALIZED")
        )
        total = select(func.count().label("total")).select_from(transactions).subquery()
        page_rows = (
            select(transactions)
            .order_by(transactions.c.updated_at.desc(), transactions.c.idpenetapan.asc())
            .offset((page - 1) * limit)
            .limit(limit)
            .subquery()
        )
        page_details = (
            select(
                total.c.total, page_rows.c.idpenetapan, page_rows.c.updated_at,
                omzet.objekbadanno, omzet.namabadan, omzet.namapemilik, omzet.vwvjr, omzet.vwvpol,
            )
            .select_from(total)
            .outerjoin(page_rows, true())
            .outerjoin(PENETAPAN_OMZET, omzet.idpenetapan == page_rows.c.idpenetapan)
            .subquery("pembayaran_page")
        )
        results = (
            self._base_query(source_view=page_details)
            .add_columns(
                page_details.c.objekbadanno, page_details.c.namabadan, page_details.c.namapemilik,
                page_details.c.vwvjr, page_details.c.vwvpol, self._payment_status_expression(),
                page_details.c.total,
            )
            .order_by(page_details.c.updated_at.desc(), page_details.c.idpenetapan.asc())
            .all()
        )

        exempt = self._kohirs_without_pnbp({row[0].idkohir for row in results if row[0] is not None})
        items = [
            self._to_list_dto(
                *row[:12],
                payment_status=row.payment_status,
                view_nopol=row[12],
                view_namabadan=row[13],
                view_namapemilik=row[14],
                vwvjr=row.vwvjr,
                vwvpol="Valid" if row[0].idkohir in exempt else row.vwvpol,
            )
            for row in results if row[0] is not None
        ]
        return PaginatedResponse(total=results[0].total, page=page, limit=limit, data=items)

    def calculate_pembayaran(self, nopol: str) -> list[PembayaranCalculationDTO]:
        omzet = PENETAPAN_OMZET.c
        rows = self.db.execute(
            select(omzet.idkohir, omzet.harusbayar, omzet.vwvjr.label("validjr"), omzet.vwvpol.label("validpol"))
            .where(omzet.objekbadanno == nopol, omzet.statbayar.in_(UNPAID_STATUSES))
            .order_by(omzet.idkohir, omzet.idpenetapan)
        ).mappings().all()
        exempt = self._kohirs_without_pnbp({row.idkohir for row in rows})
        return [
            PembayaranCalculationDTO(**dict(row, validpol="Valid" if row.idkohir in exempt else row.validpol))
            for row in rows
        ]

    # ------------------------------------------------------------------
    # DETAIL
    # ------------------------------------------------------------------

    def get_pembayaran_detail(
        self,
        idpenetapan: int,
        current_user: Optional[str] = None,
        is_calculate_all_skp: bool = False,
    ) -> Optional[PembayaranDetailDTO]:
        query = self._base_query(match_component_payment=True).add_columns(self._payment_status_expression()).order_by(
            TransPenetapan.idpenetapan,
            TransPembayaran.tglbayar.desc().nulls_last(),
            TransPembayaran.idbayar.desc(),
        )
        row = query.filter(TransPenetapan.idpenetapan == idpenetapan).first()
        if not row:
            return None

        pen, kohir, wp = row[:3]
        police_valid = kohir.validpol == "1" or pen.idkohir in self._kohirs_without_pnbp({pen.idkohir})
        if kohir.validjr != "1" or not police_valid:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Data SKP {pen.idkohir} belum divalidasi",
            )

        detail = self._to_detail_dto(
            *row[:12], pembayaran_di=self._resolve_upt_name_by_userid(current_user),
        )
        detail.validpol = "1"
        detail.status = row.payment_status
        self._apply_legacy_detail_context(detail, wp, row[5], row[7])

        summary_ids = {pen.idkohir}
        rows = query.filter(TransPenetapan.idkohir == pen.idkohir).all()
        if is_calculate_all_skp:
            unpaid = query.filter(
                MasterWp.idwp == wp.idwp,
                TransPenetapan.status != RecordStatus.INACTIVE.value,
                TransPenetapan.statbayar.in_(UNPAID_STATUSES),
                TransPenetapan.jmlbayar.is_(None),
            ).all()
            if unpaid:
                rows = unpaid
            elif pen.jmlbayar is not None and kohir.kohirinfo:
                rows = query.filter(TransDataKohir.kohirinfo == kohir.kohirinfo, TransPenetapan.jmlbayar.is_not(None)).all()
                summary_ids = {related[0].idkohir for related in rows}

        if current_user and (pen.jmlbayar is not None or kohir.kohirinfo or kohir.ntpd):
            self._require_receiving_upt(current_user, self.db.scalars(
                select(TransPembayaran).where(TransPembayaran.idkohir.in_(summary_ids))
            ).all())

        # Lunas, JBP, and JBD are independent totals so journal rows cannot multiply the assessments.
        detail.jmlkurangbayar, detail.sudah_dibayar = self.db.execute(
            select(
                func.coalesce(func.sum(TransPenetapan.jmlkurangbayar), 0),
                func.coalesce(func.sum(TransPenetapan.jmlbayar), 0),
            )
            .where(TransPenetapan.idkohir.in_(summary_ids))
        ).one()
        detail.jmlbayar, detail.jmlbayardenda = self.db.execute(
            select(
                func.coalesce(func.sum(TransPembayaran.jmlbayar), 0),
                func.coalesce(func.sum(TransPembayaran.jmlbayardenda), 0),
            ).where(TransPembayaran.idkohir.in_(summary_ids))
        ).one()

        return self._apply_payment_totals(detail, rows or [row])

    def _apply_payment_totals(self, detail: PembayaranDetailDTO, rows) -> PembayaranDetailDTO:
        zero = Decimal("0")
        principal = dict.fromkeys(("pkb", "bbn", "swd", "pnbp"), zero)
        opsen = dict.fromkeys(("pkb", "bbn"), zero)
        denda = dict.fromkeys(("pkb", "bbn", "swd", "pnbp"), zero)
        payment_details = []

        # Payment history can contain multiple entries for one assessment.
        assessments = {}
        for row in rows:
            assessments.setdefault(row[0].idpenetapan, row)
        account_codes = {row[9].kdrek for row in assessments.values() if row[9] and row[9].kdrek}
        receipt_types = {}
        if account_codes:
            for account, revenue_id in self.db.execute(
                select(MasterJnsPendapatan.kdrek, MasterJnsPendapatan.idjnsd)
                .where(MasterJnsPendapatan.kdrek.in_(account_codes), MasterJnsPendapatan.stberharga == "S")
                .order_by(MasterJnsPendapatan.idjnsd)
            ):
                receipt_types.setdefault(account, revenue_id)

        for row in assessments.values():
            assessment, flow, revenue, journal = row[0], row[3], row[9], row[10]
            component = self._payment_component(assessment, flow, revenue)
            amount = assessment.tarifpajak or zero
            city = assessment.opskota or zero
            province = assessment.opsprov or zero
            row_denda = assessment.denda or zero
            kenaikan = assessment.kenaikan or zero
            principal[component] += amount
            if component in opsen:
                opsen[component] += city
                principal[component] -= city
            denda[component] += row_denda + kenaikan

            payment_details.append(dict(
                idpenetapan=assessment.idpenetapan,
                idkohir=assessment.idkohir,
                nokohir=assessment.nokohir,
                idwpdata=assessment.idwpdata,
                idjnsd=revenue.idjnsd if revenue else None,
                kdrek=revenue.kdrek if revenue else None,
                idjnsd_berharga=receipt_types.get(revenue.kdrek) if revenue else None,
                tanggal=assessment.tglbayar,
                tbp=journal.tglbayar if journal else None,
                jenis=revenue.nmjnspendapatan if revenue else "",
                komponen=component,
                pokok=amount,
                denda=row_denda,
                kenaikan=kenaikan,
                jmlbayar=assessment.jmlbayar or zero,
                opsprov=province,
                opskota=city,
                dendaopsprov=assessment.dendaopsprov or zero,
                dendaopskota=assessment.dendaopskota or zero,
                nosspd=journal.nosspd if journal else None,
                noseri=journal.keterangan if journal else None,
            ))
        total_provinsi = principal["pkb"] + principal["bbn"]
        total_opsen = opsen["pkb"] + opsen["bbn"]
        total_pokok = sum(principal.values(), zero) + total_opsen
        total_denda = sum(denda.values(), zero)
        detail.pajakprovinsi = dict(
            pkb=principal["pkb"], bbnkb=principal["bbn"], opsen_pkb=opsen["pkb"], opsen_bbnkb=opsen["bbn"],
            total_provinsi=total_provinsi, total_opsen=total_opsen, grand_total=total_provinsi + total_opsen,
        )
        detail.pajakpokok = dict(
            pokok_pkb=principal["pkb"] + opsen["pkb"], pokok_bbnkb=principal["bbn"] + opsen["bbn"],
            pokok_swdkllj=principal["swd"], pokok_pnbp=principal["pnbp"], grand_total=total_pokok,
        )
        detail.denda = dict(
            denda_pkb=denda["pkb"], denda_bbnkb=denda["bbn"], denda_swdkllj=denda["swd"],
            denda_pnbp=denda["pnbp"], total_denda=total_denda,
        )
        detail.total_bayar = total_pokok + total_denda
        detail.pajakdetail = payment_details
        return detail

    # ------------------------------------------------------------------
    # VALIDASI JR / POLISI
    # ------------------------------------------------------------------

    def _lock_validation_records(self, idpenetapan: int, current_user: str, component: str):
        groups = {"jr": {"jr", "adminjr"}, "polisi": {"polisi", "adminpol"}}
        if self._get_user_kdgroup(current_user) not in groups.get(component, set()):
            raise PaymentValidationDenied()

        # Match payment posting's lock order before checking the shared validation flag.
        kohir_id = select(TransPenetapan.idkohir).where(
            TransPenetapan.idpenetapan == idpenetapan
        ).scalar_subquery()
        rows = self.db.scalars(
            select(TransPenetapan)
            .where(TransPenetapan.idkohir == kohir_id)
            .order_by(TransPenetapan.idpenetapan)
            .with_for_update()
            .execution_options(populate_existing=True)
        ).all()
        pen = next((row for row in rows if row.idpenetapan == idpenetapan), None)
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pembayaran record not found.",
            )

        kohir = self.db.get(TransDataKohir, pen.idkohir, with_for_update=True, populate_existing=True)
        if not kohir:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="TransDataKohir record not found.",
            )
        for row in rows:
            self._require_active_unpaid(row)
        if kohir.kohirinfo or kohir.ntpd or self._payment_entries(rows).first():
            raise HTTPException(409, "Validasi tidak dapat diubah setelah kode bayar diterbitkan.")
        return pen, kohir, rows

    @staticmethod
    def _require_active_unpaid(pen: TransPenetapan) -> None:
        if pen.status == RecordStatus.INACTIVE.value or pen.statbayar not in UNPAID_STATUSES or pen.jmlbayar is not None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Only active, unpaid assessments can be validated.")

    def validasi_jr(self, idpenetapan: int, current_user: str) -> KetetapanDetailDTO:
        if self._get_user_kdgroup(current_user) not in {"jr", "adminjr"}:
            raise PaymentValidationDenied()

        detail = KetetapanRepositoryImpl(self.db).get_ketetapan_detail(idpenetapan, kdgroup="jr")
        # Ketetapan detail returns a zero-charge PKB fallback when SWD is absent.
        if detail is None or not detail.kdrek:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "SWD assessment not found for this kohir.")
        assessments = self.db.scalars(
            select(TransPenetapan).where(
                TransPenetapan.idkohir == detail.idkohir,
                TransPenetapan.idpenetapan.in_({idpenetapan, detail.idpenetapan}),
            )
        )
        for assessment in assessments:
            self._require_active_unpaid(assessment)
        return detail

    def change_validation(
        self, idpenetapan: int, current_user: str, component: str, cancel: bool,
    ) -> ValidasiResponse:
        if component == "polisi" and not cancel:
            return self.validasi_polisi(idpenetapan, current_user)
        pen, kohir, rows = self._lock_validation_records(idpenetapan, current_user, component)
        field, account = ("validjr", "swd") if component == "jr" else ("validpol", "pnbp")
        if (getattr(kohir, field) == "1") != cancel:
            raise HTTPException(409, "Status validasi telah berubah.")
        components = self._components_by_assessment({pen.idkohir})
        # Approval flags belong to the header, so a mixed assessment can be
        # approved or revoked without rewriting its other components' fines.
        targets = [row for row in rows if account in components.get((pen.idkohir, row.idpenetapan), set())]
        if len(targets) != 1:
            raise HTTPException(409, f"Harus ada satu komponen {account.upper()} untuk validasi.")
        setattr(kohir, field, None if cancel else "1")
        setattr(kohir, field + "by", None if cancel else current_user)
        kohir.updated_by = current_user
        kohir.updated_at = datetime.now()
        self.db.commit()
        return ValidasiResponse(idpenetapan=idpenetapan, field=field,
                                value="0" if cancel else "1", validated_by=current_user)

    def validasi_polisi(self, idpenetapan: int, current_user: str) -> ValidasiResponse:
        pen, kohir, rows = self._lock_validation_records(idpenetapan, current_user, "polisi")
        if kohir.validpol == "1":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Polisi validation already completed.",
            )

        components = self._components_by_assessment({pen.idkohir})
        targets = [
            row for row in rows
            if components.get((pen.idkohir, row.idpenetapan)) == {"pnbp"}
        ]
        if not targets:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "PNBP assessment not found for this kohir.")
        if len(targets) > 1:
            raise HTTPException(status.HTTP_409_CONFLICT, "Multiple PNBP assessments found for this kohir.")
        target = targets[0]
        self._require_active_unpaid(target)

        KetetapanRepositoryImpl(self.db).update_denda(
            idpenetapan=target.idpenetapan,
            denda=Decimal("0"),
            tgldenda=datetime.now(),
            current_user=current_user,
        )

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
        try:
            result = self._post_pembayaran(request, current_user)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return result

    def _post_pembayaran(
        self, request: ProcessPembayaranRequest, current_user: str,
    ) -> ProcessPembayaranResponse:
        root_row = self._get_penetapan_with_kohir(request.idpenetapan)
        if not root_row:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Pembayaran record not found.")
        pen, _, wpdata, _ = root_row
        if pen.idkohir != request.idkohir:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Request idkohir does not match the selected penetapan.",
            )
        today = datetime.now().date()
        if pen.tglpenetapan is not None and request.tglbayar < pen.tglpenetapan:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Tanggal bayar tidak boleh sebelum tanggal penetapan.",
            )
        if request.tglbayar > today:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Tanggal bayar tidak boleh setelah hari ini.",
            )

        query = self._payment_targets()
        if request.is_calculate_all_skp:
            query = query.filter(
                MasterWpData.idwp == wpdata.idwp,
                TransPenetapan.status != RecordStatus.INACTIVE.value,
                TransPenetapan.statbayar.in_(UNPAID_STATUSES),
                TransPenetapan.jmlbayar.is_(None),
            )
        else:
            query = query.filter(TransPenetapan.idkohir == request.idkohir)
        target_rows = self._lock_payment_targets(query)
        if not target_rows:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No unpaid SKP found for this wajib pajak.")

        duplicate = self.db.scalar(
            select(func.count(TransDataKohir.idkohir)).where(
                TransDataKohir.idwp == wpdata.idwp,
                TransDataKohir.masaawal.is_not(None), TransDataKohir.masaakhir.is_not(None),
                func.coalesce(TransDataKohir.keterangan, "") == "",
            ).group_by(TransDataKohir.masaawal, TransDataKohir.masaakhir)
            .having(func.count(TransDataKohir.idkohir) > 1).limit(1)
        )
        if duplicate:
            raise HTTPException(409, "Terdapat SKP ganda untuk masa pajak yang sama.")
        if any(row.tglpenetapan and request.tglbayar < row.tglpenetapan for row, *_ in target_rows):
            raise HTTPException(422, "Tanggal bayar mendahului penetapan salah satu SKP.")
        exempt = self._kohirs_without_pnbp({pen.idkohir for pen, kohir, _, _ in target_rows if kohir.validpol != "1"})
        amounts = []
        for assessment, kohir, _, _ in target_rows:
            self._validate_process_pembayaran_prerequisites(
                assessment, kohir, requires_police=assessment.idkohir not in exempt,
            )
            amounts.append(self._payment_amounts(assessment))
        if self._payment_entries([row[0] for row in target_rows]).first():
            raise HTTPException(status.HTTP_409_CONFLICT, "A payment journal already exists for this assessment.")
        total_payment = sum((principal + denda for principal, denda in amounts), Decimal("0"))
        if total_payment <= 0 or request.jmlbayar != total_payment:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "Jumlah bayar tidak sesuai dengan total tagihan.",
            )

        now = datetime.now()
        database_year = os.getenv("PENDATAAN_SPT_DATABASE_YEAR", str(now.year))
        if len(database_year) != 4 or not database_year.isascii() or not database_year.isdecimal():
            raise ValueError("PENDATAAN_SPT_DATABASE_YEAR must be a four-digit year.")
        year_prefix = database_year[-2:]
        kode_kabkota = self._resolve_target_rows_kode_kabkota(target_rows)
        # Holding the NOSSPD lock through commit also serializes journal IDs assigned by this endpoint.
        first_receipt = self._reserve_payment_numbers("NOSSPD", len(target_rows), now)
        billing_number = self._reserve_payment_numbers("KDBYR", 1, now)
        kode_bayar = self._generate_kode_bayar(kode_kabkota, f"{billing_number:06d}", now)
        next_idbayar = self._get_next_transpembayaran_idbayar()
        tglbayar_ts = datetime.combine(request.tglbayar, datetime.min.time())
        serial = request.noseri or f"{request.tglbayar:%y}00000000"
        if request.noseri:
            self._check_serial(serial, wpdata.idwp, request.tglbayar)

        for offset, ((assessment, kohir, _, wp), (principal, denda)) in enumerate(zip(target_rows, amounts)):
            self._apply_pembayaran_update(
                pen=assessment,
                kohir=kohir,
                jmlbayar=principal + denda,
                kode_bayar=kode_bayar,
                current_user=current_user,
                now=now,
                tglbayar=request.tglbayar,
            )
            self.db.flush()
            nokohir = self._payment_nokohir(assessment)
            penyetor = (wp.namabadan or wp.namapemilik or current_user or "-").strip() or "-"
            add_payment(self.db, TransPembayaran(
                idbayar=next_idbayar + offset,
                nokohir=nokohir,
                nourut=self._get_next_transpembayaran_nourut(kohir.idkohir, nokohir),
                idkohir=kohir.idkohir,
                tglbayar=tglbayar_ts,
                jmlbayar=principal,
                jmlbayardenda=denda,
                transaksi="T",
                nosspd=f"T{year_prefix}{first_receipt + offset:06d}",
                namapenyetor=penyetor[:256],
                keterangan=serial,
                idbend=request.idbendahara or 0,
                created_by=current_user,
                updated_by=current_user,
            ))
            self.db.flush()

        # SP_PG_KDBYR clears only the request from the billing office's area.
        area = (
            select(MasterUpt.idkabkota)
            .join(AppUser, AppUser.idupt == MasterUpt.idupt)
            .where(AppUser.userid == current_user)
            .scalar_subquery()
        )
        self.db.execute(delete(TransPengajuan).where(
            TransPengajuan.idwp == wpdata.idwp, TransPengajuan.idkabkota == area
        ))

        return ProcessPembayaranResponse(
            idpenetapan=request.idpenetapan,
            kodebayar=kode_bayar,
            tglbayar=request.tglbayar,
            jmlbayar=total_payment,
            statbayar="1",
        )

    # ------------------------------------------------------------------
    # BATAL PEMBAYARAN
    # ------------------------------------------------------------------

    def _require_receiving_upt(self, current_user: str, entries) -> None:
        user = self.db.get(AppUser, current_user)
        if user and normalize_kdgroup(user.kdgroup or "") == "administrator":
            return
        if not user or not user.idupt or not entries:
            raise HTTPException(403, "UPT penerima pembayaran tidak dapat diverifikasi.")
        for entry in entries:
            if entry.idbend:
                office = self.db.scalar(
                    select(MasterPegawai.idupt).join(MasterBendahara, MasterBendahara.idpegawai == MasterPegawai.idpegawai)
                    .where(MasterBendahara.idbend == entry.idbend)
                )
            else:
                office = self.db.scalar(select(AppUser.idupt).where(AppUser.userid == entry.created_by))
            if office != user.idupt:
                raise HTTPException(403, "Hanya UPT penerima yang dapat memproses pembayaran ini.")

    def batal_pembayaran(
        self,
        idpenetapan: int,
        current_user: str,
    ) -> None:
        root_row = self._get_penetapan_with_kohir(idpenetapan)
        if not root_row:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Pembayaran record not found.")
        selected, kohir = root_row[:2]
        payment_code = kohir.kohirinfo
        query = self._payment_targets()
        if payment_code:
            query = query.filter(TransDataKohir.kohirinfo == payment_code)
        else:
            query = query.filter(TransPenetapan.idkohir == selected.idkohir)
        rows = self._lock_payment_targets(query.filter(TransPenetapan.jmlbayar.is_not(None)))
        if not any(assessment.idpenetapan == idpenetapan for assessment, *_ in rows):
            raise HTTPException(status.HTTP_409_CONFLICT, "Payment has not been processed.")
        if any(
            header.kohirinfo != payment_code or header.ntpd
            or assessment.status == RecordStatus.INACTIVE.value
            or assessment.statbayar not in (*UNPAID_STATUSES, "1")
            for assessment, header, *_ in rows
        ):
            raise HTTPException(status.HTTP_409_CONFLICT, "Payment cannot be cancelled.")

        assessments = [row[0] for row in rows]
        entries = self._payment_entries(assessments)
        journal = entries.with_for_update().all()
        self._require_receiving_upt(current_user, journal)
        payment_keys = [(entry.idkohir, entry.nokohir) for entry in journal]
        has_sts_history = self.db.scalar(
            select(TransStsHistory.nokohir)
            .where(
                tuple_(TransStsHistory.idkohir, TransStsHistory.nokohir).in_(payment_keys),
                or_(TransStsHistory.sts.is_not(None), TransStsHistory.stsdenda.is_not(None)),
            )
            .limit(1)
        )
        if has_sts_history or any(entry.sts or entry.stsdenda for entry in journal):
            raise HTTPException(status.HTTP_409_CONFLICT, "Payment has already been included in STS.")

        now = datetime.now()
        for assessment, header, *_ in rows:
            assessment.statbayar = "0"
            assessment.tglbayar = None
            assessment.jmlbayar = None
            assessment.status = RecordStatus.ACTIVE.value
            assessment.updated_by = current_user
            assessment.updated_at = now
            header.kohirinfo = None
            header.updated_by = current_user
            header.updated_at = now

            pendataan = assessment_pendataan(self.db, assessment)
            if pendataan:
                pendataan.status = RecordStatus.ACTIVE.value
                pendataan.updated_by = current_user
                pendataan.updated_at = now

        for entry in journal:
            delete_payment(self.db, entry)
        self.db.commit()

    # ------------------------------------------------------------------
    # Cetak PEMBAYARAN
    # ------------------------------------------------------------------

    def cetak_pembayaran(
        self,
        request: CetakPembayaranRequest, current_user: str,
    ) -> PembayaranDetailDTO:
        query = (
            self._base_query(match_component_payment=True)
            .filter(TransDataKohir.kohirinfo == request.kodebayar)
            .order_by(TransPenetapan.idpenetapan, TransPembayaran.idbayar.desc())
        )
        row = query.first()
        if not row:
            return None

        self._require_receiving_upt(current_user, self.db.scalars(
            select(TransPembayaran).join(TransDataKohir, TransDataKohir.idkohir == TransPembayaran.idkohir)
            .where(TransDataKohir.kohirinfo == request.kodebayar)
        ).all())
        kohir, bayar = row[1], row[10]
        nama_bendahara = None
        if bayar:
            nama_bendahara = self._generate_nama_bendahara(idbend=bayar.idbend)

        detail = self._to_detail_dto(
            *row,
            namabendahara=nama_bendahara,
        )

        rows = query.all()
        detail.tglkodebayar = kohir.updated_at.date()
        detail = self._apply_payment_totals(detail, rows)
        detail.denda.update(denda_opsen_pkb=Decimal("0"), denda_opsen_bbnkb=Decimal("0"))
        return detail

    # ------------------------------------------------------------------
    # SINKRONISASI PEMBAYARAN
    # ------------------------------------------------------------------

    def sinkronisasi_bank_v2(
        self, request: SynchronizePembayaranV2Request, current_user: str,
    ) -> SynchronizePembayaranV2Response:
        """Confirm the complete billing group atomically, following dbo.SP_PG_PAY."""
        code = request.kodebayar[-16:]
        try:
            headers = self.db.query(TransDataKohir).filter(
                TransDataKohir.kohirinfo == code,
            ).order_by(TransDataKohir.idkohir).populate_existing().with_for_update().all()
            if not headers:
                raise HTTPException(404, "21 KODE BAYAR TIDAK DITEMUKAN")
            if any(header.ntpd for header in headers):
                raise HTTPException(409, "23 TAGIHAN SUDAH DILUNASI")

            # Older payments may only have a journal entry. Prefer history
            # per component so imported payments are never counted twice.
            rows = self.db.execute(text("""
                WITH history AS (
                    SELECT h.idkohir, h.nokohir, h.tglbayar, h.jmlbayar, h.jmlbayardenda
                    FROM transstshistory h
                    WHERE h.idkohir = ANY(:ids)
                    ORDER BY h.idkohir, h.nokohir, h.nourut
                    FOR UPDATE OF h
                ), journal AS (
                    SELECT p.idkohir, p.nokohir, CAST(p.tglbayar AS date) AS tglbayar,
                           p.jmlbayar, p.jmlbayardenda
                    FROM transpembayaran p
                    WHERE p.idkohir = ANY(:ids) AND NOT EXISTS (
                        SELECT 1 FROM history h
                        WHERE h.idkohir = p.idkohir AND h.nokohir = p.nokohir
                    )
                    ORDER BY p.idkohir, p.nokohir, p.nourut
                    FOR UPDATE OF p
                )
                SELECT s.tglbayar, s.jmlbayar, s.jmlbayardenda
                FROM (SELECT * FROM history UNION ALL SELECT * FROM journal) s
                WHERE EXISTS (
                    SELECT 1 FROM vw_penetapanomzet v
                    WHERE v.idkohir = s.idkohir AND v.nokohir = s.nokohir
                      AND v.koderek NOT LIKE '4.9.9.01%'
                )
            """), {"ids": [header.idkohir for header in headers]}).all()
            if not rows:
                raise HTTPException(404, "21 DATA PEMBAYARAN YANG MEMENUHI SYARAT TIDAK DITEMUKAN")
            now = self.db.scalar(select(func.localtimestamp()))
            if any(row.tglbayar != now.date() for row in rows):
                raise HTTPException(422, "22 KODE BAYAR SUDAH EXPIRED")
            total = sum((row.jmlbayar or 0) + (row.jmlbayardenda or 0) for row in rows)
            if total != request.jmlbayar:
                raise HTTPException(422, "24 TOTAL TAGIHAN TIDAK SESUAI")

            counter = self.db.get(TransactionControl, "NTPD", with_for_update=True, populate_existing=True)
            if counter is None:
                raise HTTPException(409, "Counter NTPD belum tersedia.")
            counter.lastnum += 1
            counter.lastdate = now
            # SQL Server SUBSTRING(@kdBayar, 17, 6) on the prefixed 26-digit code.
            serial = (counter.lastnum + int(code[6:12])) % 100000000
            ntpd = f"{now:%y}{serial:08d}"
            bank = {"12345678": "000", "ESPAY": "359"}.get(request.terminal_id, "131")
            for header in headers:
                header.ntpd = ntpd
                header.tglntpd = now.date()
                header.idbank = bank
                header.updated_by = current_user
                header.updated_at = func.now()
            result = SynchronizePembayaranV2Response(
                statuscode="00", statusdesc="SUKSES", kodebayar=code, ntpd=ntpd,
                tglntpd=now.date(), idbank=bank, jmlbayar=request.jmlbayar,
            )
            self.db.commit()
            return result
        except Exception:
            self.db.rollback()
            raise

    def sinkronisasi_bank(
        self,
        request: SynchronizePembayaranRequest,
    ) -> None:
        rows = self._lock_payment_targets(self._payment_targets().filter(
            TransDataKohir.kohirinfo == request.kodebayar,
            TransPenetapan.jmlbayar.is_not(None),
        ))
        if not rows:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Pembayaran record not found.")
        if any(header.kohirinfo != request.kodebayar or header.ntpd for _, header, *_ in rows):
            raise HTTPException(status.HTTP_409_CONFLICT, "Payment has already been synchronized.")

        total = sum((assessment.jmlbayar for assessment, *_ in rows), Decimal("0"))
        if total != request.jmlbayar:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Jumlah bayar tidak sesuai dengan total tagihan.")

        journal = self._payment_entries([row[0] for row in rows]).order_by(
            TransPembayaran.tglbayar, TransPembayaran.idbayar,
        ).all()
        payment_dates = {(entry.idkohir, entry.nokohir): entry.tglbayar.date() for entry in journal}
        now = datetime.now()
        ntpd = self._generate_ntpd()
        for assessment, kohir, *_ in rows:
            kohir.ntpd = ntpd
            kohir.tglntpd = now.date()
            assessment.statbayar = "1"
            if assessment.tglbayar is None:
                key = (assessment.idkohir, self._payment_nokohir(assessment))
                assessment.tglbayar = payment_dates.get(key, now.date())
            assessment.status = RecordStatus.ACTIVE.value

            pendataan = assessment_pendataan(self.db, assessment)
            if pendataan:
                pendataan.status = RecordStatus.ACTIVE.value

        self.db.commit()

    def _check_serial(self, serial: str, idwp: int, paid: date) -> None:
        if not paid or not serial.startswith(paid.strftime("%y")) or serial.endswith("00000000"):
            raise HTTPException(422, "Nomor seri harus diawali tahun bayar dan diakhiri delapan digit bukan nol seluruhnya.")
        # A serial may be shared by all components of a vehicle, so a unique index on journal rows is insufficient.
        if self.db.get_bind().dialect.name == "postgresql":
            self.db.execute(select(func.pg_advisory_xact_lock(int(serial))))
        for model in (TransPembayaran, TransStsHistory):
            other = self.db.scalar(
                select(model.idkohir).join(TransDataKohir, TransDataKohir.idkohir == model.idkohir)
                .where(model.keterangan == serial, TransDataKohir.idwp != idwp).limit(1)
            )
            if other is not None:
                raise HTTPException(409, "Nomor seri sudah digunakan kendaraan lain.")

    def update_noseri(self, request: UpdateNoseriRequest, current_user: str) -> None:
        """Apply SP_HIST_SETOR_EDT to complete SKPs in one transaction."""
        try:
            self._update_noseri(request, current_user)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

    def _update_noseri(self, request: UpdateNoseriRequest, current_user: str) -> None:
        target = request.idkohir
        if request.idbayar is not None:
            owner = self.db.scalar(select(TransPembayaran.idkohir).where(
                TransPembayaran.idbayar == request.idbayar
            ))
            if owner is None:
                raise HTTPException(404, "Pembayaran tidak ditemukan.")
            if target is not None and target != owner:
                raise HTTPException(422, "idbayar tidak sesuai dengan idkohir.")
            target = owner

        if request.all:
            matching_ids = text(
                "SELECT idkohir FROM vw_penetapanomzet WHERE objekbadanno = :nopol"
            ).bindparams(nopol=request.nopol)
            headers = select(TransDataKohir.idkohir).where(
                TransDataKohir.idkohir.in_(matching_ids)
            )
            if request.pg:
                headers = headers.where(TransDataKohir.ntpd == request.ntpd)
            ids = self.db.scalars(headers.order_by(TransDataKohir.idkohir).with_for_update()).all()
        else:
            ids = [target]

        def locked_rows(model):
            return self.db.scalars(
                select(model).where(model.idkohir.in_(ids))
                .order_by(model.idkohir, model.nokohir, model.nourut)
                .with_for_update().execution_options(populate_existing=True)
            ).all()

        payments = locked_rows(TransPembayaran)
        if request.idbayar is not None and not any(p.idbayar == request.idbayar for p in payments):
            raise HTTPException(404, "Pembayaran yang sesuai tidak ditemukan.")
        histories = locked_rows(TransStsHistory)

        def key(row):
            return row.idkohir, row.nokohir, row.nourut

        by_key = {key(row): row for row in histories}
        if len(by_key) != len(histories) or len({key(p) for p in payments}) != len(payments):
            raise HTTPException(409, "Komponen pembayaran duplikat.")

        # History is authoritative for legacy rows. Include older journal-only payments.
        components = dict(by_key)
        for payment in payments:
            components.setdefault(key(payment), payment)
        selected = set()
        for row in components.values():
            if request.all:
                paid = row.tglbayar
                if isinstance(paid, datetime):
                    paid = paid.date()
                if paid != request.tglbayar or not (
                    (row.keterangan or "").endswith("00000000")
                    or (request.noseri_lama and row.keterangan == request.noseri_lama)
                ):
                    continue
            selected.add(row.idkohir)
        if not selected or (target is not None and target not in selected):
            raise HTTPException(404, "Pembayaran yang sesuai tidak ditemukan.")

        owners = set(self.db.scalars(select(TransDataKohir.idwp).where(TransDataKohir.idkohir.in_(selected))))
        if len(owners) != 1 or None in owners:
            raise HTTPException(409, "Nomor seri harus untuk satu kendaraan.")
        for paid in {row.tglbayar for row in components.values() if row.idkohir in selected}:
            self._check_serial(request.noseri, next(iter(owners)), paid)
        now = datetime.now()
        for payment in payments:
            if payment.idkohir in selected and key(payment) not in by_key:
                history = new_history(payment, current_user)
                self.db.add(history)
                histories.append(history)

        for row in [*payments, *histories]:
            if row.idkohir not in selected:
                continue
            row.keterangan = request.noseri
            if request.namapenyetor is not None:
                row.namapenyetor = request.namapenyetor
            row.updated_at = now
            row.updated_by = current_user
            if isinstance(row, TransStsHistory):
                row.userupd = current_user
                row.dateupd = now.date()
