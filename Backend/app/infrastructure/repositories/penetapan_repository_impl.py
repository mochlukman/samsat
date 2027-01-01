import os
from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Literal, Optional
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status

from sqlalchemy import Integer, Select, and_, cast, func, or_, select, true, update
from sqlalchemy.orm import Session, aliased
from sqlalchemy.sql.elements import ColumnElement

from app.domain.repositories.penetapan_repository import PenetapanRepository
from app.infrastructure.orm.models import (
    MasterTarif, MasterWp, MasterWpData, TransactionControl,
    TransPendataan, TransDataKohir, TransPenetapan, MasterKabKota,
    MasterKecamatan, MasterKelurahan, MasterUpt, MasterFlow, MasterJnsPendapatan,
    TransHistPendataan, TransHistPendataanDet, TransPendataanDet,
)
from app.schemas.penetapan_schema import (
    PaginatedResponse,
    PendataanSptDTO,
    PenetapanPendingDTO,
    PenetapanDetailDTO,
    ProcessPenetapanRequest,
    PenetapanPajakProvinsiDTO,
    PenetapanPajakPokokDTO,
    PendataanDetailDTO,
)
from app.schemas.pendataan_schema import RecordStatus
from app.services.flow_configuration import FlowConfigurationService
from app.services.region_codes import MALUKU_UTARA_PROVINCE_CODE, MALUKU_UTARA_KABKOTA_CODES
from app.services.tax_calculator import STNK_TARIFF_NAME, TNKB_TARIFF_NAME, TaxCalculator, ZERO
from app.infrastructure.repositories.pendataan_wpdata_queries import lock_pendataan_wpdata, wpdata_has_pendataan
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries
from app.infrastructure.repositories.assessment_queries import (
    COMPONENT_ACCOUNT_PREFIXES,
    assessment_components,
    component_wpdata_id,
    record_skp_change,
)

PKB_ACCOUNT_PREFIX = "4.1.1.01%"
SPT_ARCHIVE_HISTID = "spt"


