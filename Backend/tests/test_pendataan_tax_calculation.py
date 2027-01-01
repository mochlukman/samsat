from datetime import date
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi import HTTPException

from app.domain.entities.masterflow import MasterFlow
from app.domain.entities.mastertarif import ComponentTariff
from app.domain.entities.masterwp import MasterWp
from app.schemas.pendataan_schema import MasaPajakDetailDTO, SavePendataanRequest
from app.services.tax_calculator import TaxCalculator
from app.usecases.pendataan_usecase import PendataanUsecase


def test_calculate_tax_by_idwp_uses_shared_progressive_pkb_calculator():
    repository = MagicMock()
    repository.get_masterwp.return_value = MasterWp(
        idwp=1,
        insidentil="0",
        kendke=2,
        jnskendid="P02",
        idjnsd=10,
        tahunbuat=2020,
        idmerk=5,
        tipe="MODEL-X",
    )
    repository.get_mastertarif.return_value = SimpleNamespace(
        nilaijual=Decimal("84150000"),
        bobot=Decimal("1.085"),
    )
    repository.get_pkb_rates.return_value = {}

    result = PendataanUsecase(repository).calculate_tax_by_idwp(1)

    assert result == Decimal("2282569")
    assert result == TaxCalculator.calculate_annual_pkb(
        Decimal("84150000"), Decimal("1.085"), 2
    )


def test_process_and_save_pendataan_saves_enabled_tax_components():
    repository = MagicMock()
    wp = SimpleNamespace(
        idmerk=5,
        tipe="MODEL-X",
        tahunbuat=2020,
        jnskendid="P02",
        kdplat="H",
        kendke=1,
        sdstnk=date(2026, 1, 1),
        akhirskp=date(2024, 1, 1),
    )
    repository.get_masterwpdata_with_wp.return_value = (
        SimpleNamespace(idwpdata=10),
        wp,
    )
    repository.has_saved_tax_period.return_value = False
    repository.get_history.return_value = SimpleNamespace(data=[])
    repository.get_masterflow.return_value = MasterFlow(
        kdflow="FLOW01",
        nmflow="Test flow",
        pkb="41",
        bbn1="42",
        bbn2="0",
        swd="31",
        stnkbaru="15",
        tnkb="16",
    )
    repository.get_mastertarif.return_value = SimpleNamespace(
        idtarif=123,
        nilaijual=Decimal("11900000"),
        bobot=Decimal("1"),
    )
    repository.get_plate_tax_rates.return_value = SimpleNamespace(
        kdplat="H", numpkb=Decimal("1.5"), opsnumpkb=Decimal("1.2"), minnumpkb=Decimal("24.7"),
        opspkb=Decimal("66"), opsnumbbn1=Decimal("12"), minnumbbn1=Decimal("37"), opsbbn=Decimal("66"),
    )
    repository.get_swdkllj_tariff_entries.return_value = {
        "01": ComponentTariff(201, Decimal("500")),
        "12": ComponentTariff(212, Decimal("1000")),
    }
    repository.get_pnbp_tariff_entries.return_value = {
        "PNBP PENERBITAN STNK Roda 2": ComponentTariff(301, Decimal("2000")),
        "Penerbitan TNKB": ComponentTariff(302, Decimal("3000")),
    }
    repository.save_pendataan.return_value = [
        (55, "26000001"),
        (56, "26000002"),
        (57, "26000003"),
        (58, "26000004"),
    ]

    request = SavePendataanRequest(
        idwp=7,
        kdflow="FLOW01",
        spt="SPT-2026",
        is_luar_wilayah=False,
        masa_pajak_details=[
            MasaPajakDetailDTO(
                awal=date(2025, 1, 1),
                akhir=date(2026, 1, 1),
                pajak=Decimal("1"),
            ),
        ],
    )

    result = PendataanUsecase(repository).process_and_save_pendataan(request, "tester")

    assert result.idpendataan == 55
    assert result.idpendataan_list == [55, 56, 57, 58]
    assert result.spt_list == ["26000001", "26000002", "26000003", "26000004"]
    repository.get_plate_tax_rates.assert_called_once_with("H")
    assert "spt" not in repository.save_pendataan.call_args.kwargs
    assert repository.save_pendataan.call_args.kwargs["component_records"] == [
        {
            "tarifpjk": Decimal("70968"),
            "jmlomzetawal": Decimal("11900000"),
            "components": [
                {
                    "detail_amount": Decimal("11900000"),
                    "tarifpjk": Decimal("70968"),
                    "jmlomzetawal": Decimal("11900000"),
                    "transid": "41",
                    "nourut": 41,
                    "usahaid": 123,
                }
            ],
        },
        {
            "tarifpjk": Decimal("593762"),
            "jmlomzetawal": Decimal("11900000"),
            "components": [
                {
                    "detail_amount": Decimal("11900000"),
                    "tarifpjk": Decimal("593762"),
                    "jmlomzetawal": Decimal("11900000"),
                    "transid": "42",
                    "nourut": 42,
                    "usahaid": 123,
                },
            ],
        },
        {
            "tarifpjk": Decimal("1000"),
            "jmlomzetawal": Decimal("1000"),
            "components": [
                {
                    "detail_amount": Decimal("1000"),
                    "tarifpjk": Decimal("1000"),
                    "jmlomzetawal": Decimal("1000"),
                    "transid": "31",
                    "nourut": 1,
                    "usahaid": 212,
                },
            ],
        },
        {
            "tarifpjk": Decimal("5000"),
            "jmlomzetawal": Decimal("5000"),
            "components": [
                {
                    "detail_amount": Decimal("2000"),
                    "tarifpjk": Decimal("2000"),
                    "jmlomzetawal": Decimal("11900000"),
                    "transid": "15",
                    "nourut": 1,
                    "usahaid": 301,
                },
                {
                    "detail_amount": Decimal("3000"),
                    "tarifpjk": Decimal("3000"),
                    "jmlomzetawal": Decimal("11900000"),
                    "transid": "16",
                    "nourut": 1,
                    "usahaid": 302,
                }
            ],
        },
    ]

    repository.save_pendataan.reset_mock()
    repository.get_pnbp_tariff_entries.return_value.pop("Penerbitan TNKB")
    try:
        PendataanUsecase(repository).process_and_save_pendataan(request, "tester")
    except HTTPException as error:
        assert error.status_code == 422
        assert error.detail == "Master tariff is required for pendataan component 16."
    else:
        raise AssertionError("Expected the save to reject a missing TNKB tariff")
    repository.save_pendataan.assert_not_called()
