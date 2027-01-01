from datetime import date, datetime
from types import SimpleNamespace

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    MasterFlow, MasterJnsPendapatan, MasterWpData, TransDataKohir, TransPendataanDet,
    TransPenagihan, TransPenetapan,
)
from app.infrastructure.repositories.public_bill import public_bill


@pytest.fixture()
def db():
    engine = create_engine("sqlite://")
    for model in (MasterFlow, MasterJnsPendapatan, MasterWpData, TransDataKohir,
                  TransPendataanDet, TransPenagihan, TransPenetapan):
        model.__table__.create(engine)
    with Session(engine) as session:
        session.add(MasterFlow(kdflow="11", nmflow="Test", pkb="11", stnkbaru="41", tnkb="42"))
        for key, prefix in enumerate(("4.1.1.01", "4.9.9.01", "4.9.9.02", "4.1.1.03"), 1):
            session.add(MasterJnsPendapatan(idjnsd=key, kdrek=prefix, nmjnspendapatan="Test"))
            session.add(MasterWpData(idwpdata=key, idwp=1, idjnsd=key))
        for key in (1, 2, 3):
            session.add(TransDataKohir(idkohir=key, idwp=2 if key == 3 else 1, penagih="01"))
        yield session
    engine.dispose()


vehicle = SimpleNamespace(idwp=1, akhirskp=date(2027, 9, 4))


def assessment(key, kohir, component, value, paid="1", **kwargs):
    return TransPenetapan(idpenetapan=key, idkohir=kohir, idwpdata=component, kdflow="11",
                           uruttgl=key, tarifpajak=value, statbayar=paid, status="1", **kwargs)


def test_paid_latest_only_and_no_double_count(db):
    db.add_all([assessment(1, 1, 1, 999), assessment(2, 2, 1, 100, jmlomzetawal=20000, opskota=30),
                assessment(3, 2, 2, 160), assessment(4, 2, 3, 35), assessment(5, 2, 4, 200),
                assessment(6, 3, 1, 300, "0")])
    for key, code, value in [(1, "41", 100), (2, "42", 60)]:
        db.add(TransPendataanDet(idpendataandet=key, idpendataan=1, idpenetapan=3, nourut=key,
                                 transid=code, tarifpajak=value, ket1="", usahaid=1, status="1"))
    bill = public_bill(db, vehicle)
    assert bill["status"] == "Lunas" and bill["sisa_tagihan"] == 0
    assert bill["total"] == 495 and bill["nilai_jual"] == 20000
    assert (bill["pnbp_stnk"], bill["pnbp_tnkb"]) == (100, 60)
    assert bill["jatuh_tempo"] == vehicle.akhirskp


def test_open_assessments_take_priority(db):
    cancelled = assessment(4, 2, 1, 999, "0")
    cancelled.status = "0"
    db.add_all([assessment(1, 1, 1, 100, "N", denda=5, kenaikan=2, tgljatuhtempo=date(2026, 5, 1)),
                assessment(2, 2, 2, 50, "0"), assessment(3, 2, 3, 35), cancelled])
    bill = public_bill(db, vehicle)
    assert bill["status"] == "Belum lunas"
    assert bill["total"] == bill["sisa_tagihan"] == 157
    assert bill["denda_pkb"] == 7 and bill["pnbp_lain"] == 50
    assert bill["jatuh_tempo"] == date(2026, 5, 1)


def test_letter_and_no_data(db):
    assert public_bill(db, vehicle) is None
    letter = TransPenagihan(idhistory=1, idwp=1, nourut=1, masaawal=datetime(2027, 9, 4),
                            masaakhir=datetime(2028, 9, 4), tglteguran=datetime(2027, 10, 4),
                            dateupd=datetime(2027, 10, 4), pokokpkb=100, dendaswd=10)
    db.add(letter)
    bill = public_bill(db, vehicle)
    assert bill["sumber"] == "surat_tagihan" and bill["sisa_tagihan"] == 110
    letter.tglpaid = datetime(2027, 10, 5)
    assert public_bill(db, vehicle) is None
