from datetime import date
from decimal import Decimal
from typing import List, Optional

from fastapi import HTTPException, status

from app.domain.repositories.pendataan_repository import (
    PendataanComponentDetail,
    PendataanComponentRecord,
    PendataanRepository,
)
from app.schemas.pendataan_schema import (
    CalculateTaxRequest,
    CalculateTaxResponseData,
    PendataanAntreanDTO,
    PendataanFlowDTO,
    PendataanKendaraanDTO,
    PendataanHistoryDTO,
    PendataanNopolSearchDTO,
    RecordStatus,
    SavePendataanRequest,
    SavePendataanResponseData,
    PaginatedResponse,
)

from app.core.exceptions import DatabaseConflictError, NotFoundError, UnprocessableEntityError
from app.services.tax_calculator import STNK_TARIFF_NAME, TNKB_TARIFF_NAME, TaxCalculator
from app.services.flow_configuration import FlowConfigurationService

class PendataanUsecase:
    def __init__(self, pendataan_repository: PendataanRepository):
        self.pendataan_repository = pendataan_repository

    def get_antrean_list(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        return self.pendataan_repository.get_antrean(current_user, page=page, limit=limit)

    def get_pengajuan_pendataan(
        self,
        current_user: str,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedResponse[PendataanAntreanDTO]:
        return self.pendataan_repository.get_pengajuan_pendataan(current_user, page=page, limit=limit)

    def search_by_nopol(
        self, nopol: str, *, current_user: str, luar_wilayah: bool = False
    ) -> PendataanNopolSearchDTO:
        vehicle = self.pendataan_repository.search_by_nopol(
            nopol, current_user=current_user, luar_wilayah=luar_wilayah
        )
        if vehicle is None:
            raise NotFoundError(
                "Kendaraan",
                nopol,
                message="Data tidak ditemukan atau Penetapan harus dilakukan oleh SAMSAT asal kendaraan",
            )
        return vehicle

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
            return first or second
    
    def calculate_tax_simulation(self, request: CalculateTaxRequest) -> CalculateTaxResponseData:
        result = self.pendataan_repository.get_calculation_vehicle(request.idwp, request.objekbadanid)
        if result is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Vehicle/WP data not found for calculation"
            )

        wp, vehicle = result
        tarif = self._get_calculation_tariff(wp)
        progresif = self.pendataan_repository.get_calculation_progresif(
            wp, kdrek=vehicle.kdrek, rodakend=vehicle.data_kendaraan.rodakend
        )
        masa_pajak = (
            self.pendataan_repository.get_calculation_periods(vehicle.objekbadanid)
            if vehicle.objekbadanid is not None
            else []
        )
        total_pajak = sum((period.pajak for period in masa_pajak), Decimal("0"))

        return CalculateTaxResponseData(
            **vehicle.model_dump(),
            spt=f"SPT-{date.today().year}",
            tk=tarif.namatarif if tarif and tarif.namatarif is not None else "0",
            progresif=progresif,
            masa_pajak=masa_pajak,
            total_pajak=total_pajak,
            total_denda=Decimal("0"),
            grand_total=total_pajak,
        )

    def process_and_save_pendataan(self, request: SavePendataanRequest, current_user: str) -> SavePendataanResponseData:
        if not request.masa_pajak_details:
             raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masa Pajak details are required to finalize transactions"
            )

        flow = self.pendataan_repository.get_masterflow(request.kdflow)
        if not flow:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Pendataan flow not found."
            )
        flowcomponents = FlowConfigurationService().resolve(flow=flow)
        bbn_enabled = flowcomponents.bbn1_enabled or flowcomponents.bbn2_enabled
        vehicle_tax_enabled = flowcomponents.pkb_enabled or bbn_enabled
        enabled_components = [
            flowcomponents.pkb_enabled,
            bbn_enabled,
            flowcomponents.swd_enabled,
            flowcomponents.stnk_enabled,
            flowcomponents.tnkb_enabled,
        ]
        if not any(enabled_components):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="The selected pendataan flow has no tax components enabled."
            )

        bbn_transid = flow.bbn1 if flowcomponents.bbn1_enabled else flow.bbn2
        stnk_transid = (
            flow.stnkbaru
            if flow.stnkbaru not in (None, "", "0")
            else flow.perpanjangstnk
        )
            
        wpdata, wp = self.pendataan_repository.get_masterwpdata_with_wp(request.idwp)
        if wp is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="MasterWP not found."
            )
        if wpdata is None:
            wpdata = self.pendataan_repository.create_masterwpdata(idwp=request.idwp, created_by=current_user)

        if self.pendataan_repository.has_saved_tax_period(
            wpdata.idwpdata, request.masa_pajak_details[0].awal, request.masa_pajak_details[-1].akhir
        ):
            raise DatabaseConflictError("Masa Pajak sudah terdata")

        latest_history = self.pendataan_repository.get_history(
            id_wp=request.idwp,
            page=1,
            limit=1,
            sort="uruttgl",
            order="desc",
        )
        latest_item = latest_history.data[0] if latest_history.data else None

        base_akhir = self._pick_latest(wp.akhirskp, latest_item.masaakhir if latest_item else None)

        if base_akhir is not None and base_akhir > request.masa_pajak_details[0].awal:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Masa Pajak Awal must be more than latest masa pajak akhir."
            )

        # Get jmlomzetawal
        master_tarif = self.pendataan_repository.get_mastertarif(wp.idmerk, wp.tipe, wp.tahunbuat, wp.jnskendid)
        if not master_tarif or master_tarif.idtarif is None or (vehicle_tax_enabled and master_tarif.nilaijual is None):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Master tariff is required to save pendataan tax details."
            )

        njkb = Decimal(str(master_tarif.nilaijual or 0))
        bobot = Decimal(str(master_tarif.bobot or 1))
        swd_tariffs = (
            self.pendataan_repository.get_swdkllj_tariff_entries(wp)
            if flowcomponents.swd_enabled
            else {}
        )
        pnbp_tariffs = (
            self.pendataan_repository.get_pnbp_tariff_entries(wp)
            if flowcomponents.stnk_enabled or flowcomponents.tnkb_enabled
            else {}
        )
        annual_swd_tariff = swd_tariffs.get("12")
        stnk_tariff = TaxCalculator.find_admin_tariff(pnbp_tariffs, STNK_TARIFF_NAME)
        tnkb_tariff = TaxCalculator.find_admin_tariff(pnbp_tariffs, TNKB_TARIFF_NAME)
        year_count = sum(
            max(1, masa.akhir.year - masa.awal.year)
            for masa in request.masa_pajak_details
        )
        ownership_number = wp.kendke or 1
        vehicle_tax = TaxCalculator.calculate_plate_taxes(
            plate=self.pendataan_repository.get_plate_tax_rates(wp.kdplat) if vehicle_tax_enabled else None,
            njkb=njkb,
            bobot=bobot,
            ownership_number=ownership_number,
            period_start=request.masa_pajak_details[0].awal,
            period_end=request.masa_pajak_details[-1].akhir,
            pkb_enabled=flowcomponents.pkb_enabled,
            bbn1_enabled=flowcomponents.bbn1_enabled,
            bbn2_enabled=flowcomponents.bbn2_enabled,
            pkb_rates=(
                self.pendataan_repository.get_pkb_rates(wp.jnskendid)
                if flowcomponents.pkb_enabled and ownership_number > 1 else {}
            ),
        )
        swd_amount = (
            TaxCalculator.calculate_swdkllj(
                {key: tariff.amount for key, tariff in swd_tariffs.items()}, Decimal(year_count), 0,
            )
            if flowcomponents.swd_enabled else Decimal("0")
        )
        stnk_amount = stnk_tariff.amount if stnk_tariff else Decimal("0")
        tnkb_amount = tnkb_tariff.amount if tnkb_tariff else Decimal("0")
        max_swd_tariff = max(
            (tariff.amount for tariff in swd_tariffs.values()),
            default=Decimal("0"),
        )
        component_values = [
            (
                "pkb",
                flowcomponents.pkb_enabled,
                flow.pkb,
                master_tarif.idtarif,
                vehicle_tax.pkb_total,
                vehicle_tax.opsen_pkb,
                njkb,
            ),
            (
                "bbn",
                bbn_enabled,
                bbn_transid,
                master_tarif.idtarif,
                vehicle_tax.bbnkb_total,
                vehicle_tax.opsen_bbnkb,
                njkb,
            ),
            (
                "swd",
                flowcomponents.swd_enabled,
                flow.swd,
                annual_swd_tariff.idtarif if annual_swd_tariff else None,
                swd_amount,
                swd_amount,
                max_swd_tariff,
            ),
            (
                "pnbp",
                flowcomponents.stnk_enabled,
                stnk_transid,
                stnk_tariff.idtarif if stnk_tariff else None,
                stnk_amount,
                stnk_amount,
                njkb,
            ),
            (
                "pnbp",
                flowcomponents.tnkb_enabled,
                flow.tnkb,
                tnkb_tariff.idtarif if tnkb_tariff else None,
                tnkb_amount,
                tnkb_amount,
                njkb,
            ),
        ]
        components_by_type: dict[str, list[PendataanComponentDetail]] = {}
        for component_type, enabled, transid, tariff_id, detail_amount, header_tarif, header_omzet in component_values:
            if not enabled:
                continue
            if tariff_id is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail=f"Master tariff is required for pendataan component {transid}.",
                )

            transid = str(transid)
            components_by_type.setdefault(component_type, []).append(
                {
                    "detail_amount": detail_amount,
                    "tarifpjk": header_tarif,
                    "jmlomzetawal": header_omzet,
                    "transid": transid,
                    "nourut": int(transid) if transid in {"41", "42"} else 1,
                    "usahaid": tariff_id,
                }
            )

        component_records: list[PendataanComponentRecord] = []
        for component_type, components in components_by_type.items():
            if len(components) == 1:
                component = components[0]
                header_tarif = component["tarifpjk"]
                header_omzet = (
                    header_tarif
                    if component_type == "pnbp"
                    else component["jmlomzetawal"]
                )
                detail_components = [
                    {**component, "detail_amount": header_omzet}
                ]
            else:
                header_tarif = sum(
                    (component["tarifpjk"] for component in components),
                    Decimal("0"),
                )
                header_omzet = header_tarif
                detail_components = [
                    {**component, "detail_amount": component["tarifpjk"]}
                    for component in components
                ]

            component_records.append(
                {
                    "tarifpjk": header_tarif,
                    "jmlomzetawal": header_omzet,
                    "components": detail_components,
                }
            )
        
        try:
            saved_headers = self.pendataan_repository.save_pendataan(
                idwpdata=wpdata.idwpdata,
                kdflow=request.kdflow,
                masa_pajak_details=request.masa_pajak_details,
                component_records=component_records,
                status=RecordStatus.ACTIVE.value,
                created_by=current_user,
            )

            return SavePendataanResponseData(
                idpendataan=saved_headers[0][0],
                idpendataan_list=[idpendataan for idpendataan, _ in saved_headers],
                spt_list=[spt for _, spt in saved_headers],
            )
        except DatabaseConflictError:
            raise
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
        field_errors = {}
        if wp.kendke is None or wp.kendke == 0:
            field_errors["kendke"] = "Kendaraan Ke harus lebih dari 0"
        if wp.jnskendid is None:
            field_errors["jnskendid"] = "Jenis Kendaraan harus terisi"
        if wp.tahunbuat is None:
            field_errors["tahunbuat"] = "Tahun buat harus terisi"
        if field_errors:
            raise UnprocessableEntityError(field_errors, "Data pada master kendaraan belum lengkap.")

        return self._calculate_annual_pkb(wp, self._get_calculation_tariff(wp))

    def _get_calculation_tariff(self, wp):
        if wp.idmerk and wp.tipe and wp.tahunbuat and wp.jnskendid is not None:
            return self.pendataan_repository.get_mastertarif(
                idmerk=wp.idmerk,
                namatarif=wp.tipe,
                thnbuat=wp.tahunbuat,
                jnskendid=wp.jnskendid,
            )
        return None

    def _calculate_annual_pkb(self, wp, tarif) -> Decimal:
        njkb = Decimal(str(tarif.nilaijual)) if tarif and tarif.nilaijual else Decimal("0")
        bobot = Decimal(str(tarif.bobot)) if tarif and tarif.bobot else Decimal("1")

        # Calculate annual PKB using the shared progressive ownership rates.
        kendke = wp.kendke if wp.kendke is not None else 1
        return TaxCalculator.calculate_annual_pkb(
            njkb,
            bobot,
            kendke,
            self.pendataan_repository.get_pkb_rates(wp.jnskendid) or None,
        )
