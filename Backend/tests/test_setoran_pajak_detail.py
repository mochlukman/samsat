from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.interfaces.api.setoran_pajak import get_usecase


def test_legacy_setoran_detail():
    with Session(create_engine("sqlite://")) as db:
        db.execute(text("ATTACH DATABASE ':memory:' AS public"))
        for statement in (
            """CREATE VIEW public.vw_setoranupt AS SELECT 23 AS headerid, 6 AS uptid,
            'STS23' AS nosts, '2025-12-31' AS tglsetoran, 'ABC' AS singkatupt,
            'SKPD' AS penyetor, 'note' AS keterangan, '3' AS kodesb, 150 AS jmlsetoran""",
            "CREATE TABLE transstsdet (idstsdet, idsts, idjnsd, nilaists)",
            "INSERT INTO transstsdet VALUES (1,23,1,100),(2,23,2,40),(3,23,3,10),(4,24,1,99)",
            "CREATE TABLE masterjnspendapatan (idjnsd, kdrek, nmjnspendapatan)",
            """INSERT INTO masterjnspendapatan VALUES
            (1,'4.1.1.01.10.001','PKB A'),(2,'4.1.1.01.10.002','PKB B')""",
            "CREATE TABLE infopemda (pemdaid, paramvalue)",
            "INSERT INTO infopemda VALUES ('jasaraharja','4.9.9')",
            "CREATE TABLE masterhistory (idhistory, idwp, objekbadanno, dateupdhist)",
            "INSERT INTO masterhistory VALUES (1,7,'OLD','2020-01-01'),(2,7,'NEW','2024-01-01')",
            """CREATE TABLE transstshistory
            (nokohir, sts, stsdenda, jmlbayar, jmlbayardenda, keterangan)""",
            """INSERT INTO transstshistory VALUES ('A',23,23,100,7,'A1'),('B',24,23,50,9,'B1'),
            ('C',23,NULL,20,0,'JR'),('D',24,NULL,30,1,'other')""",
            """CREATE TABLE public.vw_penetapanomzet
            (nokohir, idkohir, wpid, obn, namabadan, jenis, masaawal, koderek,
             vwopsprov, vwopskota, vwdendaopsprov, vwdendaopskota)""",
            """INSERT INTO public.vw_penetapanomzet VALUES
            ('A',20,7,'7','Owner A','PKB','2025-05-01','4.1',0,0,5,2),
            ('B',10,8,'PLATE','Owner B','PKB','2025-08-01','4.1',30,20,0,0),
            ('C',30,9,'JR','Owner C','JR',NULL,'4.9.9.01',0,0,0,0),
            ('D',40,10,'OTHER','Owner D','PKB',NULL,'4.1',0,0,0,0)""",
        ):
            db.execute(text(statement))

        data = get_usecase(db).get_detail(23).model_dump()
        assert (data["idupt"], data["uptd_penyetor"], data["penyetor"]) == (6, "ABC", "SKPD")
        assert data["total_setoran"] == 150
        assert [(r["idstsdet"], r["kdrek"], r["jenis_pajak"], r["jumlah"]) for r in data["rekap"]] == [
            (3, None, None, 10),
            (1, "4.1.1.01.10", "PKB A", 100),
            (2, "4.1.1.01.10", "PKB B", 40),
        ]
        first, second = data["details"]
        assert (first["skp"], first["nokohir"], first["tarif_pajak"], first["denda"]) == ("10", "B", 30, 9)
        assert (second["skp"], second["tarif_pajak"], second["denda"]) == ("20", 100, 5)
        assert first["nopol"] == "PLATE"
        assert second["nopol"] == "NEW<br />nopol lama"
        assert (second["masa_stnk"], second["urutmp"]) == ("Mei 2025", "202505")
