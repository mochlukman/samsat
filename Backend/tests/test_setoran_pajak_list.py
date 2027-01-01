from types import SimpleNamespace
from datetime import date
from decimal import Decimal

from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import AppGroupUser, TransSts
from app.interfaces.api.setoran_pajak import get_setoran_pajak_list, get_usecase


def test_legacy_order_and_setoran_list_response():
    with Session(create_engine("sqlite://")) as db:
        db.execute(text("ATTACH DATABASE ':memory:' AS public"))
        db.execute(text("CREATE TABLE masterbendahara (idbend INTEGER, idpegawai INTEGER)"))
        db.execute(text("CREATE TABLE masterpegawai (idpegawai INTEGER, nama TEXT)"))
        db.execute(text("INSERT INTO masterbendahara VALUES (1, 7)"))
        db.execute(text("INSERT INTO masterpegawai VALUES (7, 'Rina')"))
        db.execute(text("""
            CREATE VIEW public.vw_setoranupt AS
            SELECT 1 AS headerid, 'B' AS nosts, '2025-12-31' AS tglsetoran,
                   6 AS uptid, 'UPT 6' AS upt, 2 AS bendaharaid, 0 AS jmlsetoran,
                   '0' AS kodesb, 'WR' AS penyetor
            UNION ALL SELECT 2, 'A', '2025-12-31', 6, 'UPT 6', 1, 125, '3', 'SKPD'
            UNION ALL SELECT 3, 'A', '2025-12-30', 6, 'UPT 6', 1, 50, '3', 'SKPD'
            UNION ALL SELECT 4, 'A', '2024-12-31', 6, 'UPT 6', 1, 50, '3', 'SKPD'
            UNION ALL SELECT 5, 'A', '2025-12-31', 7, 'UPT 7', 1, 50, '3', 'SKPD'
        """))

        for model in (AppGroupUser, TransSts):
            model.__table__.create(db.get_bind())
        db.add(AppGroupUser(kdgroup="penerimaan", nmgroup="Operator", stinsert="Y", stupdate="Y", stdelete="Y"))
        db.add(TransSts(idsts=2, idupt=6, idbend=1, nosts="A", statbayar="3", keterangan="Test"))
        db.flush()

        def fetch(**params):
            request = SimpleNamespace(state=SimpleNamespace(unit=6, userid="operator", role="penerimaan"))
            return get_setoran_pajak_list(request, tahun=2025, idupt=7, usecase=get_usecase(db), **params)

        assert fetch(limit=1) == {
            "status": "success",
            "data": {
                "allowed_units": 6, "can_create": True, "total": 3, "page": 1, "limit": 1,
                "items": [{
                    "can_edit": True, "can_delete": True, "idsts": 2, "nosts": "A", "uptd_penyetor": "UPT 6",
                    "penyetor": "Rina", "tglsts": date(2025, 12, 31),
                    "jumlah": Decimal("125"), "statbayar": "3",
                }],
            },
        }
        second = fetch(page=2, limit=1)["data"]["items"][0]
        assert second["idsts"] == 1
        assert second["penyetor"] is None
        assert second["jumlah"] == 0
        assert fetch(penyetor="rin")["data"]["total"] == 2
        assert fetch(sort_by="idsts", sort_dir="desc")["data"]["items"][0]["idsts"] == 3
