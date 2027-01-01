from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional
from app.core.swdkllj import get_swdkllj_by_kodejr

from fastapi import HTTPException, status

from app.domain.repositories.hitung_tarif_repository import HitungTarifRepository
from app.schemas.hitung_tarif_schema import (
    CalculateRequest,
    CalculateResponseData,
    CetakHitungTarifRequest,
    CetakHitungTarifResponseData,
    HitungTarifFlowItem,
    MasaPajakDTO,
    MasterKendaraanHitungTarifItem,
    PaginatedKendaraanResponse,
    PreCalculateRequest,
    PreCalculateResponseData,
    VehicleDetailDTO,
    CetakResponseData,
    AppliedReliefDTO,
    TaxComponentResultDTO,
)

from app.domain.repositories.tax_relief_repository import TaxReliefRepository
from app.services.tax_calculator import (
    TaxCalculator,
    TaxReliefProgram as CalculatorReliefProgram,
    TaxReliefRule as CalculatorReliefRule,
)
from app.services.flow_configuration import FlowConfigurationService
from app.services.masa_pajak import build_masa_pajak


class HitungTarifUseCase:

    def __init__(
        self,
        repository: HitungTarifRepository,
        tax_relief_repository: TaxReliefRepository | None = None,
        flow_configuration_service: FlowConfigurationService | None = None,
    ):
        self.repository = repository
        self.tax_relief_repository = tax_relief_repository
        self.flow_configuration_service = flow_configuration_service or FlowConfigurationService()

    def get_kendaraan_list(
        self,
        search_key: Optional[str] = None,
        search_value: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 10,
    ) -> PaginatedKendaraanResponse:
        items, total = self.repository.get_kendaraan_list(
            search_key=search_key,
            search_value=search_value,
            start_date=start_date,
            end_date=end_date,
            is_match=is_match,
            page=page,
            limit=limit,
        )
        return PaginatedKendaraanResponse(
            total=total,
            page=page,
            limit=limit,
            items=[MasterKendaraanHitungTarifItem(**item) for item in items],
        )

    def get_flows(self) -> List[HitungTarifFlowItem]:
        flows = self.repository.get_flow_list()
        return [
            HitungTarifFlowItem(
                kdflow=f.kdflow,
                nmflow=f.nmflow,
                status=f.status,
            )
            for f in flows
        ]

    def _build_masa_pajak(
        self,
        wp: Any,
        year_count: int | None = None,
        calculation_date: date | None = None,
    ) -> MasaPajakDTO:
        return build_masa_pajak(
            wp,
            year_count=year_count,
            calculation_date=calculation_date,
        )

    def _get_base_precalculate_data(
        self,
        idwp: int,
        kdflow: str,
        options: Dict[str, bool],
        year_count: int | None = None,
        calculation_date: date | None = None,
    ) -> PreCalculateResponseData:
        flow = self.repository.get_flow_by_kdflow(kdflow)
        if not flow:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"MasterFlow with kdflow '{kdflow}' not found",
            )

        wp_detail = self.repository.get_wp_detail_for_hitung(idwp)
        if not wp_detail:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"MasterWp with idwp '{idwp}' not found",
            )

        wp = wp_detail["wp"]
        nmjnspendapatan = wp_detail["nmjnspendapatan"]
        kdrek = wp_detail["kdrek"]
        nmkelurahan = wp_detail["nmkelurahan"]
        nmkecamatan = wp_detail["nmkecamatan"]
        nmkabkota = wp_detail["nmkabkota"]
        nik = wp_detail["nik"]
        jnskend = wp_detail["jnskend"]
        nmrt = wp_detail["nmrt"]
        nmrw = wp_detail["nmrw"]
        nmtarif = wp_detail["nmtarif"]

        vehicle_detail = VehicleDetailDTO(
            idwp=wp.idwp,
            objekbadanno=wp.objekbadanno,
            nopollama=wp.nopollama,
            namabadan=wp.namabadan,
            namapemilik=wp.namapemilik,
            nik=nik or wp.nikpemilik,
            alamat=wp.alamat,
            idkabkokta=wp.idkabkokta,
            nmkabkota=nmkabkota,
            idkecamatan=wp.idkecamatan,
            nmkecamatan=nmkecamatan,
            idkelurahan=wp.idkelurahan,
            nmkelurahan=nmkelurahan,
            jnskendid=wp.jnskendid,
            merk=wp.merk,
            tipe=wp.tipe,
            tahunbuat=wp.tahunbuat,
            kodebbm=wp.kodebbm,
            bbm=wp.bbm,
            cylinder=wp.cylinder,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            warna=wp.warna,
            kdplat=wp.kdplat,
            nostnkb=wp.nostnkb,
            daftarstnk=wp.daftarstnk,
            tglcetakstnk=wp.tglcetakstnk,
            tglstnk=wp.tglstnk,
            sdstnk=wp.sdstnk,
            awalskp=wp.awalskp,
            akhirskp=wp.akhirskp,
            kdguna=wp.kdguna,
            kdmilik=wp.kdmilik,
            kendke=wp.kendke,
            status=wp.status,
            stblokir=wp.stblokir,
            jnskend=jnskend,
            idrt=wp.idrt,
            idrw=wp.idrw,
            nmrt=nmrt,
            nmrw=nmrw,
            nmtarif=nmtarif,
        )

        effective_calculation_date = calculation_date or date.today()
        masa_pajak = self._build_masa_pajak(
            wp,
            year_count,
            effective_calculation_date,
        )

        return PreCalculateResponseData(
            nmflow=flow.nmflow,
            objekbadanno=wp.objekbadanno,
            data_kendaraan=vehicle_detail,
            masa_pajak=masa_pajak,
            nopollama=wp.nopollama,
            namabadan=wp.namabadan,
            alamat=wp.alamat,
            kdrek=kdrek,
            nmjnspendapatan=nmjnspendapatan,
            tanggal_hitung=effective_calculation_date,
            options=options,
        )

    def pre_calculate(self, request: PreCalculateRequest) -> PreCalculateResponseData:
        options = {
            "penerbitan_stnk": request.penerbitan_stnk,
            "penerbitan_tnkb": request.penerbitan_tnkb,
            "pengesahan_stnk": request.pengesahan_stnk,
            "perpanjangan_stnk": request.perpanjangan_stnk,
        }
        return self._get_base_precalculate_data(request.idwp, request.kdflow, options)

    def _get_tax_relief_programs(
        self,
        program_id: int | None,
        calculation_date: date,
    ) -> list[CalculatorReliefProgram] | None:
        if program_id is None:
            return None
        if self.tax_relief_repository is None:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Tax relief repository is not configured",
            )
        program = self.tax_relief_repository.get_program(program_id)
        if program is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Tax relief program '{program_id}' not found",
            )
        if not program.active:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Selected tax relief program is inactive",
            )
        if not program.start_date <= calculation_date <= program.end_date:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Calculation date is outside the selected tax relief program period",
            )

        return [
            CalculatorReliefProgram(
                id=program.id,
                code=program.code,
                name=program.name,
                start_date=program.start_date,
                end_date=program.end_date,
                active=program.active,
                priority=program.priority,
                allow_stacking=program.allow_stacking,
                rules=tuple(
                    CalculatorReliefRule(
                        id=rule.id,
                        component_code=rule.component_code,
                        charge_type=rule.charge_type,
                        relief_type=rule.relief_type,
                        relief_value=Decimal(str(rule.relief_value)),
                        priority=rule.priority,
                        active=rule.active,
                    )
                    for rule in program.rules
                ),
            )
        ]

    def calculate(
        self,
        request: CalculateRequest,
        calculation_date: date | None = None,
    ) -> CalculateResponseData:
        options = {
            "penerbitan_stnk": request.penerbitan_stnk,
            "penerbitan_tnkb": request.penerbitan_tnkb,
            "pengesahan_stnk": request.pengesahan_stnk,
            "perpanjangan_stnk": request.perpanjangan_stnk,
        }
        effective_calculation_date = calculation_date or date.today()
        base_data = self._get_base_precalculate_data(
            request.idwp,
            request.kdflow,
            options,
            request.yearcount,
            effective_calculation_date,
        )
        wp_detail = self.repository.get_wp_detail_for_hitung(request.idwp)
        wp = wp_detail["wp"] if wp_detail else None

        # 1. Fetch NJKB & Bobot from MasterTarif
        master_tarif = None
        if wp:
            master_tarif = self.repository.get_mastertarif(wp.tipe, wp.tahunbuat, wp.jnskendid)

        njkb = Decimal("0")
        bobot = Decimal("1")
        if master_tarif:
            try:
                if getattr(master_tarif, "nilaijual", None) is not None:
                    njkb = Decimal(str(master_tarif.nilaijual))
            except Exception:
                njkb = Decimal("0")
            try:
                if getattr(master_tarif, "bobot", None) is not None:
                    bobot = Decimal(str(master_tarif.bobot))
            except Exception:
                bobot = Decimal("1")

        # 2. PKB rate progressive table based on ownership sequence
        kendke = wp.kendke if wp and wp.kendke is not None else 1

        # 3. Resolve enabled calculation components from flow configuration
        flow = self.repository.get_flow_by_kdflow(request.kdflow)
        components = self.flow_configuration_service.resolve(
            flow,
            penerbitan_stnk=request.penerbitan_stnk,
            penerbitan_tnkb=request.penerbitan_tnkb,
            perpanjangan_stnk=request.perpanjangan_stnk,
        )

        year_count = base_data.masa_pajak.yearcount
        remaining_months = base_data.masa_pajak.remainingmonths
        swd_tariffs = self.repository.get_swdkllj_tariff(wp) if components.swd_enabled else {}
        pnbp_tariffs = self.repository.get_pnbp_tariff(wp) if components.stnk_enabled or components.tnkb_enabled else {}
        calculation = TaxCalculator.calculate(
            njkb=njkb,
            bobot=bobot,
            ownership_number=kendke,
            year_count=year_count,
            remaining_months=remaining_months,
            stnk_due_date=wp.sdstnk if wp else None,
            skp_due_date=wp.akhirskp if wp else None,
            calculation_date=effective_calculation_date,
            swd_tariffs=swd_tariffs or {},
            pnbp_tariffs=pnbp_tariffs or {},
            pkb_enabled=components.pkb_enabled,
            bbn1_enabled=components.bbn1_enabled,
            bbn2_enabled=components.bbn2_enabled,
            swd_enabled=components.swd_enabled,
            stnk_enabled=components.stnk_enabled,
            tnkb_enabled=components.tnkb_enabled,
            pkb_rates=self.repository.get_pkb_rates(
                wp.jnskendid if wp else None
            ) or None,
            relief_programs=self._get_tax_relief_programs(
                request.tax_relief_program_id,
                effective_calculation_date,
            ),
        )

        return CalculateResponseData(
            nmflow=base_data.nmflow,
            objekbadanno=base_data.objekbadanno,
            data_kendaraan=base_data.data_kendaraan,
            masa_pajak=base_data.masa_pajak,
            nopollama=base_data.nopollama,
            namabadan=base_data.namabadan,
            alamat=base_data.alamat,
            kdrek=base_data.kdrek,
            nmjnspendapatan=base_data.nmjnspendapatan,
            tanggal_hitung=base_data.tanggal_hitung,
            options=base_data.options,
            pokok_pkb=calculation.pokok_pkb,
            pokok_bbnkb=calculation.pokok_bbnkb,
            pokok_swdkllj=calculation.pokok_swdkllj,
            admin_stnk=calculation.admin_stnk,
            admin_tnkb=calculation.admin_tnkb,
            denda_pkb=calculation.denda_pkb,
            denda_bbnkb=calculation.denda_bbnkb,
            denda_swdkllj=calculation.denda_swdkllj,
            denda_admin_stnk=calculation.denda_admin_stnk,
            jumlah_pokok=calculation.jumlah_pokok,
            jumlah_denda=calculation.jumlah_denda,
            jumlah_tagihan=calculation.jumlah_tagihan,
            jumlah_tagihan_payable=calculation.jumlah_tagihan_payable,
            components=[
                TaxComponentResultDTO(
                    component_code=component.component_code,
                    principal=component.principal,
                    penalty=component.penalty,
                    principal_relief=component.principal_relief,
                    penalty_relief=component.penalty_relief,
                    principal_payable=component.principal_payable,
                    penalty_payable=component.penalty_payable,
                    payable=component.payable,
                )
                for component in calculation.components
            ],
            applied_reliefs=[
                AppliedReliefDTO(**relief.__dict__)
                for relief in calculation.applied_reliefs
            ],
        )

    def cetak(self, request: CetakHitungTarifRequest) -> CetakHitungTarifResponseData:
        calc_request = CalculateRequest(
            idwp=request.idwp,
            kdflow=request.kdflow,
            penerbitan_stnk=request.penerbitan_stnk,
            penerbitan_tnkb=request.penerbitan_tnkb,
            pengesahan_stnk=request.pengesahan_stnk,
            perpanjangan_stnk=request.perpanjangan_stnk,
            yearcount=request.yearcount,
            tax_relief_program_id=request.tax_relief_program_id,
        )
        calc_result = self.calculate(calc_request)
        alamat_join = f"{f"RW.{calc_result.data_kendaraan.nmrw}" if calc_result.data_kendaraan.nmrw is not None else ""} {f"RT.{calc_result.data_kendaraan.nmrt}" if calc_result.data_kendaraan.nmrt is not None else ""} {f"{calc_result.data_kendaraan.nmkelurahan}" if calc_result.data_kendaraan.nmkelurahan is not None else ""}, {f"{calc_result.data_kendaraan.nmkabkota}" if calc_result.data_kendaraan.nmkabkota is not None else ""}"

        cetak_result = CetakResponseData(
            **calc_result.model_dump(),
            alamat2=alamat_join,
            namatarif=calc_result.data_kendaraan.nmtarif
        )

        return CetakHitungTarifResponseData(
            idwp=request.idwp,
            kdflow=request.kdflow,
            cetak_payload=cetak_result,
        )

