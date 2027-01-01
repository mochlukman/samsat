from datetime import date
from typing import List

from app.domain.entities.masterwp import MasterWp
from app.domain.repositories.masterwp_repository import MasterWpRepository


class MasterWpUseCase:

    def __init__(self, repository: MasterWpRepository):
        self.repository = repository

    @staticmethod
    def _normalize_flag(value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, int):
            value = str(value)
        value = value.strip()
        if value in ("0", "1"):
            return value
        return None

    @staticmethod
    def _normalize_text(value: str | None) -> str | None:
        if value is None:
            return None
        if isinstance(value, int):
            value = str(value)
        value = value.strip()
        if value == "":
            return None
        return value

    def count_total(self, idprovinsi: int | None = None) -> int:
        return self.repository.count_total(idprovinsi=idprovinsi)

    def count_by_kabkota(self, idprovinsi: int | None = None) -> list[tuple[int, int]]:
        return self.repository.count_by_kabkota(idprovinsi=idprovinsi)

    def count_with_filters(self, filters: dict | None = None) -> int:
        return self.repository.count_with_filters(filters=filters)

    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
    ) -> List[MasterWp]:
        return self.repository.get_all(filters=filters, page=page, limit=limit)

    def get_by_id(self, idwp: int) -> MasterWp | None:
        return self.repository.get_by_id(idwp)

    def get_by_objekbadanno(self, objekbadanno: str) -> MasterWp | None:
        return self.repository.get_by_objekbadanno(objekbadanno)

    def deactivate_by_objekbadanno(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        return self.repository.deactivate_by_objekbadanno(
            objekbadanno=objekbadanno,
            updated_by=updated_by,
        )

    def activate_by_objekbadanno_with_inactive_status(
        self,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        return self.repository.activate_by_objekbadanno_with_inactive_status(
            objekbadanno=objekbadanno,
            updated_by=updated_by,
        )

    def has_inactive_by_objekbadanno(self, objekbadanno: str) -> bool:
        return self.repository.has_inactive_by_objekbadanno(objekbadanno=objekbadanno)

    def create(
        self,
        objekbadanno: str,
        namabadan: str,
        insidentil: str,
        nopollama: str,
        kdplat: str,
        idgroupusaha: str | None = None,
        kodepolisi: str | None = None,
        kodelokasi: str | None = None,
        idbadan: int | None = None,
        idklasifikasi: str | None = None,
        idlokasi: str | None = None,
        alamat: str | None = None,
        idkabkokta: int | None = None,
        idkecamatan: int | None = None,
        idkelurahan: int | None = None,
        idrw: int | None = None,
        idrt: int | None = None,
        telepon: str | None = None,
        fax: str | None = None,
        namapemilik: str | None = None,
        idktp: int | None = None,
        pekerjaan: str | None = None,
        tgldaftar: date | None = None,
        tglsah: date | None = None,
        stblokir: str | None = None,
        keteblokir: str | None = None,
        tglblokir: date | None = None,
        tglhapus: date | None = None,
        groupblokir: str | None = None,
        lastskp: str | None = None,
        idjnsd: int | None = None,
        jnskendid: str | None = None,
        modelid: str | None = None,
        idmerk: int | None = None,
        merk: str | None = None,
        tipe: str | None = None,
        tahunbuat: int | None = None,
        kodebbm: str | None = None,
        bbm: str | None = None,
        cylinder: int | None = None,
        norangka: str | None = None,
        nomesin: str | None = None,
        nobpkb: str | None = None,
        kdmilik: str | None = None,
        kdguna: str | None = None,
        kendke: int | None = None,
        warna: str | None = None,
        nostnkb: str | None = None,
        daftarstnk: str | None = None,
        tglcetakstnk: date | None = None,
        tglstnk: date | None = None,
        sdstnk: date | None = None,
        tglskp: date | None = None,
        awalskp: date | None = None,
        akhirskp: date | None = None,
        tglmutasi: date | None = None,
        tgljualbeli: date | None = None,
        nodaftar: str | None = None,
        nosah1: str | None = None,
        tglsah1: date | None = None,
        nosah2: str | None = None,
        tglsah2: date | None = None,
        nosah3: str | None = None,
        tglsah3: date | None = None,
        nosah4: str | None = None,
        tglsah4: date | None = None,
        laporjual: date | None = None,
        nikpemilik: str | None = None,
        notelppemilik: str | None = None,
        putih: str | None = None,
        status: str | None = "1",
        statint: str | None = "0",
        tglvaliduptin: date | None = None,
        validinbyupt: str | None = None,
        tglvalidpolin: date | None = None,
        validinbypol: str | None = None,
        tglvaliduptout: date | None = None,
        validoutbyupt: str | None = None,
        tglvalidpolout: date | None = None,
        validoutbypol: str | None = None,
        created_by: str | None = None,
        updated_by: str | None = None,
    ) -> MasterWp:
        status = self._normalize_flag(status)
        if status is None:
            status = "1"
        statint = self._normalize_flag(statint)
        if statint is None:
            statint = "0"
        jnskendid = self._normalize_text(jnskendid)
        kdguna = self._normalize_text(kdguna)
        master_wp = MasterWp(
            idwp=None,
            objekbadanno=objekbadanno,
            namabadan=namabadan,
            insidentil=insidentil,
            nopollama=nopollama,
            kdplat=kdplat,
            idgroupusaha=idgroupusaha,
            kodepolisi=kodepolisi,
            kodelokasi=kodelokasi,
            idbadan=idbadan,
            idklasifikasi=idklasifikasi,
            idlokasi=idlokasi,
            alamat=alamat,
            idkabkokta=idkabkokta,
            idkecamatan=idkecamatan,
            idkelurahan=idkelurahan,
            idrw=idrw,
            idrt=idrt,
            telepon=telepon,
            fax=fax,
            namapemilik=namapemilik,
            idktp=idktp,
            pekerjaan=pekerjaan,
            tgldaftar=tgldaftar,
            tglsah=tglsah,
            stblokir=stblokir,
            keteblokir=keteblokir,
            tglblokir=tglblokir,
            tglhapus=tglhapus,
            groupblokir=groupblokir,
            lastskp=lastskp,
            idjnsd=idjnsd,
            jnskendid=jnskendid,
            modelid=modelid,
            idmerk=idmerk,
            merk=merk,
            tipe=tipe,
            tahunbuat=tahunbuat,
            kodebbm=kodebbm,
            bbm=bbm,
            cylinder=cylinder,
            norangka=norangka,
            nomesin=nomesin,
            nobpkb=nobpkb,
            kdmilik=kdmilik,
            kdguna=kdguna,
            kendke=kendke,
            warna=warna,
            nostnkb=nostnkb,
            daftarstnk=daftarstnk,
            tglcetakstnk=tglcetakstnk,
            tglstnk=tglstnk,
            sdstnk=sdstnk,
            tglskp=tglskp,
            awalskp=awalskp,
            akhirskp=akhirskp,
            tglmutasi=tglmutasi,
            tgljualbeli=tgljualbeli,
            nodaftar=nodaftar,
            nosah1=nosah1,
            tglsah1=tglsah1,
            nosah2=nosah2,
            tglsah2=tglsah2,
            nosah3=nosah3,
            tglsah3=tglsah3,
            nosah4=nosah4,
            tglsah4=tglsah4,
            laporjual=laporjual,
            nikpemilik=nikpemilik,
            notelppemilik=notelppemilik,
            putih=putih,
            status=status,
            statint=statint,
            tglvaliduptin=tglvaliduptin,
            validinbyupt=validinbyupt,
            tglvalidpolin=tglvalidpolin,
            validinbypol=validinbypol,
            tglvaliduptout=tglvaliduptout,
            validoutbyupt=validoutbyupt,
            tglvalidpolout=tglvalidpolout,
            validoutbypol=validoutbypol,
            created_by=created_by,
            updated_by=updated_by,
        )
        return self.repository.create(master_wp)

    def update(
        self,
        idwp: int,
        objekbadanno: str | None,
        namabadan: str | None,
        insidentil: str | None,
        nopollama: str | None,
        kdplat: str | None,
        idgroupusaha: str | None,
        kodepolisi: str | None,
        kodelokasi: str | None,
        idbadan: int | None,
        idklasifikasi: str | None,
        idlokasi: str | None,
        alamat: str | None,
        idkabkokta: int | None,
        idkecamatan: int | None,
        idkelurahan: int | None,
        idrw: int | None,
        idrt: int | None,
        telepon: str | None,
        fax: str | None,
        namapemilik: str | None,
        idktp: int | None,
        pekerjaan: str | None,
        tgldaftar: date | None,
        tglsah: date | None,
        stblokir: str | None,
        keteblokir: str | None,
        tglblokir: date | None,
        tglhapus: date | None,
        groupblokir: str | None,
        lastskp: str | None,
        idjnsd: int | None,
        jnskendid: str | None,
        modelid: str | None,
        idmerk: int | None,
        merk: str | None,
        tipe: str | None,
        tahunbuat: int | None,
        kodebbm: str | None,
        bbm: str | None,
        cylinder: int | None,
        norangka: str | None,
        nomesin: str | None,
        nobpkb: str | None,
        kdmilik: str | None,
        kdguna: str | None,
        kendke: int | None,
        warna: str | None,
        nostnkb: str | None,
        daftarstnk: str | None,
        tglcetakstnk: date | None,
        tglstnk: date | None,
        sdstnk: date | None,
        tglskp: date | None,
        awalskp: date | None,
        akhirskp: date | None,
        tglmutasi: date | None,
        tgljualbeli: date | None,
        nodaftar: str | None,
        nosah1: str | None,
        tglsah1: date | None,
        nosah2: str | None,
        tglsah2: date | None,
        nosah3: str | None,
        tglsah3: date | None,
        nosah4: str | None,
        tglsah4: date | None,
        laporjual: date | None,
        nikpemilik: str | None,
        notelppemilik: str | None,
        putih: str | None,
        status: str | None,
        statint: str | None,
        tglvaliduptin: date | None,
        validinbyupt: str | None,
        tglvalidpolin: date | None,
        validinbypol: str | None,
        tglvaliduptout: date | None,
        validoutbyupt: str | None,
        tglvalidpolout: date | None,
        validoutbypol: str | None,
        updated_by: str | None,
        fields_set: set[str] | None = None,
    ) -> MasterWp | None:
        status = self._normalize_flag(status)
        statint = self._normalize_flag(statint)
        jnskendid = self._normalize_text(jnskendid)
        kdguna = self._normalize_text(kdguna)
        master_wp = MasterWp(
            idwp=idwp,
            objekbadanno=objekbadanno,
            namabadan=namabadan,
            insidentil=insidentil,
            nopollama=nopollama,
            kdplat=kdplat,
            idgroupusaha=idgroupusaha,
            kodepolisi=kodepolisi,
            kodelokasi=kodelokasi,
            idbadan=idbadan,
            idklasifikasi=idklasifikasi,
            idlokasi=idlokasi,
            alamat=alamat,
            idkabkokta=idkabkokta,
            idkecamatan=idkecamatan,
            idkelurahan=idkelurahan,
            idrw=idrw,
            idrt=idrt,
            telepon=telepon,
            fax=fax,
            namapemilik=namapemilik,
            idktp=idktp,
            pekerjaan=pekerjaan,
            tgldaftar=tgldaftar,
            tglsah=tglsah,
            stblokir=stblokir,
            keteblokir=keteblokir,
            tglblokir=tglblokir,
            tglhapus=tglhapus,
            groupblokir=groupblokir,
            lastskp=lastskp,
            idjnsd=idjnsd,
            jnskendid=jnskendid,
            modelid=modelid,
            idmerk=idmerk,
            merk=merk,
            tipe=tipe,
            tahunbuat=tahunbuat,
            kodebbm=kodebbm,
            bbm=bbm,
            cylinder=cylinder,
            norangka=norangka,
            nomesin=nomesin,
            nobpkb=nobpkb,
            kdmilik=kdmilik,
            kdguna=kdguna,
            kendke=kendke,
            warna=warna,
            nostnkb=nostnkb,
            daftarstnk=daftarstnk,
            tglcetakstnk=tglcetakstnk,
            tglstnk=tglstnk,
            sdstnk=sdstnk,
            tglskp=tglskp,
            awalskp=awalskp,
            akhirskp=akhirskp,
            tglmutasi=tglmutasi,
            tgljualbeli=tgljualbeli,
            nodaftar=nodaftar,
            nosah1=nosah1,
            tglsah1=tglsah1,
            nosah2=nosah2,
            tglsah2=tglsah2,
            nosah3=nosah3,
            tglsah3=tglsah3,
            nosah4=nosah4,
            tglsah4=tglsah4,
            laporjual=laporjual,
            nikpemilik=nikpemilik,
            notelppemilik=notelppemilik,
            putih=putih,
            status=status,
            statint=statint,
            tglvaliduptin=tglvaliduptin,
            validinbyupt=validinbyupt,
            tglvalidpolin=tglvalidpolin,
            validinbypol=validinbypol,
            tglvaliduptout=tglvaliduptout,
            validoutbyupt=validoutbyupt,
            tglvalidpolout=tglvalidpolout,
            validoutbypol=validoutbypol,
            updated_by=updated_by,
        )
        return self.repository.update(
            idwp=idwp,
            master_wp=master_wp,
            fields_set=fields_set,
        )

    def delete(self, idwp: int) -> bool:
        return self.repository.delete(idwp)

    def update_validation_dates(
        self,
        idwp: int,
        tglvaliduptout: date | None = None,
        tglvalidpolout: date | None = None,
        validoutbyupt: str | None = None,
        validoutbypol: str | None = None,
        tglvaliduptin: date | None = None,
        tglvalidpolin: date | None = None,
        validinbyupt: str | None = None,
        validinbypol: str | None = None,
    ) -> MasterWp | None:
        return self.repository.update_validation_dates(
            idwp=idwp,
            tglvaliduptout=tglvaliduptout,
            tglvalidpolout=tglvalidpolout,
            validoutbyupt=validoutbyupt,
            validoutbypol=validoutbypol,
            tglvaliduptin=tglvaliduptin,
            tglvalidpolin=tglvalidpolin,
            validinbyupt=validinbyupt,
            validinbypol=validinbypol,
        )

    def clear_mutasi_masuk_validation(self, idwp: int) -> MasterWp | None:
        return self.repository.clear_mutasi_masuk_validation(idwp)
