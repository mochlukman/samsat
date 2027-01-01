from datetime import date
from typing import List, Literal

from app.core.exceptions import AccessDeniedError, DatabaseConflictError, NotFoundError, UnprocessableEntityError
from app.domain.entities.masterwp import MasterWp
from app.domain.entities.masterwpdata import MasterWpData
from app.domain.repositories.masterwp_repository import MasterWpRepository
from app.domain.repositories.masterwpdata_repository import MasterWpDataRepository


class MasterWpUseCase:

    def __init__(
        self,
        repository: MasterWpRepository,
        masterwpdata_repository: MasterWpDataRepository | None = None,
    ):
        self.repository = repository
        self.masterwpdata_repository = masterwpdata_repository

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

    def search_mutasi_keluar(self, nopol: str, idkabkota: int) -> List[MasterWp]:
        return self.repository.search_mutasi_keluar(nopol, idkabkota)

    def check_mutasi_keluar(self, wp: MasterWp, idkabkota: int) -> int:
        if wp.idkabkokta != idkabkota:
            raise NotFoundError("Data Kendaraan", wp.idwp)
        accounts = self.repository.mutasi_keluar_accounts(wp.idwp)
        if not accounts:
            raise NotFoundError("Objek PKB", wp.idwp)
        # The route identifies a vehicle, so an unpaid PKB account must not
        # be hidden by a different, fully paid account for the same vehicle.
        if any(unpaid for _, unpaid in accounts):
            raise AccessDeniedError(f"Kendaraan {wp.objekbadanno} ini masih memiliki data Tunggakan")
        return accounts[0][0]

    @staticmethod
    def mutasi_keluar_restriction(wp: MasterWp, *, cancel: bool = False) -> str | None:
        if (wp.stblokir == "1" or wp.tglblokir or wp.tglhapus
                or (wp.groupblokir or "").strip() or (wp.keteblokir or "").strip()):
            return "Kendaraan diblokir."
        if wp.tglvalidpolout is not None:
            return "Mutasi keluar sudah diproses oleh Kepolisian."
        if (wp.idklasifikasi not in (None, "", "00") or wp.insidentil not in ("N", "0")
                or not (wp.jnskendid or "").strip() or not wp.tglstnk or not wp.sdstnk):
            return "Kendaraan tidak memenuhi syarat mutasi keluar."
        # A bad sequence number must not trap an existing UPT approval.
        if not cancel and (wp.kendke is None or wp.kendke < 1):
            return "Kendaraan Ke harus lebih dari 0. Perbaiki data di menu Master Kendaraan."
        return None

    def prepare_mutasi_keluar(
        self, idwp: int, idkabkota: int, *, action: Literal["approve", "cancel", "police"]
    ) -> MasterWp:
        wp = self.repository.lock_mutasi_keluar(idwp)
        if not wp:
            raise NotFoundError("Data Kendaraan", idwp)
        self.check_mutasi_keluar(wp, idkabkota)
        restriction = self.mutasi_keluar_restriction(wp, cancel=action == "cancel")
        if restriction:
            raise AccessDeniedError(restriction)
        if action in ("cancel", "police") and wp.idklasifikasi != "00":
            raise DatabaseConflictError("Mutasi keluar belum divalidasi oleh UPT.")
        if action == "approve" and wp.idklasifikasi == "00":
            raise DatabaseConflictError("Mutasi keluar sudah divalidasi oleh UPT.")
        return wp

    def mutasi_destinations(self, origin: int) -> list[dict]:
        return self.repository.mutasi_destinations(origin)

    @staticmethod
    def external_mutasi_restriction(wp: MasterWp) -> str | None:
        # Legacy strLuarProp=0: the tax period must cover today.
        today = date.today()
        if not wp.awalskp or not wp.akhirskp or not wp.awalskp <= today <= wp.akhirskp:
            return "Masa pajak harus mencakup hari ini untuk mutasi ke luar provinsi."
        return None

    def save_police_mutasi(
        self, idwp: int, origin: int, userid: str, validation_date: date, *,
        idkabkota: int | None, idkabkotaall: int | None, idkecamatan: int | None,
        idkelurahan: int | None, namapemilik: str | None, alamat: str | None,
    ) -> MasterWp:
        wp = self.prepare_mutasi_keluar(idwp, origin, action="police")
        changes = dict(tglvalidpolout=validation_date, idkabkokta=idkabkota,
                       idkabkotaall=idkabkotaall, idrw=None, idrt=None)
        if idkabkotaall is not None:
            if any(value is not None for value in (idkabkota, idkecamatan, idkelurahan)):
                raise UnprocessableEntityError({}, "Pilih satu wilayah tujuan mutasi.")
            if not self.repository.external_mutasi_allowed(origin, idkabkotaall):
                raise UnprocessableEntityError({}, "Tujuan luar provinsi tidak valid.")
            restriction = self.external_mutasi_restriction(wp)
            if restriction:
                raise UnprocessableEntityError({"akhirskp": restriction}, restriction)
            history_code = "mk2"
            changes.update(idkecamatan=None, idkelurahan=None, objekbadanno=str(wp.idwp), insidentil="Y")
        else:
            if idkabkota == wp.idkabkokta:
                message = "Gunakan Menu Master Kendaraan untuk pengeditan Alamat dalam Kabupaten/Kota yang sama"
                raise UnprocessableEntityError({"idkabkota": message}, message)
            if not idkabkota or not idkecamatan or not idkelurahan:
                message = "Kabupaten/Kota, Kecamatan dan Kelurahan/Desa tujuan wajib diisi."
                raise UnprocessableEntityError({"idkabkota": message}, message)
            code = self.repository.local_mutasi_code(origin, idkabkota, idkecamatan, idkelurahan)
            if not code or not code[:2].isdigit() or len(code) < 2:
                message = "Kecamatan atau Kelurahan/Desa tidak sesuai dengan Kabupaten/Kota tujuan."
                raise UnprocessableEntityError({"idkelurahan": message}, message)
            history_code = "mk1"
            changes.update(insidentil="N", idkecamatan=idkecamatan,
                           idkelurahan=idkelurahan, idklasifikasi=code[:2])

        name, address = (namapemilik or "").strip(), (alamat or "").strip()
        if name in ("", "-", ".") or address in ("", "-", ".") or len(name) > 50 or len(address) > 255:
            raise UnprocessableEntityError({}, "Lengkapi nama dan alamat pemilik tujuan mutasi keluar.")
        changes.update(namapemilik=name, alamat=address)
        return self.repository.save_police_mutasi(wp, changes, history_code, userid)

    def save_mutasi_keluar_upt(self, idwp: int, idkabkota: int, userid: str, *, cancel: bool) -> MasterWp:
        self.prepare_mutasi_keluar(idwp, idkabkota, action="cancel" if cancel else "approve")
        return self.repository.save_mutasi_keluar_upt(idwp, userid, cancel)

    def mutasi_keluar_details(self, wp: MasterWp, idkabkota: int, *, is_upt: bool) -> dict:
        idwpdata = self.check_mutasi_keluar(wp, idkabkota)
        details = self.repository.mutasi_keluar_details(wp, idwpdata)
        details["external_mutasi_restriction"] = self.external_mutasi_restriction(wp)
        details["mutasi_restriction"] = self.mutasi_keluar_restriction(
            wp, cancel=is_upt and wp.idklasifikasi == "00"
        )
        return details

    def get_all(
        self,
        filters: dict | None = None,
        page: int | None = None,
        limit: int | None = None,
        ordering: str = "-idwp",
    ) -> List[MasterWp]:
        return self.repository.get_all(filters=filters, page=page, limit=limit, ordering=ordering)

    def get_by_id(self, idwp: int) -> MasterWp | None:
        return self.repository.get_by_id(idwp)

    def get_by_objekbadanno(self, objekbadanno: str) -> MasterWp | None:
        return self.repository.get_by_objekbadanno(objekbadanno)

    def deactivate_by_objekbadanno_after_registration_transfer(
        self,
        idwp,
        objekbadanno: str,
        updated_by: str | None = None,
    ) -> int:
        return self.repository.deactivate_by_objekbadanno_after_registration_transfer(
            idwp=idwp,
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
        nopollama: str | None,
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
        *,
        userupdhist: str,
        kdhist: str | None = "new",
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
            nopollama=nopollama or "",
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
        return self.repository.create(master_wp, userupdhist=userupdhist, kdhist=kdhist)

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
        change_prefix: str | None = None,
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
        updated_master_wp = self.repository.update(
            idwp=idwp,
            master_wp=master_wp,
            fields_set=fields_set,
            change_prefix=change_prefix,
        )

        if updated_master_wp and idjnsd is not None and self.masterwpdata_repository:
            existing_wpdata = self.masterwpdata_repository.get_first_by_idwp(idwp)
            if existing_wpdata:
                self.masterwpdata_repository.update(
                    idwpdata=existing_wpdata.idwpdata,
                    master_wpdata=MasterWpData(
                        idwpdata=existing_wpdata.idwpdata,
                        idjnsd=idjnsd,
                        idwp=idwp,
                        tglpendataan=getattr(existing_wpdata, "tglpendataan", None),
                        updated_by=updated_by,
                    ),
                )
            else:
                self.masterwpdata_repository.create(
                    MasterWpData(
                        idwpdata=None,
                        idjnsd=idjnsd,
                        idwp=idwp,
                        tglpendataan=None,
                        created_by=updated_by,
                        updated_by=updated_by,
                    )
                )

        return updated_master_wp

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
        idkabkokta: int | None = None,
        idkecamatan: int | None = None,
        idkelurahan: int | None = None,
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
            idkabkokta=idkabkokta,
            idkecamatan=idkecamatan,
            idkelurahan=idkelurahan,
        )

    def clear_mutasi_masuk_validation(self, idwp: int) -> MasterWp | None:
        return self.repository.clear_mutasi_masuk_validation(idwp)

    def restore_mutasi_masuk_from_history(
        self, idwp: int, objekbadanno: str, updated_by: str
    ) -> MasterWp | None:
        return self.repository.restore_mutasi_masuk_from_history(
            idwp=idwp,
            objekbadanno=objekbadanno,
            updated_by=updated_by,
        )
