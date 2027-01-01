from decimal import Decimal
from typing import Optional

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, UnprocessableEntityError
from app.domain.entities.mastertarif import ComponentTariff
from app.infrastructure.orm.models import (
    JnsJr,
    JnsKendaraan,
    JnsPlat,
    JnsTarif,
    MasterProgresif,
    MasterTarif,
    MasterWp,
)


class TaxTariffQueries:
    def __init__(self, db: Session):
        self.db = db

    @staticmethod
    def _require_wp(wp: Optional[MasterWp]) -> MasterWp:
        if wp is None:
            raise NotFoundError("Data WP", "not provided")
        return wp

    def get_plate_tax_rates(self, kdplat: str) -> JnsPlat:
        plate = self.db.get(JnsPlat, kdplat) if kdplat else None
        if plate is None:
            raise UnprocessableEntityError({"kdplat": "Tarif pajak untuk jenis plat kendaraan belum tersedia."})
        return plate

    def get_vehicle_tariff(self, idmerk: int, namatarif: str, thnbuat: int, jnskendid: str) -> MasterTarif | None:
        return (
            self.db.query(MasterTarif)
            .join(JnsTarif, MasterTarif.kdjnstarif == JnsTarif.kdjnstarif)
            .filter(
                MasterTarif.idmerk == idmerk,
                MasterTarif.namatarif == namatarif,
                MasterTarif.thnbuat == thnbuat,
                JnsTarif.jnskendid == jnskendid,
            )
            .first()
        )

    def get_pkb_rates(self, jnskendid: str | None) -> dict[int, Decimal]:
        if not jnskendid:
            return {}

        roda = (
            self.db.query(JnsJr.roda)
            .join(JnsKendaraan, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .filter(JnsKendaraan.jnskendid == jnskendid)
            .scalar()
        )
        progressive_type = {2: "R2", 4: "R4"}.get(roda)
        if progressive_type is None:
            return {}

        rows = (
            self.db.query(MasterProgresif)
            .filter(MasterProgresif.type_progresif == progressive_type)
            .order_by(MasterProgresif.kendke.asc())
            .all()
        )
        return {
            row.kendke: Decimal(str(row.tarif))
            for row in rows
            if row.tarif is not None
        }

    def get_swdkllj_tariff(self, wp: Optional[MasterWp]) -> dict[str, Decimal]:
        return {key: tariff.amount for key, tariff in self.get_swdkllj_tariff_entries(wp).items()}

    def get_swdkllj_tariff_entries(self, wp: Optional[MasterWp]) -> dict[str, ComponentTariff]:
        wp = self._require_wp(wp)
        if not wp.jnskendid:
            return {}

        vehicle = (
            self.db.query(JnsKendaraan)
            .filter(JnsKendaraan.jnskendid == wp.jnskendid)
            .first()
        )
        if vehicle is None:
            return {}

        plate_use = (
            self.db.query(JnsPlat.pu)
            .filter(JnsPlat.kdplat == wp.kdplat)
            .scalar()
        )
        vehicle_group = vehicle.golpjr if plate_use == "P" else vehicle.golujr
        if vehicle_group is None:
            return {}

        group_column = JnsKendaraan.golpjr if plate_use == "P" else JnsKendaraan.golujr
        rows = (
            self.db.query(MasterTarif.namatarif, MasterTarif.nilaitarif, MasterTarif.idtarif)
            .outerjoin(JnsTarif, MasterTarif.kdjnstarif == JnsTarif.kdjnstarif)
            .outerjoin(JnsKendaraan, JnsKendaraan.jnskendid == JnsTarif.jnskendid)
            .filter(
                group_column == vehicle_group,
                JnsKendaraan.katid == "K",
                MasterTarif.namatarif.ilike("%bulan%"),
            )
            .all()
        )
        return {
            row.namatarif.split()[0]: ComponentTariff(row.idtarif, Decimal(str(row.nilaitarif)))
            for row in rows
            if row.namatarif and row.namatarif.strip() and row.nilaitarif is not None
        }

    def get_pnbp_tariff(self, wp: Optional[MasterWp]) -> dict[str, Decimal]:
        return {key: tariff.amount for key, tariff in self.get_pnbp_tariff_entries(wp).items()}

    def get_pnbp_tariff_entries(self, wp: Optional[MasterWp]) -> dict[str, ComponentTariff]:
        wp = self._require_wp(wp)
        if not wp.jnskendid:
            return {}

        roda = (
            self.db.query(JnsJr.roda)
            .join(JnsKendaraan, JnsJr.jnsjrid == JnsKendaraan.jnsjrid)
            .filter(JnsKendaraan.jnskendid == wp.jnskendid)
            .scalar()
        )
        if roda is None:
            raise NotFoundError("Data Roda", wp.jnskendid)

        rows = (
            self.db.query(MasterTarif.namatarif, MasterTarif.nilaitarif, MasterTarif.idtarif)
            .outerjoin(JnsTarif, MasterTarif.kdjnstarif == JnsTarif.kdjnstarif)
            .filter(JnsTarif.jnskendid == f"P0{roda}")
            .all()
        )
        return {
            row.namatarif: ComponentTariff(row.idtarif, Decimal(str(row.nilaitarif)))
            for row in rows
            if row.namatarif and row.nilaitarif is not None
        }
