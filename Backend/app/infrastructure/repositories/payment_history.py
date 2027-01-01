"""Keep the STS copy in the same transaction as the payment journal."""
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy import inspect, select
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import TransPembayaran, TransStsHistory


def _sts_id(value):
    if value in (None, ""):
        return None
    try:
        return int(value)
    except ValueError as exc:
        raise HTTPException(422, "STS reference must be a numeric ID.") from exc


def new_history(payment: TransPembayaran, user: str | None) -> TransStsHistory:
    now = datetime.now()
    return TransStsHistory(
        nokohir=payment.nokohir, idkohir=payment.idkohir, nourut=payment.nourut,
        tglbayar=payment.tglbayar.date(), jmlbayar=payment.jmlbayar,
        jmlbayardenda=payment.jmlbayardenda, transaksi=payment.transaksi,
        nosspd=payment.nosspd, ssrdupt=payment.ssrdupt,
        namapenyetor=payment.namapenyetor[:100], keterangan=payment.keterangan,
        bendaharaid=payment.idbend, sts=_sts_id(payment.sts), stsdenda=_sts_id(payment.stsdenda),
        userupd=user, dateupd=now.date(), created_by=payment.created_by or user,
        created_at=payment.created_at or now, updated_by=user, updated_at=now,
    )


def _locked_history(db: Session, payment: TransPembayaran):
    with db.no_autoflush:
        return db.execute(select(TransStsHistory).where(
            TransStsHistory.nokohir == payment.nokohir,
            TransStsHistory.idkohir == payment.idkohir,
            TransStsHistory.nourut == payment.nourut,
        ).with_for_update().execution_options(populate_existing=True)).scalar_one_or_none()


def add_payment(db: Session, payment: TransPembayaran):
    if _locked_history(db, payment) is not None:
        raise HTTPException(409, "Payment already exists in STS history.")
    db.add_all([payment, new_history(payment, payment.updated_by or payment.created_by)])


def sync_payment(db: Session, payment: TransPembayaran):
    """Copy changed fields only, preserving independent legacy STS assignments."""
    state = inspect(payment)
    if any(state.attrs[key].history.has_changes() for key in ("nokohir", "idkohir", "nourut")):
        raise HTTPException(409, "Cannot change the identity of a posted payment.")
    history = _locked_history(db, payment)
    user = payment.updated_by or payment.created_by
    if history is None:
        db.add(new_history(payment, user))
        return
    for key in ("jmlbayar", "jmlbayardenda", "transaksi", "nosspd", "ssrdupt",
                "keterangan", "tglbayar", "namapenyetor", "idbend", "sts", "stsdenda"):
        if not state.attrs[key].history.has_changes():
            continue
        value = getattr(payment, key)
        if key == "tglbayar":
            value = value.date()
        elif key == "namapenyetor":
            value = value[:100]
        elif key in ("sts", "stsdenda"):
            value = _sts_id(value)
        setattr(history, "bendaharaid" if key == "idbend" else key, value)
    history.userupd = history.updated_by = user
    history.updated_at = datetime.now()
    history.dateupd = history.updated_at.date()


def delete_payment(db: Session, payment: TransPembayaran):
    history = _locked_history(db, payment)
    if payment.sts or payment.stsdenda or (
        history is not None and (history.sts is not None or history.stsdenda is not None)
    ):
        raise HTTPException(409, "Payment has already been included in STS.")
    if history is not None:
        db.delete(history)
    db.delete(payment)
