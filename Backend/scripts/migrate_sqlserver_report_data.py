"""
Migrate the legacy SQL Server report source data into PostgreSQL.

This script is intentionally focused on the tables used by
public.sp_rekappenerimaan and related report views. It loads SQL Server rows
into unlogged staging tables, truncates the target PostgreSQL report tables,
then rebuilds them in FK order.

Defaults match the local databases used during the report reconciliation:
  SQL Server: localhost / esamsat_malut / integrated auth
  PostgreSQL: localhost:5431 / V@LIDSAMSAT / postgres / 1234

Run:
  python -m pip install -r requirements-sqlserver.txt
  python scripts/migrate_sqlserver_report_data.py --apply

Optional:
  python scripts/migrate_sqlserver_report_data.py --apply --skip-export
"""

from __future__ import annotations

import argparse
import csv
import io
import os
import sys
import time
from dataclasses import dataclass
from typing import Iterable

import psycopg2
import pyodbc


SQLSERVER_CONN = os.getenv(
    "SQLSERVER_CONN",
    "DRIVER={SQL Server};SERVER=localhost;DATABASE=esamsat_malut;Trusted_Connection=yes;",
)
PG_CONN = {
    "host": os.getenv("PGHOST", "localhost"),
    "port": int(os.getenv("PGPORT", "5431")),
    "dbname": os.getenv("PGDATABASE", "V@LIDSAMSAT"),
    "user": os.getenv("PGUSER", "postgres"),
    "password": os.getenv("PGPASSWORD", "1234"),
}


@dataclass(frozen=True)
class ExportSpec:
    name: str
    staging_table: str
    columns: tuple[str, ...]
    query: str


