import json
import re
from datetime import date, datetime
from typing import Any, Mapping
from urllib.parse import unquote

from fastapi import HTTPException
from dateutil.relativedelta import relativedelta

from app.infrastructure.clients.simeri_client import SimeriClient
from app.domain.repositories.jnsguna_repository import JnsGunaRepository
from app.domain.repositories.masterkelurahan_repository import MasterKelurahanRepository
from app.domain.repositories.masterkecamatan_repository import MasterKecamatanRepository
from app.domain.repositories.masterkabkota_repository import MasterKabKotaRepository
from app.domain.repositories.jnskendaraan_repository import JnsKendaraanRepository
from app.domain.repositories.jnsplat_repository import JnsPlatRepository
from app.domain.repositories.masterktp_repository import MasterKtpRepository
from app.domain.repositories.mastermerk_repository import MasterMerkRepository
from app.domain.repositories.jnsmilik_repository import JnsMilikRepository
from app.domain.repositories.masterwp_repository import MasterWpRepository

class SimeriUseCase:
    def __init__(self, client: SimeriClient, jns_guna_repository: JnsGunaRepository, 
                 master_kelurahan_repository: MasterKelurahanRepository, master_kecamatan_repository: MasterKecamatanRepository,
                 master_kabkota_repository: MasterKabKotaRepository, jns_kendaraan_repository: JnsKendaraanRepository,
                 jns_plat_repository: JnsPlatRepository, master_ktp_repository: MasterKtpRepository, master_merk_repository: MasterMerkRepository,
                 jns_milik_repository: JnsMilikRepository,
                 masterwp_repository: MasterWpRepository | None = None) -> None:
        self.client = client
        self.jns_guna_repository = jns_guna_repository
        self.master_kelurahan_repository = master_kelurahan_repository
        self.master_kecamatan_repository = master_kecamatan_repository
        self.master_kabkota_repository = master_kabkota_repository
        self.jns_kendaraan_repository = jns_kendaraan_repository
        self.jns_plat_repository = jns_plat_repository
        self.master_ktp_repository = master_ktp_repository
        self.master_merk_repository = master_merk_repository
        self.jns_milik_repository = jns_milik_repository
        self.masterwp_repository = masterwp_repository

    def fetch(self, params: Mapping[str, str]) -> dict:
        return self.client.get(params)

    def map_to_masterwp(self, response: Mapping[str, Any]) -> dict:
        data = response.get("data")
        if isinstance(data, list):
            mapped = [self._map_record(item) for item in data if isinstance(item, Mapping)]
        elif isinstance(data, Mapping):
            mapped = self._map_record(data)
        else:
            mapped = data
        return {"status_code": response.get("status_code"), "data": mapped}

    @staticmethod
    def _first_response_record(response: Mapping[str, Any]) -> dict | None:
        data = response.get("data")
        if isinstance(data, str):
            try:
                data = json.loads(data)
            except json.JSONDecodeError:
                return None
        if isinstance(data, list):
            return next((item for item in data if isinstance(item, dict)), None)
        return data if isinstance(data, dict) else None

    @staticmethod
    def _normalize_plate(value: Any) -> str:
        return "".join(str(value or "").split()).upper()

    def validate_data(self, objekbadanno: str, nopollama: str, idkabkota: int) -> dict:
        parts = unquote(objekbadanno).strip().split()
        if len(parts) != 3:
            raise HTTPException(status_code=400, detail="format nopol salah")

        raw = self.fetch({"nopola": parts[0], "nopolb": parts[1], "nopolc": parts[2]})
        record = self._first_response_record(raw)
        detail = str(record.get("DESKRIPSI", "")) if record else ""

        if record and str(record.get("STATUS")) == "0":
            if "DATA TIDAK DITEMUKAN DALAM DATABASE" in " ".join(detail.upper().split()):
                if self.masterwp_repository is None:
                    raise HTTPException(status_code=500, detail="Master WP repository is not configured")
                master_rows = self.masterwp_repository.get_all(
                    filters={"nopollama": nopollama.strip(), "is_match": True},
                    page=1,
                    limit=1,
                )
                master_wp = master_rows[0] if master_rows else None
                if not master_wp:
                    raise HTTPException(status_code=404, detail="Data nopol lama tidak ditemukan di Master WP")
                vehicle = self.jns_kendaraan_repository.get_by_id(master_wp.jnskendid)
                return {
                    "status_code": raw.get("status_code", 200),
                    "data": {
                        "idjnsd": getattr(master_wp, "idjnsd", None),
                        "kdplat": master_wp.kdplat,
                        "nopollama": objekbadanno,
                        "tgldaftar": master_wp.tgldaftar,
                        "tahunbuat": master_wp.tahunbuat,
                        "tglsah": master_wp.tglsah,
                        "merk": master_wp.merk,
                        "tipe": master_wp.tipe,
                        "cylinder": master_wp.cylinder,
                        "norangka": master_wp.norangka,
                        "nomesin": master_wp.nomesin,
                        "kendke": master_wp.kendke,
                        "bbm": master_wp.bbm,
                        "jnskendid": master_wp.jnskendid,
                        "jnskend": vehicle.jnskend if vehicle else None,
                    },
                    "message": f"Tidak ditemukan data nopol {objekbadanno} di SIM BPKB",
                }
            raise HTTPException(status_code=400, detail=detail or "SIM ERI returned STATUS=0")

        wilayah = self.master_kabkota_repository.get_by_bpkbid(record.get("KodeWilayah")) if record else None
        if not wilayah or wilayah.idkabkota != idkabkota:
            raise HTTPException(
                status_code=403,
                detail="Anda tidak memiliki Hak Akses entri data Nopol ini",
            )

        # The upstream service also returns JSON-encoded arrays. Only map the
        # record whose region was verified above.
        mapped = self.map_to_masterwp({**raw, "data": record})
        client_old_plate = self._normalize_plate(
            "".join(str(record.get(key) or "") for key in ("NopolALama", "NopolBLama", "NopolCLama"))
        )
        if client_old_plate != self._normalize_plate(nopollama):
            mapped["message"] = (
                f'Nopol {objekbadanno} tidak terdata di SIM BPKB sebagai nopol baru untuk "{nopollama}"\n'
                "Pastikan data nopol baru ini VALID"
            )
        return mapped

    @staticmethod
    def _parse_date(value: Any) -> date | None:
        if not value:
            return None
        if isinstance(value, date):
            return value
        if isinstance(value, str):
            for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S"):
                try:
                    return datetime.strptime(value, fmt).date()
                except ValueError:
                    continue
        return None

    @staticmethod
    def _parse_int(value: Any) -> int | None:
        if value is None:
            return None
        if isinstance(value, int):
            return value
        if isinstance(value, float):
            return int(value)
        if isinstance(value, str):
            stripped = value.strip()
            if not stripped:
                return None
            try:
                return int(float(stripped.replace(",", "")))
            except ValueError:
                digits = "".join(ch for ch in stripped if ch.isdigit())
                return int(digits) if digits else None
        return None

    @staticmethod
    def _concat_nopol(nopola: Any, nopolb: Any, nopolc: Any) -> str | None:
        parts = [str(part) for part in (nopola, nopolb, nopolc) if part]
        return "".join(parts) if parts else None

    @staticmethod
    def _clean_area(value: str | None) -> str | None:
        if not value:
            return None
        cleaned = re.sub(r"[\]\)\}]+$", "", value).strip(" .,-;:")
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        return cleaned or None

    @classmethod
    def _parse_address_parts(cls, value: Any) -> dict[str, str | None]:
        if not isinstance(value, str):
            return {
                "rt": None,
                "rw": None,
                "kelurahan": None,
                "kecamatan": None,
                "kabupaten_kota": None,
            }

        text = value.strip()
        text = re.sub(r"\s+", " ", text)
        text = re.sub(r"[\]\)\}]+$", "", text).strip(" ,.;:")

        rt = rw = None
        rt_rw_match = re.search(r"\bRT\s*/\s*RW\s*(\d{1,3})\s*/\s*(\d{1,3})\b", text, re.IGNORECASE)
        if rt_rw_match:
            rt, rw = rt_rw_match.group(1), rt_rw_match.group(2)

        kel_match = re.search(
            r"\b(?:DS\.?|DESA|KEL\.?|KELURAHAN)\s*([A-Z0-9 .'-]+?)(?=\b(?:KEC\.?|KECAMATAN|KAB\.?|KABUPATEN|KOTA\.?|KOTA)\b|$)",
            text,
            re.IGNORECASE,
        )
        kec_match = re.search(
            r"\b(?:KEC\.?|KECAMATAN)\s*([A-Z0-9 .'-]+?)(?=\b(?:KAB\.?|KABUPATEN|KOTA\.?|KOTA)\b|$)",
            text,
            re.IGNORECASE,
        )
        kab_match = re.search(
            r"\b(?:KAB\.?|KABUPATEN|KOTA\.?|KOTA)\s*([A-Z0-9 .'-]+)$",
            text,
            re.IGNORECASE,
        )

        return {
            "rt": cls._clean_area(rt),
            "rw": cls._clean_area(rw),
            "kelurahan": cls._clean_area(kel_match.group(1)) if kel_match else None,
            "kecamatan": cls._clean_area(kec_match.group(1)) if kec_match else None,
            "kabupaten_kota": cls._clean_area(kab_match.group(1)) if kab_match else None,
        }

    def _map_record(self, data: Mapping[str, Any]) -> dict:
        status = data.get("STATUS")
        status_flag = status if status in ("0", "1") else None
        nopola = data.get("NopolA")
        nopollama = self._concat_nopol(
            data.get("NopolALama"),
            data.get("NopolBLama"),
            data.get("NopolCLama"),
        )
        
        if nopollama == "0":
            nopollama = ""

        objekbadanno = self._concat_nopol(
            data.get("NopolA"),
            data.get("NopolB"),
            data.get("NopolC"),
        )
        kdplat = nopola if isinstance(nopola, str) and len(nopola) <= 2 else None
        alamat = data.get("Alamat")
        alamat_dict = self._parse_address_parts(alamat)
        kelurahan = alamat_dict.get('kelurahan')
        kecamatan = alamat_dict.get('kecamatan')
        kabupaten_kota = alamat_dict.get('kabupaten_kota')
        kelurahandb = self.master_kelurahan_repository.get_by_nmkelurahan(kelurahan)
        idkelurahan = None
        idkecamatan = None
        idkabkota = None
        if kelurahandb:
            idkelurahan = kelurahandb.idkelurahan
        kecamatandb = self.master_kecamatan_repository.get_by_nmkecamatan(kecamatan)
        if kecamatandb:
            idkecamatan = kecamatandb.idkecamatan
        kabkotadb = self.master_kabkota_repository.get_by_nmkabkota(kabupaten_kota)
        if kabkotadb:
            idkabkota = kabkotadb.idkabkota

        jnsmilik = None
        if data.get("KeteranganPendaftaran") is not None:
            jnsmilik = self.jns_milik_repository.get_by_bpkpid(data.get("KodeKeteranganPendaftaran"))

        milik = None
        kdmilik = None
        if jnsmilik:
            milik = jnsmilik.milik
            kdmilik = jnsmilik.kdmilik

        idmerk = None
        if data.get("Merk") is not None:
            brand = self.master_merk_repository.get_by_nmmerk(data.get("Merk"))
            idmerk = brand.idmerk if brand else None
        
        expiry = self._parse_date(data.get("TglSTNK"))
        return {
            "objekbadanno": objekbadanno,
            "namabadan": data.get("NamaPemilik"),
            "insidentil": "0",
            "nopollama": nopollama,
            "kdplat": self._getjnsplat(data.get("TNKB")),
            "kodepolisi": data.get("NopolA"),
            "kodelokasi": data.get("NopolC"),
            "alamat": alamat,
            "kelurahan": kelurahan,
            "kecamatan": kecamatan,
            "kabupaten_kota": kabupaten_kota,
            "tgldaftar": self._parse_date(data.get("TglDaftar")),
            "tglstnk": expiry - relativedelta(years=5) if expiry else None,
            "sdstnk": expiry,
            "nodaftar": data.get("NoPendaftaran"),
            "idktp": self._map_nik(data.get("NoKTP")),
            "nikpemilik": data.get("NoKTP"), 
            "notelppemilik": data.get("NoHP"),
            "idmerk": idmerk if idmerk is not None else None,
            "merk": data.get("Merk"),
            "tipe": data.get("Type"),
            "tahunbuat": self._parse_int(data.get("TahunPembuatan")),
            "kodebbm": data.get("KodeBBM"),
            "bbm": data.get("BBM"),
            "cylinder": self._parse_int(data.get("IsiCylinder")),
            "norangka": data.get("NoRangka"),
            "nomesin": data.get("NoMesin"),
            "nobpkb": data.get("NoBPKB"),
            "warna": data.get("Warna"),
            "nostnkb": data.get("NoRegisterSTNK"),
            "daftarstnk": data.get("NoRegisterSTNK"),
            "tglcetakstnk": self._parse_date(data.get("TglSTNKLalu")),
            "jnskendid": self._getjnskendaraan(data.get("JenisKendaraan")),
            "kdguna": self._get_kdguna(data.get("KodeFungsi")),
            "status": status_flag,
            "statint": status_flag,
            "idkabkokta": idkabkota,
            "idkelurahan": idkelurahan,
            "idkecamatan": idkecamatan,
            "idjnsd": None,
            "modelid": self._getjnskendaraan(data.get("JenisKendaraan")),
            "milik": milik,
            "kdmilik": kdmilik,
        }

    def _get_kdguna(self, nm_fungsi: str) -> str:
        db_guna = self.jns_guna_repository.get_by_groupbpkb(nm_fungsi)
        if not db_guna:
            return ""
        
        return db_guna.kdguna
    
    def _get_kelurahan(self, id_kelurahan: int) -> str:
        if id_kelurahan == 0:
            return ""
        db_kelurahan = self.master_kelurahan_repository.get_by_id(id_kelurahan)
        if not db_kelurahan:
            return ""
        
        return db_kelurahan.nmkelurahan
    
    def _get_kecamatan(self, id_kecamatan: int) -> str:
        if id_kecamatan == 0:
            return ""
        db_kecamatan = self.master_kecamatan_repository.get_by_id(id_kecamatan)
        if not db_kecamatan:
            return ""
        
        return db_kecamatan.nmkecamatan
    
    def _get_kabkota(self, bpkbid: str) -> tuple[str, int]:
        if not bpkbid:
            return "", 0
        db_kabkota = self.master_kabkota_repository.get_by_bpkbid(bpkbid)
        if not db_kabkota:
            return "", 0
        
        return db_kabkota.nmkabkota, db_kabkota.idkabkota
    
    def _getjnskendaraan(self, jenis_kendaraan: str) -> int:
        db_jns_kendaraan_list = self.jns_kendaraan_repository.get_by_jnskend_ilike(jenis_kendaraan)
        if not db_jns_kendaraan_list or len(db_jns_kendaraan_list) == 0:
            return None
        
        if len(db_jns_kendaraan_list) > 1 and jenis_kendaraan.lower() == "sepeda motor":
            for idx, db_jns_kendaraan in enumerate(db_jns_kendaraan_list):
                if db_jns_kendaraan.jnskend == "Sepeda Motor R2":
                    return db_jns_kendaraan.jnskendid

        else:
            return db_jns_kendaraan_list[0].jnskendid

    def _getjnsplat(self, tnkb: str) -> str:
        tnkb = "HITAM" if tnkb == "PUTIH" else tnkb
        db_jns_plat_list = self.jns_plat_repository.get_by_plat_ilike(tnkb)

        if not db_jns_plat_list or len(db_jns_plat_list) == 0:
            return None
        
        return db_jns_plat_list[0].kdplat
    
    def _map_nik(self, nik: str) -> int:
        db_nik = self.master_ktp_repository.get_by_nik(nik)
        if not db_nik:
            return None
        
        return db_nik.idktp
