"""Police acceptance of an existing, in-province transfer."""
import re
from datetime import date

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.infrastructure.clients.simeri_client import SimeriClientError
from app.infrastructure.orm.models import MasterHistory, MasterJnsPendapatan, MasterWp
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.schemas.masterwp_schema import MasterWpCreate, MasterWpResponse


def normalize_nopol(value: str) -> str:
    result = value.upper().translate(str.maketrans("", "", " .,-/"))
    if not result or not result.isascii() or not result.isalnum():
        raise HTTPException(422, "Format nomor polisi tidak valid.")
    return result


class MutasiMasuk:
    def __init__(self, repo: MasterWpRepositoryImpl, area: int, userid: str):
        self.repo = repo
        self.db = repo.db
        self.area = area
        self.userid = userid

    def pending(self, idwp, *, lock=False):
        row = self.repo.incoming_vehicle(idwp, self.area, lock=lock)
        if not row:
            raise HTTPException(404, "Tidak ada mutasi masuk yang menunggu di wilayah ini.")
        wp = row[0]
        if (wp.stblokir == "1" or wp.tglblokir or wp.tglhapus or
                (wp.groupblokir or "").strip() or (wp.keteblokir or "").strip()):
            raise HTTPException(409, "Kendaraan diblokir.")
        return row

    def detail(self, idwp):
        wp, account, pkb = self.pending(idwp)
        data = MasterWpResponse.model_validate(self.repo.get_by_id(idwp)).model_dump()
        history = self.db.scalar(select(MasterHistory).where(
            MasterHistory.idwp == idwp, MasterHistory.objekbadanno == wp.objekbadanno,
            MasterHistory.kdhist == "mk1",
        ).order_by(MasterHistory.dateupdhist.desc().nullslast(), MasterHistory.idhistory.desc()).limit(1))
        return data | self.repo.mutasi_keluar_details(wp, account) | dict(
            idjnsd=pkb, can_cancel=bool(history and history.idkabkokta), mutasi_restriction=None,
        )

    def cancel(self, idwp, nopol):
        wp, _, _ = self.pending(idwp, lock=True)
        if normalize_nopol(wp.objekbadanno) != normalize_nopol(nopol):
            raise HTTPException(409, "Nomor polisi sudah berubah.")
        result = self.repo.restore_mutasi_masuk_from_history(idwp, wp.objekbadanno, self.userid)
        if not result:
            raise HTTPException(409, "Riwayat mutasi keluar (mk1) tidak lengkap. Data tidak diubah.")
        return result

    def check_plate(self, idwp, nopol, simeri):
        wp, _, _ = self.pending(idwp)
        match = re.fullmatch(r"([A-Z]{1,2})([0-9]{1,4})([A-Z]{1,3})", normalize_nopol(nopol))
        if not match or int(match[2]) == 0:
            raise HTTPException(422, "Format nomor polisi baru tidak valid.")
        try:
            result = simeri.validate_data(" ".join(match.groups()), normalize_nopol(wp.objekbadanno), self.area)
        except SimeriClientError as exc:
            raise HTTPException(502, "Tidak dapat menghubungi SIM BPKB.") from exc
        record = result.get("data")
        if isinstance(record, list):
            record = next(iter(record), None)
        if not isinstance(record, dict) or not record.get("objekbadanno") or normalize_nopol(record["objekbadanno"]) != match[0]:
            raise HTTPException(422, "Nopol baru tidak ditemukan di SIM BPKB.")
        return {"data": record, "message": result.get("message")}

    def accept(self, idwp: int, payload: MasterWpCreate, simeri):
        nopol = normalize_nopol(payload.objekbadanno)
        if not payload.tglvalidpolin or payload.tglvalidpolin > date.today():
            raise HTTPException(422, "Tanggal validasi polisi tidak valid.")
        if not payload.tglstnk or not payload.sdstnk or payload.sdstnk < payload.tglstnk:
            raise HTTPException(422, "Lengkapi masa berlaku STNK.")
        if any(d and d > date.today() for d in (payload.tgldaftar, payload.tglsah)):
            raise HTTPException(422, "Tanggal faktur dan pendaftaran tidak boleh melebihi hari ini.")
        for field in ("namabadan", "alamat", "jnskendid", "idmerk", "tahunbuat", "kodebbm",
                      "kdmilik", "kdguna", "modelid", "warna", "norangka", "nomesin",
                      "nobpkb", "nostnkb", "idjnsd", "kdplat"):
            if str(getattr(payload, field) or "").strip() in ("", "-", "."):
                raise HTTPException(422, f"Data wajib diisi ({field}).")
        if not payload.nikpemilik:
            raise HTTPException(422, "NIK pemilik harus tepat 16 digit angka.")
        if payload.cylinder is None or payload.cylinder < 0 or payload.tahunbuat < 1:
            raise HTTPException(422, "Periksa tahun pembuatan dan isi silinder.")
        if payload.kendke < 1:
            raise HTTPException(422, "Kendaraan ke harus lebih dari 0.")
        if payload.idkabkokta != self.area or not self.repo.local_mutasi_code(
            self.area, self.area, payload.idkecamatan, payload.idkelurahan
        ):
            raise HTTPException(422, "Wilayah tujuan tidak sesuai dengan UPT.")
        pkb = self.db.get(MasterJnsPendapatan, payload.idjnsd)
        if not pkb or not (pkb.kdrek or "").startswith("4.1.1.01") or pkb.parentid != 1:
            raise HTTPException(422, "Pilih rekening PKB yang valid.")

        # Complete remote checks before locking the source row.
        record = self.check_plate(idwp, nopol, simeri)["data"]
        frame = payload.norangka.strip().upper()
        if record.get("norangka") and record["norangka"].strip().upper() != frame:
            raise HTTPException(409, "Nomor rangka tidak sesuai dengan SIM BPKB.")
        try:
            if self.db.get_bind().dialect.name == "postgresql":
                self.db.execute(select(func.pg_advisory_xact_lock(func.hashtext(nopol))))
            old, _, _ = self.pending(idwp, lock=True)
            original = normalize_nopol(old.objekbadanno)
            if original != normalize_nopol(payload.nopollama or ""):
                raise HTTPException(409, "Nopol lama tidak sesuai.")
            if self.db.scalar(select(MasterWp.idwp).where(
                MasterWp.idwp != idwp, self.repo.normalized_plate() == nopol
            ).limit(1)):
                raise HTTPException(409, "Nopol sudah digunakan kendaraan lain.")
            if self.db.scalar(select(MasterWp.idwp).where(
                MasterWp.idwp != idwp, MasterWp.insidentil.in_(("N", "0")),
                func.upper(func.trim(MasterWp.norangka)) == frame,
            ).limit(1)):
                raise HTTPException(409, "Nomor rangka sudah digunakan kendaraan lain.")
            new = MasterWp(**payload.model_dump())
            new.objekbadanno = nopol
            new.kodepolisi, new.kodelokasi = re.fullmatch(r"([A-Z]+)[0-9]+([A-Z]+)", nopol).groups()
            new.nopollama = old.nopollama if nopol == original else original
            new.insidentil, new.idklasifikasi, new.status = "N", "", "1"
            new.statint = old.statint if old.statint in ("0", "1") else "0"
            new.stblokir = "0"
            new.keteblokir = new.groupblokir = new.tglblokir = new.tglhapus = None
            new.tglvaliduptout = new.validoutbyupt = new.tglvalidpolout = new.validoutbypol = None
            new.tglvaliduptin = new.validinbyupt = None
            new.created_by = new.updated_by = new.validinbypol = self.userid
            for field in ("lastskp", "tglskp", "awalskp", "akhirskp", "namapemilik"):
                setattr(new, field, getattr(old, field))
            old.objekbadanno, old.insidentil, old.idklasifikasi = str(idwp), "Y", ""
            old.updated_by, old.updated_at = self.userid, func.now()
            self.db.flush()
            # create commits both records, the new revenue accounts and ms1 together.
            return self.repo.create(new, userupdhist=self.userid, kdhist="ms1")
        except IntegrityError as exc:
            self.db.rollback()
            raise HTTPException(409, "Data mutasi tidak dapat disimpan. Periksa nopol dan data kendaraan.") from exc
        except Exception:
            self.db.rollback()
            raise
