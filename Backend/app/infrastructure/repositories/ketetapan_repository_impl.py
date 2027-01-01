from collections import defaultdict
from zoneinfo import ZoneInfo
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import Date, DateTime, String, case, cast, func, literal, or_, select, true, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, aliased

from app.core.exceptions import NotFoundError, UnprocessableEntityError
from app.core.normalization import normalize_kdgroup_optional
from app.domain.repositories.ketetapan_repository import KetetapanRepository
from app.infrastructure.orm.models import (
    AppUser,
    JnsGuna,
    JnsKendaraan,
    JnsPlat,
    JnsUmum,
    MasterFlow,
    MasterHistory,
    MasterJnsPendapatan,
    MasterKabKota,
    MasterKecamatan,
    MasterTarif,
    MasterUpt,
    MasterWp,
    MasterWpData,
    TransDataKohir,
    TransPenagihan,
    TransPendataan,
    TransPendataanDet,
    TransHistPendataan,
    TransHistPendataanDet,
    TransHistPenetapan,
    TransPenetapan,
)

# Alias for the second MasterUpt join (user's UPT, resolved from pen.created_by)
MasterUptUser = aliased(MasterUpt, flat=True)
from app.schemas.ketetapan_schema import (
    CalculateAssessmentDendaResponse,
    CalculateDendaResponse,
    DendaTariffContext,
    KetetapanDetailDTO,
    KetetapanListItemDTO,
    PaginatedResponse,
    UpdateDendaResponse,
)
from app.schemas.pendataan_schema import RecordStatus
from app.infrastructure.repositories.assessment_queries import assessment_components, assessment_pendataan, record_skp_change
from app.infrastructure.repositories.pendataan_wpdata_queries import lock_pendataan_wpdata, wpdata_has_pendataan
from app.infrastructure.repositories.penetapan_omzet_view import PENETAPAN_OMZET
from app.infrastructure.repositories.tax_tariff_queries import TaxTariffQueries
from app.services.tax_calculator import OPSEN_START_YEAR, ZERO, TaxCalculator


LEGACY_STATUS_ACTIVE = "1"
POLICE_GROUPS = ("polisi", "adminpol")
COMPONENT_ACCOUNTS = {
    "pkb": ("4.1.1.01", "PKB"),
    "bbn": ("4.1.1.03", "BBN-KB"),
    "swd": ("4.9.9.02", "SWDKLLJ"),
    "pnbp": ("4.9.9.01", "PNBP"),
}


