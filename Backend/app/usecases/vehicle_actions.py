from datetime import date

from fastapi import HTTPException
from sqlalchemy import func

from app.core.exceptions import AccessDeniedError, NotFoundError
from app.core.normalization import normalize_kdgroup
from app.core.vehicle_policy import BLOCK_GROUP, can_block_across_regions, check_area
from app.schemas.masterwp_schema import MasterWpResponse


def vehicle_changes(db):
    from app.infrastructure.orm.models import JnsHist, MasterFlow

    # Only allow the paired vehicle events, never arbitrary history codes.
    prefixes = {"41": "jb", "42": "hw", "51": "ub", "52": "gm"}
    rows = db.query(MasterFlow.kdflow, MasterFlow.nmflow, JnsHist.kdhist).join(
        JnsHist, JnsHist.kdflow == MasterFlow.kdflow
    ).filter(MasterFlow.atbkend == "Y", MasterFlow.kdflow.in_(prefixes.keys())).order_by(MasterFlow.kdflow)
    codes = {}
    for flow, name, code in rows:
        codes.setdefault((flow, name), set()).add(code)
    return {flow: (name, prefixes[flow]) for (flow, name), events in codes.items()
            if {prefixes[flow] + "1", prefixes[flow] + "2"} <= events}


def save_vehicle_action(repo, user, idwp, *, block=None, delete=False):
    role = normalize_kdgroup(user.kdgroup)
    if delete:
        if role not in {"administrator", "adminpol"}:
            raise AccessDeniedError()
    elif role not in BLOCK_GROUP or block is None:
        raise AccessDeniedError()
    try:
        wp = repo.lock_vehicle(idwp)
        if not wp:
            raise NotFoundError("Kendaraan", idwp)
        if delete or not can_block_across_regions(user):
            check_area(user, wp.idkabkokta)
        if wp.tglhapus or wp.status == "0":
            raise HTTPException(409, "Kendaraan sudah dihapus atau tidak aktif.")
        if delete:
            repo._snapshot(wp, "del", user.userid)
            wp.tglhapus = date.today()
            wp.status = "0"
        else:
            owner = (wp.groupblokir or "").strip().upper()
            owner = {"ADMIN": "ADM", "PENAGIHAN": "UPT"}.get(owner, owner)
            group = BLOCK_GROUP[role]
            if owner and owner != group:
                raise AccessDeniedError("Blokir hanya dapat diubah oleh kelompok asal.")
            reason = (block.keteblokir or "").strip()
            if block.tglblokir:
                if block.tglblokir > date.today() or reason in {"", "-", "."}:
                    raise HTTPException(422, "Periksa tanggal dan keterangan blokir.")
            elif reason:
                raise HTTPException(422, "Kosongkan keterangan saat membuka blokir.")
            elif not (owner or wp.stblokir == "1" or wp.tglblokir or wp.keteblokir):
                raise HTTPException(409, "Kendaraan tidak diblokir.")
            if (wp.tglblokir, wp.keteblokir, owner, wp.stblokir) == (block.tglblokir, reason, group, "1"):
                raise HTTPException(409, "Data blokir tidak berubah.")
            date_changed = wp.tglblokir != block.tglblokir
            if not block.tglblokir:
                repo._snapshot(wp, "bk2", user.userid)
            wp.tglblokir = block.tglblokir
            wp.keteblokir = reason or None
            wp.groupblokir = group if block.tglblokir else None
            wp.stblokir = "1" if block.tglblokir else "0"
            if block.tglblokir and date_changed:
                repo._snapshot(wp, "bk1", user.userid)
        wp.updated_by, wp.updated_at = user.userid, func.now()
        repo.db.flush()
        result = MasterWpResponse.model_validate(wp)
        repo.db.commit()
        return result
    except Exception:
        repo.db.rollback()
        raise


def save_stnk(repo, user, idwp, payload):
    from app.schemas.masterwp_schema import StnkEndorsement

    if normalize_kdgroup(user.kdgroup) not in {"polisi", "adminpol", "administrator"}:
        raise AccessDeniedError()
    changes = payload.model_dump()
    endorsement = isinstance(payload, StnkEndorsement)
    if endorsement:
        for i in range(1, 5):
            number = (changes[f"nosah{i}"] or "").strip()
            issued = changes[f"tglsah{i}"]
            if bool(number) != bool(issued) or (issued and (len(number) != 10 or issued > date.today())):
                raise HTTPException(422, f"Pengesahan {i} memerlukan nomor 10 karakter dan tanggal yang valid.")
            changes[f"nosah{i}"] = number or None
    elif payload.tglcetakstnk > date.today() or payload.sdstnk < payload.tglstnk:
        raise HTTPException(422, "Tanggal cetak atau masa berlaku STNK tidak valid.")
    try:
        wp = repo.lock_vehicle(idwp)
        if not wp:
            raise NotFoundError("Kendaraan", idwp)
        check_area(user, wp.idkabkokta)
        if (wp.tglhapus or wp.status == "0" or wp.stblokir == "1" or wp.tglblokir or wp.groupblokir
                or wp.keteblokir or wp.idklasifikasi or not (wp.jnskendid or "").strip()):
            raise HTTPException(409, "Kendaraan tidak memenuhi syarat STNK.")
        if endorsement and all(getattr(wp, key) == value for key, value in changes.items()):
            raise HTTPException(409, "Data pengesahan tidak berubah.")
        if not endorsement:
            repo._snapshot(wp, "prt", user.userid)
        for key, value in changes.items():
            setattr(wp, key, value)
        wp.updated_by, wp.updated_at = user.userid, func.now()
        repo.db.flush()
        result = MasterWpResponse.model_validate(wp)
        repo.db.commit()
        return result
    except Exception:
        repo.db.rollback()
        raise
