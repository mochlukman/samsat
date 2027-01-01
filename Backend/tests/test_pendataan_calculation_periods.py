from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import TransPendataan, TransPenetapan
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.schemas.pendataan_schema import (
    CalculateTaxRequest,
    CalculateTaxVehicleContextDTO,
    CalculateTaxVehicleDataDTO,
)
from app.usecases.pendataan_usecase import PendataanUsecase


def test_calculate_returns_saved_periods_with_matching_assessment_status():
    engine = create_engine("sqlite://")
    TransPendataan.__table__.create(engine)
    TransPenetapan.__table__.create(engine)
    with Session(engine) as db:
        db.add_all([
            TransPendataan(
                idpendataan=record_id,
                idwpdata=object_id,
                spt=f"SPT{record_id}",
                tglpendataan=date(2026, 1, 2),
                masaawal=start,
                masaakhir=end,
                uruttgl=sequence,
                tarifpjk=record_id * 100,
                status="2",
                idupt=1,
            )
            for record_id, object_id, start, end, sequence in [
                (1, 1393720, date(2025, 1, 1), date(2026, 1, 1), 2),
                (2, 1393720, date(2024, 1, 1), date(2025, 1, 1), 3),
                (3, 1393720, None, None, 4),
                (4, 1393721, date(2026, 1, 1), date(2027, 1, 1), 1),
            ]
        ])
        db.add_all([
            TransPenetapan(
                idpenetapan=assessment_id,
                idkohir=assessment_id,
                idwpdata=1393720,
                masaawal=start,
                masaakhir=end,
                uruttgl=sequence,
                tglpenetapan=assessed_on,
                tarifpajak=999,
                statbayar="0",
                status="1",
            )
            for assessment_id, start, end, sequence, assessed_on in [
                (1, date(2025, 1, 1), date(2026, 1, 1), 2, date(2026, 1, 3)),
                (2, date(2024, 1, 1), date(2025, 1, 1), 3, None),
                (3, date(2024, 1, 1), date(2025, 1, 1), 2, date(2025, 1, 3)),
            ]
        ])
        db.flush()

        repository = PendataanRepositoryImpl(db)
        usecase = PendataanUsecase(repository)
        vehicle = CalculateTaxVehicleContextDTO(
            idwp=7,
            objekbadanid=1393720,
            nopol="DG1234AB",
            data_kendaraan=CalculateTaxVehicleDataDTO(),
        )
        wp = SimpleNamespace(idmerk=None, kendke=None)
        request = CalculateTaxRequest(idwp=7, kdflow="01", is_luar_wilayah=False, is_match=True)
        with patch.object(repository, "get_calculation_vehicle", return_value=(wp, vehicle)) as load:
            result = usecase.calculate_tax_simulation(request)
            load.return_value = (wp, vehicle.model_copy(update={"objekbadanid": 1393722}))
            empty_result = usecase.calculate_tax_simulation(request)

    assert [period.spt for period in result.masa_pajak] == ["SPT1", "SPT2", "SPT3"]
    assert [period.status for period in result.masa_pajak] == ["SKP", "Terdata", "Terdata"]
    assert result.masa_pajak[0].awal == date(2025, 1, 1)
    assert result.masa_pajak[0].akhir == date(2026, 1, 1)
    assert result.masa_pajak[0].tglpendataan == date(2026, 1, 2)
    assert result.masa_pajak[0].pajak == Decimal("100")
    assert result.masa_pajak[2].awal is None
    assert result.total_pajak == result.grand_total == Decimal("600")
    assert result.total_denda == Decimal("0")
    assert empty_result.masa_pajak == []
    assert empty_result.total_pajak == empty_result.grand_total == Decimal("0")