class KetetapanRepositoryImpl(KetetapanRepository):
    def __init__(self, db: Session, idkabkota: int | None = None):
        self.idkabkota = idkabkota
        self.db = db
        self.tax_tariff_queries = TaxTariffQueries(db)

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    def _region_filter(self, requested=None):
        if self.idkabkota is None and not requested:
            return true()
        # Migrated history stores the legacy region prefix in idkecamatan.
        # New history rows store a masterkecamatan ID.
        old_plate = MasterWp.objekbadanno == cast(MasterWp.idwp, String)
        districts = select(MasterKecamatan.idkecamatan)
        prefixes = select(func.substr(MasterKecamatan.kdkecamatan, 1, 2))
        if self.idkabkota is not None:
            local = MasterKecamatan.idkabkota == self.idkabkota
            districts = districts.where(local)
            prefixes = prefixes.where(local)
        if requested:
            selected = func.substr(MasterKecamatan.kdkecamatan, 1, 2) == requested
            districts = districts.where(selected)
            prefixes = prefixes.where(selected)
        district = MasterHistory.idkecamatan
        legacy_code = case((district < 10, literal("0")), else_="").concat(cast(district, String))
        history_match = (
            select(case(
                (district.between(1, 99), legacy_code.in_(prefixes)),
                else_=district.in_(districts),
            ))
            .where(MasterHistory.idwp == MasterWp.idwp)
            .order_by(MasterHistory.dateupdhist.desc().nulls_last(), MasterHistory.idhistory.desc())
            .limit(1)
            .correlate(MasterWp)
            .scalar_subquery()
        )
        return case(
            (old_plate, history_match),
            else_=MasterWp.idkecamatan.in_(districts),
        )

    def _base_query(self):
        """Joined query for the assessment detail."""
        return (
            self.db.query(
                TransPenetapan,
                TransDataKohir,
                MasterWp,
                MasterFlow,
                MasterUpt,
                JnsGuna,
                MasterKabKota,
                JnsKendaraan,
                MasterUptUser,
                MasterJnsPendapatan,
            )
            .join(TransDataKohir, TransPenetapan.idkohir == TransDataKohir.idkohir)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(self._region_filter())
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(MasterUpt, TransDataKohir.idupt == MasterUpt.idupt)
            .outerjoin(JnsGuna, MasterWp.kdguna == JnsGuna.kdguna)
            .outerjoin(MasterKabKota, MasterUpt.idkabkota == MasterKabKota.idkabkota)
            .outerjoin(JnsKendaraan, MasterWp.jnskendid == JnsKendaraan.jnskendid)
            .outerjoin(AppUser, AppUser.userid == TransPenetapan.created_by)
            .outerjoin(MasterUptUser, MasterUptUser.idupt == AppUser.idupt)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == func.coalesce(MasterWpData.idjnsd, MasterWp.idjnsd))
        )

    @staticmethod
    def _to_detail_dto(pen, kohir, wp, flow, upt, guna, kabkota, jnskend, upt_user, jnspendapatan=None) -> KetetapanDetailDTO:
        data_kendaraan = {
            "jnskendid": wp.jnskendid,
            "jnskend": jnskend.jnskend if jnskend else None,
            "cylinder": wp.cylinder,
            "bbm": wp.bbm,
            "tahunbuat": wp.tahunbuat,
            "warna": wp.warna,
            "merk": wp.merk,
            "tipe": wp.tipe,
        }

        return KetetapanDetailDTO(
            idpenetapan=pen.idpenetapan,
            idkohir=pen.idkohir,
            nokohir=pen.nokohir,
            nopol=wp.objekbadanno or "-",
            pemilik=wp.namabadan or wp.namapemilik or "-",
            tglpenetapan=pen.tglpenetapan,
            tgljatuhtempo=pen.tgljatuhtempo,
            masaawal=pen.masaawal,
            masaakhir=pen.masaakhir,
            tarifpajak=pen.tarifpajak,
            denda=pen.denda or Decimal("0"),
            opsprov=pen.opsprov,
            opskota=pen.opskota,
            kdflow=pen.kdflow,
            nmflow=flow.nmflow if flow else None,
            lokasi=kabkota.akronim if kabkota else None,
            statbayar=pen.statbayar,
            nostnk=wp.nostnkb,
            norangka=wp.norangka,
            nomesin=wp.nomesin,
            nobpkb=wp.nobpkb,
            alamat=wp.alamat,
            skp=pen.nokohir,
            user_penetapan=upt_user.nmupt if upt_user else pen.created_by,
            kdrek=jnspendapatan.kdrek if jnspendapatan else None,
            nmjnspendapatan=jnspendapatan.nmjnspendapatan if jnspendapatan else None,
            data_kendaraan=data_kendaraan,
        )

    # ------------------------------------------------------------------
    # LIST
    # ------------------------------------------------------------------

    def get_ketetapan_list(
        self,
        nopol: Optional[str] = None,
        idkohir: Optional[str] = None,
        nokohir: Optional[str] = None,
        nomor_lama: Optional[str] = None,
        nama_pemilik: Optional[str] = None,
        tglpenetapan: Optional[str] = None,
        tgljatuhtempo: Optional[str] = None,
        is_match: bool = False,
        page: int = 1,
        limit: int = 30,
        kode_wilayah: Optional[str] = None,
        tglproses_awal: Optional[date] = None,
        tglproses_akhir: Optional[date] = None,
        kdgroup: Optional[str] = None,
    ) -> PaginatedResponse[KetetapanListItemDTO]:
        pkb_account, bbn_account, swd_account, pnbp_account = (
            COMPONENT_ACCOUNTS[component][0] for component in ("pkb", "bbn", "swd", "pnbp")
        )
        is_police = kdgroup in POLICE_GROUPS
        is_jr = kdgroup in {"jr", "adminjr"}
        use_registered_account = is_police or is_jr
        vehicle_accounts = (pkb_account, bbn_account)
        if is_police:
            list_accounts = (pnbp_account,)
        else:
            list_accounts = (swd_account,) if is_jr else vehicle_accounts
        registered_prefix = func.left(MasterJnsPendapatan.kdrek, 8)
        # Some grouped assessments share the PKB object even when the linked
        # detail records a different charge. Older rows can lack detail links.
        swd_detail = TransPendataanDet.transid == MasterFlow.swd
        pnbp_detail = TransPendataanDet.transid.in_((MasterFlow.stnkbaru, MasterFlow.perpanjangstnk, MasterFlow.tnkb))
        detail_prefix = case(
            (TransPendataanDet.transid == MasterFlow.pkb, pkb_account),
            (TransPendataanDet.transid.in_((MasterFlow.bbn1, MasterFlow.bbn2)), bbn_account),
            (swd_detail, swd_account),
            (pnbp_detail, pnbp_account),
        )
        first_prefix = func.min(detail_prefix)
        charge_prefix = case((first_prefix == func.max(detail_prefix), first_prefix))
        charge = (
            select(charge_prefix.label("prefix"))
            .select_from(TransPendataanDet)
            .join(MasterFlow, MasterFlow.kdflow == TransPenetapan.kdflow)
            .where(
                TransPendataanDet.idpenetapan == TransPenetapan.idpenetapan,
                TransPendataanDet.transid.not_in(("", "0")),
            )
            .correlate(TransPenetapan)
            .lateral("ketetapan_charge")
        )
        # The legacy JR and police lists filter on the assessment's registered account.
        account_prefix = registered_prefix if use_registered_account else func.coalesce(charge.c.prefix, registered_prefix)
        is_old_plate = MasterWp.objekbadanno == cast(MasterWp.idwp, String)
        nopol_display = case((is_old_plate, "nopol lama"), else_=MasterWp.objekbadanno)
        matches = (
            select(
                TransPenetapan.idpenetapan,
                TransPenetapan.idkohir,
                TransPenetapan.tglpenetapan,
                nopol_display.label("nopol"),
                func.lower(nopol_display).label("sort_nopol"),
                (literal(None, String) if use_registered_account else charge.c.prefix).label("charge_prefix"),
            )
            .select_from(TransPenetapan)
            .join(MasterWpData, MasterWpData.idwpdata == TransPenetapan.idwpdata)
            .join(MasterWp, MasterWp.idwp == MasterWpData.idwp)
            .outerjoin(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .filter(
                account_prefix.in_(list_accounts),
                MasterWp.insidentil.in_(("N", "Y", "0", "1")),
            )
        )
        if not use_registered_account:
            matches = matches.outerjoin(charge, true())

        matches = matches.filter(self._region_filter(kode_wilayah))

        if tglproses_awal or tglproses_akhir:
            start = literal(tglproses_awal or tglproses_akhir, Date)
            end = literal(tglproses_akhir or tglproses_awal, Date)
            # Cast the day boundaries in the same session timezone as updated_at::date.
            matches = matches.filter(
                TransPenetapan.updated_at >= cast(start, DateTime(timezone=True)),
                TransPenetapan.updated_at < cast(end + 1, DateTime(timezone=True)),
            )

        if nopol:
            plate = MasterWp.objekbadanno
            displayed_plate = nopol_display
            if use_registered_account:
                plate_separators = " .,-/"
                nopol = nopol.translate(str.maketrans("", "", plate_separators))
                plate = func.translate(plate, plate_separators, "")
                displayed_plate = func.translate(displayed_plate, plate_separators, "")
            if is_match:
                matches = matches.filter(or_(plate == nopol, displayed_plate == nopol))
            elif nopol:
                matches = matches.filter(or_(plate.ilike(f"%{nopol}%"), displayed_plate.ilike(f"%{nopol}%")))
            else:
                matches = matches.filter(False)

        if nomor_lama:
            if is_match:
                matches = matches.filter(MasterWp.nopollama == nomor_lama)
            else:
                matches = matches.filter(MasterWp.nopollama.ilike(f"%{nomor_lama}%"))

        if nama_pemilik:
            if is_match:
                matches = matches.filter(
                    or_(
                        MasterWp.namabadan == nama_pemilik,
                        MasterWp.namapemilik == nama_pemilik,
                    )
                )
            else:
                matches = matches.filter(
                    or_(
                        MasterWp.namabadan.ilike(f"%{nama_pemilik}%"),
                        MasterWp.namapemilik.ilike(f"%{nama_pemilik}%"),
                    )
                )

        if idkohir:
            matches = matches.filter(TransPenetapan.idkohir == idkohir)

        if nokohir:
            if is_match:
                matches = matches.filter(TransPenetapan.nokohir == nokohir)
            else:
                matches = matches.filter(TransPenetapan.nokohir.ilike(f"%{nokohir}%"))

        if tglpenetapan:
            matches = matches.filter(TransPenetapan.tglpenetapan == tglpenetapan)

        if tgljatuhtempo:
            matches = matches.filter(TransPenetapan.tgljatuhtempo == tgljatuhtempo)

        # The count and page share the filtered assessments, including charge classification.
        matched = matches.cte("ketetapan_matches").prefix_with("MATERIALIZED")
        total = select(func.count().label("total")).select_from(matched).subquery()
        vwvjr = case(
            (TransDataKohir.idkohir.is_(None), None),
            (TransDataKohir.validjr.is_(None), "Belum"),
            else_="Valid",
        ).label("vwvjr")
        vwvpol = case(
            (TransDataKohir.idkohir.is_(None), None),
            (TransDataKohir.validpol.is_(None), "Belum"),
            else_="Valid",
        ).label("vwvpol")
        validation_order = (vwvpol, vwvjr) if is_police else (vwvjr, vwvpol)
        page_rows = (
            select(matched, vwvjr, vwvpol)
            .outerjoin(TransDataKohir, TransDataKohir.idkohir == matched.c.idkohir)
            .order_by(
                *(validation.asc().nulls_first() for validation in validation_order),
                matched.c.sort_nopol.asc().nulls_first(),
                matched.c.tglpenetapan.asc().nulls_first(),
                matched.c.idpenetapan,
            )
            .offset((page - 1) * limit)
            .limit(limit)
            .subquery("ketetapan_page")
        )

        # The view and related-account lookup supply display fields for the selected page.
        omzet = PENETAPAN_OMZET.c
        registered_prefix = func.left(omzet.koderek, 8)
        account_prefix = func.coalesce(page_rows.c.charge_prefix, registered_prefix)
        related_account = (
            select(MasterJnsPendapatan.kdrek, MasterJnsPendapatan.nmjnspendapatan)
            .select_from(MasterWpData)
            .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
            .where(
                MasterWpData.idwp == omzet.wpid,
                page_rows.c.charge_prefix.is_distinct_from(registered_prefix),
                func.left(MasterJnsPendapatan.kdrek, 8) == page_rows.c.charge_prefix,
                page_rows.c.charge_prefix.in_(list_accounts),
            )
            .order_by(
                (func.substr(MasterJnsPendapatan.kdrek, 9) == func.substr(omzet.koderek, 9)).desc(),
                MasterWpData.idwpdata,
            )
            .limit(1)
            .correlate(PENETAPAN_OMZET, page_rows)
            .lateral("ketetapan_related_account")
        )
        account_changed = page_rows.c.charge_prefix.is_not(None) & page_rows.c.charge_prefix.is_distinct_from(registered_prefix)
        account_code = case(
            (account_changed, func.coalesce(related_account.c.kdrek, page_rows.c.charge_prefix)),
            else_=omzet.koderek,
        )
        display_prefix = account_prefix
        master_revenue_name = (
            select(MasterJnsPendapatan.nmjnspendapatan)
            .where(func.left(MasterJnsPendapatan.kdrek, 8) == display_prefix)
            .order_by(
                (func.substr(MasterJnsPendapatan.kdrek, 9) == func.substr(omzet.koderek, 9)).desc(),
                (MasterJnsPendapatan.kdrek == display_prefix).desc(),
                MasterJnsPendapatan.idjnsd,
            )
            .limit(1)
            .correlate(PENETAPAN_OMZET, page_rows)
            .scalar_subquery()
        )
        revenue_name = case(
            (display_prefix == registered_prefix, func.coalesce(omzet.jenis, master_revenue_name)),
            (display_prefix == account_prefix, func.coalesce(related_account.c.nmjnspendapatan, master_revenue_name)),
            else_=master_revenue_name,
        )
        if use_registered_account:
            account_code = omzet.koderek
            revenue_name = omzet.jenis
        denda = func.coalesce(omzet.denda, 0)
        payment_label = case(
            (omzet.statbayar == "1", "Lunas"),
            ((omzet.statbayar == "0") & (omzet.jbayar > 0), "Bayar"),
            (omzet.jbayar > 0, omzet.n_ispaid),
            else_=omzet.jatuhtempo,
        )
        statement = (
            select(
                total.c.total,
                page_rows.c.idpenetapan,
                omzet.idkohir,
                omzet.nokohir,
                page_rows.c.nopol,
                JnsGuna.guna.label("tnk"),
                func.coalesce(func.nullif(omzet.namabadan, ""), func.nullif(omzet.namapemilik, ""), "-").label("pemilik"),
                revenue_name.label("jenis"),
                omzet.tglpenetapan,
                omzet.tgljatuhtempo,
                omzet.nmlokasikend.label("lokasi"),
                denda.label("denda"),
                account_code.label("koderek"),
                page_rows.c.vwvjr,
                page_rows.c.vwvpol,
                omzet.vwplat,
                case((omzet.vwplat == "K", "U"), (omzet.vwplat == "H", "P"), else_="M").label("urplat"),
                case((omzet.vwplat == "H", "Pribadi"), (omzet.vwplat == "M", "Merah"), else_="Umum").label("nmplat"),
                payment_label.label("jt"),
                func.coalesce((omzet.vwplat == "K") & (account_prefix == swd_account), False).label("highlight_umum"),
            )
            .select_from(total)
            .outerjoin(page_rows, true())
            .outerjoin(PENETAPAN_OMZET, omzet.idpenetapan == page_rows.c.idpenetapan)
            .outerjoin(JnsGuna, JnsGuna.kdguna == omzet.vwguna)
            .order_by(
                *(page_rows.c[validation.name].asc().nulls_first() for validation in validation_order),
                page_rows.c.sort_nopol.asc().nulls_first(),
                page_rows.c.tglpenetapan.asc().nulls_first(),
                page_rows.c.idpenetapan,
            )
        )
        if not use_registered_account:
            statement = statement.outerjoin(related_account, true())
        rows = self.db.execute(statement).all()
        items = [KetetapanListItemDTO.model_validate(row._mapping) for row in rows if row.idpenetapan is not None]
        return PaginatedResponse(total=rows[0].total, page=page, limit=limit, data=items)

    # ------------------------------------------------------------------
    # DETAIL
    # ------------------------------------------------------------------

    def get_ketetapan_detail(
        self, idpenetapan: int, *, kdgroup: str | None = None,
    ) -> Optional[KetetapanDetailDTO]:
        row = (
            self._base_query()
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not row:
            return None
        if kdgroup is None:
            return self._to_detail_dto(*row)

        role_component = "swd" if kdgroup in {"jr", "adminjr"} else "pnbp" if kdgroup in POLICE_GROUPS else None
        candidates = [row]
        if role_component:
            candidates.extend(
                self._base_query().filter(
                    TransPenetapan.idkohir == row[0].idkohir,
                    TransPenetapan.idpenetapan != idpenetapan,
                ).order_by(TransPenetapan.idpenetapan).all()
            )
        details = defaultdict(list)
        linked_details = select(
            TransPendataanDet.idpenetapan, TransPendataanDet.transid, TransPendataanDet.tarifpajak,
        ).where(
            TransPendataanDet.idpenetapan.in_([candidate[0].idpenetapan for candidate in candidates]),
            TransPendataanDet.transid.not_in(("", "0")),
        )
        for detail in self.db.execute(linked_details):
            details[detail.idpenetapan].append(detail)

        for candidate in candidates:
            pen, _, wp, flow = candidate[:4]
            revenue = candidate[-1]
            account = revenue.kdrek if revenue else None
            linked = details[pen.idpenetapan]
            components = assessment_components(flow, account, {detail.transid for detail in linked})
            if role_component:
                if role_component not in components:
                    continue
                component = role_component
            else:
                vehicle_components = components & {"pkb", "bbn"}
                if not vehicle_components:
                    return self._to_detail_dto(*candidate)
                registered = assessment_components(None, account, set()) & vehicle_components
                component = next(iter(registered), "pkb" if "pkb" in vehicle_components else "bbn")

            detail = self._to_detail_dto(*candidate)
            prefix, name = COMPONENT_ACCOUNTS[component]
            if (account or "")[:8] != prefix:
                related = self.db.execute(
                    select(MasterJnsPendapatan.kdrek, MasterJnsPendapatan.nmjnspendapatan)
                    .select_from(MasterWpData)
                    .join(MasterJnsPendapatan, MasterJnsPendapatan.idjnsd == MasterWpData.idjnsd)
                    .where(MasterWpData.idwp == wp.idwp, MasterJnsPendapatan.kdrek.like(f"{prefix}%"))
                    .order_by(
                        (func.substr(MasterJnsPendapatan.kdrek, 9) == (account or "")[8:]).desc(),
                        MasterWpData.idwpdata,
                    )
                    .limit(1)
                ).first()
                detail.kdrek, detail.nmjnspendapatan = related if related else (prefix, name)

            if len(components) > 1:
                detail.tarifpajak = self._mixed_component_principal(pen, flow, linked, components, component)
                detail.denda = None if pen.denda else ZERO
                if len(components & {"pkb", "bbn"}) > 1:
                    detail.opsprov = detail.opskota = None
            if role_component:
                detail.opsprov = detail.opskota = ZERO
            return detail

        # A PKB/BBN fallback is available for validation, with no charge for this role.
        detail = self._to_detail_dto(*row)
        detail.kdrek = detail.nmjnspendapatan = None
        detail.tarifpajak = detail.denda = detail.opsprov = detail.opskota = ZERO
        return detail

    @staticmethod
    def _mixed_component_principal(pen, flow, details, components: set[str], component: str) -> Decimal | None:
        vehicle_components = components & {"pkb", "bbn"}
        vehicle_principal = (pen.opsprov or ZERO) + (pen.opskota or ZERO)
        if vehicle_components and not ZERO < vehicle_principal <= pen.tarifpajak:
            return None
        if component in vehicle_components:
            return vehicle_principal if len(vehicle_components) == 1 else None

        other_principal = pen.tarifpajak - vehicle_principal
        if len(components - vehicle_components) == 1:
            return other_principal

        swd = sum((detail.tarifpajak for detail in details if detail.transid == flow.swd), ZERO)
        pnbp = sum((detail.tarifpajak for detail in details if detail.transid in (
            flow.stnkbaru, flow.perpanjangstnk, flow.tnkb,
        )), ZERO)
        # Imported detail amounts can hold a tariff base. Use them only if they reconcile.
        if swd + pnbp == other_principal:
            return swd if component == "swd" else pnbp
        return None

    def _calculate_denda(
        self, idpenetapan: int, tgl_hitung: date, *, component: str | None = None, principal: Decimal | None = None,
    ) -> tuple[dict[str, Decimal], DendaTariffContext]:
        row = (
            self.db.query(TransPenetapan, MasterWp, MasterFlow, JnsPlat, MasterJnsPendapatan.kdrek)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .filter(self._region_filter())
            .outerjoin(MasterFlow, TransPenetapan.kdflow == MasterFlow.kdflow)
            .outerjoin(JnsPlat, MasterWp.kdplat == JnsPlat.kdplat)
            .outerjoin(MasterJnsPendapatan, MasterWpData.idjnsd == MasterJnsPendapatan.idjnsd)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not row:
            raise NotFoundError("Ketetapan", idpenetapan)

        pen, wp, flow, plate, account = row
        if pen.tgljatuhtempo and tgl_hitung < pen.tgljatuhtempo:
            raise HTTPException(422, "Tanggal perhitungan denda mendahului jatuh tempo.")
        detail_tariffs = (
            select(TransPendataanDet.transid, MasterTarif.bobot, JnsUmum.nmumum)
            .select_from(TransPendataanDet)
            .outerjoin(MasterTarif, MasterTarif.idtarif == TransPendataanDet.usahaid)
            .outerjoin(JnsUmum, JnsUmum.kdumum == MasterTarif.kdumum)
            .order_by(TransPendataanDet.nourut, TransPendataanDet.idpendataandet)
        )
        details = self.db.execute(detail_tariffs.where(TransPendataanDet.idpenetapan == pen.idpenetapan)).all()
        if not details and pen.nokohir:
            # Imported detail rows can have only NoKohir. Also match the
            # tax object so another vehicle's detail cannot supply the tariff.
            details = self.db.execute(
                detail_tariffs.join(TransPendataan, TransPendataan.idpendataan == TransPendataanDet.idpendataan)
                .where(
                    TransPendataanDet.idpenetapan.is_(None),
                    TransPendataanDet.nokohir == pen.nokohir,
                    TransPendataan.idwpdata == pen.idwpdata,
                )
            ).all()

        first_detail = next((
            detail for detail in details
            if component is None or component in assessment_components(flow, None, {detail.transid})
        ), None)
        vehicle_plate = plate if component != "swd" else None
        context = DendaTariffContext(
            bobot=first_detail.bobot if first_detail else None,
            jnsumum=(first_detail.nmumum if first_detail else None) or "DUmOrg",
            opsdnumpkb=vehicle_plate.opsdnumpkb if vehicle_plate else None,
            opsdnumbbn=vehicle_plate.opsdnumbbn if vehicle_plate else None,
            dnumpkb=vehicle_plate.dnumpkb if vehicle_plate else None,
            dnumbbn=vehicle_plate.dnumbbn if vehicle_plate else None,
            dumorg=plate.dumorg if plate else None,
            dumbrg=plate.dumbrg if plate else None,
            thnawal=pen.masaawal.year if pen.masaawal else None,
        )
        components = assessment_components(flow, account, {detail.transid for detail in details})
        if not components and flow:
            components = {name for name in ("pkb", "swd") if getattr(flow, name) not in (None, "", "0")}

        penalties: dict[str, Decimal] = {}
        vehicle_taxes = components & {"pkb", "bbn"}
        if component is not None:
            vehicle_taxes &= {component}
        if vehicle_taxes:
            if plate is None:
                raise UnprocessableEntityError(
                    {"kdplat": "Tarif pajak untuk jenis plat kendaraan belum tersedia."}
                )
            # Each assessment has one principal. If older data shares it
            # between multiple linked codes, use the registered vehicle tax.
            registered_taxes = assessment_components(None, account, set()) & vehicle_taxes
            tax = next(iter(registered_taxes), "pkb" if "pkb" in vehicle_taxes else "bbn")
            uses_opsen = context.thnawal is not None and context.thnawal >= OPSEN_START_YEAR
            if tax == "bbn":
                rate = plate.opsdnumbbn if uses_opsen else plate.dnumbbn
            else:
                rate = plate.opsdnumpkb if uses_opsen else plate.dnumpkb
            penalties[tax] = TaxCalculator.calculate_assessed_tax_penalty(
                principal if principal is not None else pen.tarifpajak,
                rate, pen.masaawal or pen.tgljatuhtempo, tgl_hitung,
            )

        if "swd" in components and component in (None, "swd"):
            swd_principal = principal if principal is not None else pen.tarifpajak
            if principal is None and components != {"swd"}:
                years = (
                    max(1, pen.masaakhir.year - pen.masaawal.year)
                    if pen.masaakhir and pen.masaawal else 1
                )
                swd_principal = TaxCalculator.calculate_swdkllj(
                    self.tax_tariff_queries.get_swdkllj_tariff(wp), Decimal(years), 0,
                )
            overdue_days, _ = TaxCalculator.get_overdue_period(wp.sdstnk, pen.tgljatuhtempo, tgl_hitung)
            penalties["swd"] = max(ZERO, TaxCalculator.calculate_swdkllj_penalty(swd_principal, overdue_days))
        return penalties, context

    def calculate_denda(
        self, idpenetapan: int, tgl_hitung: date, *, kdgroup: str | None = None,
    ) -> CalculateAssessmentDendaResponse:
        component = None
        principal = None
        if kdgroup is not None:
            detail = self.get_ketetapan_detail(idpenetapan, kdgroup=kdgroup)
            if not detail:
                raise NotFoundError("Ketetapan", idpenetapan)
            idpenetapan = detail.idpenetapan
            component = next(iter(assessment_components(None, detail.kdrek, set())), None)
            principal = detail.tarifpajak
            if component in (None, "pnbp") or principal == ZERO:
                return CalculateAssessmentDendaResponse(
                    idpenetapan=idpenetapan, tgl_hitung=tgl_hitung, denda=ZERO,
                    tarif=DendaTariffContext(thnawal=detail.masaawal.year if detail.masaawal else None),
                )
            if component in ("pkb", "bbn") and principal is None:
                raise UnprocessableEntityError({"tarifpajak": "Pokok pajak komponen tidak tersedia."})

        penalties, context = self._calculate_denda(idpenetapan, tgl_hitung, component=component, principal=principal)
        return CalculateAssessmentDendaResponse(
            idpenetapan=idpenetapan, tgl_hitung=tgl_hitung, denda=sum(penalties.values(), ZERO), tarif=context,
        )

    def calculate_denda_pkb(
        self, idpenetapan: int, tgl_hitung: date
    ) -> CalculateDendaResponse:
        penalties, _ = self._calculate_denda(idpenetapan, tgl_hitung)
        return CalculateDendaResponse(
            idpenetapan=idpenetapan,
            tgl_hitung=tgl_hitung,
            denda=penalties.get("pkb", ZERO) + penalties.get("bbn", ZERO),
        )

    def calculate_denda_swd(
        self, idpenetapan: int, tgl_hitung: date
    ) -> CalculateDendaResponse:
        penalties, _ = self._calculate_denda(idpenetapan, tgl_hitung)
        return CalculateDendaResponse(
            idpenetapan=idpenetapan,
            tgl_hitung=tgl_hitung,
            denda=penalties.get("swd", ZERO),
        )

    # ------------------------------------------------------------------
    # UPDATE DENDA
    # ------------------------------------------------------------------

    def _check_region(self, idpenetapan):
        if self.idkabkota is not None and not self.db.scalar(
            select(TransPenetapan.idpenetapan)
            .join(MasterWpData, TransPenetapan.idwpdata == MasterWpData.idwpdata)
            .join(MasterWp, MasterWpData.idwp == MasterWp.idwp)
            .where(TransPenetapan.idpenetapan == idpenetapan, self._region_filter())
        ):
            raise NotFoundError("Ketetapan", idpenetapan)

    def update_denda(
        self,
        idpenetapan: int,
        denda: Decimal,
        tgldenda: date,
        keterangan: Optional[str] = None,
        current_user: str = "",
        *,
        kenaikan: Optional[Decimal] = None,
        jmlkurangbayar: Optional[Decimal] = None,
        penagih: Optional[str] = None,
    ) -> UpdateDendaResponse:
        self._check_region(idpenetapan)
        pen = self.db.get(TransPenetapan, idpenetapan, with_for_update=True, populate_existing=True)
        if not pen:
            raise NotFoundError("Ketetapan", idpenetapan)
        if pen.statbayar not in (None, "", "0", "N"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Denda cannot be updated: SKP has already been paid.",
            )

        kohir = self.db.get(TransDataKohir, pen.idkohir, with_for_update=True, populate_existing=True)
        if not kohir:
            raise NotFoundError("TransDataKohir", pen.idkohir)

        if isinstance(tgldenda, datetime) and tgldenda.tzinfo:
            tgldenda = tgldenda.astimezone(ZoneInfo("Asia/Jakarta"))
        fine_date = tgldenda.date() if isinstance(tgldenda, datetime) else tgldenda
        if denda and pen.tgljatuhtempo and (
            fine_date < pen.tgljatuhtempo or (pen.tglpenetapan and pen.tgljatuhtempo < pen.tglpenetapan)
        ):
            raise HTTPException(422, "Urutan tanggal penetapan, jatuh tempo dan denda tidak valid.")

        kdgroup = normalize_kdgroup_optional(
            self.db.scalar(select(AppUser.kdgroup).where(AppUser.userid == current_user))
        )
        zero = Decimal("0")
        tarifpajak = pen.tarifpajak or zero
        opsprov = pen.opsprov or zero
        opskota = pen.opskota or zero
        dendaopsprov = dendaopskota = zero
        if denda and opsprov + opskota:
            if not tarifpajak:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Tarif pajak is required to split denda opsen.",
                )
            dendaopsprov = (opsprov * denda / tarifpajak).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
            dendaopskota = denda - dendaopsprov

        now = datetime.now()
        tanggal = fine_date
        pen.denda = denda
        pen.kenaikan = kenaikan if kenaikan is not None else (pen.kenaikan or zero)
        pen.jmlkurangbayar = (
            jmlkurangbayar if jmlkurangbayar is not None
            else tarifpajak + denda + pen.kenaikan - (pen.jmlbayar or zero)
        )
        pen.dendaopsprov = dendaopsprov
        pen.dendaopskota = dendaopskota
        pen.tglkurangbayar = tanggal
        pen.updated_by = current_user
        pen.updated_at = now
        pen.status = RecordStatus.ACTIVE.value

        kohir.tglkurangbayar = tanggal
        if keterangan is not None:
            kohir.keterangan = keterangan
        if penagih is not None:
            kohir.penagih = penagih
        if kdgroup in POLICE_GROUPS:
            kohir.validpol = "1"
            kohir.validpolby = current_user
        elif kdgroup == "jr":
            kohir.validjr = "1"
            kohir.validjrby = current_user
        kohir.updated_by = current_user
        kohir.updated_at = now

        try:
            self.db.commit()
        except SQLAlchemyError:
            self.db.rollback()
            raise

        return UpdateDendaResponse(idpenetapan=idpenetapan, denda=denda)

    def update_denda_pkb(
        self,
        idpenetapan: int,
        denda: Decimal,
        tgldenda: date,
        keterangan: Optional[str] = None,
        current_user: str = "",
        *,
        kenaikan: Optional[Decimal] = None,
        jmlkurangbayar: Optional[Decimal] = None,
        penagih: Optional[str] = None,
    ) -> UpdateDendaResponse:
        return self.update_denda(
            idpenetapan, denda, tgldenda, keterangan, current_user,
            kenaikan=kenaikan, jmlkurangbayar=jmlkurangbayar, penagih=penagih,
        )

    # ------------------------------------------------------------------
    # DELETE
    # ------------------------------------------------------------------

    def delete_ketetapan(self, idpenetapan: int, current_user: str) -> None:
        self._check_region(idpenetapan)
        pen = (
            self.db.query(TransPenetapan)
            .filter(TransPenetapan.idpenetapan == idpenetapan)
            .first()
        )
        if not pen:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Ketetapan not found.",
            )
        if pen.statbayar and pen.statbayar not in ("0", "N"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot delete: SKP has already been paid.",
            )

        wp = self.db.scalar(select(MasterWp).join(
            TransDataKohir, TransDataKohir.idwp == MasterWp.idwp,
        ).where(TransDataKohir.idkohir == pen.idkohir).with_for_update(of=MasterWp))
        kohir = self.db.get(TransDataKohir, pen.idkohir, with_for_update=True)
        assessments = self.db.scalars(
            select(TransPenetapan)
            .where(TransPenetapan.idkohir == pen.idkohir)
            .order_by(TransPenetapan.idpenetapan)
            .with_for_update()
        ).all()
        if any(
            (row.statbayar and row.statbayar not in ("0", "N"))
            or row.jmlbayar is not None
            or row.tglbayar is not None
            for row in assessments
        ):
            raise HTTPException(status.HTTP_409_CONFLICT, "Cannot delete an SKP with a payment.")

        now = datetime.now(timezone.utc)
        # Surat Tagihan is keyed by vehicle and tax period in the new schema.
        if kohir and kohir.masaawal and kohir.masaakhir and self.db.scalar(
            select(TransPenagihan.idpenagihan).where(
                TransPenagihan.idwp == kohir.idwp,
                func.date(TransPenagihan.masaawal) == kohir.masaawal,
                func.date(TransPenagihan.masaakhir) == kohir.masaakhir,
                or_(TransPenagihan.status.is_(None), TransPenagihan.status != "06"),
            ).limit(1)
        ) is not None:
            raise HTTPException(409, "Hapus surat tagihan untuk periode ini terlebih dahulu.")
        assessment_ids = {assessment.idpenetapan for assessment in assessments}
        nokohir_values = {assessment.nokohir for assessment in assessments if assessment.nokohir}
        detail_filter = [TransPendataanDet.idpenetapan.in_(assessment_ids)]
        if nokohir_values:
            detail_filter.append(TransPendataanDet.nokohir.in_(nokohir_values))
        details = self.db.scalars(
            select(TransPendataanDet).where(or_(*detail_filter)).with_for_update()
        ).all()

        pendataan_ids = {
            pendataan.idpendataan
            for assessment in assessments
            if (pendataan := assessment_pendataan(self.db, assessment)) is not None
        }
        pendataan_ids.update(detail.idpendataan for detail in details)
        pendataan = self.db.scalars(
            select(TransPendataan)
            .where(TransPendataan.idpendataan.in_(pendataan_ids))
            .with_for_update()
        ).all() if pendataan_ids else []
        wpdata_ids = lock_pendataan_wpdata(
            self.db, [row.idpendataan for row in pendataan]
        ) if pendataan else []

        try:
            self._archive_deleted_ketetapan(
                assessments, pendataan, details, current_user=current_user, now=now,
            )
            for detail in details:
                self.db.delete(detail)
            self.db.flush()
            for row in pendataan:
                self.db.delete(row)
            self.db.flush()
            if wpdata_ids:
                self.db.execute(
                    update(MasterWpData)
                    .where(
                        MasterWpData.idwpdata.in_(wpdata_ids),
                        MasterWpData.tglpendataan.is_not(None),
                        ~wpdata_has_pendataan(),
                    )
                    .values(tglpendataan=None, updated_at=now, updated_by=current_user)
                )
            for assessment in assessments:
                self.db.delete(assessment)
            self.db.flush()
            if kohir:
                if wp:
                    self._restore_last_skp(wp, kohir, current_user, now)
                self.db.delete(kohir)
            self.db.commit()
        except Exception:
            self.db.rollback()
            raise

    def _archive_deleted_ketetapan(
        self,
        assessments: list[TransPenetapan],
        pendataan: list[TransPendataan],
        details: list[TransPendataanDet],
        *,
        current_user: str,
        now: datetime,
    ) -> None:
        archived_pendataan = {
            row.idpendataan: TransHistPendataan(
                idpendataan=row.idpendataan,
                spt=row.spt,
                idwpdata=row.idwpdata,
                tglpendataan=row.tglpendataan,
                masaawal=row.masaawal,
                masaakhir=row.masaakhir,
                uruttgl=row.uruttgl,
                jmlomzetawal=row.jmlomzetawal,
                tarifpjk=row.tarifpjk,
                idupt=row.idupt,
                kdflow=row.kdflow,
                status=LEGACY_STATUS_ACTIVE,
                created_at=row.created_at,
                created_by=row.created_by,
                updated_at=row.updated_at,
                updated_by=row.updated_by,
                histid="skp",
                archived_at=now,
                archived_by=current_user,
            )
            for row in pendataan
        }
        self.db.add_all(archived_pendataan.values())
        self.db.flush()
        self.db.add_all([
            TransHistPendataanDet(
                idhistpendataan=archived_pendataan[detail.idpendataan].idhistpendataan,
                idpenetapan=detail.idpenetapan,
                nourut=detail.nourut,
                nokohir=detail.nokohir,
                lokasi=detail.lokasi,
                transid=detail.transid,
                ket1=detail.ket1,
                usahaid=detail.usahaid,
                tarifpajak=detail.tarifpajak,
                status=detail.status,
                created_at=detail.created_at,
                created_by=detail.created_by,
                updated_at=detail.updated_at,
                updated_by=detail.updated_by,
                histid="skp",
                archived_at=now,
                archived_by=current_user,
            )
            for detail in details
            if detail.idpendataan in archived_pendataan
        ])
        assessment_columns = set(TransHistPenetapan.__table__.columns.keys()).intersection(
            TransPenetapan.__table__.columns.keys()
        )
        self.db.add_all([
            TransHistPenetapan(**{
                column: LEGACY_STATUS_ACTIVE if column == "status" else getattr(assessment, column)
                for column in assessment_columns
            })
            for assessment in assessments
        ])
        self.db.flush()

    def _restore_last_skp(self, wp: MasterWp, deleted: TransDataKohir, current_user: str, now: datetime) -> None:
        previous = self.db.scalar(
            select(TransDataKohir).where(TransDataKohir.idwp == wp.idwp, TransDataKohir.idkohir != deleted.idkohir)
            .order_by(TransDataKohir.masaakhir.desc().nulls_last(), TransDataKohir.idkohir.desc()).limit(1)
        )
        if previous:
            skp, tgl, awal, akhir = f"{previous.idkohir:08d}", previous.tglpenetapan, previous.masaawal, previous.masaakhir
        else:
            history = self.db.scalar(select(MasterHistory)
                .where(MasterHistory.idwp == wp.idwp, MasterHistory.kdhist == "sk1")
                .order_by(MasterHistory.idhistory).limit(1))
            if history is None:
                wp.lastskp = wp.tglskp = wp.awalskp = wp.akhirskp = None
                return
            skp, tgl, awal, akhir = history.lastskp, history.tglskp, history.awalskp, history.akhirskp
        record_skp_change(self.db, wp, skp=skp, tgl=tgl, awal=awal, akhir=akhir,
                          current_user=current_user, now=now, before_code="sk3")