EXPORTS: tuple[ExportSpec, ...] = (
    ExportSpec(
        "bendahara_map_source",
        "legacy_migration.stg_bendahara",
        ("bendaharaid", "pegawaiid", "nama", "nip"),
        """
        SELECT
          b.BendaharaID,
          b.PegawaiID,
          p.Nama,
          p.NIP
        FROM dbo.MsBendahara b
        LEFT JOIN dbo.MsPegawai p ON p.PegawaiID = b.PegawaiID
        """,
    ),
    ExportSpec(
        "mswpdata",
        "legacy_migration.stg_mswpdata",
        (
            "idwp", "objekbadanno", "namabadan", "idgroupusaha",
            "idklasifikasi", "idlokasi", "alamat", "kotabadan",
            "kecamatanbadan", "kelurahanbadan", "rwbadan", "rtbadan",
            "telepon", "fax", "namapemilik", "noktp", "pekerjaan", "tgldaftar",
            "tglsah", "keteblokir", "tglhapus", "groupblokir",
            "insidentil", "nopollama", "lastskp", "jnskendid", "idmerk",
            "merk", "tipe", "tahunbuat", "kodebbm", "bbm", "cylinder",
            "norangka", "nomesin", "nobpkb", "kdmilik", "kdguna",
            "kendke", "warna", "kdplat", "nostnkb", "daftarstnk",
            "tglcetakstnk", "tglstnk", "sdstnk", "tglskp", "awalskp",
            "akhirskp", "tglmutasi", "tgljualbeli", "kodelokasi", "nodaftar",
            "modelid", "kdrw", "kdrt", "nosah1",
            "tglsah1", "nosah2", "tglsah2", "nosah3", "tglsah3",
            "nosah4", "tglsah4", "laporjual", "nikpemilik",
            "notelppemilik", "putih", "userupd", "dateupd",
        ),
        """
        SELECT
          WPID, ObyekBadanNo, NamaBadan, GrupUsahaID, KlasifikasiID,
          LokasiID, AlamatBadan, KotaBadan, KecamatanBadan, KelurahanBadan,
          w.RWBadan, w.RTBadan, NoTelpBadan, NoFaxBadan, NamaPemilik, NoKTP, Pekerjaan,
          CONVERT(varchar(23), TglPendaftaran, 121),
          CONVERT(varchar(23), TglPengesahan, 121),
          KeteranganBlokir,
          CONVERT(varchar(23), TglPenghapusan, 121),
          GroupBlokir, Insidentil, NopolEks, LastSKP, Jenis, MerkID, NULL,
          Tipe, ThnBuat, BBMID, NULL, Cylinder, Rangka, Mesin, NoBPKB,
          MilikID, GunaID, Ke, Warna, PlatID, NoSTNKB, DaftarSTNK,
          CONVERT(varchar(23), TglCetakSTNK, 121),
          CONVERT(varchar(23), TglSTNK, 121),
          CONVERT(varchar(23), SdSTNK, 121),
          CONVERT(varchar(23), TglSKP, 121),
          CONVERT(varchar(23), AwalSKP, 121),
          CONVERT(varchar(23), AkhirSKP, 121),
          CONVERT(varchar(23), TglMutasi, 121),
          CONVERT(varchar(23), TglJualBeli, 121),
          KodeLokasi, NomorDaftar, ModelID, rw.RW, rt.RT,
          NoSah1, CONVERT(varchar(23), TglSah1, 121),
          NoSah2, CONVERT(varchar(23), TglSah2, 121),
          NoSah3, CONVERT(varchar(23), TglSah3, 121),
          NoSah4, CONVERT(varchar(23), TglSah4, 121),
          CONVERT(varchar(23), LaporJual, 121), NIKPemilik, NoTelpPemilik,
          Putih, w.UserUpd, CONVERT(varchar(23), w.DateUpd, 121)
        FROM dbo.MsWPData w
        LEFT JOIN dbo.MsRW rw ON rw.RWID = w.RWBadan
        LEFT JOIN dbo.MsRT rt ON rt.RTID = w.RTBadan
        """,
    ),
    ExportSpec(
        "msobyekbadan",
        "legacy_migration.stg_msobyekbadan",
        (
            "idwpdata", "idwp", "idjnsd", "tglpendataan", "objekbadanno",
            "namabadan", "alamat", "kecamatanbadan", "kelurahanbadan",
            "rwbadan", "rtbadan", "userupd", "dateupd",
        ),
        """
        SELECT
          ObyekBadanID, WPID, UsahaBadan,
          CONVERT(varchar(23), TglPendataan, 121),
          ObyekBadanNo, NamaBadan, AlamatBadan, KecamatanBadan,
          KelurahanBadan, RWBadan, RTBadan, UserUpd,
          CONVERT(varchar(23), DateUpd, 121)
        FROM dbo.msobyekbadan
        """,
    ),
    ExportSpec(
        "mshistory",
        "legacy_migration.stg_mshistory",
        (
            "idhistory", "idwp", "objekbadanno", "namabadan", "idgroupusaha",
            "idklasifikasi", "idlokasi", "alamat", "kecamatanbadan",
            "kelurahanbadan", "rwbadan", "rtbadan", "telepon", "fax",
            "namapemilik", "pekerjaan", "tgldaftar", "tglsah", "keteblokir",
            "tglhapus", "groupblokir", "insidentil", "nopollama", "lastskp",
            "jnskendid", "idmerk", "merk", "tipe", "tahunbuat", "kodebbm",
            "bbm", "cylinder", "norangka", "nomesin", "nobpkb", "kdmilik",
            "kdguna", "kendke", "warna", "kdplat", "nostnkb", "daftarstnk",
            "tglcetakstnk", "tglstnk", "sdstnk", "tglskp", "awalskp",
            "akhirskp", "tglmutasi", "tgljualbeli", "nodaftar", "nosah1",
            "tglsah1", "nosah2", "tglsah2", "nosah3", "tglsah3", "nosah4",
            "tglsah4", "laporjual", "nikpemilik", "notelppemilik", "putih",
            "kdhist", "userupdhist", "dateupdhist",
        ),
        """
        SELECT
          HistoryID, WPID, ObyekBadanNo, NamaBadan, GrupUsahaID,
          KlasifikasiID, LokasiID, AlamatBadan, KecamatanBadan,
          KelurahanBadan, RWBadan, RTBadan, NoTelpBadan, NoFaxBadan,
          NamaPemilik, Pekerjaan,
          CONVERT(varchar(23), TglPendaftaran, 121),
          CONVERT(varchar(23), TglPengesahan, 121),
          KeteranganBlokir,
          CONVERT(varchar(23), TglPenghapusan, 121),
          GroupBlokir, Insidentil, NopolEks, LastSKP, Jenis, MerkID, NULL,
          Tipe, ThnBuat, BBMID, NULL, Cylinder, Rangka, Mesin, NoBPKB,
          MilikID, GunaID, Ke, Warna, PlatID, NoSTNKB, DaftarSTNK,
          CONVERT(varchar(23), TglCetakSTNK, 121),
          CONVERT(varchar(23), TglSTNK, 121),
          CONVERT(varchar(23), SdSTNK, 121),
          CONVERT(varchar(23), TglSKP, 121),
          CONVERT(varchar(23), AwalSKP, 121),
          CONVERT(varchar(23), AkhirSKP, 121),
          CONVERT(varchar(23), TglMutasi, 121),
          CONVERT(varchar(23), TglJualBeli, 121),
          NomorDaftar, NoSah1, CONVERT(varchar(23), TglSah1, 121),
          NoSah2, CONVERT(varchar(23), TglSah2, 121),
          NoSah3, CONVERT(varchar(23), TglSah3, 121),
          NoSah4, CONVERT(varchar(23), TglSah4, 121),
          CONVERT(varchar(23), LaporJual, 121), NIKPemilik, NoTelpPemilik,
          Putih, HistID, UserUpdHist, CONVERT(varchar(23), DateUpdHist, 121)
        FROM dbo.MsHistory
        """,
    ),
    ExportSpec(
        "nomorkohir",
        "legacy_migration.stg_nomorkohir",
        (
            "idkohir", "masaawal", "masaakhir", "tglpenetapan", "penagih",
            "idwp", "owner_kdupt", "tglkurangbayar", "kohirinfo", "skrupt", "validjr",
            "validpol", "userupd", "dateupd", "ntpd", "tglntpd", "idbank",
        ),
        """
        SELECT
          n.KohirID, CONVERT(varchar(23), n.MasaAwal, 121),
          CONVERT(varchar(23), n.MasaAkhir, 121),
          CONVERT(varchar(23), n.TglPenetapan, 121),
          n.Penagih, n.WPID, u.KodeUPT,
          CONVERT(varchar(23), n.TglKurangBayar, 121),
          n.KohirKet, n.SKRUPT, n.ValidJR, n.ValidPol, n.UserUpd,
          CONVERT(varchar(23), n.DateUpd, 121), n.NTPD,
          CONVERT(varchar(23), n.TglNTPD, 121), n.KodeBank
        FROM dbo.NomorKohir n
        LEFT JOIN dbo.MsUPT u ON CONVERT(varchar(20), u.UPTID) = n.Owner
        """,
    ),
    ExportSpec(
        "pendataan",
        "legacy_migration.stg_pendataan",
        (
            "spt", "idwpdata", "tglpendataan", "masaawal", "masaakhir",
            "uruttgl", "jmlomzetawal", "tarifpjk", "kdflow", "status",
            "userupd", "dateupd",
        ),
        """
        SELECT
          SPT, ObyekBadanID, CONVERT(varchar(23), TglPendataan, 121),
          CONVERT(varchar(23), MasaAwal, 121),
          CONVERT(varchar(23), MasaAkhir, 121),
          UrutTgl, JmlOmzetAwal, TarifPajak, FlowID, Status, UserUpd,
          CONVERT(varchar(23), DateUpd, 121)
        FROM dbo.PendataanByOmzet
        """,
    ),
    ExportSpec(
        "penetapan",
        "legacy_migration.stg_penetapan",
        (
            "nokohir", "idkohir", "idwpdata", "tglpenetapan",
            "tgljatuhtempo", "masaawal", "masaakhir", "uruttgl",
            "jmlomzetawal", "tarifpajak", "denda", "kenaikan", "statbayar",
            "tglbayar", "jmlbayar", "tglkurangbayar", "jmlkurangbayar",
            "jmlperingatan", "kdflow", "status", "opsid", "opsprov",
            "opskota", "dendaopsprov", "dendaopskota", "userupd", "dateupd",
        ),
        """
        SELECT
          NoKohir, KohirID, ObyekBadanID,
          CONVERT(varchar(23), TglPenetapan, 121),
          CONVERT(varchar(23), TglJatuhTempo, 121),
          CONVERT(varchar(23), MasaAwal, 121),
          CONVERT(varchar(23), MasaAkhir, 121),
          UrutTgl, JmlOmzetAwal, TarifPajak, Denda, Kenaikan, IsPaid,
          CONVERT(varchar(23), TglBayar, 121),
          JmlBayar, CONVERT(varchar(23), TglKurangBayar, 121),
          JmlKurangBayar, JmlPeringatan, FlowID, Status, OpsID, OpsProv,
          OpsKota, DendaOpsProv, DendaOpsKota, UserUpd,
          CONVERT(varchar(23), DateUpd, 121)
        FROM dbo.PenetapanByOmzet
        """,
    ),
    ExportSpec(
        "pendataan_detail",
        "legacy_migration.stg_pendataandet",
        (
            "spt", "nourut", "nokohir", "lokasi", "transid", "ket1",
            "usahaid", "tarifpajak", "status", "userupd", "dateupd",
        ),
        """
        SELECT
          SPT, NoUrut, NoKohir, Lokasi, TransID, Ket1, UsahaID, TarifPajak,
          Status, UserUpd, CONVERT(varchar(23), DateUpd, 121)
        FROM dbo.PendataanByOmzetDtl
        """,
    ),
    ExportSpec(
        "setoran",
        "legacy_migration.stg_setoran",
        (
            "nokohir", "nourut", "idkohir", "tglbayar", "jmlbayar",
            "jmlbayardenda", "transaksi", "nosspd", "ssrdupt",
            "namapenyetor", "sts", "stsdenda", "keterangan", "bendaharaid",
            "userupd", "dateupd",
        ),
        """
        SELECT
          NoKohir, NoUrut, SubKohir, CONVERT(varchar(23), TglBayar, 121),
          JmlBayar, JmlBayarDenda, Transaksi, NoSSPD, SSRDUPT, NamaPenyetor,
          STS, STSDenda, Keterangan, BendaharaID, UserUpd,
          CONVERT(varchar(23), DateUpd, 121)
        FROM dbo.SetoranHist
        """,
    ),
)


