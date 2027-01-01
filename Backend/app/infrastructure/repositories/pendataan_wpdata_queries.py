from sqlalchemy import ColumnElement, Select, and_, or_, select
from sqlalchemy.orm import Session, aliased

from app.infrastructure.orm.models import (
    MasterFlow,
    MasterJnsPendapatan,
    MasterWpData,
    TransPendataan,
    TransPendataanDet,
)


def _pendataan_wpdata_links() -> Select[tuple[int]]:
    # Grouped headers can use the PKB object for charges recorded in the details.
    source = aliased(MasterWpData)
    target = aliased(MasterWpData)
    revenue = MasterJnsPendapatan
    has_component = (
        select(1)
        .where(
            TransPendataanDet.idpendataan == TransPendataan.idpendataan,
            TransPendataanDet.transid.not_in(("", "0")),
            or_(
                and_(
                    revenue.kdrek.like("4.1.1.03%"),
                    or_(TransPendataanDet.transid == MasterFlow.bbn1, TransPendataanDet.transid == MasterFlow.bbn2),
                ),
                and_(
                    revenue.kdrek.like("4.9.9.02%"),
                    TransPendataanDet.transid == MasterFlow.swd,
                ),
                and_(
                    revenue.kdrek.like("4.9.9.01%"),
                    or_(
                        TransPendataanDet.transid == MasterFlow.stnkbaru,
                        TransPendataanDet.transid == MasterFlow.perpanjangstnk,
                        TransPendataanDet.transid == MasterFlow.tnkb,
                    ),
                ),
            ),
        )
        .correlate(TransPendataan, MasterFlow, revenue)
        .exists()
    )
    return (
        select(target.idwpdata)
        .select_from(TransPendataan)
        .join(source, source.idwpdata == TransPendataan.idwpdata)
        .join(target, target.idwp == source.idwp)
        .outerjoin(revenue, revenue.idjnsd == target.idjnsd)
        .outerjoin(MasterFlow, MasterFlow.kdflow == TransPendataan.kdflow)
        .where(or_(target.idwpdata == source.idwpdata, has_component))
    )


def lock_pendataan_wpdata(db: Session, pendataan_ids: list[int]) -> list[int]:
    links = _pendataan_wpdata_links().where(TransPendataan.idpendataan.in_(pendataan_ids))
    return list(db.scalars(
        select(MasterWpData.idwpdata)
        .where(MasterWpData.idwpdata.in_(links))
        .order_by(MasterWpData.idwpdata)
        .with_for_update()
    ))


def wpdata_has_pendataan() -> ColumnElement[bool]:
    links = _pendataan_wpdata_links()
    return (
        links.where(links.selected_columns.idwpdata == MasterWpData.idwpdata)
        .correlate(MasterWpData)
        .exists()
    )
