from types import SimpleNamespace

from app.core.exceptions import DatabaseConflictError, UnprocessableEntityError
from app.core.master_validation import check_tariff
from app.infrastructure.orm import models as m


def merged(current, changes):
    """Mirror the repositories' non-null update semantics without changing the session."""
    updates = {key: value for key, value in vars(changes).items() if value is not None}
    return SimpleNamespace(**(vars(current) | updates))


def check_parent(db, model, parent_id):
    if parent_id is None:
        return
    parent = db.get(model, parent_id)
    if not parent or parent.status == "0":
        raise DatabaseConflictError("Induk tidak ditemukan atau tidak aktif.")


def check_area_status(db, current, status, identifier, child_column):
    if status != "0" or current.status == "0":
        return
    common = (m.MasterAb, m.MasterKb, m.MasterKtp, m.MasterWp)
    columns = [child_column]
    if isinstance(current, m.MasterKabKota):
        columns.extend([m.MasterUpt.idkabkota, m.MasterBadan.idkabkokta, m.MasterLibur.idkabkota])
        columns.extend(model.idkabkokta for model in common)
    elif isinstance(current, m.MasterKecamatan):
        columns.extend(model.idkecamatan for model in common)
    else:
        columns.extend(model.idkelurahan for model in common)
    if any(db.query(column).filter(column == identifier).first() for column in columns):
        raise DatabaseConflictError("Wilayah masih digunakan dan tidak dapat dinonaktifkan.")


def check_district(db, record):
    city = db.get(m.MasterKabKota, record.idkabkota)
    if not city or not city.kdkabkota:
        raise UnprocessableEntityError({"idkabkota": "Kode kabupaten/kota tidak ditemukan."})
    code = city.kdkabkota.rstrip(".").split(".")[-1][:2]
    # In the migrated Maluku Utara hierarchy cities 09 and 10 use BPS prefixes 71 and 72.
    if city.kdkabkota.startswith("1.27."):
        code = {"09": "71", "10": "72"}.get(code, code)
    if not record.kdkecamatan or record.kdkecamatan[:2] != code:
        raise UnprocessableEntityError({"kdkecamatan": "Awalan kecamatan tidak sesuai kabupaten/kota."})


def check_vehicle_tariff(db, record):
    kind = db.get(m.JnsTarif, record.kdjnstarif)
    if not kind:
        raise UnprocessableEntityError({"kdjnstarif": "Jenis tarif tidak ditemukan."})
    try:
        check_tariff(record, vehicle=kind.idrekd == 4)
    except ValueError as exc:
        raise UnprocessableEntityError({"nilaitarif": str(exc)}, str(exc)) from exc


def check_equipment_edit(record):
    for key in ("jnskendid", "idmerk", "tahunbuat", "kodebbm", "kdmilik", "warna",
                "norangka", "nomesin", "kdguna", "kendke", "idkecamatan", "idkelurahan"):
        if not str(getattr(record, key) or "").strip():
            raise UnprocessableEntityError({key: "Data alat berat wajib diisi."})
    if record.kendke < 1:
        raise UnprocessableEntityError({"kendke": "Jumlah kepemilikan minimal satu."})
    if record.tglfaktur and record.tgldaftar and record.tglfaktur > record.tgldaftar:
        raise UnprocessableEntityError({"tglfaktur": "Faktur tidak boleh melebihi tanggal daftar."})