def log(message: str) -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {message}", flush=True)


def pg_connect():
    return psycopg2.connect(**PG_CONN)


def sql_connect():
    return pyodbc.connect(SQLSERVER_CONN, autocommit=True)


def create_staging(pg) -> None:
    with pg.cursor() as cur:
        cur.execute("CREATE SCHEMA IF NOT EXISTS legacy_migration;")
        for spec in EXPORTS:
            cur.execute(f"DROP TABLE IF EXISTS {spec.staging_table};")
            cols = ", ".join(f"{col} text" for col in spec.columns)
            cur.execute(f"CREATE UNLOGGED TABLE {spec.staging_table} ({cols});")
    pg.commit()


def row_to_csv(row: Iterable[object]) -> str:
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(["" if value is None else value for value in row])
    return output.getvalue()


def export_one(sql_conn, pg, spec: ExportSpec, batch_size: int) -> int:
    log(f"export {spec.name}")
    sql_cur = sql_conn.cursor()
    sql_cur.execute(spec.query)
    total = 0
    copy_sql = (
        f"COPY {spec.staging_table} ({', '.join(spec.columns)}) "
        "FROM STDIN WITH (FORMAT csv, NULL '')"
    )
    while True:
        rows = sql_cur.fetchmany(batch_size)
        if not rows:
            break
        buf = io.StringIO()
        writer = csv.writer(buf, lineterminator="\n")
        for row in rows:
            writer.writerow(["" if value is None else value for value in row])
        buf.seek(0)
        with pg.cursor() as cur:
            cur.copy_expert(copy_sql, buf)
        pg.commit()
        total += len(rows)
        if total % (batch_size * 10) == 0:
            log(f"  {spec.name}: {total:,} rows")
    log(f"done {spec.name}: {total:,} rows")
    return total


