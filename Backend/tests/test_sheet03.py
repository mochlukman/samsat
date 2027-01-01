"""Sheet 03 role decisions, before account, menu and record checks."""
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi import HTTPException

from app.core.access_policy import permits
from app.core.exceptions import AccessDeniedError
from app.interfaces.api.masterwp import delete_masterwp
from app.interfaces.api.regional_access import report_area

ADMIN = {"administrator"}
UPT = {"adminupt"}
POLICE = {"polisi", "adminpol"}
JR = {"jr", "adminjr"}
CENTRAL = ADMIN | {"bapenda"}
REPORT = CENTRAL | UPT | POLICE | JR | {"pendaftaran", "penetapan", "penerimaan", "penagihan"}
ALL = REPORT | {"dealer", "hittarif", "stpd"}
REGISTRATION = UPT | {"pendaftaran"}
ASSESSMENT = UPT | {"penetapan"}


@pytest.mark.parametrize("path,readers,writers", [
    ("pendataan", REGISTRATION | ASSESSMENT, REGISTRATION),
    ("penetapan", ASSESSMENT, ASSESSMENT),
    ("pengajuan", REGISTRATION | ASSESSMENT, REGISTRATION | ASSESSMENT),
    ("ketetapan", REPORT - {"pendaftaran"}, ADMIN | ASSESSMENT),
    ("pembayaran", CENTRAL | UPT | JR | POLICE | {"penerimaan"}, ADMIN | UPT | {"penerimaan"}),
    ("surat-tagihan", ADMIN | UPT | {"penagihan", "stpd"}, ADMIN | UPT | {"penagihan"}),
    ("transaksi-penagihan", CENTRAL | UPT | {"penagihan"}, ADMIN | UPT | {"penagihan"}),
])
def test_transactions(path, readers, writers):
    prefix = "/api/v1/" + path
    for role in ALL:
        for suffix in ("", "/", "/1/detail"):
            assert permits(role, "GET", prefix + suffix) == (role in readers)
        for method in ("POST", "PUT", "PATCH", "DELETE"):
            if path == "transaksi-penagihan" and method == "PATCH":
                continue
            assert permits(role, method, prefix + "/1") == (role in writers)


@pytest.mark.parametrize("report,readers", [
    ("datapemilik", REPORT),
    ("rekappenerimaan/wjb-pajak", REPORT),
    ("daftarskp/db", REPORT),
    ("rekapitulasi", REPORT),
    ("rekappenerimaan/tgk", CENTRAL | UPT | {"penagihan"}),
    ("piutang", CENTRAL),
    ("rekappenerimaan/hari", CENTRAL | UPT | POLICE | JR),
    ("setoranbpp", CENTRAL | UPT),
    ("realisasipendapatan", CENTRAL | UPT),
])
def test_report_readers(report, readers):
    path = "/api/v1/report/" + report
    for role in ALL:
        assert permits(role, "GET", path) == (role in readers)
        assert not permits(role, "POST", path)


def test_all_regions_depends_on_report():
    for role in REPORT:
        user = SimpleNamespace(kdgroup=role, idkabkota=4)
        for induk in (True, False):
            if role in CENTRAL or (induk and role in POLICE):
                assert report_area(user, 5, induk=induk) == 5
            else:
                assert report_area(user, None, induk=induk) == 4
                with pytest.raises(HTTPException) as exc:
                    report_area(user, 5, induk=induk)
                assert exc.value.status_code == 403


def test_master_delete_requires_same_region():
    uc = Mock()
    uc.repository.lock_vehicle.return_value = SimpleNamespace(idkabkokta=5)
    with pytest.raises(AccessDeniedError):
        delete_masterwp(1, SimpleNamespace(kdgroup="pendaftaran", idkabkota=4), uc)
    uc.delete.assert_not_called()


@pytest.mark.parametrize("role", ["adminupt", "pendaftaran", "polisi", "adminpol"])
def test_transfer_reads_include_details(role):
    for path in ("mutasimasuk/1", "mutasimasuk/1/nopol", "mutasikeluar/1", "mutasikeluar/tujuan"):
        assert permits(role, "GET", "/api/v1/masterwp/" + path)
    assert permits(role, "POST", "/api/v1/masterwp/mutasimasuk/1/validasi") == (role in POLICE)
