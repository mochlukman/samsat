import re
from datetime import date, datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, or_, text
from sqlalchemy.exc import IntegrityError

from app.core.vehicle_policy import PROTECTED, check_area, validate_vehicle, validate_location
from app.infrastructure.repositories.masterwp_repository_impl import MasterWpRepositoryImpl
from app.infrastructure.orm.models import MasterWp


def normalize_plate(value):
    return re.sub(r'\s+', '', value or '').upper()


REQUIRED = {
    'kdplat': 'Warna Plat', 'idjnsd': 'Jenis Pajak', 'namabadan': 'Nama Pemilik',
    'alamat': 'Alamat Pemilik', 'idkecamatan': 'Kecamatan', 'idkelurahan': 'Kelurahan/Desa',
    'jnskendid': 'Jenis Kendaraan', 'idmerk': 'Merk', 'tipe': 'Tipe Kendaraan',
    'norangka': 'Nomor Rangka', 'nomesin': 'Nomor Mesin', 'warna': 'Warna Kendaraan',
    'kendke': 'Kendaraan ke', 'tahunbuat': 'Tahun Pembuatan', 'kdmilik': 'Asal Kendaraan',
    'kdguna': 'Kepemilikan', 'nobpkb': 'Nomor BPKB', 'nostnkb': 'Nomor STNK',
    'sdstnk': 'Tanggal Akhir Berlaku STNK',
}


def validate_plate_payload(payload):
    if not payload:
        raise HTTPException(400, 'Data perubahan nopol masih kosong. Lengkapi data kendaraan terlebih dahulu.')
    new_plate = normalize_plate(payload.get('objekbadanno'))
    match = re.fullmatch(r'([A-Z]{1,2})([0-9]{1,4})([A-Z]{1,3})', new_plate)
    if not match:
        raise HTTPException(400, 'Nopol baru wajib diisi dengan format yang benar.')
    if not normalize_plate(payload.get('nopollama')):
        raise HTTPException(400, 'Nopol lama wajib diisi.')
    missing = []
    for field, label in REQUIRED.items():
        value = payload.get(field)
        if value is None or not str(value).strip() or str(value).strip() == '0':
            missing.append(label)
    if missing:
        raise HTTPException(400, 'Data belum lengkap. Kolom wajib yang belum diisi: ' + ', '.join(missing) + '.')
    validate_vehicle(payload)
    return new_plate, match


def change_plate(db, idwp, payload, verified, user, *, allow_manual=False):
    """Create the new vehicle, block the old plate, and record both snapshots atomically."""
    userid = user.userid
    new_plate, match = validate_plate_payload(payload)
    if not allow_manual and (not isinstance(verified, dict) or normalize_plate(verified.get('objekbadanno')) != new_plate):
        raise HTTPException(400, 'Nopol baru tidak ditemukan di SIM-ERI.')
    if allow_manual:
        verified = {}
    try:
        if db.get_bind().dialect.name == 'postgresql':
            db.execute(text('SELECT pg_advisory_xact_lock(hashtext(:plate))'), {'plate': new_plate})
        old = db.query(MasterWp).filter(MasterWp.idwp == idwp).with_for_update().first()
        if old is None:
            raise HTTPException(404, 'Data kendaraan lama tidak ditemukan.')
        check_area(user, old.idkabkokta)
        if payload.get("idkabkokta", old.idkabkokta) != old.idkabkokta:
            raise HTTPException(403, "Gunakan mutasi untuk mengubah wilayah.")
        if old.norangka and normalize_plate(old.norangka) != normalize_plate(payload["norangka"]):
            raise HTTPException(409, "Nomor rangka berbeda dari kendaraan lama.")
        if old.tglblokir or old.groupblokir or old.keteblokir or old.idklasifikasi:
            raise HTTPException(409, "Kendaraan diblokir atau sedang dalam proses mutasi.")
        validate_location(MasterWpRepositoryImpl(db), old.idkabkokta, payload["idkecamatan"], payload["idkelurahan"])
        old_plate = normalize_plate(old.objekbadanno)
        if not re.fullmatch(r'[A-Z]+[0-9]+[A-Z0-9]*', old_plate):
            old_plate = normalize_plate(f'{old.kodepolisi or ""}{old.objekbadanno}{old.kodelokasi or ""}')
        if normalize_plate(payload.get('nopollama')) != old_plate:
            raise HTTPException(409, 'Nopol lama telah berubah. Muat ulang data kendaraan.')
        if old_plate == new_plate:
            raise HTTPException(400, 'Nopol baru harus berbeda dari nopol lama.')
        if old.stblokir == '1' or old.status == '0' or old.tglhapus:
            raise HTTPException(409, 'Nopol lama sudah diblokir atau dinonaktifkan.')
        if old.akhirskp and old.akhirskp < date.today():
            raise HTTPException(400, 'Kendaraan masih memiliki tunggakan pajak.')
        if old.norangka and verified.get('norangka') and normalize_plate(old.norangka) != normalize_plate(verified['norangka']):
            raise HTTPException(400, 'Nomor rangka SIM-ERI tidak sesuai dengan kendaraan lama.')
        if verified.get('norangka') and normalize_plate(payload.get('norangka')) != normalize_plate(verified['norangka']):
            raise HTTPException(400, 'Nomor rangka harus sesuai dengan data SIM-ERI.')
        direct = func.upper(func.replace(MasterWp.objekbadanno, ' ', ''))
        combined = func.upper(func.replace(func.coalesce(MasterWp.kodepolisi, '') +
            MasterWp.objekbadanno + func.coalesce(MasterWp.kodelokasi, ''), ' ', ''))
        if db.query(MasterWp.idwp).filter(or_(direct == new_plate, combined == new_plate)).first():
            raise HTTPException(409, 'Nopol baru sudah terdaftar di master kendaraan.')

        data = {column.name: getattr(old, column.name) for column in MasterWp.__table__.columns
                if column.name not in {'idwp', 'created_at', 'updated_at', 'created_by', 'updated_by'}}
        data.update({key: value for key, value in payload.items() if key in data and key not in PROTECTED})
        data.update(objekbadanno=new_plate, kodepolisi=match[1], kodelokasi=match[3],
                    nopollama=old_plate, status='1', stblokir='0', keteblokir=None,
                    groupblokir=None, tglblokir=None, tglhapus=None,
                    created_by=userid, updated_by=userid)
        new = MasterWp(**data)
        db.add(new)
        db.flush()
        now = datetime.now(timezone.utc)
        repository = MasterWpRepositoryImpl(db)
        repository._snapshot(old, "pn1", userid)
        old.status = '0'
        old.stblokir = '1'
        old.tglblokir = date.today()
        old.keteblokir = f'Perubahan nopol ke {new_plate}'
        old.updated_by = userid
        old.updated_at = now
        repository._snapshot(new, "pn2", userid)
        db.flush()
        # Validate the response before committing any vehicle changes.
        from app.schemas.masterwp_schema import MasterWpResponse
        result = MasterWpResponse.model_validate(new)
        db.commit()
        return result
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, 'Perubahan nopol gagal karena konflik data. Tidak ada perubahan disimpan.') from exc
    except Exception:
        db.rollback()
        raise
