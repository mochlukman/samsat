from datetime import date

from app.core.exceptions import DatabaseConflictError, NotFoundError, UnprocessableEntityError
from app.domain.repositories.pengajuan_repository import PengajuanRepository


class PengajuanUsecase:
    def __init__(self, repository: PengajuanRepository):
        self.repo = repository

    def outgoing(self):
        return {"wilayah": self.repo.name, "items": self.repo.outgoing()}

    def search(self, field: str, value: str, start: date | None, end: date | None):
        value = value.strip()
        if field == "daftar" and start and end:
            start, end = sorted((start, end))
        elif field == "akhir" and end:
            start = None
        elif field in ("daftar", "akhir") or value.upper() in ("", ".", "-", "DE"):
            raise UnprocessableEntityError({}, "Lengkapi kriteria pencarian.")
        return self.repo.search(field, value, start, end)

    def review(self, key: int, lock: bool = False):
        row = self.repo.review(key, lock=lock)
        if not row:
            raise DatabaseConflictError("Kendaraan tidak memenuhi syarat atau sudah diajukan.")
        names = {"pkb": "PKB", "bbn": "BBN-KB", "swd": "SWDKLLJ", "pnbp": "PNBP"}
        components = self.repo.account_components(key)
        missing = [name for code, name in names.items() if code not in components]
        if missing:
            raise DatabaseConflictError("Kode rekening belum lengkap. Belum tersedia " + ", ".join(missing) + ".")
        return row

    def submit(self, key: int, nopol: str):
        row = self.review(key, lock=True)
        if row["nopol"] != nopol:
            raise DatabaseConflictError("Nomor polisi berubah. Cari ulang kendaraan.")
        return self.repo.insert(key)

    def cancel(self, request_id: int):
        if not self.repo.cancel(request_id):
            raise NotFoundError("Pengajuan", request_id, message="Pengajuan tidak ditemukan di wilayah ini.")
