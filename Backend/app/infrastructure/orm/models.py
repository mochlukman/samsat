from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    CheckConstraint,
    Date,
    DateTime,
    LargeBinary,
    ForeignKey,
    Identity,
    Index,
    Integer,
    Numeric,
    PrimaryKeyConstraint,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import TIMESTAMP
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.core.database import Base

class UserModel(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)
    username = Column(String, unique=True, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    full_name = Column(String)
    is_active = Column(Boolean, default=True)


class DynamicRecord(Base):
    __tablename__ = "dynamic_records"
    __table_args__ = (
        UniqueConstraint("table_name", "record_id", name="uniq_table_record"),
    )

    id = Column(Integer, primary_key=True)
    table_name = Column(String, nullable=False, index=True)
    record_id = Column(String, nullable=False, index=True)
    payload = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )


class MasterProgresif(Base):
    __tablename__ = "masterprogresif"
    __table_args__ = (
        CheckConstraint(
            "type_progresif IN ('R2', 'R4')",
            name="ck_masterprogresif_type",
        ),
        CheckConstraint("kendke > 0", name="ck_masterprogresif_kendke_positive"),
        CheckConstraint("tarif >= 0", name="ck_masterprogresif_tarif_nonnegative"),
    )

    type_progresif = Column(String(2), primary_key=True)
    kendke = Column(Integer, primary_key=True)
    tarif = Column(Numeric(7, 6), nullable=False)


