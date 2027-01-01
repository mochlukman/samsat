from datetime import datetime, date
from decimal import Decimal
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import String, case, cast, extract, func, or_, select
from sqlalchemy.orm import Session

from app.core.setoran_policy import editable, locked
from app.domain.repositories.setoran_pajak_repository import SetoranPajakRepository
from app.infrastructure.orm.models import (
    MasterBendahara,
    MasterJnsPendapatan,
    MasterHistory,
    MasterKabKota,
    MasterPegawai,
    MasterRekd,
    MasterUpt,
    MasterWpData,
    TransPembayaran,
    TransPenetapan,
    TransSts,
    TransStsDet,
    TransStsHistory,
    InfoPemda,
)
from app.infrastructure.repositories.penetapan_omzet_view import PENETAPAN_OMZET
from app.infrastructure.repositories.setoran_available_payments import AVAILABLE_PAYMENTS, SELECTED_PAYMENTS
from app.infrastructure.repositories.setoran_upt_view import SETORAN_UPT
from app.schemas.setoran_pajak_schema import (
    AvailablePaymentDTO,
    BendaharaDTO,
    CetakDTO,
    PaginatedResponse,
    PegawaiDTO,
    SaveDetailRequest,
    SaveDetailResponse,
    SetoranPajakCreateRequest,
    SetoranPajakCreateResponse,
    SetoranPajakDetailDTO,
    SetoranPajakListItemDTO,
    SetoranPajakUpdateRequest,
    SetoranPajakUpdateResponse,
    StsDetailItemDTO,
    StsRekapItemDTO,
    UpdateDetailRequest,
    CetakDetailRekapDTO,
    CetakDetailRinciDTO,
    CetakRinciDTO,
    CetakRekapDTO,
)


