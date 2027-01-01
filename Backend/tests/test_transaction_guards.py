from datetime import date, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import Mock
from zoneinfo import ZoneInfo

import pytest
from pydantic import ValidationError

from app.core.access_policy import permits
from app.core.exceptions import DatabaseConflictError
from app.infrastructure.orm.models import MasterWp
from app.infrastructure.repositories.pendataan_repository_impl import PendataanRepositoryImpl
from app.infrastructure.repositories.transpenagihan_repository_impl import TransPenagihanRepositoryImpl
from app.schemas.pendataan_schema import SavePendataanRequest
from app.schemas.pembayaran_schema import UpdateNoseriRequest


def test_restricted_transaction_writes():
    for role in ("jr", "adminjr"):
        assert permits(role, "PATCH", "/api/v1/pembayaran/1/validasi-jr")
        assert not permits(role, "PATCH", "/api/v1/ketetapan/1")
    assert not permits("polisi", "PATCH", "/api/v1/pembayaran/1/validasi-jr")
    assert not permits("penerimaan", "DELETE", "/api/v1/ketetapan/1")
    for role in ("adminupt", "administrator", "penetapan"):
        assert permits(role, "DELETE", "/api/v1/ketetapan/1")


def test_sheet_05_tariff_access():
    path = "/api/v1/hitung-tarif/"
    for role in ("administrator", "adminupt", "polisi", "adminpol", "jr", "adminjr",
                 "bapenda", "pendaftaran", "penetapan", "penerimaan", "penagihan", "hittarif"):
        assert permits(role, "GET", path + "kendaraan")
        assert permits(role, "GET", path + "flow")
        assert permits(role, "POST", path + "calculate")
    assert permits("dealer", "GET", path + "kendaraan")
    assert not permits("dealer", "GET", path + "flow")
    for action in ("pre-calculate", "calculate", "cetak"):
        assert not permits("dealer", "POST", path + action)


def test_registration_period_boundaries():
    def submit(flow, end):
        return SavePendataanRequest(idwp=1, kdflow=flow, is_luar_wilayah=False,
            masa_pajak_details=[dict(awal="2024-02-29", akhir=end, pajak=1)])
    submit("11", "2025-02-28")
    submit("01", "2026-02-28")
    for flow, end in [("22", "2026-02-28"), ("01", "2024-02-28"), ("01", "2025-03-01")]:
        with pytest.raises(ValidationError):
            submit(flow, end)


def test_eligibility_rechecks_documents_window_and_unpaid_skp():
    db = Mock()
    db.scalar.return_value = None
    repo = PendataanRepositoryImpl(db)
    day = datetime.now(ZoneInfo("Asia/Jakarta")).date() + timedelta(days=90)
    wp = MasterWp(idwp=1, tglstnk=day, sdstnk=day + timedelta(days=365), nobpkb="1234567")
    repo._check_eligibility(wp, "11", day)
    for flow, offset in [("01", 1), ("22", -1)]:
        with pytest.raises(DatabaseConflictError):
            repo._check_eligibility(wp, flow, day + timedelta(days=offset))
    for field, value in [("stblokir", "1"), ("idklasifikasi", "M"), ("nobpkb", "123"), ("sdstnk", None)]:
        old = getattr(wp, field)
        setattr(wp, field, value)
        with pytest.raises(DatabaseConflictError):
            repo._check_eligibility(wp, "11", day)
        setattr(wp, field, old)
    db.scalar.return_value = 5
    with pytest.raises(DatabaseConflictError, match="SKP"):
        repo._check_eligibility(wp, "11", day)


@pytest.mark.parametrize("serial", ["123", "ABCDEFGHIJ", "26123456789", "2600000000"])
def test_invalid_edited_serial(serial):
    with pytest.raises(ValidationError):
        UpdateNoseriRequest(idkohir=1, noseri=serial)


@pytest.mark.parametrize("status,paid", [("06", None), ("01", date.today())])
def test_letter_print_guard(status, paid):
    repo = TransPenagihanRepositoryImpl(Mock())
    repo.get_by_id = Mock(return_value=SimpleNamespace(status=status, tglpaid=paid))
    repo._build_surat_tagihan_create_response = Mock()
    with pytest.raises(DatabaseConflictError):
        repo.get_surat_tagihan_cetak(1, "operator")
