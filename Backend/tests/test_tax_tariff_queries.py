from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.domain.entities.mastertarif import ComponentTariff
from app.infrastructure.repositories.hitung_tarif_repository_impl import HitungTarifRepositoryImpl
from app.infrastructure.repositories.penetapan_repository_impl import PenetapanRepositoryImpl
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries


def _query_mock(terminal_method, result):
    query = MagicMock()
    query.filter.return_value = query
    if terminal_method == "scalar":
        query.scalar.return_value = result
    else:
        query.all.return_value = result
    return query


def test_swdkllj_lookup_uses_private_plate_group_and_month_keys():
    vehicle_query = _query_mock("first", None)
    vehicle_query.first.return_value = SimpleNamespace(golpjr=2, golujr=5)
    plate_query = _query_mock("scalar", "P")
    tariffs_query = _query_mock(
        "all",
        [
            SimpleNamespace(namatarif="12 Bulan", nilaitarif=Decimal("140000"), idtarif=112),
            SimpleNamespace(namatarif="03 Bulan", nilaitarif=Decimal("35000"), idtarif=103),
        ],
    )
    tariffs_query.outerjoin.return_value = tariffs_query
    db = MagicMock()
    db.query.side_effect = [vehicle_query, plate_query, tariffs_query] * 2
    wp = SimpleNamespace(jnskendid="C01", kdplat="01")

    queries = TaxTariffQueries(db)
    result = queries.get_swdkllj_tariff(wp)

    assert result == {"12": Decimal("140000"), "03": Decimal("35000")}
    assert queries.get_swdkllj_tariff_entries(wp) == {
        "12": ComponentTariff(112, Decimal("140000")),
        "03": ComponentTariff(103, Decimal("35000")),
    }


def test_pnbp_lookup_preserves_full_tariff_names():
    wheel_query = _query_mock("scalar", 4)
    wheel_query.join.return_value = wheel_query
    tariffs_query = _query_mock(
        "all",
        [
            SimpleNamespace(
                namatarif="Penerbitan STNK",
                nilaitarif=Decimal("200000"),
                idtarif=201,
            ),
            SimpleNamespace(
                namatarif="Penerbitan TNKB",
                nilaitarif=Decimal("100000"),
                idtarif=202,
            ),
        ],
    )
    tariffs_query.outerjoin.return_value = tariffs_query
    db = MagicMock()
    db.query.side_effect = [wheel_query, tariffs_query] * 2
    wp = SimpleNamespace(jnskendid="C01")

    queries = TaxTariffQueries(db)
    result = queries.get_pnbp_tariff(wp)

    assert result == {
        "Penerbitan STNK": Decimal("200000"),
        "Penerbitan TNKB": Decimal("100000"),
    }
    assert queries.get_pnbp_tariff_entries(wp) == {
        "Penerbitan STNK": ComponentTariff(201, Decimal("200000")),
        "Penerbitan TNKB": ComponentTariff(202, Decimal("100000")),
    }


def test_hitung_tarif_repository_delegates_tariff_lookups():
    repository = HitungTarifRepositoryImpl(MagicMock(), region=1)
    repository.tax_tariff_queries = MagicMock()
    wp = object()
    repository.tax_tariff_queries.get_swdkllj_tariff.return_value = {"12": Decimal("140000")}
    repository.tax_tariff_queries.get_pnbp_tariff.return_value = {"Penerbitan STNK": Decimal("200000")}

    assert repository.get_swdkllj_tariff(wp) == {"12": Decimal("140000")}
    assert repository.get_pnbp_tariff(wp) == {"Penerbitan STNK": Decimal("200000")}
    repository.tax_tariff_queries.get_swdkllj_tariff.assert_called_once_with(wp)
    repository.tax_tariff_queries.get_pnbp_tariff.assert_called_once_with(wp)


def test_penetapan_repository_delegates_tariff_lookups():
    repository = PenetapanRepositoryImpl(MagicMock())
    repository.tax_tariff_queries = MagicMock()
    wp = object()
    repository.tax_tariff_queries.get_swdkllj_tariff.return_value = {"12": Decimal("140000")}
    repository.tax_tariff_queries.get_pnbp_tariff.return_value = {"Penerbitan TNKB": Decimal("100000")}

    assert repository._get_swdkllj_tariffs(wp) == {"12": Decimal("140000")}
    assert repository._get_pnbp_tariffs(wp) == {"Penerbitan TNKB": Decimal("100000")}
    repository.tax_tariff_queries.get_swdkllj_tariff.assert_called_once_with(wp)
    repository.tax_tariff_queries.get_pnbp_tariff.assert_called_once_with(wp)
