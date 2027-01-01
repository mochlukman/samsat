from datetime import date
from unittest import TestCase

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.infrastructure.orm.models import (
    AppUser, MasterBendahara, MasterKabKota, MasterPegawai, MasterUpt, TransSts,
)
from app.interfaces.api.setoran_pajak import get_usecase
from app.schemas.setoran_pajak_schema import SetoranPajakCreateRequest


def test_create_skpd_header():
    engine = create_engine("sqlite://")
    for model in (AppUser, MasterBendahara, MasterKabKota, MasterPegawai, MasterUpt, TransSts):
        model.__table__.create(engine)

    with Session(engine) as db:
        db.add_all([
            AppUser(userid="aris.halut", idupt=5, kdtahap="1", kdgroup="1"),
            MasterUpt(idupt=5, idkabkota=1, kdupt="05", nmupt="Halut", upt_type="1"),
            MasterUpt(idupt=6, idkabkota=1, kdupt="06", nmupt="Other", upt_type="1"),
            MasterKabKota(idkabkota=1, idprovinsi=1, nmkabkota="Halmahera Utara",
                          akronim="Halut", ibukota="Tobelo", status="1", bpkbid=1),
            MasterPegawai(idpegawai=1, nama="Test", nip="1", idupt=5, status="1"),
            MasterBendahara(idbend=34, idpegawai=1, idbank=1, norek="01",
                            namarek="UPT", jnsbend="1", status="1"),
        ])
        db.flush()
        payload = SetoranPajakCreateRequest(
            idupt=5, idbend=34, tglsts=date(2026, 12, 15), keterangan=" Setoran ",
        )
        result = get_usecase(db).create_sts(payload, current_user="aris.halut")
        db.expire_all()
        header = db.get(TransSts, result.idsts)
        assert header.statbayar == result.statbayar == "3"
        assert header.nosts == result.nosts == "20261215/HALUT"
        assert header.setorandari is None
        assert (header.idupt, header.idbend) == (5, 34)
        assert header.tglsts == payload.tglsts
        assert header.keterangan == "Setoran"
        assert header.created_by == header.updated_by == "aris.halut"
        assert header.created_at == header.updated_at is not None

        usecase = get_usecase(db)
        with TestCase().assertRaises(HTTPException) as duplicate:
            usecase.create_sts(payload, current_user="aris.halut")
        assert duplicate.exception.status_code == 409

        with TestCase().assertRaises(HTTPException) as mismatch:
            usecase.create_sts(payload.model_copy(update={"idupt": 6}), current_user="aris.halut")
        assert mismatch.exception.status_code == 422

        header.tglsts = date(2026, 12, 14)
        db.flush()
        with TestCase().assertRaises(HTTPException) as duplicate:
            usecase.create_sts(payload, current_user="aris.halut")
        assert duplicate.exception.status_code == 409