TRANSFORM_SQL = r"""
SET statement_timeout = 0;
SET lock_timeout = 0;

-- SQL Server MsWPData.KodeLokasi is varchar(30). Rebuild dependent views
-- transactionally so legacy values are preserved without truncation.
DO $widen_kodelokasi$
DECLARE
  d_ms text;
  d_ob text;
  d_cek text;
  d_omzet text;
BEGIN
  IF (
    SELECT character_maximum_length < 30
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'masterwp'
      AND column_name = 'kodelokasi'
  ) THEN
    SELECT pg_get_viewdef('public.vw_msobyekbadan'::regclass, true) INTO d_ms;
    SELECT pg_get_viewdef('public.vw_obyekbadan'::regclass, true) INTO d_ob;
    SELECT pg_get_viewdef('public.vw_cekprogresif'::regclass, true) INTO d_cek;
    SELECT pg_get_viewdef('public.vw_penetapanomzet'::regclass, true) INTO d_omzet;

    DROP VIEW public.vw_cekprogresif;
    DROP VIEW public.vw_penetapanomzet;
    DROP VIEW public.vw_obyekbadan;
    DROP VIEW public.vw_msobyekbadan;
    ALTER TABLE public.masterwp ALTER COLUMN kodelokasi TYPE varchar(30);

    EXECUTE 'CREATE VIEW public.vw_msobyekbadan AS ' || d_ms;
    EXECUTE 'CREATE VIEW public.vw_obyekbadan AS ' || d_ob;
    EXECUTE 'CREATE VIEW public.vw_cekprogresif AS ' || d_cek;
    EXECUTE 'CREATE VIEW public.vw_penetapanomzet AS ' || d_omzet;
  END IF;
END
$widen_kodelokasi$;

CREATE TABLE IF NOT EXISTS legacy_migration.migration_report (
  step text PRIMARY KEY,
  value bigint,
  note text,
  created_at timestamp without time zone DEFAULT now()
);

DROP TABLE IF EXISTS legacy_migration.bendahara_map;
CREATE TABLE legacy_migration.bendahara_map AS
SELECT DISTINCT ON (s.bendaharaid)
  s.bendaharaid AS sql_bendaharaid,
  b.idbend AS pg_idbend,
  s.nama,
  s.nip
FROM legacy_migration.stg_bendahara s
JOIN masterpegawai p
  ON regexp_replace(coalesce(p.nip, ''), '\s+', '', 'g')
   = regexp_replace(coalesce(s.nip, ''), '\s+', '', 'g')
JOIN masterbendahara b ON b.idpegawai = p.idpegawai
ORDER BY s.bendaharaid, b.idbend;
CREATE UNIQUE INDEX ON legacy_migration.bendahara_map (sql_bendaharaid);

DO $preflight$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM legacy_migration.stg_setoran) THEN
    RAISE EXCEPTION 'stg_setoran is empty; refusing to truncate target tables';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM legacy_migration.stg_nomorkohir) THEN
    RAISE EXCEPTION 'stg_nomorkohir is empty; refusing to truncate target tables';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM legacy_migration.stg_penetapan) THEN
    RAISE EXCEPTION 'stg_penetapan is empty; refusing to truncate target tables';
  END IF;
END
$preflight$;

TRUNCATE TABLE
  transpendataandet,
  transpembayaran,
  transpenetapan,
  transpendataan,
  transdatakohir,
  masterhistory,
  masterwpdata,
  masterwp
RESTART IDENTITY CASCADE;

WITH rw_map AS (
  SELECT idkelurahan, btrim(kdrw) AS kdrw, min(idrw) AS idrw
  FROM masterrw
  GROUP BY idkelurahan, btrim(kdrw)
), rt_map AS (
  SELECT idrw, btrim(kdrt) AS kdrt, min(idrt) AS idrt
  FROM masterrt
  GROUP BY idrw, btrim(kdrt)
)
INSERT INTO masterwp (
  idwp, objekbadanno, namabadan, idgroupusaha, idklasifikasi, idlokasi,
  alamat, idkabkokta, idkecamatan, idkelurahan, idrw, idrt, telepon, fax,
  namapemilik, idktp, pekerjaan,
  tgldaftar, tglsah, keteblokir, tglhapus, groupblokir, insidentil,
  nopollama, lastskp, jnskendid, idmerk, merk, tipe, tahunbuat, kodebbm, bbm,
  cylinder, norangka, nomesin, nobpkb, kdmilik, kdguna, kendke, warna,
  kdplat, nostnkb, daftarstnk, tglcetakstnk, tglstnk, sdstnk, tglskp,
  awalskp, akhirskp, tglmutasi, tgljualbeli, kodelokasi, nodaftar, modelid,
  nosah1, tglsah1,
  nosah2, tglsah2, nosah3, tglsah3, nosah4, tglsah4, laporjual,
  nikpemilik, notelppemilik, putih, status, statint, created_at,
  created_by, updated_at, updated_by
) OVERRIDING SYSTEM VALUE
SELECT
  s.idwp::bigint,
  coalesce(nullif(s.objekbadanno,''), s.idwp),
  coalesce(nullif(s.namabadan,''), '-'),
  nullif(s.idgroupusaha,''),
  coalesce(s.idklasifikasi, ''),
  nullif(s.idlokasi,''),
  nullif(s.alamat,''),
  k.idkabkota,
  k.idkecamatan,
  l.idkelurahan,
  rw.idrw,
  rt.idrt,
  nullif(s.telepon,''),
  nullif(s.fax,''),
  nullif(s.namapemilik,''),
  ktp.idktp,
  nullif(s.pekerjaan,''),
  nullif(s.tgldaftar,'')::date,
  nullif(s.tglsah,'')::date,
  nullif(s.keteblokir,''),
  nullif(s.tglhapus,'')::date,
  nullif(s.groupblokir,''),
  nullif(btrim(s.insidentil),''),
  nullif(s.nopollama,''),
  nullif(s.lastskp,''),
  CASE WHEN jk.jnskendid IS NOT NULL THEN s.jnskendid ELSE NULL END,
  mm.idmerk,
  mm.nmmerk,
  nullif(s.tipe,''),
  nullif(s.tahunbuat,'')::integer,
  mb.kodebbm,
  mb.namabbm,
  nullif(s.cylinder,'')::integer,
  nullif(s.norangka,''),
  nullif(s.nomesin,''),
  nullif(s.nobpkb,''),
  CASE WHEN jm.kdmilik IS NOT NULL THEN s.kdmilik ELSE NULL END,
  CASE WHEN jg.kdguna IS NOT NULL THEN s.kdguna ELSE NULL END,
  nullif(s.kendke,'')::integer,
  nullif(s.warna,''),
  coalesce(jp.kdplat, 'H'),
  nullif(s.nostnkb,''),
  nullif(s.daftarstnk,''),
  nullif(s.tglcetakstnk,'')::date,
  nullif(s.tglstnk,'')::date,
  nullif(s.sdstnk,'')::date,
  nullif(s.tglskp,'')::date,
  nullif(s.awalskp,'')::date,
  nullif(s.akhirskp,'')::date,
  nullif(s.tglmutasi,'')::date,
  nullif(s.tgljualbeli,'')::date,
  nullif(s.kodelokasi,''),
  nullif(s.nodaftar,''),
  mdl.modelid,
  nullif(s.nosah1,''),
  nullif(s.tglsah1,'')::date,
  nullif(s.nosah2,''),
  nullif(s.tglsah2,'')::date,
  nullif(s.nosah3,''),
  nullif(s.tglsah3,'')::date,
  nullif(s.nosah4,''),
  nullif(s.tglsah4,'')::date,
  nullif(s.laporjual,'')::date,
  nullif(s.nikpemilik,''),
  nullif(s.notelppemilik,''),
  nullif(s.putih,''),
  '1',
  '1',
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_mswpdata s
LEFT JOIN masterkecamatan k
  ON k.kdkecamatan = left(s.kecamatanbadan, 2) || '.' || right(s.kecamatanbadan, 2) || '.'
LEFT JOIN masterkelurahan l
  ON l.idkecamatan = k.idkecamatan
 AND l.kdkelurahan = k.kdkecamatan || btrim(s.kelurahanbadan) || '.'
LEFT JOIN rw_map rw
  ON rw.idkelurahan = l.idkelurahan AND rw.kdrw = btrim(s.kdrw)
LEFT JOIN rt_map rt
  ON rt.idrw = rw.idrw AND rt.kdrt = btrim(s.kdrt)
LEFT JOIN LATERAL (
  SELECT m.idktp
  FROM masterktp m
  WHERE btrim(m.nik) = btrim(s.noktp)
  ORDER BY m.idktp
  LIMIT 1
) ktp ON true
LEFT JOIN jnskendaraan jk ON btrim(jk.jnskendid) = btrim(s.jnskendid)
LEFT JOIN mastermerk mm ON btrim(mm.kdmerk) = btrim(s.idmerk)
LEFT JOIN masterbbm mb ON btrim(mb.kodebbm) = btrim(s.kodebbm)
LEFT JOIN jnsmodel mdl ON btrim(mdl.modelid) = btrim(s.modelid)
LEFT JOIN jnsmilik jm ON btrim(jm.kdmilik) = btrim(s.kdmilik)
LEFT JOIN jnsguna jg ON btrim(jg.kdguna) = btrim(s.kdguna)
LEFT JOIN jnsplat jp ON btrim(jp.kdplat) = btrim(s.kdplat)
WHERE nullif(s.idwp,'') IS NOT NULL;

DO $validate_masterwp$
DECLARE
  source_rows bigint;
  target_rows bigint;
  mismatch_rows bigint;
BEGIN
  SELECT count(*) INTO source_rows
  FROM legacy_migration.stg_mswpdata
  WHERE nullif(idwp, '') IS NOT NULL;

  SELECT count(*) INTO target_rows FROM public.masterwp;
  IF target_rows <> source_rows THEN
    RAISE EXCEPTION 'masterwp row validation failed: source %, target %',
      source_rows, target_rows;
  END IF;

  SELECT count(*) INTO mismatch_rows
  FROM legacy_migration.stg_mswpdata s
  JOIN public.masterwp w ON w.idwp = s.idwp::bigint
  LEFT JOIN public.mastermerk mm ON btrim(mm.kdmerk) = btrim(s.idmerk)
  LEFT JOIN public.masterbbm mb ON btrim(mb.kodebbm) = btrim(s.kodebbm)
  LEFT JOIN public.jnsmodel mdl ON btrim(mdl.modelid) = btrim(s.modelid)
  WHERE w.insidentil IS DISTINCT FROM nullif(btrim(s.insidentil), '')
     OR w.idmerk IS DISTINCT FROM mm.idmerk
     OR w.merk IS DISTINCT FROM mm.nmmerk
     OR w.kodebbm IS DISTINCT FROM mb.kodebbm
     OR w.bbm IS DISTINCT FROM mb.namabbm
     OR w.modelid IS DISTINCT FROM mdl.modelid
     OR w.kodelokasi IS DISTINCT FROM nullif(btrim(s.kodelokasi), '');

  IF mismatch_rows <> 0 THEN
    RAISE EXCEPTION 'masterwp field validation failed: % rows differ from MsWPData mapping',
      mismatch_rows;
  END IF;
END
$validate_masterwp$;

INSERT INTO masterwp (
  idwp, objekbadanno, namabadan, idklasifikasi, alamat, idkabkokta,
  idkecamatan, kdplat, status, statint, created_at, updated_at
) OVERRIDING SYSTEM VALUE
SELECT DISTINCT ON (s.idwp::bigint)
  s.idwp::bigint,
  coalesce(nullif(s.objekbadanno,''), s.idwp),
  coalesce(nullif(s.namabadan,''), '-'),
  left(nullif(s.kecamatanbadan,''), 2),
  nullif(s.alamat,''),
  k.idkabkota,
  k.idkecamatan,
  'H',
  '1',
  '1',
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  coalesce(nullif(s.dateupd,'')::timestamp, now())
FROM legacy_migration.stg_msobyekbadan s
LEFT JOIN masterwp mw ON mw.idwp = s.idwp::bigint
LEFT JOIN masterkecamatan k
  ON k.kdkecamatan = left(s.kecamatanbadan, 2) || '.' || right(s.kecamatanbadan, 2) || '.'
WHERE mw.idwp IS NULL
  AND nullif(s.idwp,'') IS NOT NULL
ORDER BY s.idwp::bigint, nullif(s.dateupd,'')::timestamp DESC NULLS LAST;

-- Historical kohir can outlive both current SQL Server WP master tables.  Keep
-- those foreign-key anchors so their payments are not silently discarded.
INSERT INTO masterwp (
  idwp, objekbadanno, namabadan, kdplat, status, statint,
  created_at, updated_at
) OVERRIDING SYSTEM VALUE
SELECT DISTINCT ON (s.idwp::bigint)
  s.idwp::bigint,
  s.idwp,
  '-',
  'H',
  '1',
  '1',
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  coalesce(nullif(s.dateupd,'')::timestamp, now())
FROM legacy_migration.stg_nomorkohir s
LEFT JOIN masterwp mw ON mw.idwp = s.idwp::bigint
WHERE mw.idwp IS NULL
  AND nullif(s.idwp,'') IS NOT NULL
ORDER BY s.idwp::bigint, nullif(s.dateupd,'')::timestamp DESC NULLS LAST;

INSERT INTO masterwpdata (
  idwpdata, idjnsd, tglpendataan, idwp, created_at, created_by,
  updated_at, updated_by
)
SELECT
  s.idwpdata::bigint,
  s.idjnsd::integer,
  nullif(s.tglpendataan,'')::date,
  s.idwp::bigint,
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_msobyekbadan s
JOIN masterwp mw ON mw.idwp = s.idwp::bigint
JOIN masterjnspendapatan j ON j.idjnsd = s.idjnsd::integer
WHERE nullif(s.idwpdata,'') IS NOT NULL
  AND nullif(s.idwp,'') IS NOT NULL
  AND nullif(s.idjnsd,'') ~ '^[0-9]+$';

INSERT INTO masterhistory (
  idhistory, idwp, objekbadanno, namabadan, idgroupusaha, idklasifikasi,
  idlokasi, alamat, idkecamatan, telepon, fax, namapemilik, pekerjaan,
  tgldaftar, tglsah, keteblokir, tglhapus, groupblokir, insidentil,
  nopollama, lastskp, jnskendid, idmerk, merk, tipe, tahunbuat, kodebbm,
  cylinder, norangka, nomesin, nobpkb, kdmilik, kdguna, kendke, warna,
  kdplat, nostnkb, daftarstnk, tglcetakstnk, tglstnk, sdstnk, tglskp,
  awalskp, akhirskp, tglmutasi, tgljualbeli, nodaftar, nosah1, tglsah1,
  nosah2, tglsah2, nosah3, tglsah3, nosah4, tglsah4, laporjual,
  nikpemilik, notelppemilik, putih, status, statint, kdhist, userupdhist,
  dateupdhist, created_at, created_by, updated_at, updated_by
) OVERRIDING SYSTEM VALUE
SELECT
  s.idhistory::bigint,
  s.idwp::bigint,
  coalesce(nullif(s.objekbadanno,''), s.idwp),
  coalesce(nullif(s.namabadan,''), '-'),
  nullif(s.idgroupusaha,''),
  left(nullif(s.kecamatanbadan,''), 2),
  nullif(s.idlokasi,''),
  nullif(s.alamat,''),
  mk.idkecamatan,
  nullif(s.telepon,''),
  nullif(s.fax,''),
  nullif(s.namapemilik,''),
  nullif(s.pekerjaan,''),
  nullif(s.tgldaftar,'')::date,
  nullif(s.tglsah,'')::date,
  nullif(s.keteblokir,''),
  nullif(s.tglhapus,'')::date,
  nullif(s.groupblokir,''),
  CASE WHEN s.insidentil IN ('0','1') THEN s.insidentil ELSE NULL END,
  nullif(s.nopollama,''),
  nullif(s.lastskp,''),
  CASE WHEN jk.jnskendid IS NOT NULL THEN s.jnskendid ELSE NULL END,
  CASE WHEN mm.idmerk IS NOT NULL THEN s.idmerk::integer ELSE NULL END,
  nullif(s.merk,''),
  nullif(s.tipe,''),
  nullif(s.tahunbuat,'')::integer,
  nullif(s.kodebbm,''),
  nullif(s.cylinder,'')::integer,
  nullif(s.norangka,''),
  nullif(s.nomesin,''),
  nullif(s.nobpkb,''),
  CASE WHEN jm.kdmilik IS NOT NULL THEN s.kdmilik ELSE NULL END,
  CASE WHEN jg.kdguna IS NOT NULL THEN s.kdguna ELSE NULL END,
  nullif(s.kendke,'')::integer,
  nullif(s.warna,''),
  coalesce(jp.kdplat, 'H'),
  nullif(s.nostnkb,''),
  nullif(s.daftarstnk,''),
  nullif(s.tglcetakstnk,'')::date,
  nullif(s.tglstnk,'')::date,
  nullif(s.sdstnk,'')::date,
  nullif(s.tglskp,'')::date,
  nullif(s.awalskp,'')::date,
  nullif(s.akhirskp,'')::date,
  nullif(s.tglmutasi,'')::date,
  nullif(s.tgljualbeli,'')::date,
  nullif(s.nodaftar,''),
  nullif(s.nosah1,''),
  nullif(s.tglsah1,'')::date,
  nullif(s.nosah2,''),
  nullif(s.tglsah2,'')::date,
  nullif(s.nosah3,''),
  nullif(s.tglsah3,'')::date,
  nullif(s.nosah4,''),
  nullif(s.tglsah4,'')::date,
  nullif(s.laporjual,'')::date,
  nullif(s.nikpemilik,''),
  nullif(s.notelppemilik,''),
  nullif(s.putih,''),
  '1',
  '1',
  coalesce(nullif(s.kdhist,''), 'hw1'),
  coalesce(nullif(s.userupdhist,''), 'migrasi'),
  coalesce(nullif(s.dateupdhist,'')::timestamp, now()),
  coalesce(nullif(s.dateupdhist,'')::timestamp, now()),
  nullif(s.userupdhist,''),
  coalesce(nullif(s.dateupdhist,'')::timestamp, now()),
  nullif(s.userupdhist,'')
FROM legacy_migration.stg_mshistory s
JOIN masterwp mw ON mw.idwp = s.idwp::bigint
LEFT JOIN masterkecamatan mk
  ON mk.kdkecamatan = left(s.kecamatanbadan, 2) || '.' || right(s.kecamatanbadan, 2) || '.'
LEFT JOIN jnskendaraan jk ON jk.jnskendid = s.jnskendid
LEFT JOIN mastermerk mm ON mm.idmerk::text = s.idmerk
LEFT JOIN jnsmilik jm ON jm.kdmilik = s.kdmilik
LEFT JOIN jnsguna jg ON jg.kdguna = s.kdguna
LEFT JOIN jnsplat jp ON jp.kdplat = s.kdplat
WHERE nullif(s.idhistory,'') IS NOT NULL
  AND nullif(s.idwp,'') IS NOT NULL;

INSERT INTO transdatakohir (
  idkohir, masaawal, masaakhir, tglpenetapan, penagih, idwp,
  idupt, tglkurangbayar, kohirinfo, skrupt, validjr, validpol, ntpd, tglntpd,
  idbank, created_at, created_by, updated_at, updated_by
)
SELECT
  s.idkohir::bigint,
  nullif(s.masaawal,'')::date,
  nullif(s.masaakhir,'')::date,
  nullif(s.tglpenetapan,'')::date,
  coalesce(nullif(s.penagih,''), ''),
  s.idwp::bigint,
  u.idupt,
  nullif(s.tglkurangbayar,'')::date,
  nullif(s.kohirinfo,''),
  nullif(s.skrupt,''),
  CASE WHEN s.validjr IN ('0','1') THEN s.validjr ELSE NULL END,
  CASE WHEN s.validpol IN ('0','1') THEN s.validpol ELSE NULL END,
  nullif(s.ntpd,''),
  nullif(s.tglntpd,'')::date,
  nullif(s.idbank,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_nomorkohir s
JOIN masterwp mw ON mw.idwp = s.idwp::bigint
LEFT JOIN masterupt u
  ON rtrim(btrim(u.kdupt), '.') = rtrim(btrim(s.owner_kdupt), '.')
WHERE nullif(s.idkohir,'') IS NOT NULL
  AND nullif(s.idwp,'') IS NOT NULL;

DROP TABLE IF EXISTS legacy_migration.pendataan_id_map;
CREATE TABLE legacy_migration.pendataan_id_map AS
SELECT
  row_number() OVER (ORDER BY s.spt)::bigint AS idpendataan,
  s.spt
FROM legacy_migration.stg_pendataan s
JOIN masterwpdata wd ON wd.idwpdata = s.idwpdata::bigint
WHERE nullif(s.spt,'') IS NOT NULL
  AND nullif(s.idwpdata,'') IS NOT NULL;
CREATE UNIQUE INDEX ON legacy_migration.pendataan_id_map (spt);

INSERT INTO transpendataan (
  idpendataan, spt, idwpdata, tglpendataan, masaawal, masaakhir, uruttgl,
  jmlomzetawal, tarifpjk, idupt, kdflow, status, created_at, created_by,
  updated_at, updated_by
) OVERRIDING SYSTEM VALUE
SELECT
  m.idpendataan,
  s.spt,
  s.idwpdata::bigint,
  nullif(s.tglpendataan,'')::date,
  nullif(s.masaawal,'')::date,
  nullif(s.masaakhir,'')::date,
  coalesce(nullif(s.uruttgl,'')::integer, 0),
  nullif(s.jmlomzetawal,'')::numeric,
  coalesce(nullif(s.tarifpjk,'')::numeric, 0),
  1,
  nullif(s.kdflow,''),
  coalesce(nullif(s.status,''), '1'),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_pendataan s
JOIN legacy_migration.pendataan_id_map m ON m.spt = s.spt;

DROP TABLE IF EXISTS legacy_migration.penetapan_id_map;
CREATE TABLE legacy_migration.penetapan_id_map AS
SELECT
  row_number() OVER (ORDER BY s.nokohir, s.idkohir)::bigint AS idpenetapan,
  s.nokohir,
  s.idkohir
FROM legacy_migration.stg_penetapan s
JOIN masterwpdata wd ON wd.idwpdata = s.idwpdata::bigint
JOIN transdatakohir k ON k.idkohir = s.idkohir::bigint
WHERE nullif(s.nokohir,'') IS NOT NULL
  AND nullif(s.idkohir,'') IS NOT NULL
  AND nullif(s.idwpdata,'') IS NOT NULL;
CREATE INDEX ON legacy_migration.penetapan_id_map (nokohir);
CREATE INDEX ON legacy_migration.penetapan_id_map (idkohir);
CREATE UNIQUE INDEX ON legacy_migration.penetapan_id_map (nokohir, idkohir);

INSERT INTO transpenetapan (
  idpenetapan, idkohir, nokohir, idwpdata, tglpenetapan, tgljatuhtempo,
  masaawal, masaakhir, uruttgl, jmlomzetawal, tarifpajak, denda, kenaikan,
  statbayar, tglbayar, jmlbayar, tglkurangbayar, jmlkurangbayar,
  jmlperingatan, kdflow, status, opsid, opsprov, opskota, dendaopsprov,
  dendaopskota, created_at, created_by, updated_at, updated_by
) OVERRIDING SYSTEM VALUE
SELECT
  m.idpenetapan,
  s.idkohir::bigint,
  s.nokohir,
  s.idwpdata::bigint,
  nullif(s.tglpenetapan,'')::date,
  nullif(s.tgljatuhtempo,'')::date,
  nullif(s.masaawal,'')::date,
  nullif(s.masaakhir,'')::date,
  coalesce(nullif(s.uruttgl,'')::integer, 0),
  nullif(s.jmlomzetawal,'')::numeric,
  coalesce(nullif(s.tarifpajak,'')::numeric, 0),
  nullif(s.denda,'')::numeric,
  nullif(s.kenaikan,'')::numeric,
  nullif(s.statbayar,''),
  nullif(s.tglbayar,'')::date,
  nullif(s.jmlbayar,'')::numeric,
  nullif(s.tglkurangbayar,'')::date,
  nullif(s.jmlkurangbayar,'')::numeric,
  nullif(s.jmlperingatan,'')::integer,
  nullif(s.kdflow,''),
  coalesce(nullif(s.status,''), '1'),
  nullif(s.opsid,''),
  nullif(s.opsprov,'')::numeric,
  nullif(s.opskota,'')::numeric,
  nullif(s.dendaopsprov,'')::numeric,
  nullif(s.dendaopskota,'')::numeric,
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_penetapan s
JOIN legacy_migration.penetapan_id_map m
  ON m.nokohir = s.nokohir AND m.idkohir = s.idkohir;

INSERT INTO transpendataandet (
  idpendataan, idpenetapan, nourut, nokohir, lokasi, transid, ket1,
  usahaid, tarifpajak, status, created_at, created_by, updated_at, updated_by
)
SELECT
  pm.idpendataan,
  pen.idpenetapan,
  coalesce(nullif(s.nourut,'')::integer, 0),
  s.nokohir,
  nullif(s.lokasi,''),
  coalesce(nullif(s.transid,''), ''),
  coalesce(nullif(s.ket1,''), ''),
  coalesce(nullif(s.usahaid,'')::integer, 0),
  coalesce(nullif(s.tarifpajak,'')::numeric, 0),
  coalesce(nullif(s.status,''), '1'),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_pendataandet s
JOIN legacy_migration.pendataan_id_map pm ON pm.spt = s.spt
JOIN legacy_migration.penetapan_id_map pen ON pen.nokohir = s.nokohir;

INSERT INTO transpembayaran (
  idbayar, nokohir, nourut, idkohir, tglbayar, jmlbayar, jmlbayardenda,
  transaksi, nosspd, ssrdupt, namapenyetor, sts, stsdenda, keterangan,
  idbend, created_at, created_by, updated_at, updated_by
)
SELECT
  row_number() OVER (ORDER BY s.tglbayar, s.nokohir, s.nourut, s.idkohir)::bigint,
  s.nokohir,
  coalesce(nullif(s.nourut,'')::integer, 0),
  s.idkohir::bigint,
  nullif(s.tglbayar,'')::timestamp,
  coalesce(nullif(s.jmlbayar,'')::numeric, 0),
  coalesce(nullif(s.jmlbayardenda,'')::numeric, 0),
  coalesce(nullif(s.transaksi,''), ''),
  coalesce(nullif(s.nosspd,''), ''),
  nullif(s.ssrdupt,''),
  coalesce(nullif(s.namapenyetor,''), ''),
  nullif(s.sts,''),
  nullif(s.stsdenda,''),
  coalesce(nullif(s.keterangan,''), ''),
  bm.pg_idbend,
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,''),
  coalesce(nullif(s.dateupd,'')::timestamp, now()),
  nullif(s.userupd,'')
FROM legacy_migration.stg_setoran s
JOIN legacy_migration.bendahara_map bm ON bm.sql_bendaharaid = s.bendaharaid
JOIN transdatakohir k ON k.idkohir = s.idkohir::bigint
WHERE nullif(s.tglbayar,'') IS NOT NULL
  AND nullif(s.idkohir,'') IS NOT NULL;

-- Do not commit a partial migration.  These checks intentionally run in the
-- same transaction as TRUNCATE, so any mismatch restores the previous data.
DO $validation$
DECLARE
  staged_payments bigint;
  loaded_payments bigint;
  unmapped_payment_bendahara bigint;
  missing_payment_kohir bigint;
  staged_penetapan bigint;
  loaded_penetapan bigint;
  missing_owner_upt bigint;
BEGIN
  SELECT count(*) INTO staged_payments
  FROM legacy_migration.stg_setoran
  WHERE nullif(tglbayar,'') IS NOT NULL
    AND nullif(idkohir,'') IS NOT NULL;

  SELECT count(*) INTO loaded_payments FROM transpembayaran;

  SELECT count(*) INTO unmapped_payment_bendahara
  FROM legacy_migration.stg_setoran s
  LEFT JOIN legacy_migration.bendahara_map bm
    ON bm.sql_bendaharaid = s.bendaharaid
  WHERE nullif(s.tglbayar,'') IS NOT NULL
    AND nullif(s.idkohir,'') IS NOT NULL
    AND bm.sql_bendaharaid IS NULL;

  SELECT count(*) INTO missing_payment_kohir
  FROM legacy_migration.stg_setoran s
  LEFT JOIN transdatakohir k ON k.idkohir = s.idkohir::bigint
  WHERE nullif(s.tglbayar,'') IS NOT NULL
    AND nullif(s.idkohir,'') IS NOT NULL
    AND k.idkohir IS NULL;

  IF unmapped_payment_bendahara > 0 THEN
    RAISE EXCEPTION '% staged payments have no bendahara mapping',
      unmapped_payment_bendahara;
  END IF;
  IF missing_payment_kohir > 0 THEN
    RAISE EXCEPTION '% staged payments have no transdatakohir row',
      missing_payment_kohir;
  END IF;
  IF loaded_payments <> staged_payments THEN
    RAISE EXCEPTION 'payment count mismatch: staged %, loaded %',
      staged_payments, loaded_payments;
  END IF;

  SELECT count(*) INTO missing_owner_upt
  FROM legacy_migration.stg_nomorkohir s
  LEFT JOIN masterupt u
    ON rtrim(btrim(u.kdupt), '.') = rtrim(btrim(s.owner_kdupt), '.')
  WHERE nullif(s.owner_kdupt, '') IS NOT NULL
    AND u.idupt IS NULL;
  IF missing_owner_upt > 0 THEN
    RAISE EXCEPTION '% kohir owner UPT codes have no PostgreSQL mapping',
      missing_owner_upt;
  END IF;

  SELECT count(*) INTO staged_penetapan
  FROM legacy_migration.stg_penetapan
  WHERE nullif(nokohir,'') IS NOT NULL
    AND nullif(idkohir,'') IS NOT NULL
    AND nullif(idwpdata,'') IS NOT NULL;
  SELECT count(*) INTO loaded_penetapan FROM transpenetapan;
  IF loaded_penetapan <> staged_penetapan THEN
    RAISE EXCEPTION 'penetapan count mismatch: staged %, loaded %',
      staged_penetapan, loaded_penetapan;
  END IF;
END
$validation$;

SELECT setval(pg_get_serial_sequence('public.masterwp','idwp'), COALESCE((SELECT max(idwp) FROM masterwp), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.masterhistory','idhistory'), COALESCE((SELECT max(idhistory) FROM masterhistory), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.transpendataan','idpendataan'), COALESCE((SELECT max(idpendataan) FROM transpendataan), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.transpenetapan','idpenetapan'), COALESCE((SELECT max(idpenetapan) FROM transpenetapan), 0) + 1, false);
SELECT setval(pg_get_serial_sequence('public.transpendataandet','idpendataandet'), COALESCE((SELECT max(idpendataandet) FROM transpendataandet), 0) + 1, false);

INSERT INTO legacy_migration.migration_report (step, value, note)
VALUES
  ('masterwp', (SELECT count(*) FROM masterwp), NULL),
  ('masterwpdata', (SELECT count(*) FROM masterwpdata), NULL),
  ('masterhistory', (SELECT count(*) FROM masterhistory), NULL),
  ('transdatakohir', (SELECT count(*) FROM transdatakohir), NULL),
  ('transpendataan', (SELECT count(*) FROM transpendataan), NULL),
  ('transpenetapan', (SELECT count(*) FROM transpenetapan), NULL),
  ('transpendataandet', (SELECT count(*) FROM transpendataandet), NULL),
  ('transpembayaran', (SELECT count(*) FROM transpembayaran), NULL),
  ('staged_transpembayaran', (
      SELECT count(*) FROM legacy_migration.stg_setoran
      WHERE nullif(tglbayar,'') IS NOT NULL AND nullif(idkohir,'') IS NOT NULL
    ), 'eligible SQL Server SetoranHist rows'),
  ('staged_transpenetapan', (
      SELECT count(*) FROM legacy_migration.stg_penetapan
      WHERE nullif(nokohir,'') IS NOT NULL
        AND nullif(idkohir,'') IS NOT NULL
        AND nullif(idwpdata,'') IS NOT NULL
    ), 'eligible SQL Server PenetapanByOmzet rows'),
  ('unmapped_bendahara', (
      SELECT count(*) FROM legacy_migration.stg_bendahara b
      LEFT JOIN legacy_migration.bendahara_map m ON m.sql_bendaharaid = b.bendaharaid
      WHERE m.sql_bendaharaid IS NULL
    ), 'SQL bendahara without PostgreSQL mapping')
ON CONFLICT (step) DO UPDATE
SET value = excluded.value, note = excluded.note, created_at = now();

ANALYZE masterwp;
ANALYZE masterwpdata;
ANALYZE masterhistory;
ANALYZE transdatakohir;
ANALYZE transpendataan;
ANALYZE transpenetapan;
ANALYZE transpendataandet;
ANALYZE transpembayaran;

-- vw_penetapanomzet performs two correlated lookups into transstshistory for
-- every assessment row.  Without this index, materializing ~2.5M rows scans
-- the 550k-row history table repeatedly and can take hours.
CREATE INDEX IF NOT EXISTS idx_transstshistory_nokohir_idkohir
  ON public.transstshistory (nokohir, idkohir)
  INCLUDE (sts, stsdenda);
ANALYZE public.transstshistory;

DROP TABLE IF EXISTS public.report_penetapanomzet_cache;
CREATE TABLE public.report_penetapanomzet_cache AS
SELECT * FROM public.vw_penetapanomzet;
CREATE INDEX idx_report_penetapanomzet_cache_nokohir_idkohir
  ON public.report_penetapanomzet_cache (nokohir, idkohir);
CREATE INDEX idx_report_penetapanomzet_cache_idkohir
  ON public.report_penetapanomzet_cache (idkohir);
CREATE INDEX idx_report_penetapanomzet_cache_wpid
  ON public.report_penetapanomzet_cache (wpid);
ANALYZE public.report_penetapanomzet_cache;
"""