class SetoranPajakRepositoryImpl(SetoranPajakRepository):
    """Repository implementation for Setoran Pajak (STS) business logic."""

    def __init__(self, db: Session):
        self.db = db

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _resolve_akronim(self, idupt: int) -> str:
        """Resolve city akronim: idupt -> masterupt.idkabkota -> masterkabkota.akronim."""
        row = (
            self.db.query(MasterKabKota.akronim)
            .join(MasterUpt, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .filter(MasterUpt.idupt == idupt)
            .first()
        )
        if not row:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Cannot resolve akronim for the given UPT.",
            )
        return row[0].upper()

    def _generate_nosts(self, tglsts: date, idupt: int) -> str:
        """Generate nosts in format YYYYMMDD/{CITY_UPPERCASE}."""
        akronim = self._resolve_akronim(idupt)
        date_part = tglsts.strftime("%Y%m%d")
        return f"{date_part}/{akronim}"

    def _next_idsts(self) -> int:
        """Generate the next idsts value via MAX(idsts) + 1."""
        current_max = self.db.query(func.coalesce(func.max(TransSts.idsts), 0)).scalar()
        return current_max + 1

    def _next_idstsdet(self) -> int:
        """Generate the next idstsdet value via MAX(idstsdet) + 1."""
        current_max = self.db.query(func.coalesce(func.max(TransStsDet.idstsdet), 0)).scalar()
        return current_max + 1

    def _count_existing_details(self, idsts: int) -> int:
        """Count existing detail records for an STS."""
        return (
            self.db.query(func.count(TransStsDet.idstsdet))
            .filter(TransStsDet.idsts == idsts)
            .scalar()
            or 0
        )

    @staticmethod
    def _number_to_terbilang(n: int) -> str:
        """Convert integer to Indonesian terbilang (number in words)."""
        if n == 0:
            return "Nol Rupiah"

        satuan = [
            "", "Satu", "Dua", "Tiga", "Empat", "Lima",
            "Enam", "Tujuh", "Delapan", "Sembilan", "Sepuluh", "Sebelas",
        ]

        def _terbilang(x: int) -> str:
            if x < 0:
                return "Minus " + _terbilang(-x)
            if x < 12:
                return satuan[x]
            if x < 20:
                return satuan[x - 10] + " Belas"
            if x < 100:
                return satuan[x // 10] + " Puluh" + (" " + _terbilang(x % 10) if x % 10 else "")
            if x < 200:
                return "Seratus" + (" " + _terbilang(x - 100) if x - 100 else "")
            if x < 1000:
                return satuan[x // 100] + " Ratus" + (" " + _terbilang(x % 100) if x % 100 else "")
            if x < 2000:
                return "Seribu" + (" " + _terbilang(x - 1000) if x - 1000 else "")
            if x < 1_000_000:
                return _terbilang(x // 1000) + " Ribu" + (" " + _terbilang(x % 1000) if x % 1000 else "")
            if x < 1_000_000_000:
                return _terbilang(x // 1_000_000) + " Juta" + (" " + _terbilang(x % 1_000_000) if x % 1_000_000 else "")
            if x < 1_000_000_000_000:
                return _terbilang(x // 1_000_000_000) + " Miliar" + (" " + _terbilang(x % 1_000_000_000) if x % 1_000_000_000 else "")
            return _terbilang(x // 1_000_000_000_000) + " Triliun" + (" " + _terbilang(x % 1_000_000_000_000) if x % 1_000_000_000_000 else "")

        result = _terbilang(n).strip()
        return result + " Rupiah"

    @staticmethod
    def _split_kdrek(kdrek: str) -> str:
        return kdrek.replace(".", " ")

    # ------------------------------------------------------------------
    # LIST
    # ------------------------------------------------------------------

    def get_list(
        self,
        tahun: Optional[int] = None,
        idupt: int | tuple[int, ...] | None = None,
        nosts: Optional[str] = None,
        penyetor: Optional[str] = None,
        tglsts: Optional[str] = None,
        kdrek: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
        sort_by: Optional[str] = None,
        sort_dir: Optional[str] = None,
        current_user: str = "sysadmin",
    ) -> PaginatedResponse[SetoranPajakListItemDTO]:
        v = SETORAN_UPT.c
        # The API exposes the employee name, while the view's penyetor is a category.
        query = (
            self.db.query(
                v.headerid.label("idsts"),
                v.nosts,
                v.upt.label("uptd_penyetor"),
                MasterPegawai.nama.label("penyetor"),
                v.tglsetoran.label("tglsts"),
                v.jmlsetoran.label("jumlah"),
                v.kodesb.label("statbayar"),
            )
            .select_from(SETORAN_UPT)
            .outerjoin(MasterBendahara, MasterBendahara.idbend == v.bendaharaid)
            .outerjoin(MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai)
        )

        # Filter by tahun (year of tglsts)
        if tahun:
            query = query.filter(extract("year", v.tglsetoran) == tahun)

        # Filter by UPTD
        if isinstance(idupt, tuple):
            query = query.filter(v.uptid.in_(idupt))
        elif idupt is not None:
            query = query.filter(v.uptid == idupt)

        # Search by nosts
        if nosts:
            if is_match:
                query = query.filter(v.nosts == nosts)
            else:
                query = query.filter(v.nosts.ilike(f"%{nosts}%"))

        # Search by penyetor
        if penyetor:
            if is_match:
                query = query.filter(MasterPegawai.nama == penyetor)
            else:
                query = query.filter(MasterPegawai.nama.ilike(f"%{penyetor}%"))

        # Filter by tglsts
        if tglsts:
            query = query.filter(v.tglsetoran == tglsts)

        # Filter by kdrek (join transstsdet -> masterrekd)
        if kdrek:
            det_subq = (
                self.db.query(TransStsDet.idsts)
                .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == TransStsDet.idjnsd)
                .join(MasterRekd, MasterRekd.kdrek == MasterJnsPendapatan.kdrek)
                .filter(MasterRekd.kdrek.ilike(f"%{kdrek}%") if not is_match else MasterRekd.kdrek == kdrek)
                .distinct()
                .subquery()
            )
            query = query.filter(v.headerid.in_(self.db.query(det_subq.c.idsts)))

        total = query.count()

        # Legacy order, with a stable tie-breaker across pages.
        ascending = sort_dir and sort_dir.lower() == "asc"
        if sort_by == "nosts":
            query = query.order_by(v.nosts.asc() if ascending else v.nosts.desc())
        elif sort_by == "idsts":
            query = query.order_by(v.headerid.asc() if ascending else v.headerid.desc())
        else:
            query = query.order_by(
                v.tglsetoran.asc() if ascending else v.tglsetoran.desc(),
                v.nosts.asc(),
            )
        if sort_by != "idsts":
            query = query.order_by(v.headerid.asc())

        results = query.offset((page - 1) * limit).limit(limit).all()
        items = [SetoranPajakListItemDTO(**row._mapping) for row in results]

        return PaginatedResponse(total=total, page=page, limit=limit, data=items)

    # ------------------------------------------------------------------
    # CREATE STS
    # ------------------------------------------------------------------

    def _serialize_ids(self, key: int):
        # The legacy tables allocate MAX(id) + 1. Serialize writers until commit.
        if self.db.get_bind().dialect.name == "postgresql":
            self.db.execute(select(func.pg_advisory_xact_lock(535453, key)))

    def _validate_bendahara(self, idbend, unit):
        valid = self.db.query(MasterBendahara.idbend).join(
            MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai
        ).filter(
            MasterBendahara.idbend == idbend, MasterPegawai.idupt == unit,
            MasterPegawai.status == "1", MasterBendahara.status == "1",
        ).first()
        if not valid:
            raise HTTPException(422, "Bendahara harus aktif dan sesuai UPT setoran.")

    @staticmethod
    def _validate_date(value):
        if value is None or value > date.today():
            raise HTTPException(422, "Tanggal setoran tidak boleh melewati hari ini.")

    def _editable_header(self, idsts):
        header = self.db.get(TransSts, idsts, with_for_update=True)
        if header is None:
            raise HTTPException(404, "Setoran tidak ditemukan.")
        if not editable(header):
            raise HTTPException(409, "Hanya STS SKPD yang belum final dan tanpa NTPD dapat diubah.")
        return header

    def create_sts(
        self,
        request: SetoranPajakCreateRequest,
        current_user: str,
    ) -> SetoranPajakCreateResponse:
        self._validate_date(request.tglsts)
        self._validate_bendahara(request.idbend, request.idupt)
        nosts = self._generate_nosts(request.tglsts, request.idupt)
        self._serialize_ids(1)

        # Uniqueness check
        existing = (
            self.db.query(TransSts)
            .filter(
                TransSts.nosts == nosts,
                TransSts.idupt == request.idupt,
            )
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="nosts already exist",
            )

        now = datetime.now()

        sts = TransSts(
            idsts=self._next_idsts(),
            idupt=request.idupt,
            idbend=request.idbend,
            nosts=nosts,
            tglsts=request.tglsts,
            keterangan=request.keterangan,
            statbayar="3",  # Legacy SetoranUPTHdr marks SKPD deposits with code 3.
            setorandari=None,
            created_by=current_user,
            created_at=now,
            updated_by=current_user,
            updated_at=now,
        )
        self.db.add(sts)
        self.db.commit()
        self.db.refresh(sts)

        return SetoranPajakCreateResponse(
            idsts=sts.idsts,
            nosts=sts.nosts,
            tglsts=sts.tglsts,
            keterangan=sts.keterangan,
            idupt=sts.idupt,
            idbend=sts.idbend,
            statbayar=sts.statbayar,
            setorandari=sts.setorandari,
        )

    # ------------------------------------------------------------------
    # UPDATE STS
    # ------------------------------------------------------------------

    def update_sts(
        self,
        idsts: int,
        request: SetoranPajakUpdateRequest,
        current_user: str,
    ) -> SetoranPajakUpdateResponse:
        sts = self._editable_header(idsts)
        if request.idupt is not None and request.idupt != sts.idupt:
            raise HTTPException(403, "UPT setoran tidak dapat diubah.")
        if request.idbend is not None and request.idbend != sts.idbend:
            self._validate_bendahara(request.idbend, sts.idupt)
            sts.idbend = request.idbend
        self._validate_date(request.tglsts or sts.tglsts)
        if request.tglsts is not None and request.tglsts != sts.tglsts:
            hist = TransStsHistory
            if self.db.query(hist.nokohir).filter(
                or_(hist.sts == idsts, hist.stsdenda == idsts),
                or_(hist.tglbayar > request.tglsts, hist.tglbayar.is_(None)),
            ).first():
                raise HTTPException(409, "Tanggal setoran mendahului pembayaran terkait.")
            # Preserve the issued NoSTS even when correcting the date.
            sts.tglsts = request.tglsts
        if request.keterangan is not None:
            sts.keterangan = request.keterangan
        now = datetime.now()
        sts.updated_by = current_user
        sts.updated_at = now

        self.db.commit()
        self.db.refresh(sts)

        return SetoranPajakUpdateResponse(
            idsts=sts.idsts,
            nosts=sts.nosts,
            tglsts=sts.tglsts,
            keterangan=sts.keterangan,
        )

    # ------------------------------------------------------------------
    # DELETE STS
    # ------------------------------------------------------------------

    def delete_sts(self, idsts: int, current_user: str) -> None:
        try:
            sts = self.db.get(TransSts, idsts, with_for_update=True)
            if sts is None:
                raise HTTPException(status_code=404, detail="STS record not found.")
            if locked(sts):
                raise HTTPException(409, "STS final atau memiliki NTPD tidak dapat dihapus.")

            # Pokok and Denda on one row may belong to different headers.
            hist = TransStsHistory
            self.db.query(hist).filter(
                or_(hist.sts == idsts, hist.stsdenda == idsts)
            ).update({
                hist.sts: func.nullif(hist.sts, idsts),
                hist.stsdenda: func.nullif(hist.stsdenda, idsts),
                hist.userupd: current_user,
                hist.dateupd: func.current_date(),
                hist.updated_by: current_user,
                hist.updated_at: func.now(),
            }, synchronize_session=False)

            # save_details stores the header ID as text in transpembayaran.
            payment = TransPembayaran
            reference = str(idsts)
            self.db.query(payment).filter(
                or_(payment.sts == reference, payment.stsdenda == reference)
            ).update({
                payment.sts: func.nullif(payment.sts, reference),
                payment.stsdenda: func.nullif(payment.stsdenda, reference),
                payment.updated_by: current_user,
                payment.updated_at: func.now(),
            }, synchronize_session=False)

            self.db.query(TransStsDet).filter(TransStsDet.idsts == idsts).delete()
            self.db.delete(sts)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

    # ------------------------------------------------------------------
    # GET DETAIL
    # ------------------------------------------------------------------

    def get_detail(self, idsts: int) -> SetoranPajakDetailDTO:
        h = SETORAN_UPT.c
        header = self.db.execute(
            select(h.headerid, h.uptid, h.nosts, h.tglsetoran, h.singkatupt,
                   h.penyetor, h.keterangan, h.kodesb, h.jmlsetoran)
            .where(h.headerid == idsts)
        ).one_or_none()
        if header is None:
            raise HTTPException(status_code=404, detail="STS record not found.")

        # Keep separate lines even when multiple revenue types share a prefix.
        code = func.substr(MasterJnsPendapatan.kdrek, 1, 11)
        lines = self.db.execute(
            select(
                TransStsDet.idstsdet,
                code.label("kdrek"),
                MasterJnsPendapatan.nmjnspendapatan.label("jenis_pajak"),
                TransStsDet.nilaists.label("jumlah"),
            )
            .select_from(TransStsDet)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == TransStsDet.idjnsd)
            .where(TransStsDet.idsts == idsts)
            .order_by(code.asc().nulls_first(), TransStsDet.idstsdet)
        ).mappings().all()

        return SetoranPajakDetailDTO(
            idsts=header.headerid,
            idupt=header.uptid,
            nosts=header.nosts,
            tglsts=header.tglsetoran,
            keterangan=header.keterangan,
            uptd_penyetor=header.singkatupt,
            penyetor=header.penyetor,
            statbayar=header.kodesb,
            details=self._get_setoran_rinci(idsts),
            rekap=[StsRekapItemDTO(**line, penyetor=header.penyetor) for line in lines],
            total_setoran=header.jmlsetoran,
        )

    def _get_setoran_rinci(self, idsts: int) -> List[StsDetailItemDTO]:
        v = PENETAPAN_OMZET.c
        hist = TransStsHistory
        matching = select(hist.nokohir).where(or_(hist.sts == idsts, hist.stsdenda == idsts))
        # vw_header exposes the parameter label on migrated databases.
        jr_prefix = select(InfoPemda.paramvalue).where(
            InfoPemda.pemdaid == "jasaraharja"
        ).scalar_subquery()
        old_plate = (
            select(MasterHistory.objekbadanno + "<br />nopol lama")
            .where(MasterHistory.idwp == v.wpid)
            .order_by(MasterHistory.dateupdhist.desc().nulls_last(), MasterHistory.idhistory.desc())
            .limit(1)
            .correlate(PENETAPAN_OMZET)
            .scalar_subquery()
        )
        rows = self.db.execute(
            select(
                v.namabadan.label("nama_pemilik"),
                case(
                    (v.obn == cast(v.wpid, String), func.coalesce(old_plate, "")),
                    else_=v.obn,
                ).label("nopol"),
                v.jenis.label("jenis_kendaraan"),
                v.nokohir,
                v.masaawal,
                cast(v.idkohir, String).label("skp"),
                case(
                    (v.vwopsprov + v.vwopskota == 0, hist.jmlbayar),
                    else_=v.vwopsprov,
                ).label("tarif_pajak"),
                case(
                    (v.vwdendaopsprov + v.vwdendaopskota == 0, hist.jmlbayardenda),
                    else_=v.vwdendaopsprov,
                ).label("denda"),
                hist.keterangan.label("noseri"),
            )
            .select_from(PENETAPAN_OMZET)
            .outerjoin(hist, hist.nokohir == v.nokohir)
            .where(v.koderek.not_like(jr_prefix + "%"), v.nokohir.in_(matching))
            .order_by(v.idkohir.asc().nulls_first(), v.nokohir)
        ).mappings()

        months = ("Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nop", "Des")
        items = []
        for row in rows:
            fields = dict(row)
            start = fields.pop("masaawal")
            items.append(StsDetailItemDTO(
                **fields,
                idstsdet=None,  # History is keyed by NoKohir, not a single STS line.
                masa_stnk=f"{months[start.month - 1]} {start.year}" if start else None,
                urutmp=start.strftime("%Y%m") if start else None,
            ))
        return items

    # ------------------------------------------------------------------
    # AVAILABLE PAYMENTS
    # ------------------------------------------------------------------

    def get_available_payments(self, idsts: int, tglbayar: Optional[str] = None) -> List[AvailablePaymentDTO]:
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

        try:
            filter_date = tglbayar or sts.tglsts
            if isinstance(filter_date, str):
                filter_date = date.fromisoformat(filter_date)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Expected tglbayar in YYYY-MM-DD format.") from exc
        if filter_date is None or filter_date > date.today():
            raise HTTPException(status_code=422, detail="Tanggal bayar wajib diisi dan tidak boleh melewati hari ini.")
        if sts.tglsts is not None and filter_date > sts.tglsts:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Cek data Tanggal STS dan Tanggal Bayar",
            )

        rows = self.db.execute(
            AVAILABLE_PAYMENTS, {"idupt": sts.idupt, "tglbayar": filter_date}
        ).mappings()
        result = []
        for row in rows:
            fields = dict(row)
            start = fields.pop("masaawal")
            kohir = fields.pop("idkohir")
            result.append(AvailablePaymentDTO(
                **fields,
                skp=str(kohir),
                masa_stnk=start.isoformat() if start else None,
            ))
        return result

    # ------------------------------------------------------------------
    # SAVE DETAILS (BULK)
    # ------------------------------------------------------------------

    def save_details(
        self,
        idsts: int,
        request: SaveDetailRequest,
        current_user: str,
    ) -> SaveDetailResponse:
        sts = self._editable_header(idsts)
        self._validate_date(sts.tglsts)

        # A single NoKohir can be deposited as Pokok and Denda independently.
        selected = {}
        for item in request.items:
            if item.tipe not in ("pokok", "denda"):
                raise HTTPException(status_code=422, detail="Expected tipe pokok or denda.")
            parts = selected.setdefault(item.nokohir, set())
            if item.tipe in parts:
                raise HTTPException(status_code=409, detail="Duplicate payment component.")
            parts.add(item.tipe)

        # Lock in the same order as serial updates and cancellations.
        payments = {}
        for payment in self.db.query(TransPembayaran).filter(
            TransPembayaran.nokohir.in_(selected)
        ).order_by(TransPembayaran.nokohir).with_for_update().all():
            if payment.nokohir in payments:
                raise HTTPException(409, "Ambiguous payment for NoKohir.")
            payments[payment.nokohir] = payment

        histories = {}
        for hist in self.db.query(TransStsHistory).filter(
            TransStsHistory.nokohir.in_(selected)
        ).order_by(TransStsHistory.nokohir).with_for_update().all():
            if hist.nokohir in histories:
                raise HTTPException(409, "Ambiguous history for NoKohir.")
            histories[hist.nokohir] = hist

        for item in request.items:
            payment = payments.get(item.nokohir)
            hist = histories.get(item.nokohir)
            if item.idbayar is not None and (not payment or payment.idbayar != item.idbayar):
                raise HTTPException(422, "Payment does not match NoKohir.")
            if payment and hist and (payment.idkohir, payment.nourut) != (hist.idkohir, hist.nourut):
                raise HTTPException(409, "Payment does not match STS history.")
            if not payment and not hist:
                raise HTTPException(404, "Payment not found.")
            field = "sts" if item.tipe == "pokok" else "stsdenda"
            if any(getattr(row, field) is not None for row in (payment, hist) if row):
                raise HTTPException(409, "Payment already assigned to an STS.")

        # Recompute eligibility for all selected payment dates after acquiring locks.
        eligible = {}
        for row in self.db.execute(SELECTED_PAYMENTS, {
            "idupt": sts.idupt, "tglsts": sts.tglsts, "keys": list(selected),
        }).mappings():
            key = (row.nokohir, row.jenis_tarif)
            if key in eligible:
                raise HTTPException(409, "Komponen pembayaran tidak unik.")
            eligible[key] = row
        for item in request.items:
            source = eligible.get((item.nokohir, item.tipe))
            if source is None or item.nokohir not in histories:
                raise HTTPException(409, "Pembayaran tidak tersedia untuk STS ini.")
            if (source.idjnsd, source.jumlah) != (item.idjnsd, item.nilaists):
                raise HTTPException(422, "Rekening atau nominal tidak sesuai pembayaran.")

        self._serialize_ids(2)
        now = datetime.now()
        inserted = 0
        for item in request.items:
            source = eligible[item.nokohir, item.tipe]
            det = TransStsDet(
                idstsdet=self._next_idstsdet(),
                idsts=idsts,
                idjnsd=source.idjnsd,
                nilaists=source.jumlah,
                jenis="N",
                created_by=current_user,
                created_at=now,
                updated_by=current_user,
                updated_at=now,
            )
            self.db.add(det)
            self.db.flush()  # flush to get next id correctly
            inserted += 1

        for nokohir, parts in selected.items():
            payment = payments.get(nokohir)
            hist = histories[nokohir]
            if "pokok" in parts:
                hist.sts = idsts
                if payment:
                    payment.sts = str(idsts)
            if "denda" in parts:
                hist.stsdenda = idsts
                if payment:
                    payment.stsdenda = str(idsts)
            hist.userupd = hist.updated_by = current_user
            hist.dateupd = now.date()
            hist.updated_at = now

        self.db.commit()

        total_details = self._count_existing_details(idsts)

        return SaveDetailResponse(
            idsts=idsts,
            inserted_count=inserted,
            total_details=total_details,
        )

    # ------------------------------------------------------------------
    # UPDATE DETAIL
    # ------------------------------------------------------------------

    def update_detail(
        self,
        idsts: int,
        idstsdet: int,
        request: UpdateDetailRequest,
        current_user: str,
    ) -> None:
        raise HTTPException(403, "Detail pembayaran STS tidak dapat diedit langsung.")

    def delete_detail(self, idsts: int, idstsdet: int) -> None:
        raise HTTPException(403, "Detail pembayaran STS tidak dapat dihapus langsung.")

    def get_bendahara_list(self, unit: int | tuple[int, ...] | None) -> List[BendaharaDTO]:
        query = (
            self.db.query(
                MasterBendahara.idbend,
                MasterPegawai.idupt,
                MasterPegawai.nama,
                MasterBendahara.jabatan,
            )
            .join(MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai)
        )

        query = query.filter(MasterBendahara.status == "1", MasterPegawai.status == "1")
        if unit is not None:
            query = query.filter(MasterPegawai.idupt.in_(unit if isinstance(unit, tuple) else [unit]))

        rows = query.all()
        return [
            BendaharaDTO(idbend=r.idbend, idupt=r.idupt, nama=r.nama, jabatan=r.jabatan)
            for r in rows
        ]

    # ------------------------------------------------------------------
    # PEGAWAI LIST
    # ------------------------------------------------------------------

    def get_pegawai_list(self, unit: int | tuple[int, ...] | None) -> List[PegawaiDTO]:
        query = self.db.query(
            MasterPegawai.idpegawai,
            MasterPegawai.nama,
            MasterPegawai.nip,
        )

        query = query.filter(MasterPegawai.status == "1")
        if unit is not None:
            query = query.filter(MasterPegawai.idupt.in_(unit if isinstance(unit, tuple) else [unit]))
        rows = query.all()
        return [
            PegawaiDTO(idpegawai=r[0], nama=r[1], nip=r[2])
            for r in rows
        ]

    # ------------------------------------------------------------------
    # CETAK DATA
    # ------------------------------------------------------------------

    def get_cetak_data(
        self,
        idsts: int,
        format: str,
        is_add_an: bool,
        user_signature_id: Optional[int],
    ) -> CetakDTO:
        record = (
            self.db.query(TransSts, MasterUpt.nmupt)
            .join(MasterUpt, MasterUpt.idupt == TransSts.idupt)
            .filter(TransSts.idsts == idsts)
            .first()
        )
        if not record:
            raise HTTPException(404, "Setoran tidak ditemukan.")
        sts, nama_upt = record

        sts_details = (
            self.db.query(
                TransStsDet,
                MasterJnsPendapatan,
            )
            .join(
                MasterJnsPendapatan,
                MasterJnsPendapatan.idjnsd == TransStsDet.idjnsd
            )
            .filter(TransStsDet.idsts == idsts)
            .order_by(MasterJnsPendapatan.kdrek.asc())
            .all()
        )

        total_nominal = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
        )

        total_pkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and jns.nmjnspendapatan.upper().startswith("PKB")
        )

        total_denda_pkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and "DENDA PKB" in jns.nmjnspendapatan.upper()
        )

        total_bbnkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and jns.nmjnspendapatan.upper().startswith("BBN")
        )

        total_denda_bbnkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and "DENDA BBN" in jns.nmjnspendapatan.upper()
        )

        # Resolve bendahara info
        bend_row = (
            self.db.query(MasterPegawai.nama, MasterPegawai.nip, MasterPegawai.jabatan, MasterPegawai.pangkat)
            .join(MasterBendahara, MasterBendahara.idpegawai == MasterPegawai.idpegawai)
            .filter(MasterBendahara.idbend == sts.idbend)
            .first()
        )

        nama_bendahara = bend_row[0] if bend_row else None
        nip_bendahara = bend_row[1] if bend_row else None
        jabatan = bend_row[2] if bend_row else None
        pangkat_bendahara = bend_row[3] if bend_row else None

        # Terbilang
        terbilang = self._number_to_terbilang(int(total_nominal))

        user_signature_name = user_signature_nip = None
        user_signature_pangkat = user_signature_jabatan = None
        if format == "sts" and not user_signature_id:
            raise HTTPException(422, "Pilih penandatangan STS.")
        if user_signature_id is not None:
            signer = self.db.query(MasterPegawai).filter(
                MasterPegawai.idpegawai == user_signature_id,
                MasterPegawai.idupt == sts.idupt, MasterPegawai.status == "1",
            ).first()
            if signer is None:
                raise HTTPException(404, "Pegawai aktif tidak ditemukan di UPT setoran.")
            user_signature_name, user_signature_nip = signer.nama, signer.nip
            user_signature_pangkat, user_signature_jabatan = signer.pangkat, signer.jabatan

        kode_rekening_rows = (
            self.db.query(MasterRekd.nmrek, MasterRekd.kdrek)
            .filter(or_(MasterRekd.nmrek == 'Pajak Kendaraan Bermotor',MasterRekd.nmrek == 'Bea Balik Nama Kendaraan Bermotor'))
            .all()
        )

        kode_rekening_dict = dict(kode_rekening_rows)

        nama_pemda = self.db.query(InfoPemda.paramvalue).where(InfoPemda.pemdaid == 'nama_pemda').first()

        cetak_dto = CetakDTO(
            nosts=sts.nosts,
            header=f"PEMERINTAH {str(nama_pemda).upper()}" if nama_pemda is not None else "PEMERINTAH DAERAH",
            total_nominal=total_nominal,
            terbilang=terbilang,
            tglsetor=sts.tglsts,
            total_pkb=total_pkb + total_denda_pkb,
            total_bbn_kb=total_bbnkb + total_denda_bbnkb,
            nama_bendahara=nama_bendahara,
            nip_bendahara=nip_bendahara,
            pangkat_bendahara=pangkat_bendahara,
            jabatan=jabatan if jabatan else "",
            user_signature_name=user_signature_name,
            user_signature_nip=user_signature_nip,
            user_signature_pangkat=user_signature_pangkat,
            user_signature_jabatan=user_signature_jabatan,
            nama_upt=nama_upt,
        )

        if format == "rekap":
            pkb_rekap_details = []
            denda_pkb_rekap_details = []
            bbnkb_rekap_details = []
            denda_bbnkb_rekap_details = []
            for det, jns in sts_details:
                if jns.nmjnspendapatan and jns.nmjnspendapatan.upper().startswith("PKB"):
                    pkb_rekap_details.append(
                        CetakDetailRekapDTO(
                            kode_rekening=self._split_kdrek(jns.kdrek),
                            nama_pendapatan=jns.nmjnspendapatan,
                            nilai=det.nilaists,
                        )
                    )
                elif jns.nmjnspendapatan and "DENDA PKB" in jns.nmjnspendapatan.upper():
                    denda_pkb_rekap_details.append(
                        CetakDetailRekapDTO(
                            kode_rekening=self._split_kdrek(jns.kdrek),
                            nama_pendapatan=jns.nmjnspendapatan,
                            nilai=det.nilaists,
                        )
                    )
                elif jns.nmjnspendapatan and jns.nmjnspendapatan.upper().startswith("BBN"):
                    bbnkb_rekap_details.append(
                        CetakDetailRekapDTO(
                            kode_rekening=self._split_kdrek(jns.kdrek),
                            nama_pendapatan=jns.nmjnspendapatan,
                            nilai=det.nilaists,
                        )
                    )

                elif jns.nmjnspendapatan and "DENDA BBN" in jns.nmjnspendapatan.upper():
                    denda_bbnkb_rekap_details.append(
                        CetakDetailRekapDTO(
                            kode_rekening=self._split_kdrek(jns.kdrek),
                            nama_pendapatan=jns.nmjnspendapatan,
                            nilai=det.nilaists,
                        )
                    )

            return CetakRekapDTO(
                **cetak_dto.model_dump(),
                pkb_rekap_details=pkb_rekap_details,
                denda_pkb_rekap_details=denda_pkb_rekap_details,
                bbnkb_rekap_details=bbnkb_rekap_details,
                denda_bbnkb_rekap_details=denda_bbnkb_rekap_details,
            )


        elif format == 'rinci':
            pkb_rinci_details = []
            bbnkb_rinci_details = []

            history_rows = (
                self.db.query(
                    MasterJnsPendapatan.kdrek,
                    MasterJnsPendapatan.nmjnspendapatan,
                    TransPenetapan.opsprov,
                    TransPenetapan.dendaopsprov,
                    TransStsHistory.sts,
                    TransStsHistory.stsdenda,
                )
                .join(TransPenetapan, TransPenetapan.nokohir == TransStsHistory.nokohir)
                .outerjoin(MasterWpData, MasterWpData.idwpdata == TransPenetapan.idwpdata)
                .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
                .filter(or_(TransStsHistory.sts == idsts, TransStsHistory.stsdenda == idsts))
                .order_by(MasterJnsPendapatan.kdrek.asc())
                .all()
            )

            for kdrek, nmjnspendapatan, pokok, denda, stspokok, stsdenda in history_rows:
                pokok = Decimal(pokok or 0) if stspokok == idsts else Decimal(0)
                denda = Decimal(denda or 0) if stsdenda == idsts else Decimal(0)

                rinci = CetakDetailRinciDTO(
                    kode_rekening=''.join(self._split_kdrek(kdrek)).strip(),
                    nama_pendapatan=''.join(nmjnspendapatan).strip(),
                    fisik="-",
                    pokok=pokok,
                    denda=denda,
                    jumlah=pokok + denda
                )
                if nmjnspendapatan and nmjnspendapatan.upper().startswith("PKB"):
                    pkb_rinci_details.append(rinci)
                elif nmjnspendapatan and nmjnspendapatan.upper().startswith("BBN"):
                    bbnkb_rinci_details.append(rinci)

            info_pemda = (
                self.db.query(InfoPemda.pemdaid, InfoPemda.paramvalue)
                .filter(or_(InfoPemda.pemdaid == 'bank_kasda', InfoPemda.pemdaid == 'norek_kasda'))
                .all()
            )
            info_pemda = dict(info_pemda)
            bank_name = info_pemda.get('bank_kasda')
            bank_account_number = info_pemda.get('norek_kasda')

            bank_name=bank_name
            bank_account_number=bank_account_number
            kode_rekening_pkb=self._split_kdrek(kode_rekening_dict.get('Pajak Kendaraan Bermotor'))
            kode_rekening_bbnkb=self._split_kdrek(kode_rekening_dict.get('Bea Balik Nama Kendaraan Bermotor'))

            return CetakRinciDTO(
                **cetak_dto.model_dump(),
                pkb_rinci_details=pkb_rinci_details,
                bbnkb_rinci_details=bbnkb_rinci_details,
                kode_rekening_pkb=kode_rekening_pkb,
                kode_rekening_bbnkb=kode_rekening_bbnkb,
                bank_name=bank_name,
                bank_account_number=bank_account_number,
                pokok_pkb=total_pkb,
                denda_pkb=total_denda_pkb,
                pokok_bbnkb=total_bbnkb,
                denda_bbnkb=total_denda_bbnkb,
            )

        else:
            return cetak_dto
