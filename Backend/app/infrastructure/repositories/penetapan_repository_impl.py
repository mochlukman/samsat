from datetime import datetime
from decimal import Decimal
from http.client import HTTPException
from typing import Optional

from sqlalchemy import func, or_, cast, String
from sqlalchemy.orm import Session

from app.domain.repositories.penetapan_repository import PenetapanRepository
from app.infrastructure.orm.models import (
    MasterTarif, MasterWp, MasterWpData, TransPendataan, TransDataKohir, TransPenetapan, MasterKabKota, MasterKecamatan, MasterKelurahan, MasterUpt, MasterFlow, MasterJnsPendapatan
)
from app.schemas.penetapan_schema import (
    PaginatedResponse,
    PenetapanPendingDTO,
    PenetapanDetailDTO,
    ProcessPenetapanRequest,
    PenetapanPajakProvinsiDTO,
    PenetapanPajakPokokDTO,
    PendataanDetailDTO,
    PenetapanStatus
)
from app.schemas.pendataan_schema import PendataanStatus

class PenetapanRepositoryImpl(PenetapanRepository):
    def __init__(self, db: Session):
        self.db = db

    # def _get_next_idkohir(self) -> int:
    #     latest_id = self.db.query(func.max(TransDataKohir.idkohir)).scalar()
    #     return (latest_id or 0) + 1
    
    def get_mastertarif(self, idmerk: int, tipe: str, thnbuat: int) -> Optional[MasterTarif]:
        return (
            self.db.query(MasterTarif)
            .filter(
                MasterTarif.idmerk == idmerk,
                MasterTarif.tipe == tipe,
                MasterTarif.thnbuat == thnbuat,
            )
            .first()
        )
    
    def get_master_wp_by_idpwdata(self, idwpdata: int) -> Optional[MasterWp]:
        return (
            self.db.query(MasterWp)
            .join(MasterWpData, MasterWp.idwp == MasterWpData.idwp)
            .filter(MasterWpData.idwpdata == idwpdata)
            .first()
        )

    def get_pending_penetapan(self, nopol: Optional[str] = None, is_match: bool = False, page: int = 1, limit: int = 10) -> PaginatedResponse[PenetapanPendingDTO]:
        query = (
            self.db.query(TransPendataan, MasterWp, MasterKabKota, MasterKecamatan, MasterKelurahan, MasterUpt)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .outerjoin(MasterKabKota, MasterWp.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKecamatan, MasterWp.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKelurahan, MasterWp.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(MasterUpt, TransPendataan.idupt == MasterUpt.idupt)
            .filter(TransPendataan.status == PendataanStatus.TERDATA.value)
        )

        if nopol:
            if is_match:
                query = query.filter(MasterWp.objekbadanno == nopol)
            else:
                query = query.filter(MasterWp.objekbadanno.ilike(f"%{nopol}%"))

        total_count = query.count()
        
        offset = (page - 1) * limit
        results = query.order_by(TransPendataan.created_at.asc()).offset(offset).limit(limit).all()

        pending_list = []
        for pendataan, wp, kabkota, kecamatan, kelurahan, upt in results:

            # Combine the geographical location format "akronim nmkecamatan nmkelurahan"
            wilayah_parts = []
            if kabkota and kabkota.akronim:
                wilayah_parts.append(kabkota.akronim)
            if kecamatan and kecamatan.nmkecamatan:
                wilayah_parts.append(kecamatan.nmkecamatan)
            if kelurahan and kelurahan.nmkelurahan:
                wilayah_parts.append(kelurahan.nmkelurahan)
                
            wilayah_str = " - ".join(wilayah_parts) if wilayah_parts else "-"

            pending_list.append(
                PenetapanPendingDTO(
                    idpendataan=pendataan.idpendataan,
                    idwpdata=pendataan.idwpdata,
                    nopol=wp.objekbadanno or "-",
                    pemilik=wp.namabadan or wp.namapemilik or "-",
                    wilayah=wilayah_str,
                    masaawal=pendataan.masaawal,
                    masaakhir=pendataan.masaakhir,
                    tglpendataan=pendataan.tglpendataan,
                    uptd=upt.nmupt,
                )
            )

        return PaginatedResponse(
            total=total_count,
            page=page,
            limit=limit,
            data=pending_list
        )

    def get_penetapan_detail(self, idpendataan: int) -> Optional[PenetapanDetailDTO]:
        result = (
            self.db.query(TransPendataan, MasterWp, MasterUpt, MasterFlow, MasterJnsPendapatan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .join(MasterUpt, TransPendataan.idupt == MasterUpt.idupt)
            .outerjoin(MasterFlow, TransPendataan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWp.idjnsd)
            .filter(TransPendataan.idpendataan == idpendataan)
            .first()
        )

        if not result:
            return None

        pendataan, wp, upt, flow, jnspendapatan = result

        # Mock calculation similar to pendataan_usecase for detail preview
        # Real code should fetch correct opsen and penalty data
        pkbprovinsi = Decimal(pendataan.tarifpjk) if pendataan.tarifpjk else Decimal('1500000.00')
        bbnkbprovinsi = Decimal('0.00')
        opsenpkb = pkbprovinsi * Decimal('0.66')
        opsenbbnkb = bbnkbprovinsi * Decimal('0.66')
        totalprovinsi = pkbprovinsi + bbnkbprovinsi
        totalops = opsenpkb + opsenbbnkb
        grandtotal = totalprovinsi + totalops

        pokokpkb = pkbprovinsi + opsenpkb
        pokokbbnkb = bbnkbprovinsi + opsenbbnkb
        pokokswdkljj = Decimal('0')
        pokokpnbp = Decimal('0')
        totalpokok = pokokpkb + pokokbbnkb + pokokswdkljj + pokokpnbp

        data_kendaraan = {
            "jnskendid": wp.jnskendid,
            "cylinder": wp.cylinder,
            "bbm": wp.bbm,
            "tahunbuat": wp.tahunbuat,
            "warna": wp.warna,
            "merk": wp.merk,
            "tipe": wp.tipe,
        }

        return PenetapanDetailDTO(
            idpendataan=pendataan.idpendataan,
            idwpdata=pendataan.idwpdata,
            nopol=wp.objekbadanno or "-",
            spt=pendataan.spt or "-",
            kdflow=pendataan.kdflow or "",
            data_kendaraan=data_kendaraan,
            namabadan=wp.namabadan or wp.namapemilik,
            alamat=wp.alamat,
            nobpkb=wp.nobpkb,
            nostnk=wp.nostnkb if wp.nostnkb else None,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            tglstnk=wp.tglstnk,
            sdstnk=wp.sdstnk,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            pendataan=PendataanDetailDTO(
                uptd=upt.nmupt,
                tglpendataan=pendataan.tglpendataan,
                awal=pendataan.masaawal,
                akhir=pendataan.masaakhir,
                kdflow=pendataan.kdflow,
                nmflow=flow.nmflow if flow else "-",
                jatuhtempo=pendataan.tglpendataan,
            ),
            pajakprovinsi=PenetapanPajakProvinsiDTO(
                pkb=pkbprovinsi,
                bbnkb=bbnkbprovinsi,
                opsenpkb=opsenpkb,
                opsenbbnkb=opsenbbnkb,
                totalprovinsi=totalprovinsi,
                totalopsen=totalops,
                grandtotal=grandtotal,
            ),
            pajakpokok=PenetapanPajakPokokDTO(
                pokokpkb=pokokpkb,
                pokokbbnkb=pokokbbnkb,
                pokokswdkljj=pokokswdkljj,
                pokokpnbp=pokokpnbp,
                total=totalpokok,
            ),
        )

    def save_penetapan(self, request: ProcessPenetapanRequest, current_user: str, skp: str) -> tuple[int, int, str]:
        now = datetime.now()

        # Step 0: Get Pendataan Data
        pendataan = self.db.query(TransPendataan).filter(TransPendataan.idpendataan == request.idpendataan).first()
        if not pendataan:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pendataan not found"
            )

        # Resolve idwp: TransPendataan.idwpdata -> MasterWpData.idwp -> MasterWp.idwp
        wpdata = self.db.query(MasterWpData).filter(MasterWpData.idwpdata == pendataan.idwpdata).first()
        if not wpdata:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="MasterWpData not found"
            )

        # Step 1: Insert Kohir
        kohir = TransDataKohir(
            idkohir=skp,
            masaawal=pendataan.masaawal,
            masaakhir=pendataan.masaakhir,
            tglpenetapan=request.tglpenetapan,
            penagih="",
            idwp=wpdata.idwp, 
            created_at=now,
            created_by=current_user
        )
        self.db.add(kohir)
        self.db.flush()

        # Step 2: Insert Penetapan
        pajak = request.pajakpokok.total
        denda = 0
        kenaikan = 0
        opsprov = request.pajakprovinsi.totalopsen
        opskota = 0
        dendaopsprov = 0
        dendaopskota = 0

        # Get next uruttgl: latest uruttgl for this idwpdata + 1
        last_uruttgl = (
            self.db.query(func.max(TransPenetapan.uruttgl))
            .filter(TransPenetapan.idwpdata == request.idwpdata)
            .scalar()
        )
        next_uruttgl = (last_uruttgl or 0) + 1

        wp = self.get_master_wp_by_idpwdata(request.idwpdata)

        master_tarif = self.get_mastertarif(wp.idmerk, wp.tipe, wp.tahunbuat)
        jmlomzetawal = master_tarif.nilaijual if master_tarif else Decimal("0")

        penetapan = TransPenetapan(
            idkohir=skp, # should be skp
            nokohir="", # should be ntb
            idwpdata=request.idwpdata,
            tglpenetapan=request.tglpenetapan,
            tgljatuhtempo=request.tgljatuhtempo,
            masaawal=pendataan.masaawal,
            masaakhir=pendataan.masaakhir,
            uruttgl=next_uruttgl,
            tarifpajak=pajak,
            denda=denda,
            kenaikan=kenaikan,
            opsprov=opsprov,
            opskota=opskota,
            dendaopsprov=dendaopsprov,
            dendaopskota=dendaopskota,
            statbayar="0", # Unpaid
            status=PenetapanStatus.SKP.value,
            kdflow=pendataan.kdflow,
            created_at=now,
            created_by=current_user,
            jmlomzetawal=jmlomzetawal
        )
        self.db.add(penetapan)

        # Step 3: Update Pendataan Status
        pendataan = self.db.query(TransPendataan).filter(TransPendataan.idpendataan == request.idpendataan).first()
        if pendataan:
            pendataan.status = PenetapanStatus.SKP.value
            pendataan.updated_at = now
            pendataan.updated_by = current_user

        self.db.commit()

        return (penetapan.idpenetapan, kohir.idkohir, penetapan.nokohir)

    def get_latest_skp_for_year(self, year_prefix: str) -> Optional[int]:
        return (
            self.db.query(func.max(TransPenetapan.idkohir))
            .filter(cast(TransPenetapan.idkohir, String).like(f"{year_prefix}%"))
            .scalar()
        )
