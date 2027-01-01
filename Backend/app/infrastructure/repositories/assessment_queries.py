from datetime import date, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import DatabaseConflictError
from app.infrastructure.orm.models import MasterFlow, MasterHistory, MasterWp, TransPendataan, TransPendataanDet, TransPenetapan
from app.infrastructure.orm.models import MasterJnsPendapatan, MasterWpData


COMPONENT_ACCOUNT_PREFIXES = {
    "pkb": "4.1.1.01",
    "bbn": "4.1.1.03",
    "swd": "4.9.9.02",
    "pnbp": "4.9.9.01",
}


def assessment_components(flow: MasterFlow | None, account: str | None, recorded: set[str]) -> set[str]:
    if flow:
        codes = {
            "pkb": (flow.pkb,),
            "bbn": (flow.bbn1, flow.bbn2),
            "swd": (flow.swd,),
            "pnbp": (flow.stnkbaru, flow.perpanjangstnk, flow.tnkb),
        }
        components = {name for name, transids in codes.items() if recorded.intersection(transids)}
        if components:
            return components

    component = next((name for name, prefix in COMPONENT_ACCOUNT_PREFIXES.items() if (account or "")[:8] == prefix), None)
    return {component} if component else set()


def component_wpdata_id(db: Session, wp: MasterWp, component: str) -> int:
    prefix = COMPONENT_ACCOUNT_PREFIXES[component]
    candidates = db.execute(
        select(MasterWpData.idwpdata, MasterWpData.idjnsd)
        .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
        .where(MasterWpData.idwp == wp.idwp, MasterJnsPendapatan.kdrek.like(f"{prefix}%"))
        .order_by(MasterWpData.idwpdata.desc())
        .with_for_update(of=MasterWpData)
    ).all()
    if component == "pkb":
        preferred = next((row.idwpdata for row in candidates if row.idjnsd == wp.idjnsd), None)
        if preferred is not None:
            return preferred
    if len({row.idjnsd for row in candidates}) == 1:
        return candidates[0].idwpdata
    raise DatabaseConflictError(
        f"Rekening {prefix} untuk kendaraan ini harus terdaftar dengan satu jenis pendapatan."
    )


def assessment_pendataan(db: Session, pen: TransPenetapan) -> TransPendataan | None:
    linked = db.scalar(
        select(TransPendataan)
        .join(TransPendataanDet, TransPendataanDet.idpendataan == TransPendataan.idpendataan)
        .where(TransPendataanDet.idpenetapan == pen.idpenetapan)
        .limit(1)
    )
    if linked is not None:
        return linked

    # Older assessments may predate the explicit detail link.
    return db.scalar(
        select(TransPendataan)
        .where(TransPendataan.idwpdata == pen.idwpdata)
        .order_by(
            (
                (TransPendataan.masaawal == pen.masaawal)
                & (TransPendataan.masaakhir == pen.masaakhir)
                & (TransPendataan.uruttgl == pen.uruttgl)
            ).desc(),
            TransPendataan.created_at.desc(),
        )
        .limit(1)
    )


def record_skp_change(
    db: Session, wp: MasterWp, *, skp: str | None, tgl: date | None, awal: date | None, akhir: date | None,
    current_user: str, now: datetime, before_code: str = "sk1",
) -> None:
    # SP_HISTORY snapshots the taxpayer before and after SP_LAST_SKP changes the SKP fields.
    columns = set(MasterHistory.__table__.columns.keys()).intersection(MasterWp.__table__.columns.keys())
    before = {name: getattr(wp, name) for name in columns}
    audit = {"userupdhist": current_user, "dateupdhist": now.replace(tzinfo=None)}
    db.add(MasterHistory(**before, kdhist=before_code, **audit))
    wp.lastskp, wp.tglskp, wp.awalskp, wp.akhirskp = skp, tgl, awal, akhir
    after = {**before, "lastskp": skp, "tglskp": tgl, "awalskp": awal, "akhirskp": akhir}
    db.add(MasterHistory(**after, kdhist="sk2", **audit))
