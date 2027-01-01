from sqlalchemy.orm import Session

from app.infrastructure.repositories.payment_history import add_payment, delete_payment, sync_payment
from app.domain.entities.transpembayaran import TransPembayaran
from app.domain.repositories.transpembayaran_repository import TransPembayaranRepository
from app.infrastructure.orm.models import TransPembayaran as TransPembayaranModel


class TransPembayaranRepositoryImpl(TransPembayaranRepository):

    def __init__(self, db: Session):
        self.db = db

    def get_all(self):
        return (
            self.db.query(TransPembayaranModel)
            .order_by(TransPembayaranModel.idbayar.asc())
            .all()
        )

    def get_by_id(self, idbayar: int):
        return (
            self.db.query(TransPembayaranModel)
            .filter(TransPembayaranModel.idbayar == idbayar)
            .first()
        )

    def create(self, trans_pembayaran: TransPembayaran):
        db_trans_pembayaran = TransPembayaranModel(**trans_pembayaran.__dict__)
        add_payment(self.db, db_trans_pembayaran)
        self.db.commit()
        self.db.refresh(db_trans_pembayaran)
        return db_trans_pembayaran

    def update(self, idbayar: int, trans_pembayaran: TransPembayaran):
        db_trans_pembayaran = self.get_by_id(idbayar)
        if not db_trans_pembayaran:
            return None

        for key, value in trans_pembayaran.__dict__.items():
            if key == "idbayar":
                continue
            if value is not None:
                setattr(db_trans_pembayaran, key, value)

        sync_payment(self.db, db_trans_pembayaran)
        self.db.commit()
        self.db.refresh(db_trans_pembayaran)
        return db_trans_pembayaran

    def delete(self, idbayar: int):
        db_trans_pembayaran = self.get_by_id(idbayar)
        if not db_trans_pembayaran:
            return False
        delete_payment(self.db, db_trans_pembayaran)
        self.db.commit()
        return True

