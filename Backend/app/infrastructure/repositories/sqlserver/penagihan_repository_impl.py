from typing import List
from sqlalchemy.orm import Session
from sqlalchemy import text
from datetime import datetime
import os
from app.domain.entities.sqlserver.penagihan import PenagihanEnhanced
from app.domain.repositories.sqlserver.penagihan_repository import PenagihanRepository

class PenagihanRepositoryImpl(PenagihanRepository):
    def __init__(self, db: Session):
        self.db = db
        self._db_name = os.environ.get("SQLSERVER_DB_NAME", "esamsat_malut_20260303120100")

    def get_by_petugas(self, petugas: str, is_not_processed: bool = False, start_date: datetime | None = None, end_date: datetime | None = None) -> List[PenagihanEnhanced]:
        where_clause = "WHERE p.Petugas = :petugas"
        params = {"petugas": petugas}
            
        if start_date:
            where_clause += " AND p.DateUpd >= :start_date"
            params["start_date"] = start_date
            
        if end_date:
            where_clause += " AND p.DateUpd <= :end_date"
            params["end_date"] = end_date
            
        db = self._db_name
        query = text(f"""
            SELECT 
                p.PenagihanID AS penagihan_id,
                w.ObyekBadanNo AS nomor_polisi,
                w.NamaBadan AS pemilik,
                w.AlamatBadan AS alamat,
                w.NoTelpBadan AS telepon,
                jk.JenisKendaraan AS jenis,
                m.Merk AS merk,
                tk.NamaTarif AS model,
                w.TglSTNK AS tgl_stnk,
                w.SdSTNK AS sd_stnk,
                p.PokokPKB AS pokok_pkb,
                p.DendaPKB AS denda_pkb,
                p.PokokBBN AS pokok_bbn,
                p.DendaBBN AS denda_bbn,
                p.PokokSWD AS pokok_swd,
                p.DendaSWD AS denda_swd,
                p.Status AS status_id,
                s.StatPenagihan AS status_name,
                p.Dokumen AS dokumen,
                p.Ekstensi AS ekstensi,
                p.TglTeguran AS tgl_stpd,
                p.DateUpd AS date_upd,
                p.DateUpdSurat AS date_upd_surat,
                p.TglReward AS tgl_reward,
                p.TglPaid AS tgl_paid,
                p.Koordinat AS koordinat,
                CASE WHEN p.TglReward IS NOT NULL THEN s.GetReward ELSE NULL END AS reward_point,
                k.Kota AS kota,
                kec.Kecamatan AS kecamatan,
                kel.Kelurahan AS kelurahan
            FROM {db}.dbo.Penagihan p
            LEFT JOIN {db}.dbo.MsStatPenagihan s 
                ON p.Status = s.StatPenagihanID
            LEFT JOIN {db}.dbo.MsWPData w ON p.WPID = w.WPID
            LEFT JOIN {db}.dbo.MsJenisKendaraan jk ON w.Jenis = jk.Jenis
            LEFT JOIN {db}.dbo.MsKota k ON w.KotaBadan = k.KotaID
            LEFT JOIN {db}.dbo.MsKecamatan kec ON w.KecamatanBadan = kec.KecamatanID
            LEFT JOIN {db}.dbo.MsKelurahan kel ON w.KelurahanBadan = kel.KelurahanID
            LEFT JOIN {db}.dbo.MsMerk m ON w.MerkID = m.MerkID
            OUTER APPLY (
                SELECT tk.NamaTarif 
                FROM {db}.dbo.MsJenisTarif jt
                JOIN {db}.dbo.MsTarifKompleks tk 
                    ON tk.JenisTarif = jt.JenisTarif 
                    AND tk.Tipe = w.Tipe
                    AND tk.ThnBuat = w.ThnBuat
                WHERE jt.Jenis = w.Jenis
            ) tk
            {where_clause}
            ORDER BY p.DateUpd ASC
        """)
        
        result = self.db.execute(query, params)
        
        penagihan_list = []
        for row in result.mappings().all():
            penagihan_list.append(PenagihanEnhanced(**row))
            
        return penagihan_list

    def get_by_id(self, penagihan_id: int) -> PenagihanEnhanced | None:
        db = self._db_name
        query = text(f"""
            SELECT 
                p.PenagihanID AS penagihan_id,
                w.ObyekBadanNo AS nomor_polisi,
                w.NamaBadan AS pemilik,
                w.AlamatBadan AS alamat,
                w.NoTelpBadan AS telepon,
                jk.JenisKendaraan AS jenis,
                m.Merk AS merk,
                tk.NamaTarif AS model,
                w.TglSTNK AS tgl_stnk,
                w.SdSTNK AS sd_stnk,
                p.PokokPKB AS pokok_pkb,
                p.DendaPKB AS denda_pkb,
                p.PokokBBN AS pokok_bbn,
                p.DendaBBN AS denda_bbn,
                p.PokokSWD AS pokok_swd,
                p.DendaSWD AS denda_swd,
                p.Status AS status_id,
                s.StatPenagihan AS status_name,
                p.Dokumen AS dokumen,
                p.Ekstensi AS ekstensi,
                p.TglTeguran AS tgl_stpd,
                p.DateUpd AS date_upd,
                p.DateUpdSurat AS date_upd_surat,
                p.TglReward AS tgl_reward,
                p.TglPaid AS tgl_paid,
                p.Koordinat AS koordinat,
                CASE WHEN p.TglReward IS NOT NULL THEN s.GetReward ELSE NULL END AS reward_point,
                k.Kota AS kota,
                kec.Kecamatan AS kecamatan,
                kel.Kelurahan AS kelurahan
            FROM {db}.dbo.Penagihan p
            LEFT JOIN {db}.dbo.MsStatPenagihan s 
                ON p.Status = s.StatPenagihanID
            LEFT JOIN {db}.dbo.MsWPData w ON p.WPID = w.WPID
            LEFT JOIN {db}.dbo.MsJenisKendaraan jk ON w.Jenis = jk.Jenis
            LEFT JOIN {db}.dbo.MsKota k ON w.KotaBadan = k.KotaID
            LEFT JOIN {db}.dbo.MsKecamatan kec ON w.KecamatanBadan = kec.KecamatanID
            LEFT JOIN {db}.dbo.MsKelurahan kel ON w.KelurahanBadan = kel.KelurahanID
            LEFT JOIN {db}.dbo.MsMerk m ON w.MerkID = m.MerkID
            OUTER APPLY (
                SELECT tk.NamaTarif 
                FROM {db}.dbo.MsJenisTarif jt
                JOIN {db}.dbo.MsTarifKompleks tk 
                    ON tk.JenisTarif = jt.JenisTarif 
                    AND tk.Tipe = w.Tipe
                    AND tk.ThnBuat = w.ThnBuat
                WHERE jt.Jenis = w.Jenis
            ) tk
            WHERE p.PenagihanID = :penagihan_id
        """)
        
        row = self.db.execute(query, {"penagihan_id": penagihan_id}).mappings().first()
        if not row:
            return None
            
        return PenagihanEnhanced(**row)

    def check_status_penagihan_exists(self, status_id: str) -> bool:
        db = self._db_name
        query = text(f"SELECT 1 FROM {db}.dbo.MsStatPenagihan WHERE StatPenagihanID = :status_id")
        result = self.db.execute(query, {"status_id": status_id}).fetchone()
        return result is not None

    def check_is_locked(self, penagihan_id: int) -> dict:
        """
        Returns a dict with:
          - found (bool): whether the record exists
          - is_locked (bool): True if update is not allowed
          - reason (str | None): human-readable reason when locked
        """
        db = self._db_name
        query = text(f"SELECT Status, TglReward FROM {db}.dbo.Penagihan WHERE PenagihanID = :penagihan_id")
        row = self.db.execute(query, {"penagihan_id": penagihan_id}).mappings().first()

        if not row:
            return {"found": False, "is_locked": False, "reason": None}

        if row["Status"] == "06":
            return {"found": True, "is_locked": True, "reason": "Status penagihan sudah lunas (06), data terkunci."}

        if row["TglReward"] is not None:
            return {"found": True, "is_locked": True, "reason": "Tanggal reward sudah diisi, data terkunci."}

        return {"found": True, "is_locked": False, "reason": None}

    def update(self, penagihan_id: int, user_upd: str | None, date_upd: datetime, dokumen: bytes | None, ekstensi: str | None, status_id: str | None, tgl_status: datetime | None = None, koordinat: str | None = None) -> bool:
        db = self._db_name
        # Validate if data is locked
        check_query = text(f"SELECT Status, TglReward FROM {db}.dbo.Penagihan WHERE PenagihanID = :penagihan_id")
        current_data = self.db.execute(check_query, {"penagihan_id": penagihan_id}).mappings().first()
        
        if current_data:
            if current_data.get("Status") == "06" or current_data.get("TglReward") is not None:
                raise Exception("data already locked, cannot update")

        params = {"penagihan_id": penagihan_id}
        set_clauses = []
        
        if user_upd:
            set_clauses.append("UserUpd = :user_upd")
            set_clauses.append("DateUpdSurat = :date_upd")
            params["user_upd"] = user_upd
            params["date_upd"] = date_upd
        
        if dokumen is not None:
            set_clauses.append("Dokumen = :dokumen")
            params["dokumen"] = dokumen
            
        if ekstensi is not None:
            set_clauses.append("Ekstensi = :ekstensi")
            params["ekstensi"] = ekstensi

        if status_id is not None:
            set_clauses.append("Status = :status_id")
            params["status_id"] = status_id
            
        if tgl_status is not None:
            set_clauses.append("TglStatus = :tgl_status")
            params["tgl_status"] = tgl_status

        if koordinat is not None:
            set_clauses.append("Koordinat = :koordinat")
            params["koordinat"] = koordinat
            
        if not set_clauses:
            return False
            
        query_str = f"UPDATE {db}.dbo.Penagihan SET {', '.join(set_clauses)} WHERE PenagihanID = :penagihan_id"
        
        query = text(query_str)
        result = self.db.execute(query, params)
        self.db.commit()
        
        return result.rowcount > 0

    def get_reward_summary(self, petugas: str, start_date: datetime | None = None, end_date: datetime | None = None) -> dict:
        db = self._db_name
        
        where_clause = "WHERE p.Petugas = :petugas AND p.TglReward IS NOT NULL"
        params = {"petugas": petugas}
        
        if start_date:
            where_clause += " AND p.DateUpd >= :start_date"
            params["start_date"] = start_date
            
        if end_date:
            where_clause += " AND p.DateUpd <= :end_date"
            params["end_date"] = end_date

        query = text(f"""
            SELECT 
                p.PenagihanID AS penagihan_id,
                w.ObyekBadanNo AS nomor_polisi,
                w.NamaBadan AS pemilik,
                p.TglPaid AS tgl_paid,
                p.TglReward AS tgl_reward,
                p.DateUpd AS date_upd,
                s.GetReward AS reward_point
            FROM {db}.dbo.Penagihan p
            INNER JOIN {db}.dbo.MsStatPenagihan s ON p.Status = s.StatPenagihanID
            LEFT JOIN {db}.dbo.MsWPData w ON p.WPID = w.WPID
            {where_clause}
            ORDER BY p.DateUpd ASC
        """)
        
        rows = self.db.execute(query, params).mappings().all()

        unpaid_reward = 0
        paid_reward = 0
        data_list = []

        for row in rows:
            reward = row["reward_point"] or 0
            if row["tgl_paid"] is None:
                unpaid_reward += reward
            else:
                paid_reward += reward
                
            data_list.append(dict(row))

        return {
            "unpaid_reward": unpaid_reward,
            "paid_reward": paid_reward,
            "data": data_list
        }

    def get_all_ids_by_petugas(self, petugas: str) -> List[int]:
        db = self._db_name
        query = text(f"SELECT PenagihanID FROM {db}.dbo.Penagihan WHERE Petugas = :petugas")
        result = self.db.execute(query, {"petugas": petugas}).fetchall()
        return [row[0] for row in result]
