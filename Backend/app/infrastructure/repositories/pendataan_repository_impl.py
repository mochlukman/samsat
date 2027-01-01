from datetime import datetime, date
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.domain.repositories.pendataan_repository import PendataanRepository
from app.infrastructure.orm.models import (
    MasterFlow, MasterKabKota, MasterKecamatan, MasterKelurahan, JnsKendaraan, JnsGuna, MasterWp, MasterWpData, TransPendataan, TransPendataanDet, AppUser, MasterUpt, MasterTarif, MasterJnsPendapatan, JnsTarif
)
from app.schemas.pendataan_schema import (
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PendataanStatus,
    PaginatedResponse,
)

class PendataanRepositoryImpl(PendataanRepository):
    def __init__(self, db: Session):
        self.db = db

    def _get_next_masterwpdata_id(self) -> int:
        latest_id = self.db.query(func.max(MasterWpData.idwpdata)).scalar()
        return (latest_id or 0) + 1

    def get_antrean(
        self, 
        current_user: str,
        nopol: Optional[str] = None, 
        is_match: bool = False, 
        luar_wilayah: bool = False,
        page: int = 1, 
        limit: int = 10
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        # Based on MasterWp which represents vehicles
        query = self.db.query(MasterWp, MasterKabKota).outerjoin(MasterKabKota, MasterWp.idkabkokta == MasterKabKota.idkabkota)
        
        if not luar_wilayah:
            user = self.db.query(AppUser).filter(AppUser.userid == current_user).first()
            if user and user.idupt:
                upt = self.db.query(MasterUpt).filter(MasterUpt.idupt == user.idupt).first()
                if upt and upt.idkabkota:
                    query = query.filter(MasterWp.idkabkokta == upt.idkabkota)
        
        if nopol:
            if is_match:
                query = query.filter(or_(MasterWp.kodepolisi == nopol, MasterWp.kdplat == nopol, MasterWp.objekbadanno == nopol))
            else:
                query = query.filter(or_(MasterWp.kodepolisi.ilike(f"%{nopol}%"), MasterWp.kdplat.ilike(f"%{nopol}%"), MasterWp.objekbadanno.ilike(f"%{nopol}%")))
            
        total_count = query.count()
        
        # Apply pagination
        offset = (page - 1) * limit
        results = query.order_by(MasterWp.created_at.desc()).offset(offset).limit(limit).all()
        
        antrean = []
        for wp, kabkota in results:
            antrean.append(
                PendataanAntreanDTO(
                    idwp=wp.idwp,
                    nopol=wp.objekbadanno or "-", 
                    pemilik=wp.namabadan or wp.namapemilik or "-",
                    lokasi_bayar="SAMSAT",  # Stub/Placeholder Location
                    diajukan=f"UPTD {kabkota.akronim}" if kabkota and kabkota.akronim else "UPTD -",
                )
            )
        return PaginatedResponse(
            total=total_count,
            page=page,
            limit=limit,
            data=antrean
        )

    def get_kendaraan(self, idwp: int) -> List[PendataanKendaraanDTO]:
        
        query = (
            self.db.query(MasterWp, MasterKabKota, MasterKecamatan, MasterKelurahan, JnsKendaraan)
            .outerjoin(MasterKabKota, MasterWp.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKecamatan, MasterWp.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKelurahan, MasterWp.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .filter(MasterWp.idwp == idwp)
        )
            
        results = query.all()
        today = date.today()
        
        kendaraan_list = []
        for wp, kabkota, kecamatan, kelurahan, jnskendaraan in results:
            # Simple Status Logic Rule 
            is_blokir = bool(wp.stblokir is not None and wp.stblokir == "1")
            
            is_stnk_valid = wp.sdstnk >= today
            
            # Combine the geographical location format "akronim nmkecamatan nmkelurahan"
            wilayah_parts = []
            if kabkota and kabkota.akronim:
                wilayah_parts.append(kabkota.akronim)
            if kecamatan and kecamatan.nmkecamatan:
                wilayah_parts.append(kecamatan.nmkecamatan)
            if kelurahan and kelurahan.nmkelurahan:
                wilayah_parts.append(kelurahan.nmkelurahan)
                
            wilayah_str = " - ".join(wilayah_parts) if wilayah_parts else "-"
            
            status_label = "Terdata"
            status_code = "1"
            if is_blokir:
                status_label = "Blokir"
                status_code = "2"
            elif not is_stnk_valid:
                status_label = "STNK"
                status_code = "3"
            
            kendaraan_list.append(
                PendataanKendaraanDTO(
                    idwp=wp.idwp,
                    nopol=wp.objekbadanno or "-", 
                    pemilik=wp.namabadan or wp.namapemilik or "-",
                    jenis=jnskendaraan.jnskend if jnskendaraan else "-",
                    wilayah=wilayah_str,
                    status_label=status_label,
                    status_code=status_code,
                    is_blokir=is_blokir,
                    is_stnk_valid=is_stnk_valid,
                )
            )
        return kendaraan_list

    def get_history(
        self,
        id_wp: int,
        page: int = 1,
        limit: int = 10,
        sort: str = "uruttgl",
        order: str = "desc",
    ) -> PaginatedResponse[PendataanHistoryDTO]:
        query = (
            self.db.query(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .filter(MasterWpData.idwp == id_wp)
        )

        sortable_columns = {
            "idpendataan": TransPendataan.idpendataan,
            "spt": TransPendataan.spt,
            "tglpendataan": TransPendataan.tglpendataan,
            "masaawal": TransPendataan.masaawal,
            "masaakhir": TransPendataan.masaakhir,
            "tarifpjk": TransPendataan.tarifpjk,
            "kdflow": TransPendataan.kdflow,
            "status": TransPendataan.status,
            "uruttgl": TransPendataan.uruttgl,
        }
        sort_column = sortable_columns.get((sort or "uruttgl").lower(), TransPendataan.uruttgl)
        order_value = (order or "desc").lower()
        query = query.order_by(sort_column.asc() if order_value == "asc" else sort_column.desc())

        total = query.count()
        results = query.offset((page - 1) * limit).limit(limit).all()
        
        history_list = []
        for row in results:
            # Map status code to descriptive name safely
            try:
                status_name = PendataanStatus(row.status).pendataan_label
            except ValueError:
                status_name = row.status
                
            history_list.append(
                PendataanHistoryDTO(
                    idpendataan=row.idpendataan,
                    spt=row.spt,
                    idwpdata=row.idwpdata,
                    tglpendataan=row.tglpendataan,
                    masaawal=row.masaawal,
                    masaakhir=row.masaakhir,
                    tarifpjk=row.tarifpjk,
                    kdflow=row.kdflow,
                    status=status_name
                )
            )
        
        return PaginatedResponse(
            total=total,
            page=page,
            limit=limit,
            data=history_list
        )

    def get_masterwp(self, idwp: int) -> Optional[MasterWp]:
        return self.db.query(MasterWp).filter(MasterWp.idwp == idwp).first()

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

    def get_nilaijual_by_jnskendid(self, jnskendid: str) -> Optional[Decimal]:
        if not jnskendid:
            return None

        row = (
            self.db.query(MasterTarif.nilaijual)
            .join(JnsTarif, JnsTarif.kdjnstarif == MasterTarif.kdjnstarif)
            .filter(
                JnsTarif.jnskendid == jnskendid,
                MasterTarif.nilaijual.isnot(None),
            )
            .order_by(MasterTarif.idtarif.desc())
            .first()
        )
        return row[0] if row else None

    def get_masterwp_with_details(self, idwp: int):
        return (
            self.db.query(MasterWp, JnsKendaraan, JnsGuna, MasterJnsPendapatan)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWp.idjnsd)
            .filter(MasterWp.idwp == idwp)
            .first()
        ) or (None, None, None, None)

    def get_masterwpdata_with_wp(self, idwp: int) -> tuple[Optional[MasterWpData], Optional[MasterWp]]:
        return (
            self.db.query(MasterWpData, MasterWp)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(MasterWp.idwp == idwp)
            .first()
        ) or (None, None)

    def create_masterwpdata(self, idwp: int, created_by: str) -> MasterWpData:
        now = datetime.now()
        new_wpdata = MasterWpData(
            idwpdata=self._get_next_masterwpdata_id(),
            idwp=idwp,
            idjnsd=1,  # Default/Placeholder JNSD
            tglpendataan=now.date(),
            created_at=now,
            created_by=created_by,
        )
        self.db.add(new_wpdata)
        self.db.flush()
        return new_wpdata

    def get_flow(self) -> List[PendataanFlowDTO]:
        # Filter for relevant transaction types or return all
        results = self.db.query(MasterFlow).all()
        return [
            PendataanFlowDTO(kdflow=row.kdflow, nmflow=row.nmflow)
            for row in results
        ]

    def save_pendataan(
        self,
        idwpdata: int,
        kdflow: str,
        spt: str,
        masa_pajak_details: list,
        status: str,
        created_by: str,
        jmlomzetawal: float,
    ) -> int:
        
        if not masa_pajak_details:
            raise ValueError("No tax details provided to save.")
            
        now = datetime.now()

        # Get idupt from current_user
        user = self.db.query(AppUser).filter(AppUser.userid == created_by).first()
        idupt = user.idupt if user and user.idupt else 1

        latest_uruttgl = (
            self.db.query(func.max(TransPendataan.uruttgl))
            .filter(TransPendataan.idwpdata == idwpdata)
            .scalar()
        )
        next_uruttgl = (latest_uruttgl or 0) + 1
        
        # Insert Header (TransPendataan)
        header = TransPendataan(
            spt=spt,
            idwpdata=idwpdata,
            tglpendataan=now.date(),
            masaawal=masa_pajak_details[0].awal,
            masaakhir=masa_pajak_details[-1].akhir,
            uruttgl=next_uruttgl,
            tarifpjk=sum(d.pajak for d in masa_pajak_details),
            idupt=idupt,
            kdflow=kdflow,
            status=status,
            created_at=now,
            created_by=created_by,
            jmlomzetawal=jmlomzetawal
        )
        self.db.add(header)
        self.db.flush() # Flush to get header.idpendataan
        
        # Hard commit is usually managed by caller/usecase in transaction scope
        self.db.commit() 
        return header.idpendataan
