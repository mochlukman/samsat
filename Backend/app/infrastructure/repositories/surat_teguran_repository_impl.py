from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.exceptions import AccessDeniedError
from app.domain.repositories.surat_teguran_repository import SuratTeguranRepository
from app.infrastructure.orm.models import (
    AppUser,
    MasterJnsPendapatan,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransPenetapan,
)
from app.schemas.surat_teguran_schema import SuratTeguranSearchItemDTO


class SuratTeguranRepositoryImpl(SuratTeguranRepository):
    def __init__(self, db: Session):
        self.db = db

    def search_by_objekbadanno(
        self,
        objekbadanno: str,
        current_user: str,
    ) -> list[SuratTeguranSearchItemDTO]:
        user_kabkota = (
            self.db.query(MasterUpt.idkabkota)
            .join(AppUser, AppUser.idupt == MasterUpt.idupt)
            .filter(AppUser.userid == current_user)
            .scalar()
        )
        if user_kabkota is None:
            raise AccessDeniedError(
                "Current user is not assigned to a UPT with a kabkota"
            )

        rows = (
            self.db.query(
                MasterWp.objekbadanno,
                MasterWp.namabadan,
                MasterJnsPendapatan.nmjnspendapatan,
                TransPenetapan.idkohir,
            )
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .outerjoin(
                MasterJnsPendapatan,
                MasterWp.idjnsd == MasterJnsPendapatan.idjnsd,
            )
            .filter(
                MasterWp.objekbadanno == objekbadanno,
                MasterWp.idkabkokta == user_kabkota,
                TransPenetapan.statbayar == "N",
                TransPenetapan.tgljatuhtempo < func.now(),
            )
            .order_by(TransPenetapan.idkohir.asc())
            .all()
        )
        return [
            SuratTeguranSearchItemDTO(
                objekbadanno=row[0],
                pemilik=row[1],
                jenis=row[2],
                skp=row[3],
            )
            for row in rows
        ]