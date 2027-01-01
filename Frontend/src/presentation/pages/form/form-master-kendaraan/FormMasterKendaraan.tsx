import React, { useEffect, useRef, useState } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { ChevronLeft, FastForward, Loader2 } from "lucide-react";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { getErrorMessage } from "../../../../shared/helpers";
import {
  getStoredAuth,
  getStoredUserId,
  USER_STORAGE_KEY,
} from "../../../../Api/appuser";
import {
  masterKabKotaApi,
  type MasterKabKota,
} from "../../../../Api/masterkabkota";
import {
  jnsKendaraanApi,
  type JnsKendaraan,
} from "../../../../Api/jnskendaraan";
import { jnsModelApi, type JnsModel } from "../../../../Api/jnsmodel";
import { masterMerkApi, type MasterMerk } from "../../../../Api/mastermerk";
import { masterKtpApi } from "../../../../Api/masterktp";
import { jnsMilikApi, type JnsMilik } from "../../../../Api/jnsmilik";
import { jnsGunaApi, type JnsGuna } from "../../../../Api/jnsguna";
import {
  masterKecamatanApi,
  type MasterKecamatan,
} from "../../../../Api/masterkecamatan";
import {
  masterKelurahanApi,
  type MasterKelurahan,
} from "../../../../Api/masterkelurahan";
import { masterRtApi, type MasterRt } from "../../../../Api/masterrt";
import { masterRwApi, type MasterRw } from "../../../../Api/masterrw";
import { masterWpApi, type MasterWp } from "../../../../Api/masterwp";
import {
  formatNopol,
  masterWpDummyApi,
  parseNopol,
  type MasterWpDraft,
} from "../../../../Api/masterwpDummy";
import { simeriPendaftaranApi } from "../../../../Api/simeriPendaftaran";
import {
  masterJnsPendapatanApi,
  type MasterJnsPendapatan,
} from "../../../../Api/masterjnspendapatan";
import { AppDialog, SavingOverlay } from "../../../../shared/ui";

const useDummy = false;
const getAuditUserid = () =>
  useDummy ? "dummy" : (getStoredUserId() ?? "dummy");
const getSavedNopolsStorageKey = () => {
  if (typeof window === "undefined") return null;
  const userid = window.sessionStorage.getItem(USER_STORAGE_KEY);
  if (!userid || !userid.trim()) return null;
  return `masterwp:saved-nopols:${userid.trim()}`;
};

const loadSavedNopols = (storageKey: string | null): Set<string> => {
  if (typeof window === "undefined" || !storageKey) return new Set<string>();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set<string>(
      parsed.filter(
        (item): item is string =>
          typeof item === "string" && item.trim() !== "",
      ),
    );
  } catch {
    return new Set<string>();
  }
};

const persistSavedNopols = (storageKey: string | null, value: Set<string>) => {
  if (typeof window === "undefined" || !storageKey) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(value)));
  } catch {
    return;
  }
};

const todayDate = () => new Date().toISOString().slice(0, 10);

const addYearsToIsoDate = (isoDate: string, years: number) => {
  const [year, month, day] = isoDate.split("-").map((value) => Number(value));
  if (!year || !month || !day) return "";

  const targetYear = year + years;
  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, month, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, month - 1, clampedDay))
    .toISOString()
    .slice(0, 10);
};

const withAutoStnkPeriod = (draft: MasterWpDraft): MasterWpDraft => {
  const start =
    typeof draft.tglstnk === "string" && draft.tglstnk.trim() !== ""
      ? draft.tglstnk
      : null;
  if (!start) return draft;
  return { ...draft, sdstnk: addYearsToIsoDate(start, 5) };
};

const toNumberOrZero = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return 0;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toNullableNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "number")
    return Number.isFinite(value) && value !== 0 ? value : null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "" || trimmed === "0") return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed !== 0 ? parsed : null;
  }
  return null;
};

const getJnsPendapatanLabel = (item: MasterJnsPendapatan) =>
  item.nmjnspendapatan?.trim()
    ? item.nmjnspendapatan.trim()
    : `Jenis Pajak (${item.idjnsd})`;

const createDummyDraft = (parsed: {
  kodepolisi: string;
  objekbadanno: string;
  kodelokasi: string;
}): MasterWpDraft => {
  const formatted = formatNopol(parsed);
  const today = todayDate();

  return {
    kodepolisi: parsed.kodepolisi,
    objekbadanno: parsed.objekbadanno,
    kodelokasi: parsed.kodelokasi,

    namabadan: `DUMMY BADAN ${formatted}`,
    namapemilik: `DUMMY PEMILIK ${formatted}`,
    nikpemilik: `3201${parsed.objekbadanno.padStart(12, "0")}`.slice(0, 16),
    idktp: toNumberOrZero(parsed.objekbadanno),
    pekerjaan: "KARYAWAN SWASTA",
    alamat: `DUMMY ALAMAT ${formatted}`,
    telepon: "081234567890",
    fax: "-",
    idkecamatan: 1,
    idkelurahan: 1,
    idrt: 1,
    idrw: 1,

    idklasifikasi: "01",
    insidentil: "0",
    kdplat: "H",
    putih: "1",
    nopollama: `${formatted}LAMA`,
    tgldaftar: today,
    tglsah: today,

    jnskendid: "PKB E Sepeda Motor Roda Dua (Pribadi)",
    merk: "HONDA",
    tipe: "BEAT",
    warna: "HITAM",
    kendke: 1,
    tahunbuat: 2020,
    cylinder: 150,
    bbm: "BENSIN",
    idlokasi: "01",
    kdmilik: "01",
    tglskp: today,
    lastskp: `SKP-${formatted}`,
    norangka: `NRK-${formatted}`,
    nomesin: `MSN-${formatted}`,

    nodaftar: `DFT-${formatted}`,
    nobpkb: `BPKB-${formatted}`,
    daftarstnk: `REG-${formatted}`,
    nostnkb: `STNK-${formatted}`,
    tglstnk: today,
    sdstnk: addYearsToIsoDate(today, 5),

    idgroupusaha: "01",
    created_by: "dummy",
    updated_by: "dummy",
  };
};

const createEmptyDraft = (parsed?: {
  kodepolisi: string;
  objekbadanno: string;
  kodelokasi: string;
}): MasterWpDraft => {
  const fallback = { kodepolisi: "", objekbadanno: "", kodelokasi: "" };
  const resolved = parsed ?? fallback;
  const formatted = parsed ? formatNopol(parsed) : "";
  const today = todayDate();

  return {
    kodepolisi: resolved.kodepolisi,
    objekbadanno: formatted,
    kodelokasi: resolved.kodelokasi,
    tgldaftar: today,
    tglsah: today,
    kdplat: "H",
    putih: "1",
    insidentil: "0",
    created_by: getAuditUserid(),
    updated_by: getAuditUserid(),
  };
};

const dummySavedNopolsSession = new Set<string>();

const toApiPayload = (draft: MasterWpDraft): Omit<MasterWp, "idwp"> => {
  const idmerkVal = toNullableNumber(draft.idmerk ?? (draft as { idmerek?: unknown }).idmerek);
  return {
    objekbadanno: formatNopol(draft),
    namabadan: draft.namabadan ?? "",
    insidentil: draft.insidentil ?? "0",
    nopollama: draft.nopollama ?? "",
    kdplat: draft.kdplat ?? "",
    idgroupusaha: draft.idgroupusaha ?? "",
    kodepolisi: draft.kodepolisi ?? "",
    kodelokasi: draft.kodelokasi ?? "",
    idbadan: toNullableNumber(draft.idbadan),
    idklasifikasi: draft.idklasifikasi ?? "",
    idlokasi: draft.idlokasi ?? "",
    alamat: draft.alamat ?? "",
    idjnsd:
      typeof draft.idjnsd === "string" && draft.idjnsd.trim() !== ""
        ? draft.idjnsd.trim()
        : null,
    modelid:
      typeof draft.modelid === "string" && draft.modelid.trim() !== ""
        ? draft.modelid.trim()
        : typeof draft.idgroupusaha === "string" &&
            draft.idgroupusaha.trim() !== ""
          ? draft.idgroupusaha.trim()
          : null,
    idkabkokta: toNullableNumber(draft.idkabkokta),
    idkecamatan: toNullableNumber(draft.idkecamatan),
    idkelurahan: toNullableNumber(draft.idkelurahan),
    idrw: toNullableNumber(draft.idrw),
    idrt: toNullableNumber(draft.idrt),
    telepon: draft.telepon ?? "",
    fax: draft.fax ?? "",
    namapemilik: draft.namapemilik ?? "",
    idktp: toNullableNumber(draft.idktp),
    pekerjaan: draft.pekerjaan ?? "",
    tgldaftar:
      typeof draft.tgldaftar === "string" && draft.tgldaftar.trim() !== ""
        ? draft.tgldaftar
        : null,
    tglsah:
      typeof draft.tglsah === "string" && draft.tglsah.trim() !== ""
        ? draft.tglsah
        : null,
    keteblokir: draft.keteblokir ?? "",
    tglhapus:
      typeof draft.tglhapus === "string" && draft.tglhapus.trim() !== ""
        ? draft.tglhapus
        : null,
    groupblokir: draft.groupblokir ?? "",
    lastskp: draft.lastskp ?? "",
    jnskendid: draft.jnskendid ?? "",
    idmerk: idmerkVal,
    idmerek: idmerkVal,
    merk: draft.merk ?? "",
    tipe: draft.tipe ?? "",
    tahunbuat: typeof draft.tahunbuat === "number" ? draft.tahunbuat : 0,
    kodebbm: draft.kodebbm ?? "",
  bbm: draft.bbm ?? "",
  cylinder: typeof draft.cylinder === "number" ? draft.cylinder : 0,
  norangka: draft.norangka ?? "",
  nomesin: draft.nomesin ?? "",
  nobpkb: draft.nobpkb ?? "",
  kdmilik:
    typeof draft.kdmilik === "string" && draft.kdmilik.trim() !== ""
      ? draft.kdmilik
      : null,
  kdguna: draft.kdguna ?? "",
  kendke: typeof draft.kendke === "number" ? draft.kendke : 0,
  warna: draft.warna ?? "",
  nostnkb: draft.nostnkb ?? "",
  daftarstnk: draft.daftarstnk ?? "",
  tglcetakstnk:
    typeof draft.tglcetakstnk === "string" && draft.tglcetakstnk.trim() !== ""
      ? draft.tglcetakstnk
      : null,
  tglstnk:
    typeof draft.tglstnk === "string" && draft.tglstnk.trim() !== ""
      ? draft.tglstnk
      : null,
  sdstnk:
    typeof draft.sdstnk === "string" && draft.sdstnk.trim() !== ""
      ? draft.sdstnk
      : null,
  tglskp:
    typeof draft.tglskp === "string" && draft.tglskp.trim() !== ""
      ? draft.tglskp
      : null,
  awalskp:
    typeof draft.awalskp === "string" && draft.awalskp.trim() !== ""
      ? draft.awalskp
      : null,
  akhirskp:
    typeof draft.akhirskp === "string" && draft.akhirskp.trim() !== ""
      ? draft.akhirskp
      : null,
  tglmutasi:
    typeof draft.tglmutasi === "string" && draft.tglmutasi.trim() !== ""
      ? draft.tglmutasi
      : null,
  tgljualbeli:
    typeof draft.tgljualbeli === "string" && draft.tgljualbeli.trim() !== ""
      ? draft.tgljualbeli
      : null,
  nodaftar: draft.nodaftar ?? "",
  nosah1: draft.nosah1 ?? "",
  tglsah1:
    typeof draft.tglsah1 === "string" && draft.tglsah1.trim() !== ""
      ? draft.tglsah1
      : null,
  nosah2: draft.nosah2 ?? "",
  tglsah2:
    typeof draft.tglsah2 === "string" && draft.tglsah2.trim() !== ""
      ? draft.tglsah2
      : null,
  nosah3: draft.nosah3 ?? "",
  tglsah3:
    typeof draft.tglsah3 === "string" && draft.tglsah3.trim() !== ""
      ? draft.tglsah3
      : null,
  nosah4: draft.nosah4 ?? "",
  tglsah4:
    typeof draft.tglsah4 === "string" && draft.tglsah4.trim() !== ""
      ? draft.tglsah4
      : null,
  laporjual:
    typeof draft.laporjual === "string" && draft.laporjual.trim() !== ""
      ? draft.laporjual
      : null,
  nikpemilik: draft.nikpemilik ?? "",
  notelppemilik: draft.notelppemilik ?? "",
  putih: draft.putih ?? "",
  status: draft.status ?? "",
  statint: draft.statint ?? "",
  created_by: draft.created_by ?? "dummy",
  updated_by: draft.updated_by ?? "dummy",
  };
};

