from datetime import date
from decimal import Decimal
from unittest.mock import MagicMock
from fastapi import HTTPException

from app.domain.entities.masterflow import MasterFlow
from app.domain.entities.masterwp import MasterWp
from app.interfaces.api.hitung_tarif import (
    calculate,
    cetak,
    list_flow,
    list_kendaraan,
    pre_calculate,
)
from app.schemas.hitung_tarif_schema import (
    CalculateRequest,
    CetakHitungTarifRequest,
    PreCalculateRequest,
)
from app.services.tax_calculator import (
    ChargeType,
    ReliefType,
    TaxComponentCode,
    TaxReliefProgram,
    TaxReliefRule,
)
from app.services.flow_configuration import FlowConfigurationService
from app.usecases.hitung_tarif_usecase import HitungTarifUseCase


def test_hitung_tarif():
    repo = MagicMock()
    repo.get_pkb_rates.return_value = {}
    # Mock flows
    repo.get_flow_list.return_value = [
        MasterFlow(kdflow="01", nmflow="Perpanjangan STNK", status="1")
    ]
    repo.get_flow_by_kdflow.return_value = MasterFlow(
        kdflow="01", nmflow="Perpanjangan STNK", status="1"
    )

    # Mock kendaraan list
    repo.get_kendaraan_list.return_value = (
        [
            {
                "idwp": 1,
                "objekbadanno": "B1234XYZ",
                "namabadan": "PT TEST",
                "nmjnspendapatan": "PKB Tahunan",
                "wilayah": "Jakarta Selatan - Kebayoran Baru - Senayan",
            }
        ],
        1,
    )

    # Mock WP detail
    mock_wp = MasterWp(
        idwp=1,
        objekbadanno="B1234XYZ",
        namabadan="PT TEST",
        insidentil="0",
        nopollama="B9999OLD",
        kdplat="01",
        alamat="Jl. Sudirman No 1",
        awalskp=date(2023, 1, 1),
        akhirskp=date(2024, 1, 1),
    )
    repo.get_wp_detail_for_hitung.return_value = {
        "wp": mock_wp,
        "nmjnspendapatan": "PKB Tahunan",
        "kdrek": "4.1.1.01.01",
        "nmkelurahan": "Senayan",
        "nmkecamatan": "Kebayoran Baru",
        "nmkabkota": "Jakarta Selatan",
        "nik": "3171234567890001",
        "jnskend": "Mobil",
        "nmrt": "01",
        "nmrw": "02",
        "nmtarif": "Tarif mobil",
    }
    repo.get_pnbp_tariff.return_value = {
        "Penerbitan STNK": Decimal("200000"),
        "Penerbitan TNKB": Decimal("100000"),
    }

    uc = HitungTarifUseCase(repo)

    # 1. Test get flows
    flows = uc.get_flows()
    assert len(flows) == 1
    assert flows[0].kdflow == "01"
    assert flows[0].nmflow == "Perpanjangan STNK"

    # API handler check for flow
    api_flow_res = list_flow(usecase=uc)
    assert api_flow_res["status"] == "success"
    assert len(api_flow_res["data"]) == 1
    assert api_flow_res["data"][0]["kdflow"] == "01"

    # 2. Test get kendaraan list
    k_list = uc.get_kendaraan_list(
        search_key="objekbadanno",
        search_value="B1234XYZ",
        start_date=date(2023, 1, 1),
        end_date=date(2023, 12, 31),
        page=1,
        limit=10,
    )
    assert k_list.total == 1
    assert k_list.items[0].objekbadanno == "B1234XYZ"
    assert k_list.items[0].namabadan == "PT TEST"
    assert k_list.items[0].nmjnspendapatan == "PKB Tahunan"
    assert k_list.items[0].wilayah == "Jakarta Selatan - Kebayoran Baru - Senayan"

    # API handler check for list_kendaraan
    api_k_res = list_kendaraan(
        search_key="nopol",
        search_param="B1234XYZ",
        start_date=date(2023, 1, 1),
        end_date=date(2023, 12, 31),
        usecase=uc,
    )
    assert api_k_res["status"] == "success"
    assert api_k_res["data"]["total"] == 1
    assert api_k_res["data"]["items"][0]["objekbadanno"] == "B1234XYZ"
    assert api_k_res["data"]["items"][0]["namabadan"] == "PT TEST"
    assert api_k_res["data"]["items"][0]["nmjnspendapatan"] == "PKB Tahunan"
    assert api_k_res["data"]["items"][0]["wilayah"] == "Jakarta Selatan - Kebayoran Baru - Senayan"

    # 3. Test pre-calculate
    pre_req = PreCalculateRequest(
        idwp=1,
        kdflow="01",
        penerbitan_stnk=True,
        penerbitan_tnkb=False,
        pengesahan_stnk=True,
        perpanjangan_stnk=False,
    )
    pre_res = uc.pre_calculate(pre_req)
    assert pre_res.nmflow == "Perpanjangan STNK"
    assert pre_res.objekbadanno == "B1234XYZ"
    assert pre_res.kdrek == "4.1.1.01.01"
    assert pre_res.nmjnspendapatan == "PKB Tahunan"
    assert pre_res.options["penerbitan_stnk"] is True
    assert pre_res.options["penerbitan_tnkb"] is False

    # API handler check for pre_calculate
    api_pre_res = pre_calculate(request=pre_req, usecase=uc)
    assert api_pre_res["status"] == "success"
    assert api_pre_res["data"]["objekbadanno"] == "B1234XYZ"

    # 4. Test calculate
    calc_req = CalculateRequest(
        idwp=1,
        kdflow="01",
        penerbitan_stnk=True,
        penerbitan_tnkb=False,
        pengesahan_stnk=True,
        perpanjangan_stnk=False,
    )
    calc_res = uc.calculate(calc_req)
    assert calc_res.nmflow == "Perpanjangan STNK"
    assert calc_res.objekbadanno == "B1234XYZ"
    assert calc_res.pokok_pkb == Decimal("0")
    # admin_stnk is 200000 because penerbitan_stnk is True and vehicle is Mobil
    assert calc_res.admin_stnk == Decimal("200000")
    assert calc_res.jumlah_tagihan == Decimal("200000")

    # API handler check for calculate
    api_calc_res = calculate(request=calc_req, usecase=uc)
    assert api_calc_res["status"] == "success"
    assert api_calc_res["data"]["jumlah_tagihan"] == Decimal("200000")

    # 5. Test cetak
    cetak_req = CetakHitungTarifRequest(
        idwp=1,
        kdflow="01",
        penerbitan_stnk=True,
        penerbitan_tnkb=False,
        pengesahan_stnk=True,
        perpanjangan_stnk=False,
    )
    cetak_res = uc.cetak(cetak_req)
    assert cetak_res.idwp == 1
    assert cetak_res.kdflow == "01"
    assert cetak_res.cetak_payload.objekbadanno == "B1234XYZ"

    # API handler check for cetak
    api_cetak_res = cetak(request=cetak_req, usecase=uc)
    assert api_cetak_res["status"] == "success"
    assert api_cetak_res["data"]["cetak_payload"]["objekbadanno"] == "B1234XYZ"

    print("All HitungTarif unit and API handler tests passed successfully!")

