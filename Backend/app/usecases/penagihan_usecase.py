from datetime import date

from app.core.exceptions import DatabaseConflictError, NotFoundError, UnprocessableEntityError
from app.domain.repositories.penagihan_repository import PenagihanRepository


class PenagihanUsecase:
    def __init__(self, repository: PenagihanRepository, today: date):
        self.repo = repository
        self.today = today

    def search(self, field: str, value: str, page: int, limit: int, exact: bool):
        return self.repo.search(field, value.strip(), page, limit, exact)

    def employees(self):
        return self.repo.employees()

    def report(self, month: date):
        start = month.replace(day=1)
        if start > self.today:
            raise UnprocessableEntityError({}, "Bulan laporan belum berjalan.")
        end = date(start.year + (start.month == 12), start.month % 12 + 1, 1)
        return self.repo.report(start, end)

    def assessment(self, key: int, lock: bool = False):
        row = self.repo.get(key, lock=lock)
        if not row:
            raise NotFoundError("Penagihan", key, message="Data penagihan tidak ditemukan.")
        return row

    def detail(self, key: int):
        return {"skp": self.assessment(key), "surat": self.repo.history(key)}

    def save(self, key: int, letter_id: int | None, payload: dict | None, userid: str):
        row = self.assessment(key, lock=True)
        if row["nonaktif"] or not row["unpaid"]:
            raise DatabaseConflictError("Kendaraan nonaktif atau tagihan sudah lunas.")
        if payload is not None:
            earliest = row["tempo"] if payload["jenis"] == "T" else row["penetapan"]
            if not earliest or not earliest <= payload["tanggal"] <= self.today:
                raise UnprocessableEntityError({}, "Tanggal surat di luar rentang yang diizinkan.")
        result = self.repo.write(key, letter_id, payload, userid)
        if not result:
            raise NotFoundError("Surat", letter_id, message="Surat tidak ditemukan.")
        return result
