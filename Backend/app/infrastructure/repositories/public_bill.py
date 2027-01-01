"""Ringkasan nominal publik tanpa data pemilik atau pengenal transaksi."""
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    MasterFlow, MasterJnsPendapatan, MasterWpData, TransDataKohir, TransPendataanDet,
    TransPenagihan, TransPenetapan,
)
from app.infrastructure.repositories.assessment_queries import assessment_components

ZERO = Decimal("0")
AMOUNTS = (
    "pokok_pkb", "denda_pkb", "pokok_bbnkb", "denda_bbnkb", "pokok_swdkllj",
    "denda_swdkllj", "pnbp_stnk", "pnbp_tnkb", "pnbp_lain", "lainnya",
)


def _summary(amounts, source, paid, due, njkb=None):
    total = sum(amounts.values(), ZERO)
    return {
        **amounts, "sumber": source, "status": "Lunas" if paid else "Belum lunas",
        "nilai_jual": njkb, "jatuh_tempo": due, "total": total,
        "sisa_tagihan": ZERO if paid else total,
    }


def public_bill(db: Session, vehicle):
    # A kohir may have several assessments. Keep each assessment exactly once.
    rows = db.execute(
        select(TransPenetapan, MasterFlow, MasterJnsPendapatan.kdrek)
        .select_from(TransDataKohir)
        .join(TransPenetapan, TransPenetapan.idkohir == TransDataKohir.idkohir)
        .outerjoin(MasterWpData, MasterWpData.idwpdata == TransPenetapan.idwpdata)
        .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
        .outerjoin(MasterFlow, MasterFlow.kdflow == TransPenetapan.kdflow)
        .where(TransDataKohir.idwp == vehicle.idwp, TransPenetapan.status != "0",
               TransPenetapan.statbayar.in_(("0", "N", "1", "Y")))
        .order_by(TransDataKohir.tglpenetapan.desc().nullslast(), TransDataKohir.idkohir.desc(),
                  TransPenetapan.idpenetapan.desc())
    ).all()
    selected = [row for row in rows if row[0].statbayar in ("0", "N")]
    paid = not selected
    amounts = dict.fromkeys(AMOUNTS, ZERO)
    if not selected:
        # Do not add a collection letter to an assessment for the same vehicle.
        letter = db.execute(
            select(TransPenagihan.masaakhir, TransPenagihan.pokokpkb, TransPenagihan.dendapkb,
                   TransPenagihan.pokokbbn, TransPenagihan.dendabbn,
                   TransPenagihan.pokokswd, TransPenagihan.dendaswd)
            .where(TransPenagihan.idwp == vehicle.idwp, TransPenagihan.tglpaid.is_(None))
            .order_by(TransPenagihan.masaakhir.desc(), TransPenagihan.idpenagihan.desc()).limit(1)
        ).first()
        if letter and (not vehicle.akhirskp or letter.masaakhir.date() > vehicle.akhirskp):
            amounts.update(pokok_pkb=letter.pokokpkb or ZERO, denda_pkb=letter.dendapkb or ZERO,
                           pokok_bbnkb=letter.pokokbbn or ZERO, denda_bbnkb=letter.dendabbn or ZERO,
                           pokok_swdkllj=letter.pokokswd or ZERO, denda_swdkllj=letter.dendaswd or ZERO)
            return _summary(amounts, "surat_tagihan", False, vehicle.akhirskp)
        if not rows:
            return None
        selected = [row for row in rows if row[0].idkohir == rows[0][0].idkohir]

    details = {}
    for pid, code, amount in db.execute(
        select(TransPendataanDet.idpenetapan, TransPendataanDet.transid, TransPendataanDet.tarifpajak)
        .where(TransPendataanDet.idpenetapan.in_([row[0].idpenetapan for row in selected]))
    ):
        codes = details.setdefault(pid, {})
        codes[code] = codes.get(code, ZERO) + amount

    njkb = None
    for pen, flow, account in selected:
        codes = details.get(pen.idpenetapan, {})
        components = assessment_components(flow, account, set(codes))
        principal = pen.tarifpajak
        penalty = (pen.denda or ZERO) + (pen.kenaikan or ZERO)
        if components == {"pnbp"}:
            stnk = sum((v for k, v in codes.items() if flow and k in (flow.stnkbaru, flow.perpanjangstnk)), ZERO)
            tnkb = codes.get(flow.tnkb, ZERO) if flow else ZERO
            if stnk + tnkb != principal:
                stnk = tnkb = ZERO
            amounts["pnbp_stnk"] += stnk
            amounts["pnbp_tnkb"] += tnkb
            amounts["pnbp_lain"] += principal - stnk - tnkb + penalty
        elif len(components) == 1 and components <= {"pkb", "bbn", "swd"}:
            suffix = {"pkb": "pkb", "bbn": "bbnkb", "swd": "swdkllj"}[next(iter(components))]
            # tarifpajak already includes opsen. The tax base is not payable.
            amounts[f"pokok_{suffix}"] += principal
            amounts[f"denda_{suffix}"] += penalty
            if components == {"pkb"} and njkb is None:
                njkb = pen.jmlomzetawal
        else:
            amounts["lainnya"] += principal + penalty

    due = vehicle.akhirskp if paid else min(
        (pen.tgljatuhtempo for pen, _, _ in selected if pen.tgljatuhtempo), default=vehicle.akhirskp
    )
    return _summary(amounts, "penetapan", paid, due, njkb)