def test_formula_calculations():
    repo = MagicMock()
    repo.get_pkb_rates.return_value = {}
    # Flow with PKB enabled and SWD enabled
    flow = MasterFlow(
        kdflow="01",
        nmflow="PKB Tahunan",
        status="1",
        pkb="1",
        bbn1="0",
        bbn2="0",
        swd="1",
        stnkbaru="0",
        perpanjangstnk="0",
        tnkb="0",
    )
    repo.get_flow_list.return_value = [flow]
    repo.get_flow_by_kdflow.return_value = flow

    # WP: Mobil, 1st vehicle, overdue 2 months
    from datetime import timedelta
    due = date.today() - timedelta(days=60)
    mock_wp = MasterWp(
        idwp=10,
        objekbadanno="B9999ABC",
        namabadan="Budi",
        insidentil="0",
        idmerk=1,
        tipe="AVANZA",
        tahunbuat=2020,
        jnskendid="02",  # Mobil
        kendke=1,
        sdstnk=due,
    )
    repo.get_wp_detail_for_hitung.return_value = {
        "wp": mock_wp,
        "nmjnspendapatan": "PKB",
        "kdrek": "4.1.1.01.01",
        "nmkelurahan": "A",
        "nmkecamatan": "B",
        "nmkabkota": "C",
        "nik": None,
        "jnskend": "Mobil",
        "nmrt": "01",
        "nmrw": "02",
        "nmtarif": "Tarif mobil",
    }
    
    mock_tarif = MagicMock()
    mock_tarif.nilaijual = Decimal("200000000")  # 200M NJKB
    mock_tarif.bobot = Decimal("1.0")
    repo.get_mastertarif.return_value = mock_tarif
    repo.get_swdkllj_tariff.return_value = {"12": Decimal("140000")}

    selected_program = TaxReliefProgram(
        id=1,
        code="PROMO_PKB_50",
        name="Diskon Denda PKB",
        start_date=date.min,
        end_date=date.max,
        rules=(
            TaxReliefRule(
                id=1,
                component_code=TaxComponentCode.PKB,
                charge_type=ChargeType.PENALTY,
                relief_type=ReliefType.DISCOUNT_PERCENT,
                relief_value=Decimal("50"),
            ),
        ),
    )
    tax_relief_repository = MagicMock()
    tax_relief_repository.get_program.return_value = selected_program
    uc = HitungTarifUseCase(repo, tax_relief_repository)
    req = CalculateRequest(
        idwp=10,
        kdflow="01",
        penerbitan_stnk=False,
        penerbitan_tnkb=False,
        pengesahan_stnk=False,
        perpanjangan_stnk=False,
        tax_relief_program_id=1,
    )
    res = uc.calculate(req)

    # NJKB = 200,000,000 * 1.0 * 1.5% = 3,000,000 PKB Pokok
    assert res.pokok_pkb == Decimal("3000000")
    # SWDKLLJ Pokok = 140,000
    assert res.pokok_swdkllj == Decimal("140000")
    # Penalty PKB = 3,000,000 * 2% * 2 months = 120,000
    assert res.denda_pkb == Decimal("120000")
    # Penalty excludes the Rp3,000 ticket fee: (140,000 - 3,000) * 25% = 34,250
    assert res.denda_swdkllj == Decimal("34250")
    # Total pokok = 3,140,000, total denda = 154,250, total tagihan = 3,294,250
    assert res.jumlah_pokok == Decimal("3140000")
    assert res.jumlah_denda == Decimal("154250")
    assert res.jumlah_tagihan == Decimal("3294250")
    assert res.jumlah_tagihan_payable == Decimal("3234250")
    assert res.denda_pkb == Decimal("120000")
    assert res.applied_reliefs[0].relief_amount == Decimal("60000")
    tax_relief_repository.get_program.assert_called_with(1)

    api_calc_res = calculate(request=req, usecase=uc)
    assert api_calc_res["data"]["jumlah_tagihan_payable"] == Decimal("3234250")
    assert api_calc_res["data"]["applied_reliefs"][0]["program_code"] == "PROMO_PKB_50"

    tax_relief_repository.get_program.return_value = TaxReliefProgram(
        id=1,
        code="FUTURE_PROMO",
        name="Future Promo",
        start_date=date.max,
        end_date=date.max,
        rules=selected_program.rules,
    )
    try:
        uc.calculate(req)
    except HTTPException as exc:
        assert exc.status_code == 422
        assert "outside" in exc.detail
    else:
        raise AssertionError("future tax relief program should be rejected")


def test_flow_configuration_service_resolves_flags_and_request_options():
    flow = MasterFlow(
        kdflow="01",
        nmflow="Flow configuration test",
        pkb="1",
        bbn1="0",
        bbn2=None,
        swd="1",
        stnkbaru="0",
        perpanjangstnk="0",
        tnkb="0",
    )

    configuration = FlowConfigurationService().resolve(
        flow,
        penerbitan_stnk=True,
        penerbitan_tnkb=True,
    )

    assert configuration.pkb_enabled is True
    assert configuration.bbn1_enabled is False
    assert configuration.bbn2_enabled is False
    assert configuration.swd_enabled is True
    assert configuration.stnk_enabled is True
    assert configuration.tnkb_enabled is True

if __name__ == "__main__":
    test_hitung_tarif()

    test_formula_calculations()