PATCH_FUNCTIONS_SQL = r"""
DO $$
DECLARE ddl text;
BEGIN
  SELECT pg_get_functiondef('public.sp_rekappenerimaan(character varying, integer, character varying, character varying, character varying, character varying, character varying, timestamp without time zone, character)'::regprocedure) INTO ddl;
  ddl := replace(ddl, 'vw_penetapanomzet', 'report_penetapanomzet_cache');
  EXECUTE ddl;

  SELECT pg_get_functiondef('public.sp_lh_pbkp_luar(integer, timestamp without time zone)'::regprocedure) INTO ddl;
  ddl := replace(ddl, 'vw_penetapanomzet', 'report_penetapanomzet_cache');
  ddl := replace(
    ddl,
    'DROP TABLE IF EXISTS temp_lpd, temp_lppa, temp_lpa, temp_lpda, temp_lda,
        temp_ltpa, temp_ltda, temp_lpkb, temp_lbbn;',
    'DROP TABLE IF EXISTS temp_lpd, temp_lppa, temp_lpa, temp_lpda, temp_lda,
        temp_ltpa, temp_ltda, temp_lpkb, temp_lbbn, temp_lhistory;'
  );
  EXECUTE ddl;
END $$;
"""


def transform(pg) -> None:
    log("transform staging into PostgreSQL target tables")
    with pg.cursor() as cur:
        cur.execute(TRANSFORM_SQL)
        cur.execute(PATCH_FUNCTIONS_SQL)
    pg.commit()
    log("transform complete")


def print_report(pg) -> None:
    with pg.cursor() as cur:
        cur.execute(
            """
            SELECT step, value, coalesce(note, '')
            FROM legacy_migration.migration_report
            ORDER BY step
            """
        )
        for step, value, note in cur.fetchall():
            suffix = f" ({note})" if note else ""
            log(f"{step}: {value:,}{suffix}")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="perform the migration")
    parser.add_argument("--skip-export", action="store_true", help="reuse staging tables")
    parser.add_argument("--batch-size", type=int, default=50000)
    args = parser.parse_args()

    if not args.apply:
        print("Refusing to run without --apply. This migration truncates report source tables.")
        return 2

    started = time.time()
    sql_conn = None
    if not args.skip_export:
        sql_conn = sql_connect()

    pg = pg_connect()
    try:
        if not args.skip_export:
            create_staging(pg)
            try:
                for spec in EXPORTS:
                    export_one(sql_conn, pg, spec, args.batch_size)
            finally:
                if sql_conn is not None:
                    sql_conn.close()
        transform(pg)
        print_report(pg)
    finally:
        pg.close()

    log(f"finished in {(time.time() - started) / 60:.1f} minutes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
