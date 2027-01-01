import pytest
from fastapi import HTTPException
from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.infrastructure.repositories.ketetapan_repository_impl import KetetapanRepositoryImpl


def test_ketetapan_penalties_use_linked_charge_and_plate_rates():
    db = MagicMock()
    query = db.query.return_value
    query.join.return_value = query
    query.outerjoin.return_value = query
    query.filter.return_value = query

    assessment = SimpleNamespace(
        idpenetapan=123,
        masaawal=date(2026, 9, 4),
        tgljatuhtempo=date(2026, 12, 9),
        tarifpajak=Decimal("1493402"),
    )
    vehicle = SimpleNamespace(sdstnk=None)
    flow = SimpleNamespace(
        pkb="11", bbn1="21", bbn2=None, swd="31", stnkbaru="41", perpanjangstnk=None, tnkb="42",
    )
    plate = SimpleNamespace(
        dnumpkb=Decimal("1"), dnumbbn=Decimal("1"),
        opsdnumpkb=Decimal("2"), opsdnumbbn=Decimal("2"),
        dumorg=Decimal("60"), dumbrg=Decimal("75"),
    )
    query.first.return_value = (assessment, vehicle, flow, plate, "4.1.1.01.10.001")
    details = db.execute.return_value
    details.all.return_value = [SimpleNamespace(transid="21", bobot=Decimal("1.25"), nmumum="UmBrg")]

    repository = KetetapanRepositoryImpl(db)
    calculation_date = date(2026, 12, 9)
    bbn = repository.calculate_denda(123, calculation_date)
    assert bbn.denda == Decimal("89604")
    assert bbn.tarif.bobot == Decimal("1.25")
    assert bbn.tarif.jnsumum == "UmBrg"
    assert bbn.tarif.dumbrg == Decimal("75")
    assert repository.calculate_denda_pkb(123, calculation_date).denda == bbn.denda
    assert repository.calculate_denda_swd(123, calculation_date).denda == 0

    with pytest.raises(HTTPException) as early:
        repository.calculate_denda(123, date(2026, 12, 8))
    assert early.value.status_code == 422
    assessment.masaawal = date(2024, 9, 4)
    assessment.tgljatuhtempo = date(2024, 12, 9)
    assert repository.calculate_denda(123, date(2024, 12, 9)).denda == Decimal("44802")

    assessment.tgljatuhtempo = calculation_date
    assessment.tarifpajak = Decimal("35000")
    details.all.return_value = [SimpleNamespace(transid="31", bobot=None, nmumum=None)]
    swd = repository.calculate_denda(123, date(2026, 12, 10))
    assert swd.denda == Decimal("8000")
    assert swd.tarif.jnsumum == "DUmOrg"

    details.all.return_value = [
        SimpleNamespace(transid="41", bobot=None, nmumum=None),
        SimpleNamespace(transid="42", bobot=None, nmumum=None),
    ]
    assert repository.calculate_denda(123, date(2026, 12, 10)).denda == 0
