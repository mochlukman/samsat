import re
from datetime import date, datetime
from typing import Any, Mapping

from app.infrastructure.clients.simeri_client import SimeriClient
from app.domain.repositories.jnsguna_repository import JnsGunaRepository
from app.domain.repositories.masterkelurahan_repository import MasterKelurahanRepository
from app.domain.repositories.masterkecamatan_repository import MasterKecamatanRepository
from app.domain.repositories.masterkabkota_repository import MasterKabKotaRepository
from app.domain.repositories.jnskendaraan_repository import JnsKendaraanRepository
from app.domain.repositories.jnsplat_repository import JnsPlatRepository
from app.domain.repositories.masterktp_repository import MasterKtpRepository

class SimeriUseCase:
    def __init__(self, client: SimeriClient, jns_guna_repository: JnsGunaRepository, 
                 master_kelurahan_repository: MasterKelurahanRepository, master_kecamatan_repository: MasterKecamatanRepository,
                 master_kabkota_repository: MasterKabKotaRepository, jns_kendaraan_repository: JnsKendaraanRepository,
                 jns_plat_repository: JnsPlatRepository, master_ktp_repository: MasterKtpRepository) -> None:
        self.client = client
        self.jns_guna_repository = jns_guna_repository
        self.master_kelurahan_repository = master_kelurahan_repository
        self.master_kecamatan_repository = master_kecamatan_repository
        self.master_kabkota_repository = master_kabkota_repository
        self.jns_kendaraan_repository = jns_kendaraan_repository
        self.jns_plat_repository = jns_plat_repository
        self.master_ktp_repository = master_ktp_repository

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
        objekbadanno = self._concat_nopol(
            data.get("NopolA"),
            data.get("NopolB"),
            data.get("NopolC"),
        )
        kdplat = nopola if isinstance(nopola, str) and len(nopola) <= 2 else None
        alamat = data.get("Alamat")
        kelurahan = self._get_kelurahan(data.get("KodeWilayah")) 
        kecamatan = self._get_kecamatan(data.get("KodeKec"))
        kabupaten_kota, idkabkota = self._get_kabkota(data.get("KodeWilayah"))
        # address_parts = self._parse_address_parts(alamat)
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
            # "rt": address_parts["rt"],
            # "rw": address_parts["rw"],
            # "kelurahan": address_parts["kelurahan"],
            # "kecamatan": address_parts["kecamatan"],
            # "kabupaten_kota": address_parts["kabupaten_kota"],
            "tgldaftar": self._parse_date(data.get("TglDaftar")),
            "tglstnk": self._parse_date(data.get("TglSTNK")),
            "nodaftar": data.get("NoPendaftaran"),
            "idktp": self._map_nik(data.get("NoKTP")),
            "nikpemilik": data.get("NoKTP"), 
            "notelppemilik": data.get("NoHP"),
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
            "idkabkokta": idkabkota if idkabkota else None,
            "idkelurahan": data.get("KodeKel") if kelurahan != "" else None,
            "idkecamatan": data.get("KodeKec") if kecamatan != "" else None,
            "idjnsd": None,
            "modelid": self._getjnskendaraan(data.get("JenisKendaraan")),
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
