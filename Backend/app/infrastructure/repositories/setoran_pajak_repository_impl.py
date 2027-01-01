from datetime import datetime, date
from decimal import Decimal
from typing import List, Optional

from fastapi import HTTPException, status
from sqlalchemy import extract, func, and_, cast, Integer, or_
from sqlalchemy.orm import Session, aliased

from app.domain.repositories.setoran_pajak_repository import SetoranPajakRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsKendaraan,
    MasterBendahara,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterPegawai,
    MasterRekd,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransDataKohir,
    TransPembayaran,
    TransPenetapan,
    TransSts,
    TransStsDet,
    TransStsHistory,
    InfoPemda,
)
from app.schemas.setoran_pajak_schema import (
    AvailablePaymentDTO,
    BendaharaDTO,
    CetakDTO,
    PaginatedResponse,
    PegawaiDTO,
    SaveDetailItem,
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

    def _resolve_user_idupt(self, userid: str) -> Optional[int]:
        """Resolve the user's idupt from appuser."""
        user = self.db.query(AppUser).filter(AppUser.userid == userid).first()
        return user.idupt if user else None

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

    def _resolve_penyetor_name(self, idbend: int) -> Optional[str]:
        """Resolve penyetor name: idbend -> masterbendahara.idpegawai -> masterpegawai.nama."""
        if not idbend:
            return None
        row = (
            self.db.query(MasterPegawai.nama)
            .join(MasterBendahara, MasterBendahara.idpegawai == MasterPegawai.idpegawai)
            .filter(MasterBendahara.idbend == idbend)
            .first()
        )
        return row[0] if row else None

    def _resolve_upt_name(self, idupt: int) -> Optional[str]:
        """Resolve UPT name from masterupt."""
        row = self.db.query(MasterUpt.nmupt).filter(MasterUpt.idupt == idupt).first()
        return row[0] if row else None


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
        idupt: Optional[int] = None,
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
        # Sub-query for sum of nilaists per idsts
        sum_subq = (
            self.db.query(
                TransStsDet.idsts,
                func.coalesce(func.sum(TransStsDet.nilaists), 0).label("jumlah"),
            )
            .group_by(TransStsDet.idsts)
            .subquery()
        )

        query = (
            self.db.query(
                TransSts,
                MasterUpt.nmupt,
                MasterPegawai.nama,
                sum_subq.c.jumlah,
            )
            .outerjoin(MasterUpt, MasterUpt.idupt == TransSts.idupt)
            .outerjoin(MasterBendahara, MasterBendahara.idbend == TransSts.idbend)
            .outerjoin(MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai)
            .outerjoin(sum_subq, sum_subq.c.idsts == TransSts.idsts)
        )

        # Filter by tahun (year of tglsts)
        if tahun:
            query = query.filter(extract("year", TransSts.tglsts) == tahun)

        # Filter by UPTD
        if idupt:
            query = query.filter(TransSts.idupt == idupt)

        # Search by nosts
        if nosts:
            if is_match:
                query = query.filter(TransSts.nosts == nosts)
            else:
                query = query.filter(TransSts.nosts.ilike(f"%{nosts}%"))

        # Search by penyetor
        if penyetor:
            if is_match:
                query = query.filter(MasterPegawai.nama == penyetor)
            else:
                query = query.filter(MasterPegawai.nama.ilike(f"%{penyetor}%"))

        # Filter by tglsts
        if tglsts:
            query = query.filter(TransSts.tglsts == tglsts)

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
            query = query.filter(TransSts.idsts.in_(self.db.query(det_subq.c.idsts)))

        total = query.count()

        # Sorting
        sort_column = TransSts.tglsts
        if sort_by == "nosts":
            sort_column = TransSts.nosts
        elif sort_by == "idsts":
            sort_column = TransSts.idsts

        if sort_dir and sort_dir.lower() == "asc":
            query = query.order_by(sort_column.asc(), TransSts.nosts.asc())
        else:
            query = query.order_by(sort_column.desc(), TransSts.nosts.desc())

        results = query.offset((page - 1) * limit).limit(limit).all()

        items = []
        for sts, nmupt, penyetor_name, jumlah in results:
            items.append(
                SetoranPajakListItemDTO(
                    idsts=sts.idsts,
                    nosts=sts.nosts,
                    uptd_penyetor=nmupt,
                    penyetor=penyetor_name,
                    tglsts=sts.tglsts,
                    jumlah=jumlah or Decimal("0"),
                    statbayar=sts.statbayar,
                )
            )

        return PaginatedResponse(total=total, page=page, limit=limit, data=items)

    # ------------------------------------------------------------------
    # CREATE STS
    # ------------------------------------------------------------------

    def create_sts(
        self,
        request: SetoranPajakCreateRequest,
        current_user: str,
    ) -> SetoranPajakCreateResponse:
        # Resolve idupt for nosts generation from current_user
        user_idupt = self._resolve_user_idupt(current_user)
        if not user_idupt:
            user_idupt = request.idupt

        # Generate nosts
        nosts = self._generate_nosts(request.tglsts, user_idupt)

        # Uniqueness check
        existing = (
            self.db.query(TransSts)
            .filter(TransSts.nosts == nosts)
            .first()
        )
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="nosts already exist",
            )

        # Validate references
        upt = self.db.query(MasterUpt).filter(MasterUpt.idupt == request.idupt).first()
        if not upt:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid idupt: {request.idupt}",
            )

        bend = self.db.query(MasterBendahara).filter(MasterBendahara.idbend == request.idbend).first()
        if not bend:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid idbend: {request.idbend}",
            )

        now = datetime.now()

        sts = TransSts(
            idsts=self._next_idsts(),
            idupt=request.idupt,
            idbend=request.idbend,
            nosts=nosts,
            tglsts=request.tglsts,
            keterangan=request.keterangan,
            statbayar="0",  # default — belum setor (DB constraint: '0' or '1')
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
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

        # Check if finalized
        if sts.statsts and sts.statsts != 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot edit: STS is already finalized.",
            )

        now = datetime.now()
        if request.tglsts is not None:
            sts.tglsts = request.tglsts
        if request.keterangan is not None:
            sts.keterangan = request.keterangan
        if request.idupt is not None:
            upt = self.db.query(MasterUpt).filter(MasterUpt.idupt == request.idupt).first()
            if not upt:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Invalid idupt: {request.idupt}",
                )
            sts.idupt = request.idupt
        if request.idbend is not None:
            bend = self.db.query(MasterBendahara).filter(MasterBendahara.idbend == request.idbend).first()
            if not bend:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Invalid idbend: {request.idbend}",
                )
            sts.idbend = request.idbend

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

    def delete_sts(self, idsts: int) -> None:
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

        # Business guard: reject if settled or NTPD issued
        if sts.statbayar and sts.statbayar != "0":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete: STS has been settled.",
            )
        if sts.ntpd:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete: STS has an NTPD issued.",
            )

        # Clear payment assignment flags for this STS
        nosts = sts.nosts
        self.db.query(TransPembayaran).filter(
            TransPembayaran.sts == nosts
        ).update({TransPembayaran.sts: None}, synchronize_session="fetch")
        self.db.query(TransPembayaran).filter(
            TransPembayaran.stsdenda == nosts
        ).update({TransPembayaran.stsdenda: None}, synchronize_session="fetch")

        # Delete all detail records first
        self.db.query(TransStsDet).filter(TransStsDet.idsts == idsts).delete()
        # Delete the header
        self.db.delete(sts)
        self.db.commit()

    # ------------------------------------------------------------------
    # GET DETAIL
    # ------------------------------------------------------------------

    def get_detail(self, idsts: int) -> SetoranPajakDetailDTO:
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

        uptd_name = self._resolve_upt_name(sts.idupt)
        penyetor_name = self._resolve_penyetor_name(sts.idbend)

        # Get setoran history
        history_rows = (
            self.db.query(
                TransStsHistory,
                TransPembayaran,
                TransDataKohir,
                MasterWpData,
                MasterJnsPendapatan,
                MasterWp,
                TransPenetapan,
            )
            .outerjoin(TransPembayaran, TransPembayaran.nokohir == TransStsHistory.nokohir)
            .join(TransPenetapan, TransPenetapan.nokohir == TransStsHistory.nokohir)
            .outerjoin(TransDataKohir, TransDataKohir.idkohir == TransPembayaran.idkohir)
            .outerjoin(MasterWpData, MasterWpData.idwpdata == TransPenetapan.idwpdata)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .outerjoin(MasterWp, MasterWp.idwp == MasterWpData.idwp)
            .filter(TransStsHistory.sts == idsts)
            .order_by(TransStsHistory.nokohir.asc())
            .all()
        )

        # Build details list — simplified: use transstsdet data directly
        details_list = []
        for hist_row in history_rows:
            hist = hist_row[0]  # TransStsHistory
            bayar = hist_row[1]  # TransPembayaran
            kohir = hist_row[2]   # TransDataKohir
            wpdata = hist_row[3]    # MasterWpData (may be None)
            jnspd = hist_row[4]  # MasterJnsPendapatan (may be None)
            wp = hist_row[5]
            pen = hist_row[6]

            details_list.append(
                StsDetailItemDTO(
                    idstsdet=None,
                    skp=f"{kohir.idkohir}",
                    noseri=hist.keterangan,
                    masa_stnk=(
                        f"{kohir.masaawal} s/d {kohir.masaakhir}"
                        if kohir and kohir.masaawal and kohir.masaakhir
                        else None
                    ),
                    jenis_kendaraan=jnspd.nmjnspendapatan if jnspd else None,
                    nopol=wp.objekbadanno if wp else None,
                    nama_pemilik=(wp.namabadan or wp.namapemilik) if wp else None,
                    tarif_pajak=pen.opsprov,
                    denda=pen.dendaopsprov
                )
            )

        # Build rekap — aggregate by kdrek
        rekap_rows = (
            self.db.query(
                MasterRekd.kdrek,
                MasterRekd.nmrek,
                func.sum(TransStsDet.nilaists).label("jumlah"),
            )
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == TransStsDet.idjnsd)
            .join(MasterRekd, MasterRekd.kdrek == MasterJnsPendapatan.kdrek)
            .filter(TransStsDet.idsts == idsts)
            .group_by(MasterRekd.kdrek, MasterRekd.nmrek)
            .all()
        )

        rekap_list = [
            StsRekapItemDTO(
                kdrek=r.kdrek,
                jenis_pajak=r.nmrek,
                jumlah=r.jumlah or Decimal("0"),
            )
            for r in rekap_rows
        ]

        # Total setoran
        total_setoran = (
            self.db.query(func.coalesce(func.sum(TransStsDet.nilaists), 0))
            .filter(TransStsDet.idsts == idsts)
            .scalar()
        )

        return SetoranPajakDetailDTO(
            idsts=sts.idsts,
            nosts=sts.nosts,
            tglsts=sts.tglsts,
            keterangan=sts.keterangan,
            uptd_penyetor=uptd_name,
            penyetor=penyetor_name,
            statbayar=sts.statbayar,
            details=details_list,
            rekap=rekap_list,
            total_setoran=total_setoran,
        )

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

        # Parse tglbayar filter date; fall back to sts.tglsts
        if tglbayar:
            from datetime import date as date_type
            if isinstance(tglbayar, str):
                filter_date = date_type.fromisoformat(tglbayar)
            else:
                filter_date = tglbayar
        else:
            filter_date = sts.tglsts

        # Build date range: start_of_day <= tglbayar < next_day
        # This ensures all times on the selected date are included
        from datetime import timedelta
        day_start = datetime.combine(filter_date, datetime.min.time())
        day_end = day_start + timedelta(days=1)

        # Query payment records matching date range and same UPT
        MasterJnsPendapatanPokok = aliased(MasterJnsPendapatan)
        MasterJnsPendapatanDenda = aliased(MasterJnsPendapatan)

        rows = (
            self.db.query(
                TransPembayaran,      # 0
                TransPenetapan,       # 1
                TransDataKohir,       # 2
                MasterWp,             # 3
                JnsKendaraan,         # 4
                MasterJnsPendapatanPokok,  # 5
                MasterJnsPendapatanDenda,  # 6
            )
            .join(TransPenetapan, TransPenetapan.nokohir == TransPembayaran.nokohir)
            .join(TransDataKohir, TransDataKohir.idkohir == TransPembayaran.idkohir)
            .join(MasterWpData, MasterWpData.idwpdata == TransPenetapan.idwpdata)
            .join(MasterWp, MasterWp.idwp == MasterWpData.idwp)
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == MasterWp.jnskendid)
            .outerjoin(MasterJnsPendapatanPokok, MasterJnsPendapatanPokok.idjnsd == MasterWpData.idjnsd)
            .outerjoin(MasterJnsPendapatanDenda, MasterJnsPendapatanDenda.idjnsd == cast(MasterJnsPendapatanPokok.rekeningdenda, Integer))
            .filter(
                TransPembayaran.tglbayar >= day_start,
                TransPembayaran.tglbayar < day_end,
                TransDataKohir.idupt == sts.idupt,
                MasterJnsPendapatanPokok.stjnsd == 'P',
            )
            .all()
        )

        result = []
        for bayar, pen, kohir, wp, jnskend, jnspdpokok, jnspddenda in rows:
            # Add pokok row — only if NOT already assigned to any STS
            if pen.tarifpajak and pen.tarifpajak > 0:
                if not bayar.sts:
                    result.append(
                        AvailablePaymentDTO(
                            idbayar=bayar.idbayar,
                            noseri=bayar.keterangan if bayar else None,
                            skp=f"{kohir.idkohir}",
                            masa_stnk=f"{pen.masaakhir}",
                            nopol=wp.objekbadanno or "-",
                            pemilik=wp.namabadan or wp.namapemilik or "-",
                            kdrek=jnspdpokok.kdrek if jnspdpokok else (jnspdpokok.kdrek if jnspdpokok else None),
                            # idrekd=rekd.idrekd if rekd else None,
                            idjnsd=jnspdpokok.idjnsd if jnspdpokok else None,
                            jenis_kendaraan=jnskend.jnskend if jnskend else None,
                            jenis_tarif="pokok",
                            jumlah=pen.opsprov,
                            nokohir=bayar.nokohir,
                        )
                    )
            # Add denda row — only if NOT already assigned to any STS
            if pen.denda and pen.denda > 0:
                if not bayar.stsdenda:
                    result.append(
                        AvailablePaymentDTO(
                            idbayar=bayar.idbayar,
                            noseri=bayar.keterangan if bayar else None,
                            skp=f"{kohir.idkohir}",
                            masa_stnk=f"{pen.masaakhir}",
                            nopol=wp.objekbadanno or "-",
                            pemilik=wp.namabadan or wp.namapemilik or "-",
                            kdrek=jnspddenda.kdrek if jnspddenda else (jnspddenda.kdrek if jnspddenda else None),
                            # idrekd=rekd.idrekd if rekd else None,
                            idjnsd=jnspddenda.idjnsd if jnspddenda else None,
                            jenis_kendaraan=jnskend.jnskend if jnskend else None,
                            jenis_tarif="denda",
                            jumlah=pen.dendaopsprov,
                            nokohir=bayar.nokohir,
                        )
                    )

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
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

        nokohirlist = [item.nokohir for item in request.items]

        datakohirlist = (
            self.db.query(
                TransDataKohir,
                TransPembayaran)
            .join(TransPembayaran, TransPembayaran.idkohir == TransDataKohir.idkohir)
            .filter(TransPembayaran.nokohir.in_(nokohirlist))
            .distinct(TransPembayaran.nokohir)
            .all()
        )

        # Check finalized
        if sts.statsts and sts.statsts != 0:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot add details: STS is already finalized.",
            )

        # # Validate max 15
        # existing_count = self._count_existing_details(idsts)
        # new_count = len(request.items)
        # if existing_count + new_count > 15:
        #     raise HTTPException(
        #         status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        #         detail=f"Maximum 15 detail records per STS. Currently {existing_count}, trying to add {new_count}.",
        #     )

        now = datetime.now()
        inserted = 0

        for item in request.items:
            # # Validate nilaists > 0
            # if item.nilaists <= 0:
            #     raise HTTPException(
            #         status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            #         detail="nilaists must be greater than 0.",
            #     )

            det = TransStsDet(
                idstsdet=self._next_idstsdet(),
                idsts=idsts,
                idjnsd=item.idjnsd,
                nilaists=item.nilaists,
                jenis="N",
                created_by=current_user,
                created_at=now,
                updated_by=current_user,
                updated_at=now,
            )
            self.db.add(det)
            self.db.flush()  # flush to get next id correctly
            inserted += 1

            # Mark payment as assigned to this STS
            if item.idbayar:
                bayar = (
                    self.db.query(TransPembayaran)
                    .filter(TransPembayaran.idbayar == item.idbayar)
                    .first()
                )
                if bayar:
                    if item.tipe == 'pokok':
                        bayar.sts = str(sts.idsts)
                    elif item.tipe == 'denda':
                        bayar.stsdenda = str(sts.idsts)

        for datakohir, datapembayaran in datakohirlist:

            hist_db = (
                self.db.query(TransStsHistory)
                .filter(TransStsHistory.nokohir == datapembayaran.nokohir)
                .first()
            )

            if hist_db:
                hist_db.tglbayar=datapembayaran.tglbayar
                hist_db.jmlbayar=datapembayaran.jmlbayar
                hist_db.jmlbayardenda=datapembayaran.jmlbayardenda
                hist_db.transaksi=datapembayaran.transaksi
                hist_db.nosspd=datapembayaran.nosspd
                hist_db.namapenyetor=datapembayaran.namapenyetor
                hist_db.sts=idsts
                hist_db.stsdenda=idsts if datapembayaran.jmlbayardenda is not None and datapembayaran.jmlbayardenda > 0 else None
                hist_db.keterangan=datapembayaran.keterangan
                hist_db.bendaharaid=datapembayaran.idbend
                hist_db.userupd=current_user
                hist_db.dateupd=now
                hist_db.updated_at=now
                hist_db.updated_by=current_user

            else:
                hist = TransStsHistory(
                    nokohir=datapembayaran.nokohir,
                    nourut=1,
                    idkohir=datakohir.idkohir,
                    tglbayar=datapembayaran.tglbayar,
                    jmlbayar=datapembayaran.jmlbayar,
                    jmlbayardenda=datapembayaran.jmlbayardenda,
                    transaksi=datapembayaran.transaksi,
                    nosspd=datapembayaran.nosspd,
                    namapenyetor=datapembayaran.namapenyetor,
                    sts=idsts,
                    stsdenda=idsts if datapembayaran.jmlbayardenda is not None and datapembayaran.jmlbayardenda > 0 else None,
                    keterangan=datapembayaran.keterangan,
                    bendaharaid=datapembayaran.idbend,
                    userupd=current_user,
                    dateupd=now,
                    created_at=now,
                    created_by=current_user
                )

                self.db.add(hist)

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
        det = (
            self.db.query(TransStsDet)
            .filter(TransStsDet.idsts == idsts, TransStsDet.idstsdet == idstsdet)
            .first()
        )
        if not det:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS detail record not found.",
            )

        now = datetime.now()
        if request.idjnsd is not None:
            det.idjnsd = request.idjnsd
        if request.nilaists is not None:
            if request.nilaists <= 0:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="nilaists must be greater than 0.",
                )
            det.nilaists = request.nilaists

        det.updated_by = current_user
        det.updated_at = now

        self.db.commit()

    # ------------------------------------------------------------------
    # DELETE DETAIL
    # ------------------------------------------------------------------

    def delete_detail(self, idsts: int, idstsdet: int) -> None:
        det = (
            self.db.query(TransStsDet)
            .filter(TransStsDet.idsts == idsts, TransStsDet.idstsdet == idstsdet)
            .first()
        )
        if not det:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS detail record not found.",
            )

        # Clear payment assignment flag for the removed detail
        sts = self.db.query(TransSts).filter(TransSts.idsts == idsts).first()
        if sts:
            nosts = sts.nosts
            if det.jenis == "pokok":
                # Find payment with matching sts nosts and amount
                bayar = (
                    self.db.query(TransPembayaran)
                    .join(TransPenetapan, TransPenetapan.idkohir == TransPembayaran.idkohir)
                    .filter(
                        TransPembayaran.sts == nosts,
                        TransPenetapan.tarifpajak == det.nilaists,
                    )
                    .first()
                )
                if bayar:
                    bayar.sts = None
            elif det.jenis == "denda":
                bayar = (
                    self.db.query(TransPembayaran)
                    .join(TransPenetapan, TransPenetapan.idkohir == TransPembayaran.idkohir)
                    .filter(
                        TransPembayaran.stsdenda == nosts,
                        TransPenetapan.denda == det.nilaists,
                    )
                    .first()
                )
                if bayar:
                    bayar.stsdenda = None

        self.db.delete(det)
        self.db.commit()

    # ------------------------------------------------------------------
    # BENDAHARA LIST
    # ------------------------------------------------------------------

    def get_bendahara_list(self, current_user: str) -> List[BendaharaDTO]:
        user_idupt = self._resolve_user_idupt(current_user)

        query = (
            self.db.query(
                MasterBendahara.idbend,
                MasterPegawai.nama,
                MasterBendahara.jabatan,
            )
            .join(MasterPegawai, MasterPegawai.idpegawai == MasterBendahara.idpegawai)
        )

        # If user has an idupt, filter pegawai by same UPT
        if user_idupt:
            query = query.filter(MasterPegawai.idupt == user_idupt)

        rows = query.all()
        return [
            BendaharaDTO(idbend=r[0], nama=r[1], jabatan=r[2])
            for r in rows
        ]

    # ------------------------------------------------------------------
    # PEGAWAI LIST
    # ------------------------------------------------------------------

    def get_pegawai_list(self, current_user: str) -> List[PegawaiDTO]:
        user_idupt = self._resolve_user_idupt(current_user)

        query = self.db.query(MasterPegawai.nama, MasterPegawai.nip)

        if user_idupt:
            query = query.filter(MasterPegawai.idupt == user_idupt)

        rows = query.all()
        return [PegawaiDTO(nama=r[0], nip=r[1]) for r in rows]

    # ------------------------------------------------------------------
    # CETAK DATA
    # ------------------------------------------------------------------

    def get_cetak_data(
        self,
        idsts: int,
        format: str,
        user_signature_name: str,
        user_signature_nip: str,
        is_add_an: bool,
        user_signature_id: int,
    ) -> CetakDTO:
        sts, nama_upt = (
            self.db.query(TransSts, MasterUpt.nmupt)
            .join(MasterUpt, MasterUpt.idupt == TransSts.idupt)
            .filter(TransSts.idsts == idsts)
            .first()
        )
        if not sts:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="STS record not found.",
            )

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
            if jns.nmjnspendapatan and "PKB" in jns.nmjnspendapatan.upper()
        )

        total_denda_pkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and "DENDA PKB" in jns.nmjnspendapatan.upper()
        )

        total_bbnkb = sum(
            (det.nilaists or Decimal("0"))
            for det, jns in sts_details
            if jns.nmjnspendapatan and "BBN" in jns.nmjnspendapatan.upper()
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

        user_signature_pangkat=""
        user_signature_jabatan=""
        if user_signature_id:
            user_signature_row = (
                self.db.query(MasterPegawai.pangkat, MasterPegawai.jabatan)
                .filter(MasterPegawai.idpegawai == user_signature_id)
                .first()
            )

            if not user_signature_row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Pegawai record not found.",
                )

            user_signature_pangkat = user_signature_row[0]
            user_signature_jabatan = user_signature_row[1]

        kode_rekening_rows = (
            self.db.query(MasterRekd.nmrek, MasterRekd.kdrek)
            .filter(or_(MasterRekd.nmrek == 'Pajak Kendaraan Bermotor',MasterRekd.nmrek == 'Bea Balik Nama Kendaraan Bermotor'))
            .all()
        )

        kode_rekening_dict = dict(kode_rekening_rows)

        cetak_dto = CetakDTO(
            nosts=sts.nosts,
            header="PEMERINTAH PROVINSI MALUKU UTARA",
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
                if jns.nmjnspendapatan and "PKB" in jns.nmjnspendapatan.upper():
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
                elif jns.nmjnspendapatan and "BBN" in jns.nmjnspendapatan.upper():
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
                if nmjnspendapatan and "PKB" in nmjnspendapatan.upper():
                    pkb_rinci_details.append(rinci)
                elif nmjnspendapatan and "BBN" in nmjnspendapatan.upper():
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
