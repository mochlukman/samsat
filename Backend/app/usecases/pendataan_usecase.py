from datetime import date
from decimal import Decimal
from typing import List, Optional

from fastapi import HTTPException, status

from app.domain.repositories.pendataan_repository import PendataanRepository
from app.schemas.pendataan_schema import (
    CalculateTaxRequest,
    CalculateTaxResponseData,
    CalculateTaxVehicleDataDTO,
    MasaPajakDetailDTO,
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PendataanStatus,
    SavePendataanRequest,
    SavePendataanResponseData,
    PaginatedResponse,
)

class PendataanUsecase:
    def __init__(self, pendataan_repository: PendataanRepository):
        self.pendataan_repository = pendataan_repository

    def get_antrean_list(
        self, 
        current_user: str,
        nopol: str = None, 
        is_match: bool = False, 
        luar_wilayah: bool = False,
        page: int = 1, 
        limit: int = 10
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        return self.pendataan_repository.get_antrean(
            current_user=current_user,
            nopol=nopol, 
            is_match=is_match, 
            luar_wilayah=luar_wilayah,
            page=page, 
            limit=limit
        )
        
    def get_dropdown_flows(self) -> List[PendataanFlowDTO]:
        return self.pendataan_repository.get_flow()

    def get_kendaraan_detail(self, idwp: int) -> List[PendataanKendaraanDTO]:
        if not idwp:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide idwp to fetch vehicle details."
            )
        return self.pendataan_repository.get_kendaraan(idwp=idwp)

    def get_history_list(
        self,
        id_wp: int,
        page: int = 1,
        limit: int = 10,
        sort: str = "uruttgl",
        order: str = "desc",
    ) -> PaginatedResponse[PendataanHistoryDTO]:
        if not id_wp:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Must provide id_wp to fetch pendataan history."
            )
        return self.pendataan_repository.get_history(
            id_wp=id_wp,
            page=page,
            limit=limit,
            sort=sort,
            order=order,
        )

    def _pick_latest(self, first: Optional[date], second: Optional[date]) -> date:
            if first and second:
                return max(first, second)
            return first or second or date.today()
    
    def calculate_tax_simulation(self, request: CalculateTaxRequest) -> CalculateTaxResponseData:
        wp, jnskendaraan, jnsguna, jnspendapatan = self.pendataan_repository.get_masterwp_with_details(request.idwp)
        if not wp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vehicle/WP data not found for calculation"
            )

        pkb = self.calculate_tax_by_idwp(request.idwp)

        latest_history = self.pendataan_repository.get_history(
            id_wp=request.idwp,
            page=1,
            limit=1,
            sort="uruttgl",
            order="desc",
        )
        latest_item = latest_history.data[0] if latest_history.data else None

        def _add_one_year_safe(value: date) -> date:
            try:
                return value.replace(year=value.year + 1)
            except ValueError:
                # Handle leap day edge case (Feb 29 -> Feb 28 next year)
                return value.replace(year=value.year + 1, day=28)

        base_awal = self._pick_latest(wp.awalskp, latest_item.masaawal if latest_item else None)
        base_akhir = self._pick_latest(wp.akhirskp, latest_item.masaakhir if latest_item else None)

        sim_awal = _add_one_year_safe(base_awal)
        sim_akhir = _add_one_year_safe(base_akhir)

        masa_pajak_details = [
            MasaPajakDetailDTO(
                awal=sim_awal,
                akhir=sim_akhir,
                pajak=pkb,
                denda=Decimal("0"),
                status="Belum Bayar"
            )
        ]
        
        total_pajak = sum(dp.pajak for dp in masa_pajak_details)
        total_denda = sum(dp.denda for dp in masa_pajak_details)
        grand_total = total_pajak + total_denda

        vehicle_data = CalculateTaxVehicleDataDTO(
            jnskendid=wp.jnskendid,
            jnskend=jnskendaraan.jnskend if jnskendaraan else None,
            cylinder=wp.cylinder,
            bbm=wp.bbm,
            tahunbuat=wp.tahunbuat,
            warna=wp.warna,
            kendke=wp.kendke,
            guna=jnsguna.guna if jnsguna else None,
            merk=wp.merk,
            tipe=wp.tipe
        )

        return CalculateTaxResponseData(
            spt=f"SPT-{date.today().year}",
            nopol=wp.objekbadanno or "-",
            data_kendaraan=vehicle_data,
            namabadan=wp.namabadan,
            alamat=wp.alamat,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            nostnkb=wp.nostnkb,
            awalskp=wp.awalskp,
            akhirskp=wp.akhirskp,
            tglstnk=wp.tglstnk,
            sdstnk=wp.sdstnk,
            lastskp=wp.lastskp,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            masa_pajak=masa_pajak_details,
            total_pajak=total_pajak,
            total_denda=total_denda,
            grand_total=grand_total
        )

    def process_and_save_pendataan(self, request: SavePendataanRequest, current_user: str) -> SavePendataanResponseData:
        if not request.masa_pajak_details:
             raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masa Pajak details are required to finalize transactions"
            )
            
        wpdata, wp = self.pendataan_repository.get_masterwpdata_with_wp(request.idwp)
        
        # If MasterWpData does not exist, create it
        if not wpdata:
            if not wp:
                # Need to check if MasterWp exists at all before creating MasterWpData
                wp = self.pendataan_repository.get_masterwp(request.idwp)
                if not wp:
                     raise HTTPException(
                        status_code=status.HTTP_404_NOT_FOUND,
                        detail="MasterWP not found."
                    )
            wpdata = self.pendataan_repository.create_masterwpdata(idwp=request.idwp, created_by=current_user)

        latest_history = self.pendataan_repository.get_history(
            id_wp=request.idwp,
            page=1,
            limit=1,
            sort="uruttgl",
            order="desc",
        )
        latest_item = latest_history.data[0] if latest_history.data else None

        base_akhir = self._pick_latest(wp.akhirskp, latest_item.masaakhir if latest_item else None)

        if base_akhir > request.masa_pajak_details[0].awal:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masa Pajak Awal must be more than latest masa pajak akhir."
            )
        
        # Get jmlomzetawal
        master_tarif = self.pendataan_repository.get_mastertarif(wp.idmerk, wp.tipe, wp.tahunbuat)
        jmlomzetawal = master_tarif.nilaijual if master_tarif else Decimal("0")
        
        try:
            idpendataan = self.pendataan_repository.save_pendataan(
                idwpdata=wpdata.idwpdata, # Keeping mapped logic to pass correctly downstream
                kdflow=request.kdflow,
                spt=request.spt,
                masa_pajak_details=request.masa_pajak_details,
                status=PendataanStatus.TERDATA.value, 
                created_by=current_user,
                jmlomzetawal=jmlomzetawal
            )

            return SavePendataanResponseData(idpendataan=idpendataan)
        except Exception as e:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to process and save pendataan: {str(e)}"
            )

    def calculate_tax_by_idwp(self, idwp: int) -> Decimal:
        wp = self.pendataan_repository.get_masterwp(idwp)
        if not wp:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="MasterWP not found."
            )
        
        # validate if data master wp complete
        is_data_completed = bool(wp.kendke) and bool(wp.idjnsd) and bool(wp.tahunbuat)
        if not is_data_completed:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masterwp data not completed. Please check data: kendke, idjnsd, tahunbuat"
            )

        # Fetch NJKB and bobot from mastertarif by idmerk, tipe, tahunbuat
        tarif = None
        if wp.idmerk and wp.tipe and wp.tahunbuat:
            tarif = self.pendataan_repository.get_mastertarif(
                idmerk=wp.idmerk,
                tipe=wp.tipe,
                thnbuat=wp.tahunbuat,
            )

        njkb = Decimal(str(tarif.nilaijual)) if tarif and tarif.nilaijual else Decimal("0")
        bobot = Decimal(str(tarif.bobot)) if tarif and tarif.bobot else Decimal("1")

        # Progressive tax rate based on kendke (null treated as 1)
        kendke = wp.kendke if wp.kendke is not None else 1
        if kendke == 1:
            progressive_tax = Decimal("0.012")  # 1.2%
        else:
            progressive_tax = Decimal("0.06")   # 6%

        pkb = njkb * bobot * progressive_tax

        return pkb