class PenetapanRepositoryImpl(PenetapanRepository):
    def __init__(self, db: Session, *, idupt: int | None = None):
        self.idupt = idupt
        self.db = db
        self.tax_tariff_queries = TaxTariffQueries(db)

    def get_mastertarif(self, idmerk: int, tipe: str, thnbuat: int) -> Optional[MasterTarif]:
        return (
            self.db.query(MasterTarif)
            .filter(
                MasterTarif.idmerk == idmerk,
                MasterTarif.tipe == tipe,
                MasterTarif.thnbuat == thnbuat,
            )
            .first()
        )
    
    def get_master_wp_by_idpwdata(self, idwpdata: int) -> Optional[MasterWp]:
        return (
            self.db.query(MasterWp)
            .join(MasterWpData, MasterWp.idwp == MasterWpData.idwp)
            .filter(MasterWpData.idwpdata == idwpdata)
            .first()
        )

    def _get_swdkllj_tariffs(self, wp: MasterWp) -> dict[str, Decimal]:
        return self.tax_tariff_queries.get_swdkllj_tariff(wp)

    def _get_pnbp_tariffs(self, wp: MasterWp) -> dict[str, Decimal]:
        return self.tax_tariff_queries.get_pnbp_tariff(wp)

    @staticmethod
    def _same_pendataan_period(row, selected) -> ColumnElement[bool]:
        return and_(
            row.idupt == selected.idupt,
            row.masaawal == selected.masaawal,
            row.masaakhir == selected.masaakhir,
            row.uruttgl == selected.uruttgl,
        )

    def _related_spt(self, account_prefix: str, *flow_fields: str) -> ColumnElement[str]:
        related = aliased(TransPendataan)
        related_wpdata = aliased(MasterWpData)
        revenue = aliased(MasterJnsPendapatan)
        flow = aliased(MasterFlow)
        account_matches = revenue.kdrek.like(account_prefix)
        detail_matches = (
            select(1)
            .where(
                TransPendataanDet.idpendataan == related.idpendataan,
                or_(*(TransPendataanDet.transid == getattr(flow, field) for field in flow_fields)),
            )
            .correlate(related, flow)
            .exists()
        )
        # Older grouped pendataan can store related charges under the PKB account.
        return (
            select(related.spt)
            .join(related_wpdata, related.idwpdata == related_wpdata.idwpdata)
            .join(revenue, related_wpdata.idjnsd == revenue.idjnsd)
            .outerjoin(flow, related.kdflow == flow.kdflow)
            .where(
                related_wpdata.idwp == MasterWp.idwp,
                self._same_pendataan_period(related, TransPendataan),
                or_(
                    account_matches,
                    and_(revenue.kdrek.like(PKB_ACCOUNT_PREFIX), detail_matches),
                ),
            )
            .order_by(account_matches.desc(), related.spt, related.idpendataan)
            .limit(1)
            .correlate(MasterWp, TransPendataan)
            .scalar_subquery()
        )

    @staticmethod
    def _has_dated_assessment(pendataan=TransPendataan, *, idwpdata=None) -> ColumnElement[bool]:
        return (
            select(1)
            .where(
                TransPenetapan.idwpdata == (pendataan.idwpdata if idwpdata is None else idwpdata),
                TransPenetapan.masaawal == pendataan.masaawal,
                TransPenetapan.masaakhir == pendataan.masaakhir,
                TransPenetapan.uruttgl == pendataan.uruttgl,
                TransPenetapan.tglpenetapan.is_not(None),
            )
            .exists()
        )

    def _assessment_group(self, selected: TransPendataan, idwp: int):
        return (
            select(TransPendataan, MasterJnsPendapatan.kdrek)
            .join(MasterWpData, MasterWpData.idwpdata == TransPendataan.idwpdata)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .where(
                MasterWpData.idwp == idwp,
                TransPendataan.kdflow == selected.kdflow,
                or_(
                    TransPendataan.idpendataan == selected.idpendataan,
                    self._same_pendataan_period(TransPendataan, selected),
                ),
            )
            .order_by(TransPendataan.idpendataan)
        )

    def _assessment_details(self, ids: list[int], *, lock: bool = False):
        query = (
            select(TransPendataanDet)
            .where(TransPendataanDet.idpendataan.in_(ids))
            .order_by(TransPendataanDet.idpendataandet)
        )
        details = defaultdict(list)
        for detail in self.db.scalars(query.with_for_update() if lock else query):
            details[detail.idpendataan].append(detail)
        return details

    def get_pending_penetapan(
        self, nopol: Optional[str] = None, is_match: bool = False, page: int = 1,
        limit: int = 10, *, idupt: int,
    ) -> PaginatedResponse[PenetapanPendingDTO]:
        details = select(1).where(TransPendataanDet.idpendataan == TransPendataan.idpendataan)
        pkb_detail = details.where(TransPendataanDet.transid == MasterFlow.pkb).exists()
        related_charge_detail = details.where(
            or_(
                TransPendataanDet.transid == MasterFlow.swd,
                TransPendataanDet.transid == MasterFlow.bbn1,
                TransPendataanDet.transid == MasterFlow.bbn2,
                TransPendataanDet.transid == MasterFlow.stnkbaru,
                TransPendataanDet.transid == MasterFlow.perpanjangstnk,
                TransPendataanDet.transid == MasterFlow.tnkb,
            )
        ).exists()
        candidates = (
            select(TransPendataan.idpendataan, TransPendataan.created_at, TransPendataan.spt, MasterWp.idwp)
            .select_from(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .join(MasterJnsPendapatan, MasterWpData.idjnsd == MasterJnsPendapatan.idjnsd)
            .outerjoin(MasterFlow, TransPendataan.kdflow == MasterFlow.kdflow)
            .where(
                TransPendataan.status == RecordStatus.ACTIVE.value,
                TransPendataan.idupt == idupt,
                MasterWp.tglhapus.is_(None),
                MasterJnsPendapatan.kdrek.like(PKB_ACCOUNT_PREFIX),
                ~self._has_dated_assessment(),
                or_(pkb_detail, ~related_charge_detail),
            )
        )

        if nopol:
            if is_match:
                candidates = candidates.where(MasterWp.objekbadanno == nopol)
            else:
                candidates = candidates.where(MasterWp.objekbadanno.ilike(f"%{nopol}%"))

        # Use the same pending assessments for the exact total and the page.
        pending = candidates.cte("penetapan_pending").prefix_with("MATERIALIZED")
        total = select(func.count().label("total")).select_from(pending).subquery()
        page_rows = (
            select(pending)
            .order_by(pending.c.created_at.desc(), pending.c.spt, pending.c.idpendataan)
            .offset((page - 1) * limit)
            .limit(limit)
            .subquery("penetapan_page")
        )
        statement = (
            select(
                total.c.total,
                TransPendataan,
                MasterWp,
                MasterKabKota,
                MasterKecamatan,
                MasterKelurahan,
                MasterUpt,
                self._related_spt("4.9.9.02%", "swd"),
                self._related_spt("4.1.1.03%", "bbn1", "bbn2"),
                self._related_spt("4.9.9.01%", "stnkbaru", "perpanjangstnk", "tnkb"),
            )
            .select_from(total)
            .outerjoin(page_rows, true())
            .outerjoin(TransPendataan, TransPendataan.idpendataan == page_rows.c.idpendataan)
            .outerjoin(MasterWp, MasterWp.idwp == page_rows.c.idwp)
            .outerjoin(MasterKabKota, MasterWp.idkabkokta == MasterKabKota.idkabkota)
            .outerjoin(MasterKecamatan, MasterWp.idkecamatan == MasterKecamatan.idkecamatan)
            .outerjoin(MasterKelurahan, MasterWp.idkelurahan == MasterKelurahan.idkelurahan)
            .outerjoin(MasterUpt, TransPendataan.idupt == MasterUpt.idupt)
            .order_by(page_rows.c.created_at.desc(), page_rows.c.spt, page_rows.c.idpendataan)
        )
        results = self.db.execute(statement).all()

        pending_list = []
        for _, pendataan, wp, kabkota, kecamatan, kelurahan, upt, swd, bbn, pnb in results:
            if pendataan is None:
                continue

            # Combine the geographical location format "akronim nmkecamatan nmkelurahan"
            wilayah_parts = []
            if kabkota and kabkota.akronim:
                wilayah_parts.append(kabkota.akronim)
            if kecamatan and kecamatan.nmkecamatan:
                wilayah_parts.append(kecamatan.nmkecamatan)
            if kelurahan and kelurahan.nmkelurahan:
                wilayah_parts.append(kelurahan.nmkelurahan)
                
            wilayah_str = " - ".join(wilayah_parts) if wilayah_parts else "-"

            pending_list.append(
                PenetapanPendingDTO(
                    idpendataan=pendataan.idpendataan,
                    idwpdata=pendataan.idwpdata,
                    obn=wp.objekbadanno or "-",
                    nopol=wp.objekbadanno or "-",
                    spt=pendataan.spt,
                    pajak=pendataan.tarifpjk,
                    swd=swd or "-",
                    bbn=bbn or "-",
                    pnb=pnb or "-",
                    pemilik=wp.namabadan or wp.namapemilik or "-",
                    wilayah=wilayah_str,
                    masaawal=pendataan.masaawal,
                    masaakhir=pendataan.masaakhir,
                    tglpendataan=pendataan.tglpendataan,
                    uptd=upt.nmupt if upt else "-",
                )
            )

        return PaginatedResponse(
            total=results[0].total,
            page=page,
            limit=limit,
            data=pending_list
        )

    def get_penetapan_detail(self, idpendataan: int) -> Optional[PenetapanDetailDTO]:
        result = (
            self.db.query(TransPendataan, MasterWp, MasterUpt, MasterFlow, MasterJnsPendapatan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .join(MasterUpt, TransPendataan.idupt == MasterUpt.idupt)
            .outerjoin(MasterFlow, TransPendataan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWp.idjnsd)
            .filter(TransPendataan.idpendataan == idpendataan)
            .filter(TransPendataan.idupt == self.idupt if self.idupt is not None else True)
            .first()
        )

        if not result:
            return None

        pendataan, wp, upt, flow, jnspendapatan = result

        group = self.db.execute(self._assessment_group(pendataan, wp.idwp)).all()
        details = self._assessment_details([row.idpendataan for row, _ in group])
        group_components = [
            assessment_components(flow, account, {detail.transid for detail in details[row.idpendataan]})
            for row, account in group
        ]
        counts = Counter(component for row_components in group_components for component in row_components)
        components = FlowConfigurationService().resolve(flow)
        pkb_enabled = "pkb" in counts and components.pkb_enabled
        bbn1_enabled = "bbn" in counts and components.bbn1_enabled
        bbn2_enabled = "bbn" in counts and components.bbn2_enabled
        vehicle_tax_enabled = pkb_enabled or bbn1_enabled or bbn2_enabled
        master_tarif = None
        plate = None
        if vehicle_tax_enabled:
            master_tarif = self.tax_tariff_queries.get_vehicle_tariff(
                wp.idmerk, wp.tipe, wp.tahunbuat, wp.jnskendid,
            ) or self.get_mastertarif(wp.idmerk, wp.tipe, wp.tahunbuat)
            if master_tarif is None or master_tarif.nilaijual is None:
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail="Master tariff with NJKB is required to calculate penetapan tax details.",
                )
            plate = self.tax_tariff_queries.get_plate_tax_rates(wp.kdplat)

        period_start = pendataan.masaawal or pendataan.tglpendataan or date.today()
        period_end = pendataan.masaakhir or period_start
        ownership_number = wp.kendke or 1
        vehicle_tax = TaxCalculator.calculate_plate_taxes(
            plate=plate,
            njkb=Decimal(str(master_tarif.nilaijual)) if master_tarif else ZERO,
            bobot=Decimal(str(master_tarif.bobot or 1)) if master_tarif else Decimal("1"),
            ownership_number=ownership_number,
            period_start=period_start,
            period_end=period_end,
            pkb_enabled=pkb_enabled,
            bbn1_enabled=bbn1_enabled,
            bbn2_enabled=bbn2_enabled,
            pkb_rates=(
                self.tax_tariff_queries.get_pkb_rates(wp.jnskendid)
                if pkb_enabled and ownership_number > 1 else {}
            ),
        )

        totalprovinsi = vehicle_tax.pkb_provincial + vehicle_tax.bbnkb_provincial
        totalops = vehicle_tax.opsen_pkb + vehicle_tax.opsen_bbnkb
        grandtotal = totalprovinsi + totalops
        year_count = max(1, period_end.year - period_start.year)
        pokokswdkljj = (
            TaxCalculator.calculate_swdkllj(self._get_swdkllj_tariffs(wp), Decimal(year_count), 0)
            if "swd" in counts and components.swd_enabled else ZERO
        )
        pnbp_enabled = "pnbp" in counts and (components.stnk_enabled or components.tnkb_enabled)
        pnbp_tariffs = self._get_pnbp_tariffs(wp) if pnbp_enabled else {}
        admin_stnk = TaxCalculator.find_admin_tariff(pnbp_tariffs, STNK_TARIFF_NAME) if components.stnk_enabled else None
        admin_tnkb = TaxCalculator.find_admin_tariff(pnbp_tariffs, TNKB_TARIFF_NAME) if components.tnkb_enabled else None
        pokokpnbp = (admin_stnk or ZERO) + (admin_tnkb or ZERO)
        # For repeated charges and unclassified legacy SPTs, save uses the stored header tariff.
        if counts["swd"] > 1:
            pokokswdkljj = sum((row.tarifpjk for (row, _), codes in zip(group, group_components) if "swd" in codes), ZERO)
        if counts["pnbp"] > 1:
            pokokpnbp = sum((row.tarifpjk for (row, _), codes in zip(group, group_components) if "pnbp" in codes), ZERO)
        other_total = sum((row.tarifpjk for (row, _), codes in zip(group, group_components) if not codes), ZERO)
        totalpokok = grandtotal + pokokswdkljj + pokokpnbp + other_total

        data_kendaraan = {
            "jnskendid": wp.jnskendid,
            "cylinder": wp.cylinder,
            "bbm": wp.bbm,
            "tahunbuat": wp.tahunbuat,
            "warna": wp.warna,
            "merk": wp.merk,
            "tipe": wp.tipe,
        }

        return PenetapanDetailDTO(
            idpendataan=pendataan.idpendataan,
            idwpdata=pendataan.idwpdata,
            nopol=wp.objekbadanno or "-",
            spt=pendataan.spt or "-",
            kdflow=pendataan.kdflow or "",
            data_kendaraan=data_kendaraan,
            namabadan=wp.namabadan or wp.namapemilik,
            alamat=wp.alamat,
            nobpkb=wp.nobpkb,
            nostnk=wp.nostnkb if wp.nostnkb else None,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            tglstnk=wp.tglstnk,
            sdstnk=wp.sdstnk,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            pendataan=PendataanDetailDTO(
                uptd=upt.nmupt,
                tglpendataan=pendataan.tglpendataan,
                awal=pendataan.masaawal,
                akhir=pendataan.masaakhir,
                kdflow=pendataan.kdflow,
                nmflow=flow.nmflow if flow else "-",
                jatuhtempo=pendataan.tglpendataan,
            ),
            pajakprovinsi=PenetapanPajakProvinsiDTO(
                pkb=vehicle_tax.pkb_provincial,
                bbnkb=vehicle_tax.bbnkb_provincial,
                opsenpkb=vehicle_tax.opsen_pkb,
                opsenbbnkb=vehicle_tax.opsen_bbnkb,
                totalprovinsi=totalprovinsi,
                totalopsen=totalops,
                grandtotal=grandtotal,
            ),
            pajakpokok=PenetapanPajakPokokDTO(
                pokokpkb=vehicle_tax.pkb_total,
                pokokbbnkb=vehicle_tax.bbnkb_total,
                pokokswdkljj=pokokswdkljj,
                pokokpnbp=pokokpnbp,
                total=totalpokok,
            ),
        )

    def save_penetapan(self, request: ProcessPenetapanRequest, current_user: str) -> tuple[int, int, str]:
        now = datetime.now(ZoneInfo("Asia/Jakarta"))
        if request.tglpenetapan > now.date() or request.tgljatuhtempo < request.tglpenetapan:
            raise HTTPException(422, "Tanggal penetapan tidak boleh setelah hari ini atau jatuh tempo.")
        try:
            wp = self.db.scalar(
                select(MasterWp)
                .join(MasterWpData, MasterWpData.idwp == MasterWp.idwp)
                .join(TransPendataan, TransPendataan.idwpdata == MasterWpData.idwpdata)
                .where(TransPendataan.idpendataan == request.idpendataan)
                .with_for_update(of=MasterWp)
            )
            if wp is None:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Pendataan not found")

            selected = self.db.get(TransPendataan, request.idpendataan)
            if selected is None or (self.idupt is not None and selected.idupt != self.idupt):
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Pendataan not found")
            if selected.idwpdata != request.idwpdata:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "idwpdata does not match the selected SPT.")

            group = self.db.execute(
                self._assessment_group(selected, wp.idwp)
                .add_columns(self._has_dated_assessment())
                .with_for_update(of=TransPendataan)
            ).all()
            details = self._assessment_details([row.idpendataan for row, _, _ in group], lock=True)

            if not any(row.idpendataan == selected.idpendataan for row, _, _ in group):
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Pendataan not found")
            if any(row.status != RecordStatus.ACTIVE.value or assessed for row, _, assessed in group) or any(
                detail.idpenetapan is not None or detail.nokohir
                for row_details in details.values()
                for detail in row_details
            ):
                raise HTTPException(status.HTTP_409_CONFLICT, "One or more SPTs have already been assessed.")

            flow = self.db.get(MasterFlow, selected.kdflow) if selected.kdflow else None
            components = [
                assessment_components(flow, account, {detail.transid for detail in details[row.idpendataan]})
                for row, account, _ in group
            ]
            for (row, account, _), row_components in zip(group, components, strict=True):
                if len(row_components) != 1:
                    continue
                component = next(iter(row_components))
                if (account or "")[:8] == COMPONENT_ACCOUNT_PREFIXES[component]:
                    continue
                account_id = component_wpdata_id(self.db, wp, component)
                already_assessed = self._has_dated_assessment(row, idwpdata=account_id)
                if self.db.scalar(select(already_assessed)):
                    raise HTTPException(status.HTTP_409_CONFLICT, "One or more SPTs have already been assessed.")
                row.idwpdata = account_id
            counts = Counter(component for row_components in components for component in row_components)
            amounts = [
                self._assessment_amounts(request, row, row_components, counts)
                for (row, _, _), row_components in zip(group, components)
            ]
            if sum((pajak for pajak, _, _ in amounts), ZERO) != request.pajakpokok.total:
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY,
                                    "The assessment total does not match the selected SPTs.")
            area = MALUKU_UTARA_KABKOTA_CODES.get(str(wp.idkabkokta))
            if area is None and any(opskota for _, _, opskota in amounts):
                raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Kabupaten/kota is required for opsen.")

            year = os.getenv("PENDATAAN_SPT_DATABASE_YEAR", str(now.year))
            if len(year) != 4 or not year.isascii() or not year.isdecimal():
                raise ValueError("PENDATAAN_SPT_DATABASE_YEAR must be a four-digit year.")
            year_prefix = year[-2:]
            year_base = int(year_prefix) * 1_000_000
            skp_number = self._allocate_counter(
                "KOHIRID", 1, now,
                select(func.max(TransDataKohir.idkohir - year_base))
                .where(TransDataKohir.idkohir.between(year_base, year_base + 999_999)),
            )
            skp = f"{year_prefix}{skp_number:06d}"
            last_nokohir = self._allocate_counter(
                "NOKOHIR", len(group), now,
                select(func.max(cast(func.substr(TransPenetapan.nokohir, 3, 6), Integer)))
                .where(TransPenetapan.nokohir.regexp_match(f"^{year_prefix}[0-9]{{6}}$")),
            )
            skrupt = self._allocate_skrupt(selected.idupt, now)
            province_opsid = f"{MALUKU_UTARA_PROVINCE_CODE}00"

            kohir = TransDataKohir(
                idkohir=int(skp), idwp=wp.idwp, idupt=selected.idupt, skrupt=skrupt,
                masaawal=selected.masaawal, masaakhir=selected.masaakhir,
                tglpenetapan=request.tglpenetapan, penagih="",
                created_at=now, created_by=current_user, updated_at=now, updated_by=current_user,
            )
            self.db.add(kohir)
            self.db.flush()

            assessments = {}
            first_nokohir = last_nokohir - len(group) + 1
            for number, ((row, _, _), row_components, (pajak, opsprov, opskota)) in enumerate(
                zip(group, components, amounts), start=first_nokohir,
            ):
                nokohir = f"{year_prefix}{number:06d}"
                penetapan = TransPenetapan(
                    idkohir=kohir.idkohir, nokohir=nokohir, idwpdata=row.idwpdata,
                    tglpenetapan=request.tglpenetapan, tgljatuhtempo=request.tgljatuhtempo,
                    masaawal=row.masaawal, masaakhir=row.masaakhir, uruttgl=row.uruttgl,
                    jmlomzetawal=pajak if row_components == {"pnbp"} else row.jmlomzetawal,
                    tarifpajak=pajak, denda=0, kenaikan=0,
                    opsid=area if opskota else province_opsid, opsprov=opsprov, opskota=opskota,
                    dendaopsprov=0, dendaopskota=0, statbayar="0", status=RecordStatus.ACTIVE.value,
                    kdflow=row.kdflow, created_at=now, created_by=current_user,
                    updated_at=now, updated_by=current_user,
                )
                self.db.add(penetapan)
                self.db.flush()
                for detail in details[row.idpendataan]:
                    detail.idpenetapan = penetapan.idpenetapan
                    detail.nokohir = nokohir
                    detail.updated_at = now
                    detail.updated_by = current_user
                row.status = RecordStatus.ACTIVE.value
                row.updated_at = now
                row.updated_by = current_user
                assessments[row.idpendataan] = (penetapan.idpenetapan, kohir.idkohir, nokohir)

            self._update_last_skp(wp, kohir, skp, current_user, now)
            result = assessments[selected.idpendataan]
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return result

    @staticmethod
    def _assessment_amounts(
        request: ProcessPenetapanRequest, row: TransPendataan, components: set[str], counts: Counter[str],
    ) -> tuple[Decimal, Decimal, Decimal]:
        principal, province = request.pajakpokok, request.pajakprovinsi
        amounts = {
            "pkb": principal.pokokpkb, "bbn": principal.pokokbbnkb,
            "swd": principal.pokokswdkljj, "pnbp": principal.pokokpnbp,
        }
        if not components:
            return row.tarifpjk, ZERO, ZERO
        if any(counts[component] > 1 for component in components & {"pkb", "bbn"}):
            raise HTTPException(status.HTTP_409_CONFLICT, "Multiple SPTs contain the same vehicle tax component.")
        pajak = sum((amounts[name] if counts[name] == 1 else row.tarifpjk for name in components), ZERO)
        opsprov = (province.pkb if "pkb" in components else ZERO) + (province.bbnkb if "bbn" in components else ZERO)
        opskota = (province.opsenpkb if "pkb" in components else ZERO) + (province.opsenbbnkb if "bbn" in components else ZERO)
        vehicle_tax = sum((amounts[name] for name in components & {"pkb", "bbn"}), ZERO)
        if vehicle_tax != opsprov + opskota:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Vehicle tax does not match its allocation.")
        return pajak, opsprov, opskota

    def _allocate_counter(
        self, counter_id: str, count: int, now: datetime, existing_max: Select, *, digits: int = 6,
    ) -> int:
        counter = self.db.get(TransactionControl, counter_id, with_for_update=True)
        if counter is None:
            raise RuntimeError(f"{counter_id} is missing from transactioncontrol.")
        next_number = max(counter.lastnum, self.db.scalar(existing_max) or 0) + count
        if next_number >= 10 ** digits:
            raise RuntimeError(f"{counter_id} has reached its {digits}-digit limit.")
        counter.lastnum = next_number
        counter.lastdate = now.replace(tzinfo=None)
        return next_number

    def _allocate_skrupt(self, idupt: int, now: datetime) -> str:
        # Lock the UPT while initializing its counter from previously issued SKRUPT values.
        if self.db.get(MasterUpt, idupt, with_for_update=True) is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "UPT for the selected SPT was not found.")
        counter_id = f"SKRUPT:{idupt}"
        if self.db.get(TransactionControl, counter_id) is None:
            self.db.add(TransactionControl(
                jenispendapatanid=counter_id, namatransaksi="Nomor SKRUPT", lastnum=0,
                yeartransaksi=now.strftime("%y"), monthtransaksi=now.strftime("%m"),
                lastdate=now.replace(tzinfo=None), resettype="N",
            ))
            self.db.flush()
        number = self._allocate_counter(
            counter_id, 1, now,
            select(func.max(cast(TransDataKohir.skrupt, Integer)))
            .where(TransDataKohir.idupt == idupt, TransDataKohir.skrupt.regexp_match("^[0-9]{1,8}$")),
            digits=8,
        )
        return f"{number:08d}"

    def _update_last_skp(self, wp: MasterWp, kohir: TransDataKohir, skp: str, current_user: str, now: datetime) -> None:
        if wp.akhirskp is not None and (kohir.masaakhir is None or wp.akhirskp > kohir.masaakhir):
            return

        record_skp_change(
            self.db, wp, skp=skp, tgl=kohir.tglpenetapan, awal=kohir.masaawal, akhir=kohir.masaakhir,
            current_user=current_user, now=now,
        )

    def _pending_spt_by_nopol(self, nopol: str, idupt: int):
        has_assessed_detail = (
            select(1)
            .where(
                TransPendataanDet.idpendataan == TransPendataan.idpendataan,
                TransPendataanDet.idpenetapan.is_not(None),
            )
            .exists()
        )
        return (
            select(TransPendataan)
            .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .where(
                func.upper(func.replace(MasterWp.objekbadanno, " ", "")) == "".join(nopol.split()).upper(),
                MasterWp.tglhapus.is_(None),
                TransPendataan.idupt == idupt,
                TransPendataan.status == RecordStatus.ACTIVE.value,
                ~self._has_dated_assessment(),
                ~has_assessed_detail,
            )
            .order_by(TransPendataan.spt, TransPendataan.idpendataan)
        )

    def get_pending_spt_by_nopol(self, nopol: str, *, idupt: int) -> list[PendataanSptDTO]:
        query = self._pending_spt_by_nopol(nopol, idupt).with_only_columns(
            TransPendataan.spt,
            TransPendataan.idwpdata.label("obyekbadanid"),
            TransPendataan.idpendataan,
            TransPendataan.masaawal,
            TransPendataan.masaakhir,
        )
        return [PendataanSptDTO.model_validate(row) for row in self.db.execute(query).mappings()]

    def delete_pendataan_by_nopol(
        self, nopol: str, *, idpendataan: int, idupt: int, current_user: str,
    ) -> list[PendataanSptDTO] | Literal["not_found", "conflict"]:
        try:
            selected = (
                self._pending_spt_by_nopol(nopol, idupt)
                .where(TransPendataan.idpendataan == idpendataan)
                .with_only_columns(
                    MasterWp.idwp, TransPendataan.idupt, TransPendataan.masaawal,
                    TransPendataan.masaakhir, TransPendataan.uruttgl,
                )
                .order_by(None)
                .subquery()
            )
            # Lock all tax rows in the same order, whichever SPT the operator chose.
            # A legacy row without a complete period can only match by its own ID.
            pendataan = self.db.scalars(
                select(TransPendataan)
                .join(MasterWpData, TransPendataan.idwpdata == MasterWpData.idwpdata)
                .join(selected, MasterWpData.idwp == selected.c.idwp)
                .where(or_(
                    TransPendataan.idpendataan == idpendataan,
                    self._same_pendataan_period(TransPendataan, selected.c),
                ))
                .order_by(TransPendataan.idpendataan)
                .with_for_update(of=TransPendataan)
            ).all()
            ids = [row.idpendataan for row in pendataan]
            if idpendataan not in ids:
                self.db.rollback()
                return "not_found"
            if any(row.status != RecordStatus.ACTIVE.value for row in pendataan):
                self.db.rollback()
                return "conflict"

            # Lock the objects before checking for remaining pendataan, including concurrent inserts.
            details = self.db.scalars(
                select(TransPendataanDet)
                .where(TransPendataanDet.idpendataan.in_(ids))
                .order_by(TransPendataanDet.idpendataandet)
                .with_for_update()
            ).all()
            assessed = self.db.scalar(
                select(TransPendataan.idpendataan)
                .where(TransPendataan.idpendataan.in_(ids), self._has_dated_assessment())
                .limit(1)
            )
            if assessed is not None or any(detail.idpenetapan is not None for detail in details):
                self.db.rollback()
                return "conflict"

            object_ids = lock_pendataan_wpdata(self.db, ids)
            now = datetime.now(timezone.utc)
            self._archive_pendataan(pendataan, details, current_user=current_user, now=now)
            for detail in details:
                self.db.delete(detail)
            self.db.flush()
            for row in pendataan:
                self.db.delete(row)
            self.db.flush()

            self.db.execute(
                update(MasterWpData)
                .where(
                    MasterWpData.idwpdata.in_(object_ids),
                    MasterWpData.tglpendataan.is_not(None),
                    ~wpdata_has_pendataan(),
                )
                .values(tglpendataan=None, updated_at=now, updated_by=current_user)
            )
            deleted = [
                PendataanSptDTO(
                    spt=row.spt, obyekbadanid=row.idwpdata, idpendataan=row.idpendataan,
                    masaawal=row.masaawal, masaakhir=row.masaakhir,
                )
                for row in pendataan
            ]
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise
        return deleted

    def _archive_pendataan(
        self, pendataan: list[TransPendataan], details: list[TransPendataanDet], *,
        current_user: str, now: datetime,
    ) -> None:
        history = {
            row.idpendataan: TransHistPendataan(
                idpendataan=row.idpendataan, spt=row.spt, idwpdata=row.idwpdata,
                tglpendataan=row.tglpendataan, masaawal=row.masaawal, masaakhir=row.masaakhir,
                uruttgl=row.uruttgl, jmlomzetawal=row.jmlomzetawal, tarifpjk=row.tarifpjk,
                idupt=row.idupt, kdflow=row.kdflow, status=row.status,
                created_at=row.created_at, created_by=row.created_by,
                updated_at=row.updated_at, updated_by=row.updated_by,
                histid=SPT_ARCHIVE_HISTID, archived_at=now, archived_by=current_user,
            )
            for row in pendataan
        }
        self.db.add_all(history.values())
        self.db.flush()
        self.db.add_all([
            TransHistPendataanDet(
                idhistpendataan=history[detail.idpendataan].idhistpendataan,
                idpenetapan=detail.idpenetapan, nourut=detail.nourut, nokohir=detail.nokohir,
                lokasi=detail.lokasi, transid=detail.transid, ket1=detail.ket1,
                usahaid=detail.usahaid, tarifpajak=detail.tarifpajak, status=detail.status,
                created_at=detail.created_at, created_by=detail.created_by,
                updated_at=detail.updated_at, updated_by=detail.updated_by,
                histid=SPT_ARCHIVE_HISTID, archived_at=now, archived_by=current_user,
            )
            for detail in details
        ])
        self.db.flush()