class TaxReliefProgram(Base):
    __tablename__ = "promo_pajak"
    __table_args__ = (
        UniqueConstraint("code", name="uq_promo_pajak_code"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    code = Column(String(50), nullable=False)
    name = Column(String(150), nullable=False)
    description = Column(Text)
    start_date = Column(Date, nullable=False)
    end_date = Column(Date, nullable=False)
    active = Column(Boolean, nullable=False, default=True, server_default="true")
    priority = Column(Integer, nullable=False, default=100, server_default="100")
    allow_stacking = Column(Boolean, nullable=False, default=False, server_default="false")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    updated_by = Column(String(50))
    rules = relationship(
        "TaxReliefRule",
        back_populates="program",
        order_by="(TaxReliefRule.priority, TaxReliefRule.id)",
    )


class TaxReliefRule(Base):
    __tablename__ = "promo_pajak_rule"
    __table_args__ = (
        CheckConstraint(
            "component_code IN ('PKB', 'BBNKB', 'SWDKLLJ', 'STNK', 'TNKB')",
            name="ck_promo_pajak_rule_component",
        ),
        CheckConstraint(
            "charge_type IN ('PRINCIPAL', 'PENALTY')",
            name="ck_promo_pajak_rule_charge_type",
        ),
        CheckConstraint(
            "relief_type IN ('DISCOUNT_PERCENT', 'DISCOUNT_AMOUNT', 'WAIVE')",
            name="ck_promo_pajak_rule_relief_type",
        ),
        CheckConstraint("relief_value >= 0", name="ck_promo_pajak_rule_value_nonnegative"),
        CheckConstraint(
            "relief_type != 'DISCOUNT_PERCENT' OR relief_value <= 100",
            name="ck_promo_pajak_rule_percent_max",
        ),
        Index("ix_promo_pajak_rule_program_active", "program_id", "active"),
        Index("ix_promo_pajak_rule_component_charge", "component_code", "charge_type"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    program_id = Column(
        Integer,
        ForeignKey(
            "promo_pajak.id",
            ondelete="RESTRICT",
            name="fk_promo_pajak_rule_program",
        ),
        nullable=False,
    )
    component_code = Column(String(20), nullable=False)
    charge_type = Column(String(20), nullable=False)
    relief_type = Column(String(32), nullable=False)
    relief_value = Column(Numeric(18, 2), nullable=False)
    priority = Column(Integer, nullable=False, default=100, server_default="100")
    active = Column(Boolean, nullable=False, default=True, server_default="true")
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    updated_by = Column(String(50))
    program = relationship("TaxReliefProgram", back_populates="rules")


class AppGroupUser(Base):
    __tablename__ = "appgroupuser"

    kdgroup = Column(String(30), primary_key=True)
    nmgroup = Column(String(50), nullable=False)
    ket = Column(String(100))
    stinsert = Column(String(1))
    stupdate = Column(String(1))
    stdelete = Column(String(1))
    stview = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class AppOtor(Base):
    __tablename__ = "appotor"

    kdgroup = Column(String(30), primary_key=True)
    roleid = Column(String(50), primary_key=True)
    ket = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class AppRole(Base):
    __tablename__ = "approle"

    roleid = Column(String(50), primary_key=True)
    idapp = Column(BigInteger)
    role = Column(String(254))
    role_type = Column(String(2))
    menuid = Column(String(50))
    parentid = Column(String(50))
    bantuan = Column(String(254))
    link = Column(String(254))
    icon = Column(String(254))
    kdlevel = Column(Integer)
    is_show = Column(Integer)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class AppUser(Base):
    __tablename__ = "appuser"

    userid = Column(String(50), primary_key=True)
    idupt = Column(BigInteger)
    kdtahap = Column(String(5), nullable=False)
    pwd = Column(String(200))
    idpeg = Column(BigInteger)
    kdgroup = Column(String(30), nullable=False)
    nik = Column(String(50))
    nama = Column(String(100))
    email = Column(String(50))
    masaaktif = Column(DateTime(timezone=True))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class InfoPemda(Base):
    __tablename__ = "infopemda"

    pemdaid = Column(String(30), primary_key=True)
    nomor = Column(Integer, nullable=False)
    namaparam = Column(String(70), nullable=False)
    paramvalue = Column(String(100))
    paramnumvalue = Column(Numeric(18, 2))
    unit = Column(String(100))
    isvisible = Column(String(1))
    isupdateable = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterAb(Base):
    __tablename__ = "masterab"

    idab = Column(BigInteger, primary_key=True)
    nomorab = Column(String(30), nullable=False)
    namabadan = Column(String(100), nullable=False)
    alamat = Column(String(255))
    idkabkokta = Column(BigInteger)
    idkecamatan = Column(BigInteger)
    idkelurahan = Column(BigInteger)
    idrw = Column(Integer)
    idrt = Column(Integer)
    telepon = Column(String(30))
    fax = Column(String(30))
    idktp = Column(BigInteger)
    noktp = Column(String(30))
    pekerjaan = Column(String(50))
    tgldaftar = Column(Date)
    tglfaktur = Column(Date)
    insidentil = Column(String(1), nullable=False)
    jnskendid = Column(String(3))
    idmerk = Column(Integer)
    merk = Column(String(30))
    tipe = Column(String(50))
    tahunbuat = Column(Integer)
    kodebbm = Column(String(10))
    bbm = Column(String(30))
    cylinder = Column(Integer)
    norangka = Column(String(50))
    nomesin = Column(String(50))
    nobpkb = Column(String(50))
    kdmilik = Column(String(2))
    kdguna = Column(String(2))
    kendke = Column(Integer)
    warna = Column(String(50))
    kdplat = Column(String(2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterAbDet(Base):
    __tablename__ = "masterabdet"

    idabdet = Column(BigInteger, primary_key=True)
    idab = Column(BigInteger, nullable=False)
    idjnsd = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterBadan(Base):
    __tablename__ = "masterbadan"

    idbadan = Column(BigInteger, primary_key=True)
    nib = Column(String(50))
    idktp = Column(BigInteger)
    namabadan = Column(String(100), nullable=False)
    nohp = Column(String(30), nullable=False)
    alamat = Column(String(255), nullable=False)
    tgldaftar = Column(Date)
    idprovinsi = Column(BigInteger)
    idkabkokta = Column(BigInteger)
    ket = Column(String(512))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterBank(Base):
    __tablename__ = "masterbank"

    idbank = Column(Integer, primary_key=True)
    kodebank = Column(String(10), nullable=False)
    namabank = Column(String(100), nullable=False)
    akronimbank = Column(String(50))
    cabangbank = Column(String(50))
    alamatbank = Column(String(100))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterBbm(Base):
    __tablename__ = "masterbbm"

    kodebbm = Column(String(10), primary_key=True)
    namabbm = Column(String(50), nullable=False)
    keterangan = Column(String(100))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterBendahara(Base):
    __tablename__ = "masterbendahara"

    idbend = Column(BigInteger, primary_key=True)
    idpegawai = Column(BigInteger, nullable=False)
    idbank = Column(Integer, nullable=False)
    norek = Column(String(50), nullable=False)
    namarek = Column(String(100), nullable=False)
    jnsbend = Column(String(2), nullable=False)
    status = Column(String(1), nullable=False)
    jabatan = Column(String(100))
    pangkat = Column(String(50))
    uid = Column(String(15))
    koordinator = Column(BigInteger)
    idreknrc = Column(Integer)
    telepon = Column(String(30))
    ket = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterFlow(Base):
    __tablename__ = "masterflow"

    kdflow = Column(String(10), primary_key=True)
    nmflow = Column(String(100), nullable=False)
    pkb = Column(String(2))
    bbn1 = Column(String(2))
    bbn2 = Column(String(2))
    swd = Column(String(2))
    atbkend = Column(String(1))
    flowjr = Column(String(1))
    stnkbaru = Column(String(2))
    tnkb = Column(String(2))
    sahstnk = Column(String(2))
    perpanjangstnk = Column(String(2))
    potongan = Column(String(2))
    bataslayanan = Column(Integer)
    satuan = Column(String(50))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterHapusDenda(Base):
    __tablename__ = "masterhapusdenda"

    idhapusdenda = Column(Integer, primary_key=True)
    jenis = Column(String(1), nullable=False)
    uraian = Column(String(100), nullable=False)
    awal = Column(Date)
    akhir = Column(Date)
    nilai = Column(Numeric(18, 2))
    satuan = Column(String(30))
    ket = Column(String(256))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterHistory(Base):
    __tablename__ = "masterhistory"

    idhistory = Column(BigInteger, primary_key=True)
    idwp = Column(BigInteger, nullable=False)
    objekbadanno = Column(String(30), nullable=False)
    namabadan = Column(String(100), nullable=False)
    idgroupusaha = Column(String(2))
    kodepolisi = Column(String(10))
    kodelokasi = Column(String(30))
    idbadan = Column(BigInteger)
    idklasifikasi = Column(String(2))
    idlokasi = Column(String(2))
    alamat = Column(String(255))
    idkabkokta = Column(BigInteger)
    idkecamatan = Column(BigInteger)
    idkelurahan = Column(BigInteger)
    idrw = Column(Integer)
    idrt = Column(Integer)
    telepon = Column(String(30))
    fax = Column(String(30))
    namapemilik = Column(String(50))
    idktp = Column(BigInteger)
    pekerjaan = Column(String(100))
    tgldaftar = Column(Date)
    tglsah = Column(Date)
    keteblokir = Column(String(255))
    tglhapus = Column(Date)
    groupblokir = Column(String(10))
    insidentil = Column(String(1), nullable=False)
    nopollama = Column(String(30), nullable=False)
    lastskp = Column(String(50))
    jnskendid = Column(String(3))
    idmerk = Column(Integer)
    merk = Column(String(30))
    tipe = Column(String(50))
    tahunbuat = Column(Integer)
    kodebbm = Column(String(10))
    bbm = Column(String(30))
    cylinder = Column(Integer)
    norangka = Column(String(50))
    nomesin = Column(String(50))
    nobpkb = Column(String(50))
    kdmilik = Column(String(2))
    kdguna = Column(String(2))
    kendke = Column(Integer)
    warna = Column(String(50))
    kdplat = Column(String(2), nullable=False)
    nostnkb = Column(String(50))
    daftarstnk = Column(String(50))
    tglcetakstnk = Column(Date)
    tglstnk = Column(Date)
    sdstnk = Column(Date)
    tglskp = Column(Date)
    awalskp = Column(Date)
    akhirskp = Column(Date)
    tglmutasi = Column(Date)
    tgljualbeli = Column(Date)
    nodaftar = Column(String(30))
    nosah1 = Column(String(20))
    tglsah1 = Column(Date)
    nosah2 = Column(String(20))
    tglsah2 = Column(Date)
    nosah3 = Column(String(20))
    tglsah3 = Column(Date)
    nosah4 = Column(String(20))
    tglsah4 = Column(Date)
    laporjual = Column(Date)
    nikpemilik = Column(String(30))
    notelppemilik = Column(String(30))
    putih = Column(String(1))
    status = Column(String(1))
    statint = Column(String(1))
    kdhist = Column(String(3), nullable=False)
    userupdhist = Column(String(50))
    dateupdhist = Column(DateTime())
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterJabTtd(Base):
    __tablename__ = "masterjabttd"

    idjabttd = Column(BigInteger, primary_key=True)
    idpegawai = Column(BigInteger, nullable=False)
    kddok = Column(String(10), nullable=False)
    jabatan = Column(String(50))
    ket = Column(String(256))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterLibur(Base):
    __tablename__ = "masterlibur"

    idlibur = Column(Integer, primary_key=True)
    idkabkota = Column(BigInteger, nullable=False)
    level = Column(String(1), nullable=False)
    tanggal = Column(Date)
    namalibur = Column(String(150))
    keterangan = Column(String(3))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterMerk(Base):
    __tablename__ = "mastermerk"

    idmerk = Column(Integer, primary_key=True)
    kdmerk = Column(String(2))
    nmmerk = Column(String(100), nullable=False)
    keterangan = Column(String(200))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterNpwpd(Base):
    __tablename__ = "masternpwpd"

    idnpwpd = Column(BigInteger, primary_key=True)
    statnpwpd = Column(String(1))
    npwpd = Column(String(50), nullable=False)
    idbadan = Column(BigInteger)
    idktp = Column(BigInteger)
    tgldaftar = Column(Date)
    nib = Column(String(50))
    namabadan = Column(String(100))
    alamat = Column(String(100))
    status = Column(String(1))
    ket = Column(String(512))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterPegawai(Base):
    __tablename__ = "masterpegawai"

    idpegawai = Column(BigInteger, primary_key=True)
    idktp = Column(BigInteger)
    nip = Column(String(50), nullable=False)
    nik = Column(String(50))
    nama = Column(String(50), nullable=False)
    idupt = Column(BigInteger, nullable=False)
    status = Column(String(1), nullable=False)
    jabatan = Column(String(100))
    pangkat = Column(String(50))
    golongan = Column(String(20))
    uid = Column(String(15))
    telepon = Column(String(30))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsHist(Base):
    __tablename__ = "jnshist"

    kdhist = Column(String(3), primary_key=True)
    nmhist = Column(String(50), nullable=False)
    kdflow = Column(String(2))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsStatPenagihan(Base):
    __tablename__ = "jnsstatpenagihan"

    kdststagih = Column(String(2), primary_key=True)
    statustagih = Column(String(30))
    uraian = Column(String(30))
    reward = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsJr(Base):
    __tablename__ = "jnsjr"

    jnsjrid = Column(String(2), primary_key=True)
    kodejr = Column(String(2), nullable=False)
    goljns = Column(String(2), nullable=False)
    pu = Column(String(2), nullable=False)
    roda = Column(Integer, nullable=False)
    keterangan = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsKatKendaraan(Base):
    __tablename__ = "jnskatkendaraan"

    katid = Column(String(1), primary_key=True)
    kendaraan = Column(String(30), nullable=False)
    jenisbpkb = Column(String(20), nullable=False)
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsKendaraan(Base):
    __tablename__ = "jnskendaraan"

    jnskendid = Column(String(3), primary_key=True)
    jnskend = Column(String(30), nullable=False)
    katid = Column(String(1), nullable=False)
    jnsjrid = Column(String(2))
    golpjr = Column(Integer)
    golujr = Column(Integer)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsModel(Base):
    __tablename__ = "jnsmodel"

    modelid = Column(String(3), primary_key=True)
    model = Column(String(30), nullable=False)
    katid = Column(String(1), nullable=False)
    kdranmor = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsMilik(Base):
    __tablename__ = "jnsmilik"

    kdmilik = Column(String(2), primary_key=True)
    milik = Column(String(30), nullable=False)
    bpkpid = Column(String(2), nullable=False)
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsPajak(Base):
    __tablename__ = "jnspajak"

    kdjnspjk = Column(String(2), primary_key=True)
    nmjnspjk = Column(String(50), nullable=False)
    keterangan = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsGuna(Base):
    __tablename__ = "jnsguna"

    kdguna = Column(String(2), primary_key=True)
    guna = Column(String(30), nullable=False)
    gunaplat = Column(String(2))
    progresif = Column(Numeric(18, 2))
    groupbpkb = Column(String(20), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsPlat(Base):
    __tablename__ = "jnsplat"

    kdplat = Column(String(2), primary_key=True)
    plat = Column(String(10), nullable=False)
    pu = Column(String(1), nullable=False)
    platjr = Column(Integer, nullable=False)
    numpkb = Column(Numeric(18, 4), nullable=False)
    numbbn1 = Column(Numeric(18, 4), nullable=False)
    numbbn2 = Column(Numeric(18, 4), nullable=False)
    umorg = Column(Numeric(18, 4), nullable=False)
    umbrg = Column(Numeric(18, 4), nullable=False)
    dnumpkb = Column(Numeric(18, 4), nullable=False)
    dnumbbn = Column(Numeric(18, 4), nullable=False)
    dumorg = Column(Numeric(18, 4), nullable=False)
    dumbrg = Column(Numeric(18, 4), nullable=False)
    abpkb = Column(Numeric(18, 4), nullable=False)
    abbbn1 = Column(Numeric(18, 4), nullable=False)
    abbbn2 = Column(Numeric(18, 4), nullable=False)
    numfiskal = Column(Numeric(18, 4), nullable=False)
    snid = Column(String(1), nullable=False)
    opspkb = Column(Numeric(18, 4), nullable=False)
    opsbbn = Column(Numeric(18, 4), nullable=False)
    opsnumpkb = Column(Numeric(18, 4), nullable=False)
    opsnumbbn1 = Column(Numeric(18, 4), nullable=False)
    opsnumbbn2 = Column(Numeric(18, 4), nullable=False)
    opsdnumpkb = Column(Numeric(18, 4), nullable=False)
    opsdnumbbn = Column(Numeric(18, 4), nullable=False)
    minnumpkb = Column(Numeric(18, 4), nullable=False)
    minnumbbn1 = Column(Numeric(18, 4), nullable=False)
    minnumbbn2 = Column(Numeric(18, 4), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsProgresif(Base):
    __tablename__ = "jnsprogresif"

    kdprogresif = Column(Integer, primary_key=True)
    progresifr2 = Column(Numeric(18, 2), nullable=False)
    progresifr4 = Column(Numeric(18, 2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))



class JnsRanmor(Base):
    __tablename__ = "jnsranmor"

    kdranmor = Column(String(1), primary_key=True)
    nmranmor = Column(String(30), nullable=False)
    snid = Column(String(1), nullable=False)
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsStruRek(Base):
    __tablename__ = "jnsstrurek"

    mtglevel = Column(String(2), primary_key=True)
    nmlevel = Column(String(50), nullable=False)
    keterangan = Column(String(100), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsTarif(Base):
    __tablename__ = "jnstarif"

    kdjnstarif = Column(String(3), primary_key=True)
    nmjnstarif = Column(String(100), nullable=False)
    idupt = Column(BigInteger, nullable=False)
    jnskendid = Column(String(3))
    idrekd = Column(Integer)
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsUmum(Base):
    __tablename__ = "jnsumum"

    kdumum = Column(String(2), primary_key=True)
    nmumum = Column(String(30), nullable=False)
    keterangan = Column(String(100), nullable=False)
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class JnsBobot(Base):
    __tablename__ = "jnsbobot"

    bobotid = Column(Integer, primary_key=True)
    bobot = Column(Numeric(18, 4))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MapJnsPendapatan(Base):
    __tablename__ = "mapjnspendapatan"

    idmapjnsd = Column(Integer, primary_key=True)
    nmjnspendapatan = Column(String(200), nullable=False)
    idrekpkb = Column(Integer)
    idrekbbnkb = Column(Integer)
    idrekopsenpkb = Column(Integer)
    idrekopsenbbnkb = Column(Integer)
    idrekpnbp = Column(Integer)
    keterangan = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterJnsPendapatan(Base):
    __tablename__ = "masterjnspendapatan"

    idjnsd = Column(Integer, primary_key=True)
    nmjnspendapatan = Column(String(200), nullable=False)
    parentid = Column(Integer)
    kdrek = Column(String(30))
    jatuhtempo = Column(Integer)
    status = Column(String(1))
    selfassessment = Column(String(1))
    katid = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))
    rekeningdenda = Column(String(10))
    stjnsd = Column(String(1))
    stberharga = Column(String(1))


class TargetPendapatan(Base):
    __tablename__ = "targetpendapatan"

    idtargetd = Column(BigInteger, primary_key=True)
    idjnsd = Column(BigInteger, nullable=False)
    tahun = Column(Integer, nullable=False)
    targetnilai = Column(Numeric(18, 2))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKabKota(Base):
    __tablename__ = "masterkabkota"

    idkabkota = Column(BigInteger, primary_key=True)
    idprovinsi = Column(BigInteger, nullable=False)
    kdkabkota = Column(String(10))
    nmkabkota = Column(String(50), nullable=False)
    akronim = Column(String(50), nullable=False)
    ibukota = Column(String(50), nullable=False)
    status = Column(String(1), nullable=False)
    bpkbid = Column(String(4), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKabKotaAll(Base):
    __tablename__ = "masterkabkotaall"

    idkabkotaall = Column(BigInteger, primary_key=True)
    idprovinsi = Column(BigInteger, nullable=False)
    kdkabkota = Column(String(8))
    nmkabkota = Column(String(100), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKaupt(Base):
    __tablename__ = "masterkaupt"

    idkaupt = Column(BigInteger, primary_key=True)
    idpegawai = Column(BigInteger)
    idupt = Column(BigInteger, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKb(Base):
    __tablename__ = "masterkb"

    idkb = Column(BigInteger, primary_key=True)
    nomorfaktur = Column(String(30))
    namabadan = Column(String(100), nullable=False)
    alamat = Column(String(255))
    idkabkokta = Column(BigInteger)
    idkecamatan = Column(BigInteger)
    idkelurahan = Column(BigInteger)
    idrw = Column(Integer)
    idrt = Column(Integer)
    telepon = Column(String(30))
    fax = Column(String(30))
    idktp = Column(BigInteger)
    noktp = Column(String(30))
    pekerjaan = Column(String(50))
    tgldaftar = Column(Date)
    tglfaktur = Column(Date)
    insidentil = Column(String(1), nullable=False)
    jnskendid = Column(String(3))
    idmerk = Column(Integer)
    merk = Column(String(30))
    tipe = Column(String(50))
    tahunbuat = Column(Integer)
    kodebbm = Column(String(10))
    bbm = Column(String(30))
    cylinder = Column(Integer)
    norangka = Column(String(50))
    nomesin = Column(String(50))
    nobpkb = Column(String(50))
    kdmilik = Column(String(2))
    kdguna = Column(String(2))
    kendke = Column(Integer)
    warna = Column(String(50))
    kdplat = Column(String(2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKbDet(Base):
    __tablename__ = "masterkbdet"

    idkbdet = Column(BigInteger, primary_key=True)
    idkb = Column(BigInteger, nullable=False)
    idjnsd = Column(Integer, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKecamatan(Base):
    __tablename__ = "masterkecamatan"

    idkecamatan = Column(BigInteger, primary_key=True)
    idkabkota = Column(BigInteger, nullable=False)
    kdkecamatan = Column(String(10))
    nmkecamatan = Column(String(100), nullable=False)
    alamat = Column(String(100), nullable=False)
    telepon = Column(String(30), nullable=False)
    fax = Column(String(30))
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKelurahan(Base):
    __tablename__ = "masterkelurahan"

    idkelurahan = Column(BigInteger, primary_key=True)
    idkecamatan = Column(BigInteger, nullable=False)
    kdkelurahan = Column(String(10))
    nmkelurahan = Column(String(100), nullable=False)
    alamat = Column(String(100), nullable=False)
    telepon = Column(String(30), nullable=False)
    kodepos = Column(String(30))
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKiosk(Base):
    __tablename__ = "masterkiosk"

    idkios = Column(Integer, primary_key=True)
    idparent = Column(Integer)
    kodekiosk = Column(String(20), nullable=False)
    datakiosk = Column(String(200), nullable=False)
    level = Column(String(1), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterKtp(Base):
    __tablename__ = "masterktp"

    idktp = Column(BigInteger, primary_key=True)
    nik = Column(String(50), nullable=False)
    nama = Column(String(100), nullable=False)
    agama = Column(Integer)
    nohp = Column(String(30), nullable=False)
    alamat = Column(String(255), nullable=False)
    tgldaftar = Column(Date)
    idprovinsi = Column(BigInteger)
    idkabkokta = Column(BigInteger, nullable=False)
    idkecamatan = Column(BigInteger, nullable=False)
    idkelurahan = Column(BigInteger, nullable=False)
    idrw = Column(Integer)
    idrt = Column(Integer)
    kdrt = Column(String(20))
    nikah = Column(Integer)
    tempatlahir = Column(String(100))
    tgllahir = Column(Date)
    tglregistrasi = Column(Date)
    nokk = Column(String(30))
    nobpjs = Column(String(30))
    goldarah = Column(String(2))
    email = Column(String(50))
    pendidikan = Column(String(50))
    jeniskelamin = Column(String(1))
    dusun = Column(String(50))
    pekerjaan = Column(String(100))
    namaayah = Column(String(100))
    namaibu = Column(String(100))
    negara = Column(String(50))
    statwn = Column(String(1))
    statint = Column(String(1))
    tglint = Column(Date)
    ket = Column(String(512))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterProvinsi(Base):
    __tablename__ = "masterprovinsi"

    idprovinsi = Column(BigInteger, primary_key=True)
    kdprovinsi = Column(String(10), nullable=False)
    nmprovinsi = Column(String(100), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterRekd(Base):
    __tablename__ = "masterrekd"

    idrekd = Column(Integer, primary_key=True)
    idparent = Column(Integer)
    mtglevel = Column(String(2))
    kdrek = Column(String(30), nullable=False)
    nmrek = Column(String(200))
    kdjnspjk = Column(String(2))
    rek_type = Column(String(1))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MappingRekd(Base):
    __tablename__ = "mappingrekd"
    __table_args__ = (PrimaryKeyConstraint(name="pk_mappingrekd"), {"schema": "public"})

    idmap = Column(Integer, primary_key=True, autoincrement=False)
    rekid = Column(Integer, nullable=False)
    pkb1 = Column(Integer)
    pkb2 = Column(Integer)
    mincc = Column(Integer)
    maxcc = Column(Integer)
    kendpkb = Column(String(5))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterRekNrc(Base):
    __tablename__ = "masterreknrc"

    idreknrc = Column(Integer, primary_key=True)
    mtglevel = Column(String(2))
    kdrek = Column(String(30), nullable=False)
    nmrek = Column(String(500))
    rek_type = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterRt(Base):
    __tablename__ = "masterrt"

    idrt = Column(Integer, primary_key=True)
    idrw = Column(Integer, nullable=False)
    kdrt = Column(String(10))
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterRw(Base):
    __tablename__ = "masterrw"

    idrw = Column(Integer, primary_key=True)
    idkelurahan = Column(BigInteger, nullable=False)
    kdrw = Column(String(10))
    alamat = Column(String(100), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterTarif(Base):
    __tablename__ = "mastertarif"

    idtarif = Column(BigInteger, primary_key=True)
    kdjnstarif = Column(String(3), nullable=False)
    namatarif = Column(String(100))
    nilaitarif = Column(Numeric(18, 2))
    status = Column(String(1))
    idmerk = Column(Integer)
    tipe = Column(String(6))
    thnbuat = Column(Integer)
    bobot = Column(Numeric(18, 4))
    nilaijual = Column(Numeric(18, 2))
    kodebbm = Column(String(6))
    cylinder = Column(Integer)
    golbs = Column(String(2))
    golum = Column(String(2))
    kdumum = Column(String(2))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterTarifNjop(Base):
    __tablename__ = "mastertarifnjop"

    idtarifnjop = Column(BigInteger, primary_key=True)
    iduunjop = Column(BigInteger, nullable=False)
    idrekd = Column(Integer)
    kdjnstarif = Column(String(3))
    namatarif = Column(String(200))
    idmerk = Column(Integer)
    tipe = Column(String(10))
    silinder = Column(String(50))
    tahun = Column(String(4))
    kodebbm = Column(String(10))
    njop = Column(Numeric(18, 2))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterTeks(Base):
    __tablename__ = "masterteks"

    idteks = Column(Integer, primary_key=True)
    datateks = Column(String(1024), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterUpt(Base):
    __tablename__ = "masterupt"

    idupt = Column(BigInteger, primary_key=True)
    idparent = Column(BigInteger)
    kdupt = Column(String(50), nullable=False)
    nmupt = Column(String(500), nullable=False)
    kdlevel = Column(String(1))
    upt_type = Column(String(5), nullable=False)
    akroupt = Column(String(200))
    alamat = Column(String(200))
    telepon = Column(String(200))
    idbank = Column(Integer)
    idkabkota = Column(BigInteger)
    kepala = Column(BigInteger)
    koordinator = Column(BigInteger)
    bendahara = Column(BigInteger)
    norekb = Column(String(20))
    status = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterUunJop(Base):
    __tablename__ = "masteruunjop"

    iduunjop = Column(BigInteger, primary_key=True)
    noperkada = Column(String(50))
    isiperkada = Column(String(200))
    tahun = Column(String(4))
    status = Column(String(1))
    keterangan = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterWp(Base):
    __tablename__ = "masterwp"

    idwp = Column(BigInteger, primary_key=True)
    objekbadanno = Column(String(30), nullable=False)
    namabadan = Column(String(100), nullable=False)
    idgroupusaha = Column(String(2))
    kodepolisi = Column(String(10))
    kodelokasi = Column(String(10))
    idbadan = Column(BigInteger)
    idklasifikasi = Column(String(2))
    idlokasi = Column(String(2))
    alamat = Column(String(255))
    idkabkokta = Column(BigInteger)
    idkabkotaall = Column(BigInteger, ForeignKey("masterkabkotaall.idkabkotaall"))
    idkecamatan = Column(BigInteger)
    idkelurahan = Column(BigInteger)
    idrw = Column(Integer)
    idrt = Column(Integer)
    telepon = Column(String(30))
    fax = Column(String(30))
    namapemilik = Column(String(50))
    idktp = Column(BigInteger)
    pekerjaan = Column(String(100))
    tgldaftar = Column(Date)
    tglsah = Column(Date)
    keteblokir = Column(String(255))
    tglblokir = Column(Date)
    tglhapus = Column(Date)
    groupblokir = Column(String(10))
    insidentil = Column(String(1), nullable=False)
    nopollama = Column(String(30), nullable=False)
    lastskp = Column(String(50))
    idjnsd = Column(Integer)
    jnskendid = Column(String(3))
    modelid = Column(String(3))
    idmerk = Column(Integer)
    merk = Column(String(30))
    tipe = Column(String(50))
    tahunbuat = Column(Integer)
    kodebbm = Column(String(10))
    bbm = Column(String(30))
    cylinder = Column(Integer)
    norangka = Column(String(50))
    nomesin = Column(String(50))
    nobpkb = Column(String(50))
    kdmilik = Column(String(2))
    kdguna = Column(String(2))
    kendke = Column(Integer)
    warna = Column(String(50))
    kdplat = Column(String(2), nullable=False)
    nostnkb = Column(String(50))
    daftarstnk = Column(String(50))
    tglcetakstnk = Column(Date)
    tglstnk = Column(Date)
    sdstnk = Column(Date)
    tglskp = Column(Date)
    awalskp = Column(Date)
    akhirskp = Column(Date)
    tglmutasi = Column(Date)
    tgljualbeli = Column(Date)
    nodaftar = Column(String(30))
    nosah1 = Column(String(20))
    tglsah1 = Column(Date)
    nosah2 = Column(String(20))
    tglsah2 = Column(Date)
    nosah3 = Column(String(20))
    tglsah3 = Column(Date)
    nosah4 = Column(String(20))
    tglsah4 = Column(Date)
    laporjual = Column(Date)
    nikpemilik = Column(String(30))
    notelppemilik = Column(String(30))
    putih = Column(String(1))
    status = Column(String(1))
    statint = Column(String(1))
    tglvaliduptin = Column(Date)
    validinbyupt = Column(String(50))
    tglvalidpolin = Column(Date)
    validinbypol = Column(String(50))
    tglvaliduptout = Column(Date)
    validoutbyupt = Column(String(50))
    tglvalidpolout = Column(Date)
    validoutbypol = Column(String(50))
    stblokir = Column(String(1))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransPengajuan(Base):
    __tablename__ = "transpengajuan"

    idpengajuan = Column(BigInteger, Identity(), primary_key=True)
    idwp = Column(BigInteger, ForeignKey("masterwp.idwp"), nullable=False, index=True)
    idkabkota = Column(BigInteger, ForeignKey("masterkabkota.idkabkota"))
    notelp = Column(String(30))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    updated_by = Column(String(50))


class MasterWpData(Base):
    __tablename__ = "masterwpdata"

    idwpdata = Column(BigInteger, Identity(), primary_key=True)
    idjnsd = Column(Integer, nullable=False)
    tglpendataan = Column(Date)
    idwp = Column(BigInteger, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransDataKohir(Base):
    __tablename__ = "transdatakohir"

    idkohir = Column(BigInteger, primary_key=True)
    masaawal = Column(Date)
    masaakhir = Column(Date)
    tglpenetapan = Column(Date)
    penagih = Column(String(2), nullable=False)
    idwp = Column(BigInteger, nullable=False)
    tglkurangbayar = Column(Date)
    keterangan = Column(String(256))
    idupt = Column(BigInteger)
    skrupt = Column(String(20))
    validjr = Column(String(1))
    validjrby = Column(String(50))
    validpol = Column(String(1))
    validpolby = Column(String(50))
    kohirinfo = Column(String(50))
    ntpd = Column(String(50))
    tglntpd = Column(Date)
    idbank = Column(String(3))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransHistPendataan(Base):
    __tablename__ = "transhistpendataan"

    idhistpendataan = Column(BigInteger, primary_key=True)
    idpendataan = Column(BigInteger, nullable=False)
    spt = Column(String(8), nullable=False)
    idwpdata = Column(BigInteger, nullable=False)
    tglpendataan = Column(Date)
    masaawal = Column(Date)
    masaakhir = Column(Date)
    uruttgl = Column(Integer, nullable=False)
    jmlomzetawal = Column(Numeric(18, 2))
    tarifpjk = Column(Numeric(18, 2), nullable=False)
    idupt = Column(BigInteger, nullable=False)
    kdflow = Column(String(10))
    histid = Column(String(3), nullable=False)
    status = Column(String(1), nullable=False)
    archived_at = Column(DateTime(timezone=True))
    archived_by = Column(String(50))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransHistPendataanDet(Base):
    __tablename__ = "transhistpendataandet"

    idhistpendataandet = Column(BigInteger, primary_key=True)
    idhistpendataan = Column(BigInteger, nullable=False)
    idpenetapan = Column(BigInteger)
    nourut = Column(Integer, nullable=False)
    nokohir = Column(String(30))
    lokasi = Column(String(255))
    transid = Column(String(2), nullable=False)
    ket1 = Column(String(50), nullable=False)
    usahaid = Column(Integer, nullable=False)
    tarifpajak = Column(Numeric(18, 2), nullable=False)
    histid = Column(String(3), nullable=False)
    status = Column(String(1), nullable=False)
    archived_at = Column(DateTime(timezone=True))
    archived_by = Column(String(50))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransHistPenetapan(Base):
    __tablename__ = "transhistpenetapan"

    idhistpenetapan = Column(BigInteger, primary_key=True)
    idpenetapan = Column(BigInteger, nullable=False)
    idkohir = Column(BigInteger, nullable=False)
    nokohir = Column(String(30))
    idwpdata = Column(BigInteger, nullable=False)
    tglpenetapan = Column(Date)
    tgljatuhtempo = Column(Date)
    masaawal = Column(Date)
    masaakhir = Column(Date)
    uruttgl = Column(Integer, nullable=False)
    jmlomzetawal = Column(Numeric(18, 2))
    tarifpajak = Column(Numeric(18, 2), nullable=False)
    denda = Column(Numeric(18, 2))
    kenaikan = Column(Numeric(18, 2))
    statbayar = Column(String(1), nullable=False)
    tglbayar = Column(Date)
    jmlbayar = Column(Numeric(18, 2))
    tglkurangbayar = Column(Date)
    jmlkurangbayar = Column(Numeric(18, 2))
    jmlperingatan = Column(Integer)
    kdflow = Column(String(10))
    status = Column(String(1), nullable=False)
    opsid = Column(String(5))
    opsprov = Column(Numeric(18, 2))
    opskota = Column(Numeric(18, 2))
    dendaopsprov = Column(Numeric(18, 2))
    dendaopskota = Column(Numeric(18, 2))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransactionControl(Base):
    __tablename__ = "transactioncontrol"
    __table_args__ = {"schema": "public"}

    jenispendapatanid = Column(Text, primary_key=True)
    namatransaksi = Column(Text, nullable=False)
    yeartransaksi = Column(String(2), nullable=False)
    monthtransaksi = Column(String(2), nullable=False)
    lastnum = Column(Integer, nullable=False)
    lastdate = Column(TIMESTAMP(precision=3), nullable=False)
    resettype = Column(String(1), nullable=False)


class TransPendataan(Base):
    __tablename__ = "transpendataan"

    idpendataan = Column(BigInteger, primary_key=True)
    spt = Column(String(8), nullable=False)
    idwpdata = Column(BigInteger, nullable=False)
    tglpendataan = Column(Date)
    masaawal = Column(Date)
    masaakhir = Column(Date)
    uruttgl = Column(Integer, nullable=False)
    jmlomzetawal = Column(Numeric(18, 2))
    tarifpjk = Column(Numeric(18, 2), nullable=False)
    idupt = Column(BigInteger, nullable=False)
    kdflow = Column(String(10))
    status = Column(String(3), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransPendataanDet(Base):
    __tablename__ = "transpendataandet"

    idpendataandet = Column(BigInteger, primary_key=True)
    idpendataan = Column(BigInteger, nullable=False)
    idpenetapan = Column(BigInteger)
    nourut = Column(Integer, nullable=False)
    nokohir = Column(String(30))
    lokasi = Column(String(255))
    transid = Column(String(2), nullable=False)
    ket1 = Column(String(50), nullable=False)
    usahaid = Column(Integer, nullable=False)
    tarifpajak = Column(Numeric(18, 2), nullable=False)
    status = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransPenetapan(Base):
    __tablename__ = "transpenetapan"

    idpenetapan = Column(BigInteger, primary_key=True)
    idkohir = Column(BigInteger, nullable=False)
    nokohir = Column(String(30))
    idwpdata = Column(BigInteger, nullable=False)
    tglpenetapan = Column(Date)
    tgljatuhtempo = Column(Date)
    masaawal = Column(Date)
    masaakhir = Column(Date)
    uruttgl = Column(Integer, nullable=False)
    jmlomzetawal = Column(Numeric(18, 2))
    tarifpajak = Column(Numeric(18, 2), nullable=False)
    denda = Column(Numeric(18, 2))
    kenaikan = Column(Numeric(18, 2))
    statbayar = Column(String(1), nullable=False)
    tglbayar = Column(Date)
    jmlbayar = Column(Numeric(18, 2))
    tglkurangbayar = Column(Date)
    jmlkurangbayar = Column(Numeric(18, 2))
    jmlperingatan = Column(Integer)
    kdflow = Column(String(10))
    status = Column(String(3), nullable=False)
    opsid = Column(String(5))
    opsprov = Column(Numeric(18, 2))
    opskota = Column(Numeric(18, 2))
    dendaopsprov = Column(Numeric(18, 2))
    dendaopskota = Column(Numeric(18, 2))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransSts(Base):
    __tablename__ = "transsts"

    idsts = Column(BigInteger, primary_key=True)
    idupt = Column(BigInteger, nullable=False)
    setorandari = Column(String(5))
    idbend = Column(BigInteger, nullable=False)
    nosts = Column(String(50), nullable=False)
    tglsts = Column(Date)
    keterangan = Column(String(100), nullable=False)
    statbayar = Column(String(1), nullable=False)
    ntpd = Column(String(50))
    tglntpd = Column(Date)
    statsts = Column(Integer)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransStsDet(Base):
    __tablename__ = "transstsdet"

    idstsdet = Column(BigInteger, primary_key=True)
    idsts = Column(BigInteger, nullable=False)
    idjnsd = Column(Integer, nullable=False)
    nilaists = Column(Numeric(18, 2), nullable=False)
    jenis = Column(String(1), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))

class TransStsHistory(Base):
    __tablename__ = "transstshistory"

    nokohir = Column(String(30), primary_key=True)
    nourut = Column(Integer, primary_key=True)
    idkohir = Column(BigInteger, primary_key=True)
    tglbayar = Column(Date)
    jmlbayar = Column(Numeric(18, 2))
    jmlbayardenda = Column(Numeric(18, 2))
    transaksi = Column(String(1))
    nosspd = Column(String(50))
    ssrdupt = Column(String(50))
    namapenyetor = Column(String(100))
    sts = Column(BigInteger)
    stsdenda = Column(BigInteger)
    keterangan = Column(String(500), nullable=False)
    bendaharaid = Column(BigInteger, nullable=False)
    userupd = Column(String(50))
    dateupd = Column(Date)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))

class TransWpData(Base):
    __tablename__ = "transwpdata"

    idtwpdata = Column(BigInteger, primary_key=True)
    idnpwpd = Column(BigInteger, nullable=False)
    kdflow = Column(String(10))
    tgldaftar = Column(Date)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransWpDataAntri(Base):
    __tablename__ = "transwpdataantri"

    idantri = Column(Integer, primary_key=True)
    idtwpdata = Column(BigInteger, nullable=False)
    noantri = Column(String(30), nullable=False)
    idktp = Column(BigInteger)
    statantri = Column(String(1))
    ket = Column(String(100))
    tglantri = Column(String(30))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransWpDataFile(Base):
    __tablename__ = "transwpdatafile"

    idfile = Column(BigInteger, primary_key=True)
    idtwpdata = Column(BigInteger, nullable=False)
    namafile = Column(String(512))
    direktory = Column(String(200))
    extension = Column(String(50))
    size = Column(BigInteger)
    url = Column(String(200))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))


class TransPembayaran(Base):
    __tablename__ = "transpembayaran"

    idbayar = Column(BigInteger, primary_key=True)
    nokohir = Column(String(30), nullable=False)
    nourut = Column(Integer, nullable=False)
    idkohir = Column(BigInteger, nullable=False)
    tglbayar = Column(DateTime(), nullable=False)
    jmlbayar = Column(Numeric(18, 2), nullable=False)
    jmlbayardenda = Column(Numeric(18, 2), nullable=False)
    transaksi = Column(String(1), nullable=False)
    nosspd = Column(String(50), nullable=False)
    ssrdupt = Column(String(50))
    namapenyetor = Column(String(256), nullable=False)
    sts = Column(String(10))
    stsdenda = Column(String(10))
    keterangan = Column(String(256), nullable=False)
    idbend = Column(BigInteger, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))

class TransPenagihan(Base):
    __tablename__ = "transpenagihan"

    __table_args__ = (
        Index("uq_transpenagihan_periode", "idwp", "masaawal", "masaakhir", unique=True),
        Index("idx_transpenagihan_tglteguran_idwp", "tglteguran", "idwp"),
    )

    idpenagihan = Column(Integer, primary_key=True, autoincrement=True)
    idhistory = Column(
        Integer,
        ForeignKey("masterhistory.idhistory", name="transpenagihan_idhistory_fkey"),
        nullable=False,
    )
    idwp = Column(
        Integer,
        ForeignKey("masterwp.idwp", name="transpenagihan_idwp_fkey"),
        nullable=False,
    )
    nourut = Column(Integer, nullable=False)
    masaawal = Column(DateTime(), nullable=False)
    masaakhir = Column(DateTime(), nullable=False)
    tglteguran = Column(DateTime(), nullable=False)
    pokokpkb = Column(Numeric(18, 2))
    pokokbbn = Column(Numeric(18, 2))
    pokokswd = Column(Numeric(18, 2))
    dendapkb = Column(Numeric(18, 2))
    dendabbn = Column(Numeric(18, 2))
    dendaswd = Column(Numeric(18, 2))
    penandatangan = Column(String(20))
    petugas = Column(String(20))
    userupd = Column(String(50))
    dateupd = Column(DateTime(), nullable=False)
    status = Column(
        String(2),
        ForeignKey("jnsstatpenagihan.kdststagih", name="transpenagihan_status_fkey"),
    )
    dateupdsurat = Column(DateTime())
    tglreward = Column(DateTime())
    dokumen = Column(LargeBinary)
    ekstensi = Column(String(10))
    tglstatus = Column(DateTime())
    tglpaid = Column(DateTime())
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))

class MasterReward(Base):
    __tablename__ = "masterreward"

    idreward = Column(Integer, primary_key=True)
    reward = Column(Numeric(18, 2), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    created_by = Column(String(50))
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_by = Column(String(50))