const toApiPayloadWithAudit = (
  draft: MasterWpDraft,
): Omit<MasterWp, "idwp"> => {
  const auditUserid = getAuditUserid();
  const createdBy =
    typeof draft.created_by === "string" && draft.created_by.trim()
      ? draft.created_by
      : auditUserid;
  return toApiPayload({
    ...draft,
    created_by: createdBy,
    updated_by: auditUserid,
  });
};

const getAuthPayload = () => {
  const auth = getStoredAuth();
  if (!auth) return undefined;
  return { token: auth.token, tokenType: auth.tokenType };
};

type SearchableSelectOption<T extends number | string> = {
  id: T;
  label: string;
};

type SearchableSelectProps<T extends number | string> = {
  value: T;
  emptyValue: T;
  emptyLabel: string;
  loadingLabel: string;
  searchPlaceholder: string;
  searchValue: string;
  onSearchChange: (next: string) => void;
  options: SearchableSelectOption<T>[];
  selectedFallbackLabel?: string | null;
  loading?: boolean;
  inputClass: string;
  isDarkMode: boolean;
  onSelect: (nextId: T) => void;
};

const SearchableSelect = <T extends number | string>({
  value,
  emptyValue,
  emptyLabel,
  loadingLabel,
  searchPlaceholder,
  searchValue,
  onSearchChange,
  options,
  selectedFallbackLabel,
  loading = false,
  inputClass,
  isDarkMode,
  onSelect,
}: SearchableSelectProps<T>) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current && !rootRef.current.contains(target)) setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, [open]);

  const isEmpty = value === emptyValue;
  const selectedLabel =
    options.find((option) => option.id === value)?.label ??
    (!isEmpty ? selectedFallbackLabel : null);
  const buttonLabel =
    selectedLabel && selectedLabel.trim()
      ? selectedLabel
      : loading
        ? loadingLabel
        : emptyLabel;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={`${inputClass} flex items-center justify-between gap-2 text-left`}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className={selectedLabel ? "" : "text-gray-400"}>
          {buttonLabel}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className={`h-4 w-4 flex-none ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open ? (
        <div
          className={`absolute z-50 mt-1 w-full rounded-md border shadow-lg ${
            isDarkMode
              ? "bg-slate-900 border-slate-700"
              : "bg-white border-gray-200"
          }`}
        >
          <div className="p-2">
            <input
              ref={searchInputRef}
              type="text"
              className={inputClass}
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>

          <div className="max-h-64 overflow-auto py-1">
            <button
              type="button"
              className={`w-full px-3 py-2 text-left text-sm ${
                isDarkMode ? "hover:bg-slate-800" : "hover:bg-slate-50"
              }`}
              onClick={() => {
                onSelect(emptyValue);
                setOpen(false);
              }}
            >
              {emptyLabel}
            </button>

            {options.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`w-full px-3 py-2 text-left text-sm ${
                  option.id === value
                    ? isDarkMode
                      ? "bg-slate-800"
                      : "bg-slate-50"
                    : isDarkMode
                      ? "hover:bg-slate-800"
                      : "hover:bg-slate-50"
                }`}
                onClick={() => {
                  onSelect(option.id);
                  setOpen(false);
                }}
              >
                {option.label}
              </button>
            ))}

            {loading && options.length === 0 ? (
              <div
                className={`px-3 py-2 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
              >
                {loadingLabel}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const FormMasterKendaraan = ({ migration = false, incoming = false }: { migration?: boolean; incoming?: boolean }) => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate(); // Hook untuk navigasi
  const savedNopolsStorageKey = useDummy ? null : getSavedNopolsStorageKey();
  const savedNopolsRef = useRef<Set<string>>(
    loadSavedNopols(savedNopolsStorageKey),
  );
  const PAGE_LIMIT = 20;
  const kabkotaByIdCacheRef = useRef<Map<number, MasterKabKota>>(new Map());
  const kecamatanCacheRef = useRef<MasterKecamatan[] | null>(null);
  const kelurahanCacheRef = useRef<MasterKelurahan[] | null>(null);
  const rwCacheRef = useRef<MasterRw[] | null>(null);

  const [nopol, setNopol] = useState("");
  const [isDataFetched, setIsDataFetched] = useState(incoming);
  const [isManualEntry, setIsManualEntry] = useState(incoming);
  const [currentStep, setCurrentStep] = useState(1);
  const [draft, setDraft] = useState<MasterWpDraft | null>(() => incoming ? createEmptyDraft() : null);
  const [touchedSteps, setTouchedSteps] = useState<Record<number, boolean>>({});
  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([]);
  const [kecamatanLoading, setKecamatanLoading] = useState(false);
  const [kecamatanError, setKecamatanError] = useState<string | null>(null);
  const [kecamatanSearch, setKecamatanSearch] = useState("");
  const [kecamatanPage, setKecamatanPage] = useState(1);
  const [kecamatanTotal, setKecamatanTotal] = useState<number | null>(null);
  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([]);
  const [kelurahanLoading, setKelurahanLoading] = useState(false);
  const [kelurahanError, setKelurahanError] = useState<string | null>(null);
  const [kelurahanSearch, setKelurahanSearch] = useState("");
  const [kelurahanPage, setKelurahanPage] = useState(1);
  const [kelurahanTotal, setKelurahanTotal] = useState<number | null>(null);
  const [rtItems, setRtItems] = useState<MasterRt[]>([]);
  const [rtLoading, setRtLoading] = useState(false);
  const [rtError, setRtError] = useState<string | null>(null);
  const [rtSearch, setRtSearch] = useState("");
  const [rtPage, setRtPage] = useState(1);
  const [rtTotal, setRtTotal] = useState<number | null>(null);
  const [rwItems, setRwItems] = useState<MasterRw[]>([]);
  const [rwLoading, setRwLoading] = useState(false);
  const [rwError, setRwError] = useState<string | null>(null);
  const [rwSearch, setRwSearch] = useState("");
  const [rwPage, setRwPage] = useState(1);
  const [rwTotal, setRwTotal] = useState<number | null>(null);
  const [jnsPajakItems, setJnsPajakItems] = useState<MasterJnsPendapatan[]>([]);
  const [jnsPajakLoading, setJnsPajakLoading] = useState(false);
  const [jnsPajakError, setJnsPajakError] = useState<string | null>(null);
  const [jnsPajakParentSearch, setJnsPajakParentSearch] = useState("");
  const [jnskendaraanItems, setJnsKendaraanItems] = useState<JnsKendaraan[]>(
    [],
  );
  const [jnskendaraanLoading, setJnsKendaraanLoading] = useState(false);
  const [jnskendaraanError, setJnsKendaraanError] = useState<string | null>(
    null,
  );
  const [jnskendaraanSearch, setJnsKendaraanSearch] = useState("");
  const [jnskendaraanPage, setJnsKendaraanPage] = useState(1);
  const [jnskendaraanTotal, setJnsKendaraanTotal] = useState<number | null>(
    null,
  );
  const [merkItems, setMerkItems] = useState<MasterMerk[]>([]);
  const [merkLoading, setMerkLoading] = useState(false);
  const [merkError, setMerkError] = useState<string | null>(null);
  const [merkSearch, setMerkSearch] = useState("");
  const [merkPage, setMerkPage] = useState(1);
  const [merkTotal, setMerkTotal] = useState<number | null>(null);
  const [milikItems, setMilikItems] = useState<JnsMilik[]>([]);
  const [milikLoading, setMilikLoading] = useState(false);
  const [milikError, setMilikError] = useState<string | null>(null);
  const [milikSearch, setMilikSearch] = useState("");
  const [milikPage, setMilikPage] = useState(1);
  const [milikTotal, setMilikTotal] = useState<number | null>(null);

  const [gunaItems, setGunaItems] = useState<JnsGuna[]>([]);
  const [gunaLoading, setGunaLoading] = useState(false);
  const [gunaError, setGunaError] = useState<string | null>(null);
  const [gunaSearch, setGunaSearch] = useState("");
  const [gunaPage, setGunaPage] = useState(1);
  const [gunaTotal, setGunaTotal] = useState<number | null>(null);
  const [modelItems, setModelItems] = useState<JnsModel[]>([]);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelSearch, setModelSearch] = useState("");
  const [modelPage, setModelPage] = useState(1);
  const [modelTotal, setModelTotal] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
    showCancel?: boolean;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isFetching, setIsFetching] = useState(false);

  const closeDialog = () => setDialog(null);

  const selectedKabkotaId = toNullableNumber(draft?.idkabkokta);
  const selectedKecamatanId = toNullableNumber(draft?.idkecamatan);
  const selectedKelurahanId = toNullableNumber(draft?.idkelurahan);
  const selectedRwId = toNullableNumber(draft?.idrw);

  const matchesSearch = (value: string, search: string | undefined) => {
    if (!search) return true;
    return value.toLowerCase().includes(search.toLowerCase());
  };

  const normalizeAreaName = (value: string) =>
    value
      .toLowerCase()
      .replace(/[[\]().,]/g, " ")
      .replace(/\b(kabupaten|kab|kota|provinsi)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const extractKecamatanFromAlamat = (alamat: string) => {
    const match = alamat.match(/\bKEC\.?\s*([^,\][]+)/i);
    if (!match) return null;
    const raw = match[1] ?? "";
    const stop =
      raw.split(/\bKAB\.?\b|\bKOTA\b|\bPROV\b|\bPROVINSI\b/i)[0] ?? raw;
    const normalized = normalizeAreaName(stop);
    return normalized ? normalized : null;
  };

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = kecamatanSearch.trim() || undefined;

      const loadKecamatan = async () => {
        setKecamatanLoading(true);
        setKecamatanError(null);
        try {
          const all =
            kecamatanCacheRef.current ??
            (await masterKecamatanApi.list({ signal: ac.signal }));
          kecamatanCacheRef.current = all;

          let kabkotaIdForKecamatanFilter: number | null = null;

          if (
            selectedKabkotaId &&
            all.some((item) => item.idkabkota === selectedKabkotaId)
          ) {
            kabkotaIdForKecamatanFilter = selectedKabkotaId;
          } else {
            const alamat =
              typeof draft?.alamat === "string" ? draft.alamat : "";
            const kecamatanFromAlamat = alamat
              ? extractKecamatanFromAlamat(alamat)
              : null;
            const kecamatanName =
              typeof draft?.nmkecamatan === "string" && draft.nmkecamatan.trim()
                ? normalizeAreaName(draft.nmkecamatan)
                : kecamatanFromAlamat;

            if (kecamatanName) {
              const found = all.find(
                (item) => normalizeAreaName(item.nmkecamatan) === kecamatanName,
              );
              if (found) kabkotaIdForKecamatanFilter = found.idkabkota;
            }
          }

          if (kabkotaIdForKecamatanFilter === null && selectedKabkotaId) {
            try {
              const cached = kabkotaByIdCacheRef.current.get(selectedKabkotaId);
              const kabkota =
                cached ??
                (await masterKabKotaApi.getById(selectedKabkotaId, {
                  signal: ac.signal,
                }));
              if (kabkota)
                kabkotaByIdCacheRef.current.set(selectedKabkotaId, kabkota);
              const bpkbid =
                typeof kabkota?.bpkbid === "string"
                  ? Number(kabkota.bpkbid)
                  : NaN;
              const candidates = Number.isFinite(bpkbid)
                ? [bpkbid - 2000, bpkbid - 2000 + 1, bpkbid - 2000 - 1].filter(
                    (value) => value > 0,
                  )
                : [];
              for (const candidate of candidates) {
                if (all.some((item) => item.idkabkota === candidate)) {
                  kabkotaIdForKecamatanFilter = candidate;
                  break;
                }
              }
            } catch {
              // ignore: optional mapping only
            }
          }

          const filtered = all
            .filter((item) =>
              kabkotaIdForKecamatanFilter
                ? item.idkabkota === kabkotaIdForKecamatanFilter
                : true,
            )
            .filter((item) => matchesSearch(item.nmkecamatan, search))
            .sort((a, b) => a.nmkecamatan.localeCompare(b.nmkecamatan));

          setKecamatanTotal(filtered.length);
          setKecamatanItems(
            filtered.slice(0, Math.max(1, kecamatanPage) * PAGE_LIMIT),
          );
        } catch (error) {
          if (ac.signal.aborted) return;
          setKecamatanItems([]);
          setKecamatanTotal(null);
          setKecamatanError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data kecamatan",
          );
        } finally {
          if (!ac.signal.aborted) setKecamatanLoading(false);
        }
      };

      void loadKecamatan();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [
    kecamatanPage,
    kecamatanSearch,
    selectedKabkotaId,
    draft?.alamat,
    draft?.nmkecamatan,
  ]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = kelurahanSearch.trim() || undefined;

      const loadKelurahan = async () => {
        setKelurahanLoading(true);
        setKelurahanError(null);
        try {
          if (!selectedKecamatanId) {
            setKelurahanItems([]);
            setKelurahanTotal(0);
            return;
          }

          const all =
            kelurahanCacheRef.current ??
            (await masterKelurahanApi.list({ signal: ac.signal }));
          kelurahanCacheRef.current = all;

          const filtered = all
            .filter((item) => item.idkecamatan === selectedKecamatanId)
            .filter((item) => matchesSearch(item.nmkelurahan, search))
            .sort((a, b) => a.nmkelurahan.localeCompare(b.nmkelurahan));

          setKelurahanTotal(filtered.length);
          setKelurahanItems(
            filtered.slice(0, Math.max(1, kelurahanPage) * PAGE_LIMIT),
          );
        } catch (error) {
          if (ac.signal.aborted) return;
          setKelurahanItems([]);
          setKelurahanTotal(null);
          setKelurahanError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data kelurahan",
          );
        } finally {
          if (!ac.signal.aborted) setKelurahanLoading(false);
        }
      };

      void loadKelurahan();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [kelurahanPage, kelurahanSearch, selectedKecamatanId]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = rtSearch.trim() || undefined;

      const loadRt = async () => {
        setRtLoading(true);
        setRtError(null);
        try {
          if (!selectedRwId) {
            setRtItems([]);
            setRtTotal(0);
            return;
          }

          const response = await masterRtApi.dropdown(
            { page: rtPage, limit: PAGE_LIMIT, idrw: selectedRwId, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            (a.kdrt ?? "").localeCompare(b.kdrt ?? ""),
          );
          setRtTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setRtItems((prev) => {
            if (rtPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (!merged.some((existing) => existing.idrt === item.idrt))
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setRtItems([]);
          setRtTotal(null);
          setRtError(
            error instanceof Error ? error.message : "Gagal memuat data RT",
          );
        } finally {
          if (!ac.signal.aborted) setRtLoading(false);
        }
      };

      void loadRt();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [rtPage, rtSearch, selectedRwId]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = rwSearch.trim() || undefined;

      const loadRw = async () => {
        setRwLoading(true);
        setRwError(null);
        try {
          if (!selectedKelurahanId) {
            setRwItems([]);
            setRwTotal(0);
            return;
          }

          const all =
            rwCacheRef.current ??
            (await masterRwApi.list({ signal: ac.signal }));
          rwCacheRef.current = all;

          const filtered = all
            .filter((item) => item.idkelurahan === selectedKelurahanId)
            .filter((item) =>
              matchesSearch(
                item.kdrw?.trim() ? item.kdrw.trim() : String(item.idrw),
                search,
              ),
            )
            .sort((a, b) => (a.kdrw ?? "").localeCompare(b.kdrw ?? ""));

          setRwTotal(filtered.length);
          setRwItems(filtered.slice(0, Math.max(1, rwPage) * PAGE_LIMIT));
        } catch (error) {
          if (ac.signal.aborted) return;
          setRwItems([]);
          setRwTotal(null);
          setRwError(
            error instanceof Error ? error.message : "Gagal memuat data RW",
          );
        } finally {
          if (!ac.signal.aborted) setRwLoading(false);
        }
      };

      void loadRw();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [rwPage, rwSearch, selectedKelurahanId]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = jnskendaraanSearch.trim() || undefined;

      const loadJnsKendaraan = async () => {
        setJnsKendaraanLoading(true);
        setJnsKendaraanError(null);
        try {
          const response = await jnsKendaraanApi.dropdown(
            { page: jnskendaraanPage, limit: PAGE_LIMIT, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            a.jnskend.localeCompare(b.jnskend),
          );
          setJnsKendaraanTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setJnsKendaraanItems((prev) => {
            if (jnskendaraanPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (
                !merged.some(
                  (existing) => existing.jnskendid === item.jnskendid,
                )
              )
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setJnsKendaraanItems([]);
          setJnsKendaraanTotal(null);
          setJnsKendaraanError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data jenis kendaraan",
          );
        } finally {
          if (!ac.signal.aborted) setJnsKendaraanLoading(false);
        }
      };

      void loadJnsKendaraan();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [jnskendaraanPage, jnskendaraanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = merkSearch.trim() || undefined;

      const loadMerk = async () => {
        setMerkLoading(true);
        setMerkError(null);
        try {
          const response = await masterMerkApi.dropdown(
            { page: merkPage, limit: PAGE_LIMIT, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            a.nmmerk.localeCompare(b.nmmerk),
          );
          setMerkTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setMerkItems((prev) => {
            if (merkPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (!merged.some((existing) => existing.idmerk === item.idmerk))
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setMerkItems([]);
          setMerkTotal(null);
          setMerkError(
            error instanceof Error ? error.message : "Gagal memuat data merk",
          );
        } finally {
          if (!ac.signal.aborted) setMerkLoading(false);
        }
      };

      void loadMerk();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [merkPage, merkSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = milikSearch.trim() || undefined;

      const loadMilik = async () => {
        setMilikLoading(true);
        setMilikError(null);
        try {
          const response = await jnsMilikApi.dropdown(
            { page: milikPage, limit: PAGE_LIMIT, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            a.kdmilik.localeCompare(b.kdmilik),
          );
          setMilikTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setMilikItems((prev) => {
            if (milikPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (!merged.some((existing) => existing.kdmilik === item.kdmilik))
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setMilikItems([]);
          setMilikTotal(null);
          setMilikError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data asal kendaraan",
          );
        } finally {
          if (!ac.signal.aborted) setMilikLoading(false);
        }
      };

      void loadMilik();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [milikPage, milikSearch]);

  useEffect(() => {
    const selectedId =
      typeof draft?.kdmilik === "string" && draft.kdmilik.trim()
        ? draft.kdmilik.trim()
        : "";
    if (!selectedId) return;
    if (milikItems.some((item) => item.kdmilik === selectedId)) return;

    const ac = new AbortController();
    const loadSelected = async () => {
      try {
        const item = await jnsMilikApi.getById(selectedId, {
          signal: ac.signal,
        });
        if (ac.signal.aborted) return;
        setMilikItems((prev) =>
          prev.some((existing) => existing.kdmilik === item.kdmilik)
            ? prev
            : [item, ...prev],
        );
      } catch {
        // ignore: fallback label will show kdmilik only
      }
    };

    void loadSelected();
    return () => ac.abort();
  }, [draft?.kdmilik, milikItems]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = gunaSearch.trim() || undefined;

      const loadGuna = async () => {
        setGunaLoading(true);
        setGunaError(null);
        try {
          const response = await jnsGunaApi.dropdown(
            { page: gunaPage, limit: PAGE_LIMIT, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            a.kdguna.localeCompare(b.kdguna),
          );
          setGunaTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setGunaItems((prev) => {
            if (gunaPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (!merged.some((existing) => existing.kdguna === item.kdguna))
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setGunaItems([]);
          setGunaTotal(null);
          setGunaError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data kepemilikan",
          );
        } finally {
          if (!ac.signal.aborted) setGunaLoading(false);
        }
      };

      void loadGuna();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [gunaPage, gunaSearch]);

  useEffect(() => {
    const selectedId =
      typeof draft?.kdguna === "string" && draft.kdguna.trim()
        ? draft.kdguna.trim()
        : "";
    if (!selectedId) return;
    if (gunaItems.some((item) => item.kdguna === selectedId)) return;

    const ac = new AbortController();
    const loadSelected = async () => {
      try {
        const item = await jnsGunaApi.getById(selectedId, {
          signal: ac.signal,
        });
        if (ac.signal.aborted) return;
        setGunaItems((prev) =>
          prev.some((existing) => existing.kdguna === item.kdguna)
            ? prev
            : [item, ...prev],
        );
      } catch {
        // ignore: fallback label will show kdguna only
      }
    };

    void loadSelected();
    return () => ac.abort();
  }, [draft?.kdguna, gunaItems]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const search = modelSearch.trim() || undefined;

      const loadModels = async () => {
        setModelLoading(true);
        setModelError(null);
        try {
          const response = await jnsModelApi.dropdown(
            { page: modelPage, limit: PAGE_LIMIT, search },
            { signal: ac.signal },
          );
          const sorted = [...(response.items ?? [])].sort((a, b) =>
            a.model.localeCompare(b.model),
          );
          setModelTotal(
            typeof response.total === "number" ? response.total : null,
          );
          setModelItems((prev) => {
            if (modelPage <= 1) return sorted;
            const merged = [...prev];
            for (const item of sorted) {
              if (!merged.some((existing) => existing.modelid === item.modelid))
                merged.push(item);
            }
            return merged;
          });
        } catch (error) {
          if (ac.signal.aborted) return;
          setModelItems([]);
          setModelTotal(null);
          setModelError(
            error instanceof Error
              ? error.message
              : "Gagal memuat data model kendaraan",
          );
        } finally {
          if (!ac.signal.aborted) setModelLoading(false);
        }
      };

      void loadModels();
    }, 300);

    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [modelPage, modelSearch]);

  useEffect(() => {
    const selectedId =
      typeof draft?.idgroupusaha === "string" && draft.idgroupusaha.trim()
        ? draft.idgroupusaha.trim()
        : "";
    if (!selectedId) return;
    if (typeof draft?.modelid === "string" && draft.modelid.trim()) return;
    updateDraft({ modelid: selectedId });
  }, [draft?.idgroupusaha, draft?.modelid]);

  useEffect(() => {
    const selectedId =
      typeof draft?.modelid === "string" && draft.modelid.trim()
        ? draft.modelid.trim()
        : "";
    if (!selectedId) return;
    if (modelItems.some((item) => item.modelid === selectedId)) return;

    const ac = new AbortController();
    const loadSelected = async () => {
      try {
        const item = await jnsModelApi.getById(selectedId, {
          signal: ac.signal,
        });
        if (ac.signal.aborted) return;
        setModelItems((prev) =>
          prev.some((existing) => existing.modelid === item.modelid)
            ? prev
            : [item, ...prev],
        );
      } catch {
        // ignore: fallback label will show idgroupusaha only
      }
    };

    void loadSelected();
    return () => ac.abort();
  }, [draft?.modelid, modelItems]);

  useEffect(() => {
    const ac = new AbortController();
    const load = async () => {
      setJnsPajakLoading(true);
      setJnsPajakError(null);
      try {
        const items = await masterJnsPendapatanApi.list({ parentid: 1, signal: ac.signal });
        if (ac.signal.aborted) return;
        const sorted = items.filter((item) => item.parentid === 1).sort((a, b) =>
          getJnsPendapatanLabel(a).localeCompare(getJnsPendapatanLabel(b)),
        );
        setJnsPajakItems(sorted);
      } catch (error) {
        if (ac.signal.aborted) return;
        setJnsPajakItems([]);
        setJnsPajakError(
          error instanceof Error
            ? error.message
            : "Gagal memuat data jenis pajak",
        );
      } finally {
        if (!ac.signal.aborted) setJnsPajakLoading(false);
      }
    };

    void load();
    return () => ac.abort();
  }, []);

  const showInfo = (title: string, message: string, onConfirm?: () => void) =>
    setDialog({ title, message, variant: "info", onConfirm });
  const showSuccess = (
    title: string,
    message: string,
    onConfirm?: () => void,
  ) => setDialog({ title, message, variant: "success", onConfirm });
  const showWarningConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
  ) =>
    setDialog({
      title,
      message,
      variant: "warning",
      showCancel: true,
      confirmText: "Ya, Simpan",
      cancelText: "Batal",
      onConfirm,
    });
  const showError = (title: string, message: string, onConfirm?: () => void) =>
    setDialog({ title, message, variant: "error", onConfirm });

  const validateStep = (step: number): string | null => {
    if (!draft) return "Data tidak valid.";

    if (step === 1) {
      if (isManualEntry && !parseNopol(nopol)) return "Nomor polisi tidak valid.";
      if (!draft.idjnsd) return "Jenis Pajak wajib dipilih.";
      if (["", "-", "."].includes(draft.namabadan?.trim() ?? "")) return "Nama Pemilik wajib diisi.";
      if (!/^[0-9]{16}$/.test(draft.nikpemilik?.trim() ?? "")) return "NIK pemilik harus tepat 16 digit angka.";
      if (!draft.alamat || !draft.alamat.trim()) return "Alamat wajib diisi.";
      if (!draft.idkecamatan) return "Kecamatan wajib dipilih.";
      if (!draft.idkelurahan) return "Kelurahan/Desa wajib dipilih.";
    }

    if (step === 2) {
      if (!draft.jnskendid || !draft.jnskendid.trim()) return "Jenis Kendaraan wajib dipilih.";
      if (!draft.idmerk && !(draft as { idmerek?: unknown }).idmerek) return "Merk Kendaraan wajib dipilih.";
      if (!draft.tipe || !draft.tipe.trim()) return "Tipe Kendaraan wajib diisi.";
      if (!draft.norangka || !draft.norangka.trim()) return "Nomor Rangka wajib diisi.";
      if (!draft.nomesin || !draft.nomesin.trim()) return "Nomor Mesin wajib diisi.";
      if (!draft.warna || !draft.warna.trim()) return "Warna Kendaraan wajib diisi.";
      if (!draft.kendke) return "Kendaraan Ke wajib diisi.";
      if (!draft.tahunbuat || draft.tahunbuat <= 0) return "Tahun Pembuatan wajib diisi.";
      if (!draft.kdmilik || !draft.kdmilik.trim()) return "Asal kendaraan wajib dipilih.";
      if (!draft.kdguna || !draft.kdguna.trim()) return "Kepemilikan wajib dipilih.";
    }

    if (step === 3) {
      if (!draft.nobpkb || !draft.nobpkb.trim()) return "Nomor BPKB wajib diisi.";
      if (!draft.nostnkb || !draft.nostnkb.trim()) return "Nomor STNK wajib diisi.";
      if (!draft.tglstnk || !draft.tglstnk.trim()) return "Masa Berlaku STNK (Tanggal s.d.) wajib diisi.";
    }

    return null;
  };

  const updateDraft = (patch: Partial<MasterWpDraft>) => {
    const nextPatch: Partial<MasterWpDraft> = { ...patch };
    if (Object.prototype.hasOwnProperty.call(patch, "tglstnk")) {
      const raw = patch.tglstnk;
      const start = typeof raw === "string" && raw.trim() !== "" ? raw : null;
      nextPatch.tglstnk = start;
      nextPatch.sdstnk = start ? addYearsToIsoDate(start, 5) : null;
    }
    setDraft((prev) => (prev ? { ...prev, ...nextPatch } : prev));
  };

  const handleNextPeriod = () => {
    if (!draft?.sdstnk) return;

    const nextStart = draft.sdstnk;
    const nextEnd = addYearsToIsoDate(nextStart, 5);

    setDraft((prev) =>
      prev
        ? {
            ...prev,
            tglstnk: nextStart,
            sdstnk: nextEnd,
          }
        : prev,
    );
  };

  const ensureMasterKtp = async (
    source: MasterWpDraft,
  ): Promise<MasterWpDraft> => {
    const nik =
      typeof source.nikpemilik === "string" ? source.nikpemilik.trim() : "";
    if (!nik) return source;

    const response = await masterKtpApi.dropdown({
      page: 1,
      limit: 50,
      search: nik,
    });
    const exact = (response.items ?? []).find(
      (item) => item.nik.trim() === nik,
    );

    if (exact) {
      const namaPatch =
        exact.nama && (!source.namapemilik || !source.namapemilik.trim())
          ? { namapemilik: exact.nama }
          : {};
      return {
        ...source,
        idktp: exact.idktp,
        nikpemilik: exact.nik,
        ...namaPatch,
      };
    }

    const idkabkokta = toNullableNumber(source.idkabkokta) ?? 0;
    const idkecamatan = toNullableNumber(source.idkecamatan) ?? 0;
    const idkelurahan = toNullableNumber(source.idkelurahan) ?? 0;
    if (!idkabkokta || !idkecamatan || !idkelurahan) return source;

    const nama =
      typeof source.namapemilik === "string" && source.namapemilik.trim()
        ? source.namapemilik.trim()
        : typeof source.namabadan === "string" && source.namabadan.trim()
          ? source.namabadan.trim()
          : "-";

    const nohp =
      typeof (source as unknown as { notelppemilik?: string }).notelppemilik ===
      "string"
        ? ((source as unknown as { notelppemilik?: string }).notelppemilik ??
          "")
        : "";

    const alamat = typeof source.alamat === "string" ? source.alamat : "";

    const created = await masterKtpApi.create({
      nik,
      nama,
      nohp,
      alamat,
      idkabkokta,
      idkecamatan,
      idkelurahan,
      created_by: getAuditUserid(),
      updated_by: getAuditUserid(),
    });

    const namaPatch =
      created.nama && (!source.namapemilik || !source.namapemilik.trim())
        ? { namapemilik: created.nama }
        : {};
    return {
      ...source,
      idktp: created.idktp,
      nikpemilik: created.nik,
      ...namaPatch,
    };
  };

  const markSaved = (value: string) => {
    if (useDummy) {
      dummySavedNopolsSession.add(value);
      return;
    }
    savedNopolsRef.current.add(value);
    persistSavedNopols(savedNopolsStorageKey, savedNopolsRef.current);
  };

  const unmarkSaved = (value: string) => {
    if (useDummy) {
      dummySavedNopolsSession.delete(value);
      return;
    }
    if (savedNopolsRef.current.delete(value)) {
      persistSavedNopols(savedNopolsStorageKey, savedNopolsRef.current);
    }
  };

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!nopol.trim()) return;

    const parsed = parseNopol(nopol);
    if (!parsed) {
      showInfo(
        "Input Tidak Valid",
        "Format nomor polisi tidak valid. Contoh: DG 1234 XX",
      );
      return;
    }

    setIsManualEntry(false);

    const findExisting = async (
      formatted: string,
      authPayload: ReturnType<typeof getAuthPayload>,
    ) => {
      const exact = await masterWpApi.list(
        {
          page: 1,
          limit: 5,
          ordering: "-idwp",
          kodepolisi: parsed.kodepolisi,
          kodelokasi: parsed.kodelokasi,
          objekbadanno: formatted,
        },
        { auth: authPayload },
      );
      const match = exact.data.find((item) => formatNopol(item) === formatted);
      if (match) return match;

      return null;
    };

    const doLoad = async () => {
      const formatted = formatNopol(parsed);
      setIsFetching(true);
      try {
        if (useDummy) {
          if (dummySavedNopolsSession.has(formatted)) {
            setIsDataFetched(false);
            setDraft(null);
            setCurrentStep(1);
            showInfo("Info", "Data sudah tersimpan");
            return;
          }

          if (parsed.kodepolisi !== "DG") {
            showInfo(
              "Data Tidak Ditemukan",
              "Data dummy hanya tersedia untuk kode polisi DG.",
            );
            return;
          }

          const found = await masterWpDummyApi.getByNopolParts(
            parsed.kodepolisi,
            parsed.objekbadanno,
            parsed.kodelokasi,
          );

          setNopol(formatted);
          setDraft(
            withAutoStnkPeriod(
              found
                ? ({
                    ...found,
                    kodepolisi: found.kodepolisi,
                    objekbadanno: found.objekbadanno,
                    kodelokasi: found.kodelokasi,
                  } satisfies MasterWpDraft)
                : createDummyDraft(parsed),
            ),
          );
          setIsDataFetched(true);
          setCurrentStep(1);
          return;
        }

        const authPayload = getAuthPayload();
        const existing = await findExisting(formatted, authPayload);
        if (existing) {
          markSaved(formatted);
          setIsDataFetched(false);
          setDraft(null);
          setCurrentStep(1);
          showInfo("Info", "Data sudah tersimpan");
          return;
        } else {
          unmarkSaved(formatted);
        }

        const queryNopol = `${parsed.kodepolisi} ${parsed.objekbadanno} ${parsed.kodelokasi}`;
        const fetched = await simeriPendaftaranApi.getByObjekbadanno(queryNopol);
        if (!fetched) {
          showInfo("Data Tidak Ditemukan", "Data tidak ditemukan di SIMERI.");
          return;
        }

        const fetchedIdMerk = toNullableNumber(
          fetched.idmerk ?? (fetched as { idmerek?: unknown }).idmerek,
        );

        setNopol(formatted);
        setDraft(
          withAutoStnkPeriod({
            ...fetched,
            kodepolisi: fetched.kodepolisi ?? parsed.kodepolisi,
            objekbadanno: formatted,
            kodelokasi: fetched.kodelokasi ?? parsed.kodelokasi,
            tgldaftar: fetched.tgldaftar || todayDate(),
            tglsah: fetched.tglsah || todayDate(),
            kdplat: fetched.kdplat || "H",
            putih: fetched.putih || "1",
            idmerk: fetchedIdMerk,
            idmerek: fetchedIdMerk,
            kdmilik: fetched.kdmilik ?? "",
            modelid: fetched.modelid ?? fetched.jnskendid ?? "",
          }),
        );
        setIsDataFetched(true);
        setCurrentStep(1);
      } finally {
        setIsFetching(false);
      }
    };

    void doLoad().catch((error) => {
      showError("Gagal", getErrorMessage(error, "Gagal menarik data."));
    });
  };

  const handleManualEntry = () => {
    const doManual = async () => {
      setIsManualEntry(true);

      if (useDummy) {
        setNopol("");
        setDraft(createEmptyDraft());
        setIsDataFetched(true);
        setCurrentStep(1);
        return;
      }

      setNopol("");
      setDraft(createEmptyDraft());
      setIsDataFetched(true);
      setCurrentStep(1);
    };

    void doManual().catch((error) => {
      showError("Gagal", getErrorMessage(error, "Gagal memulai entri manual."));
    });
  };

  const handleNext = () => {
    const doNext = async () => {
      if (!draft || isSaving) return;

      setTouchedSteps((prev) => ({ ...prev, [currentStep]: true }));
      const validationError = validateStep(currentStep);
      if (validationError) {
        showError("Validasi Gagal", validationError);
        return;
      }

      if (currentStep === 1) {
        setCurrentStep(2);
        return;
      }

      if (currentStep === 2) {
        setCurrentStep(3);
        return;
      }

      if (migration) return
      showWarningConfirm(
        "Konfirmasi Simpan",
        "Yakin ingin simpan data?",
        () => {
          closeDialog();
          const doFinalSave = async () => {
            if (isSaving) return;
            setIsSaving(true);
            try {
              const readyDraft = useDummy
                ? draft
                : await ensureMasterKtp(draft);
              if (!useDummy) setDraft(readyDraft);

              if (useDummy) {
                await masterWpDummyApi.upsert(readyDraft);
              } else {
                const payload = toApiPayloadWithAudit(readyDraft);
                if (incoming) {
                  await masterWpApi.createMutasi({ ...payload, tglvalidpolin: todayDate() });
                } else if (
                  readyDraft.idwp !== undefined &&
                  readyDraft.idwp !== null &&
                  String(readyDraft.idwp) !== ""
                ) {
                  await masterWpApi.update(readyDraft.idwp, payload);
                } else {
                  await masterWpApi.create(payload, migration);
                }
              }
              showSuccess("Berhasil", "Data berhasil disimpan", () => {
                closeDialog();
                navigate(incoming ? "/kendaraan/kendaraan-mutasi-masuk" : "/kendaraan/kendaraan-master");
              });
            } catch (e) {
              showError("Gagal", getErrorMessage(e, "Gagal menyimpan data."));
            } finally {
              setIsSaving(false);
            }
          };

          void doFinalSave();
        },
      );
    };

    void doNext().catch((e) => {
      showError("Gagal", getErrorMessage(e, "Gagal menyimpan data."));
    });
  };

  // Helper styling
  const containerClass = isDarkMode
    ? "bg-slate-900 text-white"
    : "bg-gray-50 text-gray-900";
  const cardClass = isDarkMode
    ? "bg-slate-800 border-slate-700"
    : "bg-white border-gray-200";
  const inputClass = isDarkMode
    ? "w-full p-2 rounded border border-slate-700 bg-slate-900 text-white focus:ring-2 focus:ring-blue-500 outline-none"
    : "w-full p-2 rounded border border-gray-300 bg-white text-black focus:ring-2 focus:ring-blue-500 outline-none";
  const getInputClass = (fieldName: string, step: number) => {
    let isInvalid = false;
    if (touchedSteps[step]) {
      if (fieldName === "namabadan" && (!draft?.namabadan || !draft.namabadan.trim())) isInvalid = true;
      if (fieldName === "alamat" && (!draft?.alamat || !draft.alamat.trim())) isInvalid = true;
      if (fieldName === "idkabkokta" && !draft?.idkabkokta) isInvalid = true;
      if (fieldName === "idkecamatan" && !draft?.idkecamatan) isInvalid = true;
      if (fieldName === "idkelurahan" && !draft?.idkelurahan) isInvalid = true;

      if (fieldName === "jnskendid" && (!draft?.jnskendid || !draft.jnskendid.trim())) isInvalid = true;
      if (fieldName === "idmerk" && !draft?.idmerk && !(draft as { idmerek?: unknown })?.idmerek) isInvalid = true;
      if (fieldName === "tipe" && (!draft?.tipe || !draft.tipe.trim())) isInvalid = true;
      if (fieldName === "norangka" && (!draft?.norangka || !draft.norangka.trim())) isInvalid = true;
      if (fieldName === "nomesin" && (!draft?.nomesin || !draft.nomesin.trim())) isInvalid = true;
      if (fieldName === "warna" && (!draft?.warna || !draft.warna.trim())) isInvalid = true;
      if (fieldName === "tahunbuat" && (!draft?.tahunbuat || draft.tahunbuat <= 0)) isInvalid = true;
      if (fieldName === "kdmilik" && (!draft?.kdmilik || !draft.kdmilik.trim())) isInvalid = true;
      if (fieldName === "kdguna" && (!draft?.kdguna || !draft.kdguna.trim())) isInvalid = true;

      if (fieldName === "nobpkb" && (!draft?.nobpkb || !draft.nobpkb.trim())) isInvalid = true;
      if (fieldName === "nostnkb" && (!draft?.nostnkb || !draft.nostnkb.trim())) isInvalid = true;
      if (fieldName === "tglstnk" && (!draft?.tglstnk || !draft.tglstnk.trim())) isInvalid = true;
    }

    const baseClass = isDarkMode
      ? "w-full p-2 rounded border bg-slate-900 text-white focus:ring-2 outline-none"
      : "w-full p-2 rounded border bg-white text-black focus:ring-2 outline-none";

    if (isInvalid) {
      return `${baseClass} border-red-500 focus:ring-red-500`;
    }
    return `${baseClass} ${isDarkMode ? "border-slate-700 focus:ring-blue-500" : "border-gray-300 focus:ring-blue-500"}`;
  };

  const getRequiredLabel = (label: string) => (
    <span>
      {label} <span className="text-red-500 font-bold">*</span>
    </span>
  );

  const labelClass = `block text-xs font-bold uppercase tracking-wider mb-1 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`;

  return (
    <div
      className={`min-h-screen space-y-6 p-4 transition-colors duration-300 ${containerClass}`}
    >
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel ?? false}
        confirmText={dialog?.confirmText}
        cancelText={dialog?.cancelText}
        onClose={closeDialog}
        onConfirm={() => {
          const action = dialog?.onConfirm;
          if (action) action();
          else closeDialog();
        }}
      />
      <SavingOverlay open={isSaving} isDarkMode={isDarkMode} />
      <SavingOverlay open={isFetching} isDarkMode={isDarkMode} label="Menarik data..." />
      <div className="max-w-5xl mx-auto">
        {/* --- TOMBOL KEMBALI KE MENU UTAMA --- */}
        <div className="mb-4">
          <button
            onClick={() => navigate(incoming ? "/kendaraan/kendaraan-mutasi-masuk" : "/kendaraan/kendaraan-master")} // Sesuaikan path dengan route menu master Anda
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-bold transition-colors ${
              isDarkMode
                ? "text-slate-400 hover:text-white hover:bg-slate-800"
                : "text-gray-600 hover:text-blue-600 hover:bg-gray-100"
            }`}
          >
            <ChevronLeft size={18} />
            KEMBALI KE DAFTAR {incoming ? "MUTASI MASUK" : "MASTER KENDARAAN"}
          </button>
        </div>

        {migration && <h1 className="text-xl font-semibold">Migrasi Data Kendaraan</h1>}
        {incoming && <h1 className="text-xl font-semibold">Mutasi Masuk · Entri Manual</h1>}
        {!incoming && <div className={`p-6 rounded-lg border shadow-sm ${cardClass}`}>
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
            Input Data Baru
            {/* {isManualEntry ? (
              <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700">
                Mode Entri Manual
              </span>
            ) : <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide bg-emerald-100 text-emerald-700">
                Data Simeri
              </span>} */}
          </h2>
          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row gap-4 items-end"
          >
            <div className="flex-1 w-full">
              <label className={labelClass}>
                Masukkan Nomor Polisi untuk Menarik Data
              </label>
              <input
                type="text"
                aria-label="Nomor polisi"
                placeholder="Contoh: DG 1234 XX"
                className={inputClass}
                value={nopol}
                onChange={(e) => setNopol(e.target.value.toUpperCase())}
              />
            </div>
            <button
              type="submit"
              disabled={isSaving || isFetching}
              className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-bold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isFetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-white" />
                  <span>Menarik Data...</span>
                </>
              ) : (
                "Tarik Data"
              )}
            </button>
            <button
              type="button"
              disabled={isSaving || isFetching}
              onClick={handleManualEntry}
              className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md font-bold text-sm transition disabled:opacity-60"
            >
              Entri Manual
            </button>
          </form>
        </div>}

        {isDataFetched && (
          <div className="mt-8 animate-in fade-in slide-in-from-top-4 duration-500">
            {/* --- STEPPER NAVIGATION --- */}
            <div className="flex mb-6 overflow-x-auto">
              {["Form WP", "Data Kendaraan", "BPKB & STNK"].map(
                (step, index) => (
                  <button
                    key={index}
                    type="button"
                    disabled
                    className={`flex-1 min-w-[120px] text-center py-3 border-b-2 text-xs font-bold uppercase tracking-widest transition-all ${
                      currentStep === index + 1
                        ? "border-blue-500 text-blue-500"
                                               : isDarkMode
                          ? "border-slate-700 text-slate-500"
                          : "border-gray-200 text-gray-400"
                    } cursor-not-allowed`}
                  >
                    {index + 1}. {step}
                  </button>
                ),
              )}
            </div>

            {/* --- FORM CONTENT --- */}
            <div className={`p-8 rounded-lg border shadow-md ${cardClass}`}>
              {/* STEP 1: FORM WP */}
              {currentStep === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    FORM WAJIB PAJAK (WP)
                  </h3>
                  <div>
                    <label className={labelClass}>No. Polisi</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={
                        isManualEntry
                          ? nopol
                          : draft
                            ? formatNopol(draft)
                            : nopol
                      }
                      readOnly={!isManualEntry}
                      onChange={(e) => {
                        if (!isManualEntry) return;
                        const next = e.target.value.toUpperCase();
                        setNopol(next);
                        const parsed = parseNopol(next);
                        if (!parsed) return;
                        updateDraft({
                          kodepolisi: parsed.kodepolisi,
                          objekbadanno: formatNopol(parsed),
                          kodelokasi: parsed.kodelokasi,
                        });
                      }}
                    />
                  </div>
                  <div>
                    {(migration || incoming) && <label className={labelClass}>Nopol lama (jika ada)
                      <input className={inputClass} value={draft?.nopollama ?? ""}
                        onChange={e => updateDraft({ nopollama: e.target.value.toUpperCase() })} />
                    </label>}
                    <label className={labelClass}>Warna Plat</label>
                    <div className="flex gap-4 p-2">
                      <label className="flex items-center text-sm opacity-50">
                        <input type="radio" disabled className="mr-2" /> Hitam
                      </label>
                      <label className="flex items-center text-sm font-semibold text-blue-500">
                        <input
                          type="radio"
                          checked
                          readOnly
                          className="mr-2 accent-blue-500"
                        />{" "}
                        Putih
                      </label>
                    </div>
                  </div>
                  {/* ... sisanya sama seperti field yang Anda minta ... */}
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Jenis Pajak")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.idjnsd === "string" ? draft.idjnsd : ""
                      }
                      emptyValue=""
                      emptyLabel="Pilih Jenis Pajak"
                      loadingLabel="Memuat jenis pajak..."
                      searchPlaceholder="Cari jenis pajak..."
                      searchValue={jnsPajakParentSearch}
                      onSearchChange={(next) => setJnsPajakParentSearch(next)}
                      options={jnsPajakItems
                        .filter((item) =>
                          matchesSearch(
                            getJnsPendapatanLabel(item),
                            jnsPajakParentSearch,
                          ),
                        )
                        .map((item) => ({
                          id: String(item.idjnsd),
                          label: getJnsPendapatanLabel(item),
                        }))}
                      selectedFallbackLabel={(() => {
                        const selectedId =
                          typeof draft?.idjnsd === "string"
                            ? draft.idjnsd.trim()
                            : "";
                        const selected = selectedId
                          ? jnsPajakItems.find(
                              (item) => String(item.idjnsd) === selectedId,
                            )
                          : null;
                        return selected
                          ? getJnsPendapatanLabel(selected)
                          : selectedId
                            ? `Jenis Pajak (${selectedId})`
                            : null;
                      })()}
                      loading={jnsPajakLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        const idjnsd = String(nextId ?? "");
                        updateDraft({ idjnsd: idjnsd ? idjnsd : null });
                      }}
                    />
                    {jnsPajakError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {jnsPajakError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nama Pemilik")}</label>
                    <input
                      type="text"
                      className={getInputClass("namabadan", 1)}
                      value={draft?.namabadan ?? ""}
                      onChange={(e) =>
                        updateDraft({ namabadan: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>NIK/KTP</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={16}
                      pattern="[0-9]{16}"
                      className={getInputClass("nikpemilik", 1)}
                      value={draft?.nikpemilik ?? ""}
                      onChange={(e) => {
                        updateDraft({ nikpemilik: e.target.value, idktp: 0 });
                      }}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Pekerjaan</label>
                    <input
                      type="text"
                      className={getInputClass("pekerjaan", 1)}
                      value={draft?.pekerjaan ?? ""}
                      onChange={(e) =>
                        updateDraft({ pekerjaan: e.target.value })
                      }
                    />
                  </div>
                  <div className="col-span-full">
                    <label className={labelClass}>{getRequiredLabel("Alamat Pemilik")}</label>
                    <textarea
                      rows={2}
                      className={getInputClass("alamat", 1)}
                      value={draft?.alamat ?? ""}
                      onChange={(e) => updateDraft({ alamat: e.target.value })}
                    ></textarea>
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Wilayah (Kecamatan)")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.idkecamatan === "number" &&
                        draft.idkecamatan !== 0
                          ? draft.idkecamatan
                          : 0
                      }
                      emptyValue={0}
                      emptyLabel="Pilih Kecamatan"
                      loadingLabel="Memuat kecamatan..."
                      searchPlaceholder="Cari kecamatan..."
                      searchValue={kecamatanSearch}
                      onSearchChange={(next) => {
                        setKecamatanSearch(next);
                        setKecamatanPage(1);
                      }}
                      options={kecamatanItems.map((item) => ({
                        id: item.idkecamatan,
                        label: item.nmkecamatan,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.nmkecamatan === "string" &&
                        draft.nmkecamatan.trim()
                          ? draft.nmkecamatan.trim()
                          : typeof draft?.idkecamatan === "number" &&
                              draft.idkecamatan !== 0
                            ? `Kecamatan (${draft.idkecamatan})`
                            : null
                      }
                      loading={kecamatanLoading}
                      inputClass={getInputClass("idkecamatan", 1)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        updateDraft({
                          idkabkokta: kecamatanItems.find(item => item.idkecamatan === nextId)?.idkabkota ?? null,
                          idkecamatan: nextId,
                          idkelurahan: 0,
                          nmkelurahan: "",
                          idrw: 0,
                          idrt: 0,
                        });
                        setKelurahanSearch("");
                        setKelurahanPage(1);
                        setRwSearch("");
                        setRwPage(1);
                        setRtSearch("");
                        setRtPage(1);
                      }}
                    />
                    {kecamatanTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {kecamatanItems.length} dari{" "}
                          {kecamatanTotal}
                        </span>
                        {kecamatanItems.length < kecamatanTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={kecamatanLoading}
                            onClick={() => setKecamatanPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {kecamatanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {kecamatanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Kelurahan/Desa")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.idkelurahan === "number" &&
                        draft.idkelurahan !== 0
                          ? draft.idkelurahan
                          : 0
                      }
                      emptyValue={0}
                      emptyLabel="Pilih Kelurahan"
                      loadingLabel="Memuat kelurahan..."
                      searchPlaceholder="Cari kelurahan..."
                      searchValue={kelurahanSearch}
                      onSearchChange={(next) => {
                        setKelurahanSearch(next);
                        setKelurahanPage(1);
                      }}
                      options={kelurahanItems.map((item) => ({
                        id: item.idkelurahan,
                        label: item.nmkelurahan,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.nmkelurahan === "string" &&
                        draft.nmkelurahan.trim()
                          ? draft.nmkelurahan.trim()
                          : typeof draft?.idkelurahan === "number" &&
                              draft.idkelurahan !== 0
                            ? `Kelurahan (${draft.idkelurahan})`
                            : null
                      }
                      loading={kelurahanLoading}
                      inputClass={getInputClass("idkelurahan", 1)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        updateDraft({ idkelurahan: nextId, idrw: 0, idrt: 0 });
                        setRwSearch("");
                        setRwPage(1);
                        setRtSearch("");
                        setRtPage(1);
                      }}
                    />
                    {kelurahanTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {kelurahanItems.length} dari{" "}
                          {kelurahanTotal}
                        </span>
                        {kelurahanItems.length < kelurahanTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={kelurahanLoading}
                            onClick={() => setKelurahanPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {kelurahanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {kelurahanError}
                      </div>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={labelClass}>RW</label>
                      <SearchableSelect
                        value={
                          typeof draft?.idrw === "number" && draft.idrw !== 0
                            ? draft.idrw
                            : 0
                        }
                        emptyValue={0}
                        emptyLabel="Pilih RW"
                        loadingLabel="Memuat RW..."
                        searchPlaceholder="Cari RW..."
                        searchValue={rwSearch}
                        onSearchChange={(next) => {
                          setRwSearch(next);
                          setRwPage(1);
                        }}
                        options={rwItems.map((item) => ({
                          id: item.idrw,
                          label: item.kdrw?.trim()
                            ? item.kdrw.trim()
                            : `RW (${item.idrw})`,
                        }))}
                        selectedFallbackLabel={
                          typeof draft?.idrw === "number" && draft.idrw !== 0
                            ? `RW (${draft.idrw})`
                            : null
                        }
                        loading={rwLoading}
                        inputClass={inputClass}
                        isDarkMode={isDarkMode}
                        onSelect={(nextId) => {
                          updateDraft({ idrw: nextId, idrt: 0 });
                          setRtSearch("");
                          setRtPage(1);
                        }}
                      />
                      {rwTotal !== null ? (
                        <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                          <span>
                            Menampilkan {rwItems.length} dari {rwTotal}
                          </span>
                          {rwItems.length < rwTotal ? (
                            <button
                              type="button"
                              className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                              disabled={rwLoading}
                              onClick={() => setRwPage((prev) => prev + 1)}
                            >
                              Muat lagi
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                      {rwError ? (
                        <div className="mt-1 text-xs text-red-500">
                          {rwError}
                        </div>
                      ) : null}
                    </div>
                    <div>
                      <label className={labelClass}>RT</label>
                      <SearchableSelect
                        value={
                          typeof draft?.idrt === "number" && draft.idrt !== 0
                            ? draft.idrt
                            : 0
                        }
                        emptyValue={0}
                        emptyLabel="Pilih RT"
                        loadingLabel="Memuat RT..."
                        searchPlaceholder="Cari RT..."
                        searchValue={rtSearch}
                        onSearchChange={(next) => {
                          setRtSearch(next);
                          setRtPage(1);
                        }}
                        options={rtItems.map((item) => ({
                          id: item.idrt,
                          label: item.kdrt?.trim()
                            ? item.kdrt.trim()
                            : `RT (${item.idrt})`,
                        }))}
                        selectedFallbackLabel={
                          typeof draft?.idrt === "number" && draft.idrt !== 0
                            ? `RT (${draft.idrt})`
                            : null
                        }
                        loading={rtLoading}
                        inputClass={inputClass}
                        isDarkMode={isDarkMode}
                        onSelect={(nextId) => updateDraft({ idrt: nextId })}
                      />
                      {rtTotal !== null ? (
                        <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                          <span>
                            Menampilkan {rtItems.length} dari {rtTotal}
                          </span>
                          {rtItems.length < rtTotal ? (
                            <button
                              type="button"
                              className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                              disabled={rtLoading}
                              onClick={() => setRtPage((prev) => prev + 1)}
                            >
                              Muat lagi
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                      {rtError ? (
                        <div className="mt-1 text-xs text-red-500">
                          {rtError}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Telp</label>
                    <input
                      type="number"
                      className={inputClass}
                      value={draft?.telepon ?? ""}
                      onChange={(e) => updateDraft({ telepon: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Fax</label>
                    <input
                      type="number"
                      className={inputClass}
                      value={draft?.fax ?? ""}
                      onChange={(e) => updateDraft({ fax: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tanggal Faktur</label>
                    <input
                      type="date"
                      className={inputClass}
                      style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                      value={draft?.tglsah ?? ""}
                      onChange={(e) => updateDraft({ tglsah: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tanggal Daftar</label>
                    <input
                      type="date"
                      className={inputClass}
                      style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                      value={draft?.tgldaftar ?? ""}
                      onChange={(e) =>
                        updateDraft({ tgldaftar: e.target.value })
                      }
                    />
                  </div>
                </div>
              )}

              {/* STEP 2: DATA KENDARAAN (Sama seperti sebelumnya) */}
              {currentStep === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    FORM DATA KENDARAAN
                  </h3>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Jenis Kendaraan")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.jnskendid === "string"
                          ? draft.jnskendid
                          : ""
                      }
                      emptyValue=""
                      emptyLabel="Pilih Jenis Kendaraan"
                      loadingLabel="Memuat jenis kendaraan..."
                      searchPlaceholder="Cari jenis kendaraan..."
                      searchValue={jnskendaraanSearch}
                      onSearchChange={(next) => {
                        setJnsKendaraanSearch(next);
                        setJnsKendaraanPage(1);
                      }}
                      options={jnskendaraanItems.map((item) => ({
                        id: item.jnskendid,
                        label: item.jnskend,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.jnskendid === "string" &&
                        draft.jnskendid.trim()
                          ? `Jenis (${draft.jnskendid.trim()})`
                          : null
                      }
                      loading={jnskendaraanLoading}
                      inputClass={getInputClass("jnskendid", 2)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) =>
                        updateDraft({ jnskendid: String(nextId) })
                      }
                    />
                    {jnskendaraanTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {jnskendaraanItems.length} dari{" "}
                          {jnskendaraanTotal}
                        </span>
                        {jnskendaraanItems.length < jnskendaraanTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={jnskendaraanLoading}
                            onClick={() =>
                              setJnsKendaraanPage((prev) => prev + 1)
                            }
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {jnskendaraanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {jnskendaraanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Merk")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.idmerk === "number" && draft.idmerk !== 0
                          ? draft.idmerk
                          : typeof (draft as { idmerek?: unknown })?.idmerek === "number" &&
                              (draft as { idmerek?: number }).idmerek !== 0
                            ? ((draft as { idmerek?: number }).idmerek as number)
                            : 0
                      }
                      emptyValue={0}
                      emptyLabel="Pilih Merk"
                      loadingLabel="Memuat merk..."
                      searchPlaceholder="Cari merk..."
                      searchValue={merkSearch}
                      onSearchChange={(next) => {
                        setMerkSearch(next);
                        setMerkPage(1);
                      }}
                      options={merkItems.map((item) => ({
                        id: item.idmerk,
                        label: item.kdmerk?.trim()
                          ? `${item.nmmerk} (${item.kdmerk.trim()})`
                          : item.nmmerk,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.merk === "string" && draft.merk.trim()
                          ? draft.merk.trim()
                          : typeof draft?.idmerk === "number" &&
                              draft.idmerk !== 0
                            ? `Merk (${draft.idmerk})`
                            : typeof (draft as { idmerek?: unknown })?.idmerek === "number" &&
                                (draft as { idmerek?: number }).idmerek !== 0
                              ? `Merk (${(draft as { idmerek?: number }).idmerek})`
                              : null
                      }
                      loading={merkLoading}
                      inputClass={getInputClass("idmerk", 2)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        const selected = nextId
                          ? merkItems.find((item) => item.idmerk === nextId)
                          : undefined;
                        updateDraft({
                          idmerk: nextId,
                          idmerek: nextId,
                          merk:
                            nextId === 0
                              ? ""
                              : selected
                                ? selected.nmmerk
                                : (draft?.merk ?? ""),
                        });
                      }}
                    />
                    {merkTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {merkItems.length} dari {merkTotal}
                        </span>
                        {merkItems.length < merkTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={merkLoading}
                            onClick={() => setMerkPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {merkError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {merkError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Tipe Kendaraan")}</label>
                    <input
                      type="text"
                      className={getInputClass("tipe", 2)}
                      value={draft?.tipe ?? ""}
                      onChange={(e) => updateDraft({ tipe: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor Rangka")}</label>
                    <input
                      type="text"
                      className={getInputClass("norangka", 2)}
                      value={draft?.norangka ?? ""}
                      onChange={(e) =>
                        updateDraft({ norangka: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor Mesin")}</label>
                    <input
                      type="text"
                      className={getInputClass("nomesin", 2)}
                      value={draft?.nomesin ?? ""}
                      onChange={(e) => updateDraft({ nomesin: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Warna Kendaraan")}</label>
                    <input
                      type="text"
                      className={getInputClass("warna", 2)}
                      value={draft?.warna ?? ""}
                      onChange={(e) => updateDraft({ warna: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Kendaraan Ke")}</label>
                    <input
                      type="number"
                      className={getInputClass("kendke", 2)}
                      value={
                        draft?.kendke !== undefined ? String(draft.kendke) : ""
                      }
                      onChange={(e) =>
                        updateDraft({ kendke: toNumberOrZero(e.target.value) })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Tahun Pembuatan")}</label>
                    <input
                      type="text"
                      className={getInputClass("tahunbuat", 2)}
                      value={
                        draft?.tahunbuat !== undefined
                          ? String(draft.tahunbuat)
                          : ""
                      }
                      onChange={(e) =>
                        updateDraft({
                          tahunbuat: toNumberOrZero(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Isi Silinder</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={
                        draft?.cylinder !== undefined
                          ? String(draft.cylinder)
                          : ""
                      }
                      onChange={(e) =>
                        updateDraft({
                          cylinder: toNumberOrZero(e.target.value),
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Bahan Bakar</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={draft?.bbm ?? ""}
                      onChange={(e) => updateDraft({ bbm: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Asal kendaraan")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.kdmilik === "string" ? draft.kdmilik : ""
                      }
                      emptyValue=""
                      emptyLabel="Pilih Asal kendaraan"
                      loadingLabel="Memuat asal kendaraan..."
                      searchPlaceholder="Cari asal kendaraan..."
                      searchValue={milikSearch}
                      onSearchChange={(next) => {
                        setMilikSearch(next);
                        setMilikPage(1);
                      }}
                      options={milikItems.map((item) => ({
                        id: item.kdmilik,
                        label: `${item.kdmilik} - ${item.milik}`,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.kdmilik === "string" &&
                        draft.kdmilik.trim()
                          ? draft.kdmilik.trim()
                          : null
                      }
                      loading={milikLoading}
                      inputClass={getInputClass("kdmilik", 2)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) =>
                        updateDraft({ kdmilik: String(nextId) })
                      }
                    />
                    {milikTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {milikItems.length} dari {milikTotal}
                        </span>
                        {milikItems.length < milikTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={milikLoading}
                            onClick={() => setMilikPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {milikError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {milikError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Kepemilikan")}</label>
                    <SearchableSelect
                      value={
                        typeof draft?.kdguna === "string" ? draft.kdguna : ""
                      }
                      emptyValue=""
                      emptyLabel="Pilih Kepemilikan"
                      loadingLabel="Memuat kepemilikan..."
                      searchPlaceholder="Cari kepemilikan..."
                      searchValue={gunaSearch}
                      onSearchChange={(next) => {
                        setGunaSearch(next);
                        setGunaPage(1);
                      }}
                      options={gunaItems.map((item) => ({
                        id: item.kdguna,
                        label: `${item.kdguna} - ${item.guna}`,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.kdguna === "string" && draft.kdguna.trim()
                          ? draft.kdguna.trim()
                          : null
                      }
                      loading={gunaLoading}
                      inputClass={getInputClass("kdguna", 2)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) =>
                        updateDraft({ kdguna: String(nextId) })
                      }
                    />
                    {gunaTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {gunaItems.length} dari {gunaTotal}
                        </span>
                        {gunaItems.length < gunaTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={gunaLoading}
                            onClick={() => setGunaPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {gunaError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {gunaError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Pajak Terakhir</label>
                    <input
                      type="date"
                      className={inputClass}
                      style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                      value={draft?.tglskp ?? ""}
                      onChange={(e) => updateDraft({ tglskp: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>SKP Terakhir</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={draft?.lastskp ?? ""}
                      onChange={(e) => updateDraft({ lastskp: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {/* STEP 3: BPKB & STNK (Sama seperti sebelumnya) */}
              {currentStep === 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    FORM BPKB DAN STNK
                  </h3>
                  <div>
                    <label className={labelClass}>Nomor Daftar</label>
                    <input
                      type="text"
                      className={getInputClass("nodaftar", 3)}
                      value={draft?.nodaftar ?? ""}
                      onChange={(e) =>
                        updateDraft({ nodaftar: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor BPKB")}</label>
                    <input
                      type="text"
                      className={getInputClass("nobpkb", 3)}
                      value={draft?.nobpkb ?? ""}
                      onChange={(e) => updateDraft({ nobpkb: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Nomor Registrasi</label>
                    <input
                      type="text"
                      className={getInputClass("daftarstnk", 3)}
                      value={draft?.daftarstnk ?? ""}
                      onChange={(e) =>
                        updateDraft({ daftarstnk: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Model Kendaraan</label>
                    <SearchableSelect
                      value={
                        typeof draft?.modelid === "string" ? draft.modelid : ""
                      }
                      emptyValue=""
                      emptyLabel="Pilih Model Kendaraan"
                      loadingLabel="Memuat model kendaraan..."
                      searchPlaceholder="Cari model..."
                      searchValue={modelSearch}
                      onSearchChange={(next) => {
                        setModelSearch(next);
                        setModelPage(1);
                      }}
                      options={modelItems.map((item) => ({
                        id: item.modelid,
                        label: `${item.modelid} - ${item.model}`,
                      }))}
                      selectedFallbackLabel={
                        typeof draft?.modelid === "string" &&
                        draft.modelid.trim()
                          ? `Model (${draft.modelid.trim()})`
                          : typeof draft?.idgroupusaha === "string" &&
                              draft.idgroupusaha.trim()
                            ? `Model (${draft.idgroupusaha.trim()})`
                            : null
                      }
                      loading={modelLoading}
                      inputClass={getInputClass("modelid", 3)}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) =>
                        updateDraft({ modelid: String(nextId) })
                      }
                    />
                    {modelTotal !== null ? (
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          Menampilkan {modelItems.length} dari {modelTotal}
                        </span>
                        {modelItems.length < modelTotal ? (
                          <button
                            type="button"
                            className="text-blue-600 hover:text-blue-700 disabled:opacity-50"
                            disabled={modelLoading}
                            onClick={() => setModelPage((prev) => prev + 1)}
                          >
                            Muat lagi
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                    {modelError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {modelError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Kode Lokasi</label>
                    <input
                      type="text"
                      className={getInputClass("kodelokasi", 3)}
                      value={draft?.kodelokasi ?? ""}
                      onChange={(e) =>
                        updateDraft({ kodelokasi: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor STNK")}</label>
                    <input
                      type="text"
                      className={getInputClass("nostnkb", 3)}
                      value={draft?.nostnkb ?? ""}
                      onChange={(e) => updateDraft({ nostnkb: e.target.value })}
                    />
                  </div>
                  <div className="col-span-full">
                    <label className={labelClass}>
                      {getRequiredLabel("Masa Berlaku STNK (Tanggal s.d.)")}
                    </label>
                    <div className="flex flex-col gap-2 md:flex-row md:items-center">
                      <input
                        type="date"
                        className={getInputClass("tglstnk", 3)}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={draft?.tglstnk ?? ""}
                        onChange={(e) =>
                          updateDraft({ tglstnk: e.target.value })
                        }
                      />
                      <div className="text-center text-xs font-bold uppercase tracking-wider text-slate-500 md:px-2">
                        s.d.
                      </div>
                      <input
                        type="date"
                        className={getInputClass("sdstnk", 3)}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={draft?.sdstnk ?? ""}
                        disabled
                        readOnly
                      />

                      {/* tombol otomatis */}
                      <button
                        type="button"
                        onClick={handleNextPeriod}
                        title="Tambah 5 Tahun Berikutnya"
                        className="rounded bg-blue-600 p-1.5 text-white hover:bg-blue-700 disabled:bg-gray-400"
                        disabled={!draft?.sdstnk}
                      >
                        <FastForward size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* FOOTER ACTIONS */}
              <div className="mt-10 pt-6 border-t border-gray-100 dark:border-slate-700 flex justify-between">
                <button
                  disabled={isSaving || currentStep === 1}
                  onClick={() => setCurrentStep((prev) => prev - 1)}
                  className={`px-6 py-2 rounded-md text-xs font-bold tracking-widest transition ${
                    currentStep === 1
                      ? "opacity-0 pointer-events-none"
                      : "bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300"
                  }`}
                >
                  KEMBALI
                </button>
                <button
                  onClick={handleNext}
                  disabled={isSaving || (migration && currentStep === 3)}
                  className={`px-10 py-2 rounded-md text-xs font-bold tracking-widest text-white shadow-lg transition ${
                    currentStep === 3
                      ? "bg-green-600 hover:bg-green-700"
                      : "bg-blue-600 hover:bg-blue-700"
                  } disabled:opacity-60`}
                >
                  {isSaving
                    ? "MENYIMPAN..."
                    : currentStep === 3
                      ? (migration ? "HANYA BACA" : "SIMPAN")
                      : "LANJUT"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
