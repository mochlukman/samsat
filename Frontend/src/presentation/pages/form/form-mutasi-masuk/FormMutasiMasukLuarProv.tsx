import { useEffect, useRef, useState } from "react";
import { Calendar, ChevronLeft, Save, Search } from "lucide-react";
import { useNavigate, useOutletContext } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import type { ApiError } from "../../../../Api/http";
import { getStoredAuth, getStoredUserId } from "../../../../Api/appuser";
import { masterWpApi, type MasterWp } from "../../../../Api/masterwp";
import { jnsPajakApi, type JnsPajak } from "../../../../Api/jnspajak";
import { masterKtpApi, type MasterKtp } from "../../../../Api/masterktp";
import {
  masterKecamatanApi,
  type MasterKecamatan,
} from "../../../../Api/masterkecamatan";
import {
  masterKelurahanApi,
  type MasterKelurahan,
} from "../../../../Api/masterkelurahan";
import { masterRwApi, type MasterRw } from "../../../../Api/masterrw";
import { masterRtApi, type MasterRt } from "../../../../Api/masterrt";
import {
  jnsKendaraanApi,
  type JnsKendaraan,
} from "../../../../Api/jnskendaraan";
import { masterMerkApi, type MasterMerk } from "../../../../Api/mastermerk";
import { jnsMilikApi, type JnsMilik } from "../../../../Api/jnsmilik";
import { jnsGunaApi, type JnsGuna } from "../../../../Api/jnsguna";
import { jnsModelApi, type JnsModel } from "../../../../Api/jnsmodel";
import { simeriPendaftaranApi } from "../../../../Api/simeriPendaftaran";
import {
  formatNopol,
  parseNopol,
  type MasterWpDraft,
} from "../../../../Api/masterwpDummy";
import { getErrorMessage } from "../../../../shared/helpers";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";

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
  const skeletonItemBaseClass = isDarkMode ? "bg-slate-700/70" : "bg-slate-200";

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
        <span
          className={`${selectedLabel ? "" : "text-gray-400"} min-w-0 flex-1 truncate`}
        >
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
              placeholder={searchPlaceholder}
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              className={`w-full px-3 py-2 rounded-md text-sm border ${
                isDarkMode
                  ? "bg-slate-800 border-slate-700 text-white"
                  : "bg-white border-gray-200"
              }`}
            />
          </div>

          <div className="max-h-60 overflow-auto">
            {loading ? (
              <div className="p-2 space-y-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-8 rounded ${skeletonItemBaseClass}`}
                  />
                ))}
              </div>
            ) : null}

            {!loading && options.length === 0 ? (
              <div
                className={`px-3 py-2 text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
              >
                Tidak ada data.
              </div>
            ) : null}

            {!loading
              ? options.map((option) => (
                  <button
                    key={String(option.id)}
                    type="button"
                    className={`w-full px-3 py-2 text-sm text-left hover:${isDarkMode ? "bg-slate-800" : "bg-slate-50"}`}
                    onClick={() => {
                      onSelect(option.id);
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                ))
              : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const todayDate = () => new Date().toISOString().slice(0, 10);
const getAuditUserid = () => getStoredUserId() ?? "dummy";
const getAuthPayload = () => {
  const auth = getStoredAuth();
  if (!auth) return undefined;
  return { token: auth.token, tokenType: auth.tokenType };
};

const LIMIT = 20;
const MAX_DROPDOWN_ITEMS = 500;

const takeUniqueBy = <T, K extends string | number>(
  items: T[],
  getKey: (item: T) => K,
) => {
  const seen = new Set<K>();
  const result: T[] = [];
  for (const item of items) {
    const key = getKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
};

const parseSortableNumber = (value: unknown) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D+/g, "");
  if (!digits) return null;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const formatThreeDigitCode = (value: unknown) => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const numeric = parseSortableNumber(trimmed);
  if (numeric === null) return trimmed;
  const asString = String(numeric);
  return asString.length >= 3 ? asString : asString.padStart(3, "0");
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

const normalizeError = (error: unknown) => {
  if (typeof error === "object" && error !== null) {
    const apiError = error as Partial<ApiError>;
    if (typeof apiError.message === "string" && apiError.message.trim() !== "")
      return apiError.message;
    if (typeof apiError.status === "number")
      return `Request gagal (${apiError.status})`;
  }
  return getErrorMessage(error) || "Terjadi kesalahan.";
};

const normalizeNopolQuery = (value: string) =>
  value.toUpperCase().replace(/\\s+/g, " ").trim();

const ensureDraftDefaults = (draft: MasterWpDraft): MasterWpDraft => ({
  ...draft,
  tgldaftar:
    typeof draft.tgldaftar === "string" && draft.tgldaftar.trim()
      ? draft.tgldaftar
      : todayDate(),
  tglsah:
    typeof draft.tglsah === "string" && draft.tglsah.trim()
      ? draft.tglsah
      : todayDate(),
  kdplat:
    typeof draft.kdplat === "string" && draft.kdplat.trim()
      ? draft.kdplat
      : "H",
  insidentil:
    typeof draft.insidentil === "string" && draft.insidentil.trim()
      ? draft.insidentil
      : "0",
  putih: typeof draft.putih === "string" ? draft.putih : "0",
  created_by:
    typeof draft.created_by === "string" && draft.created_by.trim()
      ? draft.created_by
      : getAuditUserid(),
  updated_by: getAuditUserid(),
});

const toApiPayload = (draft: MasterWpDraft): Omit<MasterWp, "idwp"> => ({
  objekbadanno: formatNopol(draft),
  namabadan: draft.namabadan ?? "",
  insidentil: draft.insidentil ?? "0",
  nopollama: typeof draft.nopollama === "string" ? draft.nopollama : "",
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
  idmerk: toNullableNumber(draft.idmerk),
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
});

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

export const FormMutasiMasukLuarProv = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();

  const [nopol, setNopol] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchErrorMessage, setSearchErrorMessage] = useState<string | null>(
    null,
  );

  const [draft, setDraft] = useState<MasterWpDraft | null>(null);
  const updateDraft = (next: Partial<MasterWpDraft>) =>
    setDraft((prev) => (prev ? { ...prev, ...next } : prev));

  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [isSaving, setIsSaving] = useState(false);

  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
    onConfirm?: () => void;
  } | null>(null);

  const inputClass = isDarkMode
    ? "w-full px-4 py-2 rounded-md text-sm border bg-slate-900 border-slate-700 text-white focus:ring-2 focus:ring-blue-500 outline-none"
    : "w-full px-4 py-2 rounded-md text-sm border bg-white border-gray-300 focus:ring-2 focus:ring-blue-500 outline-none";

  const labelClass = `block text-xs font-bold uppercase tracking-wider mb-1 ${isDarkMode ? "text-gray-400" : "text-gray-500"}`;

  const selectedKecamatanId = draft
    ? (toNullableNumber(draft.idkecamatan) ?? 0)
    : 0;
  const selectedKelurahanId = draft
    ? (toNullableNumber(draft.idkelurahan) ?? 0)
    : 0;
  const selectedRwId = draft ? (toNullableNumber(draft.idrw) ?? 0) : 0;
  const handleSearch = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = normalizeNopolQuery(nopol);
    if (!query) return;

    setIsSearching(true);
    setSearchErrorMessage(null);
    setDraft(null);
    try {
      const result = await simeriPendaftaranApi.getByObjekbadanno(query);
      if (!result) {
        setSearchErrorMessage("Data kendaraan tidak ditemukan.");
        return;
      }
      const parsed = parseNopol(query.replace(/\s+/g, ""));
      const normalized = ensureDraftDefaults({
        ...result,
        kodepolisi: parsed?.kodepolisi ?? result.kodepolisi,
        objekbadanno: parsed?.objekbadanno ?? result.objekbadanno,
        kodelokasi: parsed?.kodelokasi ?? result.kodelokasi,
      });
      setDraft(normalized);
      setActiveTab(1);
    } catch (e) {
      setSearchErrorMessage(normalizeError(e));
    } finally {
      setIsSearching(false);
    }
  };

  const handleSave = async () => {
    if (!draft) return;
    const auth = getAuthPayload();
    if (!auth) {
      setDialog({
        title: "Belum login",
        message: "Token tidak ditemukan. Silakan login ulang.",
        variant: "warning",
      });
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        ...toApiPayloadWithAudit(draft),
        tglvalidpolin: (draft.tglvalidpolin ?? todayDate()) as string,
      };
      await masterWpApi.createMutasi(payload, { auth });
      setDialog({
        title: "Berhasil",
        message: "Data mutasi masuk berhasil disimpan.",
        variant: "success",
        onConfirm: () =>
          navigate("/kendaraan/kendaraan-mutasi-masuk", {
            state: {
              created: true,
              objekbadanno: formatNopol(draft),
              message: "Data mutasi masuk berhasil disimpan.",
            },
          }),
      });
    } catch (e) {
      const status =
        typeof e === "object" && e !== null && "status" in e
          ? (e as { status?: unknown }).status
          : undefined;
      if (status === 409) {
        try {
          await masterWpApi.mutasiMasukValidasi(
            {
              objekbadanno: formatNopol(draft),
              tglvalidasi: draft.tglvalidpolin ?? todayDate(),
            },
            { auth },
          );
          setDialog({
            title: "Berhasil",
            message:
              "Data sudah ada, berhasil divalidasi sebagai mutasi masuk.",
            variant: "success",
            onConfirm: () =>
              navigate("/kendaraan/kendaraan-mutasi-masuk", {
                state: {
                  created: true,
                  objekbadanno: formatNopol(draft),
                  message:
                    "Data sudah ada, berhasil divalidasi sebagai mutasi masuk.",
                },
              }),
          });
          return;
        } catch (inner) {
          setDialog({
            title: "Gagal validasi",
            message: normalizeError(inner),
            variant: "error",
          });
          return;
        }
      }
      setDialog({
        title: "Gagal menyimpan",
        message: normalizeError(e),
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const [jnsPajakItems, setJnsPajakItems] = useState<JnsPajak[]>([]);
  const [jnsPajakLoading, setJnsPajakLoading] = useState(false);
  const [jnsPajakError, setJnsPajakError] = useState<string | null>(null);
  const [jnsPajakSearch, setJnsPajakSearch] = useState("");

  const [ktpItems, setKtpItems] = useState<MasterKtp[]>([]);
  const [ktpLoading, setKtpLoading] = useState(false);
  const [ktpError, setKtpError] = useState<string | null>(null);
  const [ktpSearch, setKtpSearch] = useState("");

  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([]);
  const [kecamatanLoading, setKecamatanLoading] = useState(false);
  const [kecamatanError, setKecamatanError] = useState<string | null>(null);
  const [kecamatanSearch, setKecamatanSearch] = useState("");

  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([]);
  const [kelurahanLoading, setKelurahanLoading] = useState(false);
  const [kelurahanError, setKelurahanError] = useState<string | null>(null);
  const [kelurahanSearch, setKelurahanSearch] = useState("");

  const [rwItems, setRwItems] = useState<MasterRw[]>([]);
  const [rwLoading, setRwLoading] = useState(false);
  const [rwError, setRwError] = useState<string | null>(null);
  const [rwSearch, setRwSearch] = useState("");

  const [rtItems, setRtItems] = useState<MasterRt[]>([]);
  const [rtLoading, setRtLoading] = useState(false);
  const [rtError, setRtError] = useState<string | null>(null);
  const [rtSearch, setRtSearch] = useState("");

  const [jnskendaraanItems, setJnsKendaraanItems] = useState<JnsKendaraan[]>(
    [],
  );
  const [jnskendaraanLoading, setJnsKendaraanLoading] = useState(false);
  const [jnskendaraanError, setJnsKendaraanError] = useState<string | null>(
    null,
  );
  const [jnskendaraanSearch, setJnsKendaraanSearch] = useState("");

  const [merkItems, setMerkItems] = useState<MasterMerk[]>([]);
  const [merkLoading, setMerkLoading] = useState(false);
  const [merkError, setMerkError] = useState<string | null>(null);
  const [merkSearch, setMerkSearch] = useState("");

  const [milikItems, setMilikItems] = useState<JnsMilik[]>([]);
  const [milikLoading, setMilikLoading] = useState(false);
  const [milikError, setMilikError] = useState<string | null>(null);
  const [milikSearch, setMilikSearch] = useState("");

  const [gunaItems, setGunaItems] = useState<JnsGuna[]>([]);
  const [gunaLoading, setGunaLoading] = useState(false);
  const [gunaError, setGunaError] = useState<string | null>(null);
  const [gunaSearch, setGunaSearch] = useState("");

  const [modelItems, setModelItems] = useState<JnsModel[]>([]);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelSearch, setModelSearch] = useState("");

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setJnsPajakLoading(true);
        setJnsPajakError(null);
        try {
          const response = await jnsPajakApi.dropdown(
            { page: 1, limit: LIMIT, search: jnsPajakSearch },
            { signal: ac.signal },
          );
          setJnsPajakItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;

          const status =
            typeof e === "object" && e !== null && "status" in e
              ? (e as { status?: unknown }).status
              : undefined;
          const message =
            typeof e === "object" && e !== null && "message" in e
              ? (e as { message?: unknown }).message
              : undefined;
          const messageText =
            typeof message === "string" ? message : String(message ?? "");

          if (status === 404 || /not found/i.test(messageText)) {
            try {
              const all = await jnsPajakApi.list({ signal: ac.signal });
              const search = jnsPajakSearch.trim().toLowerCase();
              const filtered = search
                ? all.filter((item) => {
                    const kd = String(item.kdjnspjk ?? "").toLowerCase();
                    const nm = String(item.nmjnspjk ?? "").toLowerCase();
                    const ket = String(item.keterangan ?? "").toLowerCase();
                    return (
                      kd.includes(search) ||
                      nm.includes(search) ||
                      ket.includes(search)
                    );
                  })
                : all;
              if (ac.signal.aborted) return;
              setJnsPajakItems(filtered.slice(0, LIMIT));
              setJnsPajakError(null);
              return;
            } catch (inner) {
              if (ac.signal.aborted) return;
              setJnsPajakItems([]);
              setJnsPajakError(normalizeError(inner));
              return;
            }
          }

          setJnsPajakItems([]);
          setJnsPajakError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setJnsPajakLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [jnsPajakSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setKtpLoading(true);
        setKtpError(null);
        try {
          const response = await masterKtpApi.dropdown(
            { page: 1, limit: LIMIT, search: ktpSearch },
            { signal: ac.signal },
          );
          setKtpItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setKtpItems([]);
          setKtpError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setKtpLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [ktpSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setKecamatanLoading(true);
        setKecamatanError(null);
        try {
          const collected: MasterKecamatan[] = [];
          let page = 1;
          while (!ac.signal.aborted && collected.length < MAX_DROPDOWN_ITEMS) {
            const response = await masterKecamatanApi.dropdown(
              { page, limit: LIMIT, search: kecamatanSearch },
              { signal: ac.signal },
            );
            const items = response.items ?? [];
            collected.push(...items);
            if (items.length < LIMIT) break;
            page += 1;
            if (page > 200) break;
          }

          if (ac.signal.aborted) return;
          setKecamatanItems(
            takeUniqueBy(collected, (item) => item.idkecamatan).sort((a, b) =>
              a.nmkecamatan.localeCompare(b.nmkecamatan),
            ),
          );
        } catch (e) {
          if (ac.signal.aborted) return;
          setKecamatanItems([]);
          setKecamatanError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setKecamatanLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [kecamatanSearch]);

  useEffect(() => {
    if (!selectedKecamatanId) {
      setKelurahanItems([]);
      return;
    }
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setKelurahanLoading(true);
        setKelurahanError(null);
        try {
          const matches: MasterKelurahan[] = [];
          let page = 1;
          while (!ac.signal.aborted && matches.length < MAX_DROPDOWN_ITEMS) {
            const response = await masterKelurahanApi.dropdown(
              {
                page,
                limit: LIMIT,
                idkecamatan: selectedKecamatanId,
                search: kelurahanSearch,
              },
              { signal: ac.signal },
            );
            const items = response.items ?? [];
            matches.push(
              ...items.filter(
                (item) => Number(item.idkecamatan) === selectedKecamatanId,
              ),
            );
            if (items.length < LIMIT) break;
            page += 1;
            if (page > 200) break;
          }
          if (ac.signal.aborted) return;
          setKelurahanItems(
            takeUniqueBy(matches, (item) => item.idkelurahan).sort((a, b) =>
              a.nmkelurahan.localeCompare(b.nmkelurahan),
            ),
          );
        } catch (e) {
          if (ac.signal.aborted) return;
          setKelurahanItems([]);
          setKelurahanError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setKelurahanLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [kelurahanSearch, selectedKecamatanId]);

  useEffect(() => {
    if (!selectedKelurahanId) {
      setRwItems([]);
      return;
    }
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setRwLoading(true);
        setRwError(null);
        try {
          const response = await masterRwApi.dropdown(
            {
              page: 1,
              limit: LIMIT,
              idkelurahan: selectedKelurahanId,
              search: rwSearch,
            },
            { signal: ac.signal },
          );
          const items = takeUniqueBy(response.items ?? [], (item) => item.idrw);
          const sorted = items.sort((a, b) => {
            const av = typeof a.kdrw === "string" ? a.kdrw.trim() : "";
            const bv = typeof b.kdrw === "string" ? b.kdrw.trim() : "";
            const an = parseSortableNumber(av);
            const bn = parseSortableNumber(bv);
            if (an !== null && bn !== null && an !== bn) return an - bn;
            return av.localeCompare(bv);
          });
          setRwItems(sorted);
        } catch (e) {
          if (ac.signal.aborted) return;
          setRwItems([]);
          setRwError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setRwLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [rwSearch, selectedKelurahanId]);

  useEffect(() => {
    if (!selectedRwId) {
      setRtItems([]);
      return;
    }
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setRtLoading(true);
        setRtError(null);
        try {
          const response = await masterRtApi.dropdown(
            { page: 1, limit: LIMIT, idrw: selectedRwId, search: rtSearch },
            { signal: ac.signal },
          );
          const items = takeUniqueBy(response.items ?? [], (item) => item.idrt);
          const sorted = items.sort((a, b) => {
            const av = typeof a.kdrt === "string" ? a.kdrt.trim() : "";
            const bv = typeof b.kdrt === "string" ? b.kdrt.trim() : "";
            const an = parseSortableNumber(av);
            const bn = parseSortableNumber(bv);
            if (an !== null && bn !== null && an !== bn) return an - bn;
            return av.localeCompare(bv);
          });
          setRtItems(sorted);
        } catch (e) {
          if (ac.signal.aborted) return;
          setRtItems([]);
          setRtError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setRtLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [rtSearch, selectedRwId]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setJnsKendaraanLoading(true);
        setJnsKendaraanError(null);
        try {
          const response = await jnsKendaraanApi.dropdown(
            { page: 1, limit: LIMIT, search: jnskendaraanSearch },
            { signal: ac.signal },
          );
          setJnsKendaraanItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setJnsKendaraanItems([]);
          setJnsKendaraanError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setJnsKendaraanLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [jnskendaraanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setMerkLoading(true);
        setMerkError(null);
        try {
          const response = await masterMerkApi.dropdown(
            { page: 1, limit: LIMIT, search: merkSearch },
            { signal: ac.signal },
          );
          setMerkItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setMerkItems([]);
          setMerkError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setMerkLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [merkSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setMilikLoading(true);
        setMilikError(null);
        try {
          const response = await jnsMilikApi.dropdown(
            { page: 1, limit: LIMIT, search: milikSearch },
            { signal: ac.signal },
          );
          setMilikItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setMilikItems([]);
          setMilikError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setMilikLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [milikSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setGunaLoading(true);
        setGunaError(null);
        try {
          const response = await jnsGunaApi.dropdown(
            { page: 1, limit: LIMIT, search: gunaSearch },
            { signal: ac.signal },
          );
          setGunaItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setGunaItems([]);
          setGunaError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setGunaLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [gunaSearch]);

  useEffect(() => {
    const ac = new AbortController();
    const handle = setTimeout(() => {
      const load = async () => {
        setModelLoading(true);
        setModelError(null);
        try {
          const response = await jnsModelApi.dropdown(
            { page: 1, limit: LIMIT, search: modelSearch },
            { signal: ac.signal },
          );
          setModelItems(response.items ?? []);
        } catch (e) {
          if (ac.signal.aborted) return;
          setModelItems([]);
          setModelError(normalizeError(e));
        } finally {
          if (!ac.signal.aborted) setModelLoading(false);
        }
      };
      void load();
    }, 250);
    return () => {
      clearTimeout(handle);
      ac.abort();
    };
  }, [modelSearch]);

  return (
    <div className="p-4 space-y-6">
      <SavingOverlay
        open={isSaving}
        isDarkMode={isDarkMode}
        label="Menyimpan..."
      />
      {dialog ? (
        <AppDialog
          open
          isDarkMode={isDarkMode}
          title={dialog.title}
          message={dialog.message}
          variant={dialog.variant}
          onConfirm={() => {
            const cb = dialog.onConfirm;
            setDialog(null);
            cb?.();
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/kendaraan/kendaraan-mutasi-masuk")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-bold transition-colors ${
            isDarkMode
              ? "bg-slate-800 text-white hover:bg-slate-700"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
          }`}
        >
          <ChevronLeft size={18} />
          Kembali
        </button>
        <div className="text-right">
          <div
            className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-800"}`}
          >
            Form Mutasi Masuk (Luar Prov)
          </div>
          <div className="text-xs text-slate-500">
            Cari kendaraan via `/simeri/pendaftaran?objekbadanno=...` lalu
            simpan.
          </div>
        </div>
      </div>

      <SectionCard
        title="Pencarian Data"
        subtitle="Ketik nomor polisi lalu klik Cari"
        isDarkMode={isDarkMode}
      >
        <form
          onSubmit={handleSearch}
          className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end"
        >
          <div>
            <label className={labelClass}>Nomor Polisi</label>
            <div className="relative">
              <Search
                size={18}
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
              />
              <input
                value={nopol}
                onChange={(e) => setNopol(e.target.value)}
                className={`${inputClass} pl-10`}
                placeholder="Contoh: DG 5792 TE"
                autoComplete="off"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={isSearching}
            className={`px-5 py-2 rounded-md font-bold text-sm transition-colors ${
              isSearching
                ? "bg-gray-200 text-gray-500"
                : isDarkMode
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            {isSearching ? "Mencari..." : "Cari"}
          </button>
        </form>

        {searchErrorMessage ? (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
            <div className="text-sm font-bold text-rose-700">Gagal</div>
            <div className="mt-1 text-xs text-rose-600">
              {searchErrorMessage}
            </div>
          </div>
        ) : null}
      </SectionCard>

      {/* {!draft && !searchErrorMessage ? (
        <SectionCard title="Hasil Pencarian" subtitle="Belum ada data" isDarkMode={isDarkMode}>
          <div className={isDarkMode ? 'text-slate-300 text-sm' : 'text-slate-600 text-sm'}>
            Masukkan nomor polisi lalu klik Cari.
          </div>
        </SectionCard>
      ) : null} */}

      {draft ? (
        <>
          <div className="flex justify-between items-center">
            <div
              className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
            >
              Data terpilih:{" "}
              <span className="font-bold">{formatNopol(draft)}</span>
            </div>
            <button
              type="button"
              className={`px-4 py-2 rounded-md text-xs font-bold transition-colors ${
                isDarkMode
                  ? "bg-slate-800 text-white hover:bg-slate-700"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
              onClick={() => {
                setDraft(null);
                setActiveTab(1);
              }}
            >
              Ganti Data
            </button>
          </div>

          <div
            className="flex mb-2 overflow-x-auto"
            role="tablist"
            aria-label="Form mutasi masuk luar prov"
          >
            {[
              { id: 1 as const, label: "Mutasi Masuk" },
              { id: 2 as const, label: "Data Kendaraan" },
              { id: 3 as const, label: "BPKB & STNK" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[180px] text-center py-3 border-b-2 text-xs font-bold uppercase tracking-widest transition-all ${
                  activeTab === tab.id
                    ? "border-blue-500 text-blue-500"
                    : isDarkMode
                      ? "border-slate-700 text-slate-500 hover:text-slate-200"
                      : "border-gray-200 text-gray-400 hover:text-gray-700"
                }`}
              >
                {tab.id}. {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 1 ? (
            <SectionCard
              title="Form Mutasi Masuk"
              subtitle="Data wajib pajak & mutasi masuk"
              isDarkMode={isDarkMode}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div>
                  <label className={labelClass}>No. Polisi</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={formatNopol(draft)}
                    disabled
                  />
                </div>
                <div>
                  <label className={labelClass}>Warna Plat</label>
                  <div className="flex items-center gap-6 pt-2">
                    <label
                      className={`inline-flex items-center gap-2 text-sm ${isDarkMode ? "text-slate-200" : "text-gray-700"}`}
                    >
                      <input type="radio" checked disabled />
                      Hitam
                    </label>
                    <label
                      className={`inline-flex items-center gap-2 text-sm ${isDarkMode ? "text-slate-200" : "text-gray-700"}`}
                    >
                      <input
                        type="checkbox"
                        checked={String(draft.putih ?? "") === "1"}
                        onChange={(e) =>
                          updateDraft({
                            putih: e.target.checked ? "1" : "0",
                            kdplat: "H",
                          })
                        }
                      />
                      Putih
                    </label>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Jenis Pajak</label>
                  <SearchableSelect
                    value={typeof draft.idjnsd === "string" ? draft.idjnsd : ""}
                    emptyValue=""
                    emptyLabel="Pilih Jenis Pajak"
                    loadingLabel="Memuat jenis pajak..."
                    searchPlaceholder="Cari jenis pajak..."
                    searchValue={jnsPajakSearch}
                    onSearchChange={setJnsPajakSearch}
                    options={jnsPajakItems.map((item) => ({
                      id: item.kdjnspjk,
                      label: `${item.kdjnspjk} - ${item.nmjnspjk}`,
                    }))}
                    selectedFallbackLabel={
                      typeof draft.idjnsd === "string" && draft.idjnsd
                        ? `Jenis Pajak (${draft.idjnsd})`
                        : null
                    }
                    loading={jnsPajakLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) =>
                      updateDraft({ idjnsd: String(nextId) })
                    }
                  />
                  {jnsPajakError ? (
                    <div className="mt-1 text-xs text-red-500">
                      {jnsPajakError}
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Nama Pemilik</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.namapemilik ?? ""}
                    onChange={(e) =>
                      updateDraft({ namapemilik: e.target.value })
                    }
                  />
                </div>

                <div>
                  <label className={labelClass}>NIK/KTP</label>
                  <SearchableSelect
                    value={toNullableNumber(draft.idktp) ?? 0}
                    emptyValue={0}
                    emptyLabel="Pilih NIK/KTP"
                    loadingLabel="Memuat KTP..."
                    searchPlaceholder="Cari NIK / nama..."
                    searchValue={ktpSearch}
                    onSearchChange={setKtpSearch}
                    options={ktpItems.map((item) => ({
                      id: item.idktp,
                      label: `${item.nik} - ${item.nama}`,
                    }))}
                    selectedFallbackLabel={
                      draft.nikpemilik ? `NIK ${draft.nikpemilik}` : null
                    }
                    loading={ktpLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) => {
                      const picked = ktpItems.find(
                        (item) => item.idktp === nextId,
                      );
                      updateDraft({
                        idktp: nextId,
                        nikpemilik: picked?.nik ?? draft.nikpemilik ?? "",
                        namapemilik:
                          typeof draft.namapemilik === "string" &&
                          draft.namapemilik.trim()
                            ? draft.namapemilik
                            : (picked?.nama ?? draft.namapemilik ?? ""),
                      });
                    }}
                  />
                  {ktpError ? (
                    <div className="mt-1 text-xs text-red-500">{ktpError}</div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Pekerjaan</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.pekerjaan ?? ""}
                    onChange={(e) => updateDraft({ pekerjaan: e.target.value })}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Alamat Pemilik</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.alamat ?? ""}
                    onChange={(e) => updateDraft({ alamat: e.target.value })}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Wilayah (Kec; Kel/Desa; RW; RT)
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <SearchableSelect
                      value={selectedKecamatanId}
                      emptyValue={0}
                      emptyLabel="Pilih Kecamatan"
                      loadingLabel="Memuat kecamatan..."
                      searchPlaceholder="Cari kecamatan..."
                      searchValue={kecamatanSearch}
                      onSearchChange={setKecamatanSearch}
                      options={kecamatanItems.map((item) => ({
                        id: item.idkecamatan,
                        label: item.nmkecamatan,
                      }))}
                      selectedFallbackLabel={
                        draft.nmkecamatan
                          ? `Kecamatan ${draft.nmkecamatan}`
                          : null
                      }
                      loading={kecamatanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        setKelurahanSearch("");
                        setRwSearch("");
                        setRtSearch("");
                        updateDraft({
                          idkecamatan: nextId,
                          idkelurahan: null,
                          idrw: null,
                          idrt: null,
                          nmkecamatan:
                            kecamatanItems.find(
                              (item) => item.idkecamatan === nextId,
                            )?.nmkecamatan ??
                            draft.nmkecamatan ??
                            null,
                        });
                      }}
                    />
                    <SearchableSelect
                      value={selectedKelurahanId}
                      emptyValue={0}
                      emptyLabel={
                        selectedKecamatanId
                          ? "Pilih Kelurahan"
                          : "Pilih Kelurahan"
                      }
                      loadingLabel="Memuat kelurahan..."
                      searchPlaceholder="Cari kelurahan..."
                      searchValue={kelurahanSearch}
                      onSearchChange={setKelurahanSearch}
                      options={kelurahanItems.map((item) => ({
                        id: item.idkelurahan,
                        label: item.nmkelurahan,
                      }))}
                      selectedFallbackLabel={
                        draft.nmkelurahan
                          ? `Kelurahan ${draft.nmkelurahan}`
                          : null
                      }
                      loading={kelurahanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        setRwSearch("");
                        setRtSearch("");
                        updateDraft({
                          idkelurahan: nextId,
                          idrw: null,
                          idrt: null,
                          nmkelurahan:
                            kelurahanItems.find(
                              (item) => item.idkelurahan === nextId,
                            )?.nmkelurahan ??
                            draft.nmkelurahan ??
                            null,
                        });
                      }}
                    />
                    <SearchableSelect
                      value={selectedRwId}
                      emptyValue={0}
                      emptyLabel={
                        selectedKelurahanId
                          ? "Pilih RW"
                          : "Pilih RW"
                      }
                      loadingLabel="Memuat RW..."
                      searchPlaceholder="Cari RW..."
                      searchValue={rwSearch}
                      onSearchChange={setRwSearch}
                      options={rwItems.map((item) => ({
                        id: item.idrw,
                        label:
                          formatThreeDigitCode(item.kdrw) ?? String(item.idrw),
                      }))}
                      selectedFallbackLabel={null}
                      loading={rwLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        setRtSearch("");
                        updateDraft({ idrw: nextId, idrt: null });
                      }}
                    />
                    <SearchableSelect
                      value={draft.idrt ? draft.idrt : 0}
                      emptyValue={0}
                      emptyLabel={selectedRwId ? "Pilih RT" : "Pilih RT"}
                      loadingLabel="Memuat RT..."
                      searchPlaceholder="Cari RT..."
                      searchValue={rtSearch}
                      onSearchChange={setRtSearch}
                      options={rtItems.map((item) => ({
                        id: item.idrt,
                        label:
                          formatThreeDigitCode(item.kdrt) ?? String(item.idrt),
                      }))}
                      selectedFallbackLabel={null}
                      loading={rtLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => updateDraft({ idrt: nextId })}
                    />
                  </div>
                  {kecamatanError ? (
                    <div className="mt-1 text-xs text-red-500">
                      {kecamatanError}
                    </div>
                  ) : null}
                  {kelurahanError ? (
                    <div className="mt-1 text-xs text-red-500">
                      {kelurahanError}
                    </div>
                  ) : null}
                  {rwError ? (
                    <div className="mt-1 text-xs text-red-500">{rwError}</div>
                  ) : null}
                  {rtError ? (
                    <div className="mt-1 text-xs text-red-500">{rtError}</div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Telp</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.telepon ?? ""}
                    onChange={(e) => updateDraft({ telepon: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Fax</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.fax ?? ""}
                    onChange={(e) => updateDraft({ fax: e.target.value })}
                  />
                </div>

                <div>
                  <label className={labelClass}>Tanggal Faktur</label>
                  <div className="relative">
                    <Calendar
                      className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                      size={16}
                    />
                    <input
                      type="date"
                      className={`${inputClass} pl-10`}
                      style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                      value={(draft.tgljualbeli ?? "") as string}
                      onChange={(e) =>
                        updateDraft({ tgljualbeli: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Tanggal Daftar</label>
                  <div className="relative">
                    <Calendar
                      className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                      size={16}
                    />
                    <input
                      type="date"
                      className={`${inputClass} pl-10`}
                      style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                      value={(draft.tgldaftar ?? "") as string}
                      onChange={(e) =>
                        updateDraft({ tgldaftar: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            </SectionCard>
          ) : null}

          {activeTab === 2 ? (
            <SectionCard
              title="Form Data Kendaraan"
              subtitle="Data identitas kendaraan"
              isDarkMode={isDarkMode}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div>
                  <label className={labelClass}>Jenis Kendaraan</label>
                  <SearchableSelect
                    value={draft.jnskendid ?? ""}
                    emptyValue=""
                    emptyLabel="Pilih Jenis Kendaraan"
                    loadingLabel="Memuat jenis kendaraan..."
                    searchPlaceholder="Cari jenis kendaraan..."
                    searchValue={jnskendaraanSearch}
                    onSearchChange={setJnsKendaraanSearch}
                    options={jnskendaraanItems.map((item) => ({
                      id: item.jnskendid,
                      label: `${item.jnskendid} - ${item.jnskend}`,
                    }))}
                    selectedFallbackLabel={
                      draft.jnskendid ? `Jenis (${draft.jnskendid})` : null
                    }
                    loading={jnskendaraanLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) =>
                      updateDraft({ jnskendid: String(nextId) })
                    }
                  />
                  {jnskendaraanError ? (
                    <div className="mt-1 text-xs text-red-500">
                      {jnskendaraanError}
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Merek/Tahun</label>
                  <div className="grid grid-cols-2 gap-3">
                    <SearchableSelect
                      value={toNullableNumber(draft.idmerk) ?? 0}
                      emptyValue={0}
                      emptyLabel="Pilih Merek"
                      loadingLabel="Memuat merek..."
                      searchPlaceholder="Cari merek..."
                      searchValue={merkSearch}
                      onSearchChange={setMerkSearch}
                      options={merkItems.map((item) => ({
                        id: item.idmerk,
                        label: item.nmmerk,
                      }))}
                      selectedFallbackLabel={
                        draft.merk ? `Merek ${draft.merk}` : null
                      }
                      loading={merkLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        const picked = merkItems.find(
                          (item) => item.idmerk === nextId,
                        );
                        updateDraft({
                          idmerk: nextId,
                          merk: picked?.nmmerk ?? draft.merk ?? "",
                        });
                      }}
                    />
                    <input
                      type="number"
                      className={inputClass}
                      value={
                        typeof draft.tahunbuat === "number"
                          ? draft.tahunbuat
                          : ""
                      }
                      onChange={(e) =>
                        updateDraft({ tahunbuat: Number(e.target.value) })
                      }
                      placeholder="Tahun"
                    />
                  </div>
                  {merkError ? (
                    <div className="mt-1 text-xs text-red-500">{merkError}</div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Tipe Kendaraan</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.tipe ?? ""}
                    onChange={(e) => updateDraft({ tipe: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor Rangka</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.norangka ?? ""}
                    onChange={(e) => updateDraft({ norangka: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor Mesin</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.nomesin ?? ""}
                    onChange={(e) => updateDraft({ nomesin: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Warna Kendaraan</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.warna ?? ""}
                    onChange={(e) => updateDraft({ warna: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Kendaraan Ke</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={typeof draft.kendke === "number" ? draft.kendke : ""}
                    onChange={(e) =>
                      updateDraft({ kendke: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Isi Silinder</label>
                  <input
                    type="number"
                    className={inputClass}
                    value={
                      typeof draft.cylinder === "number" ? draft.cylinder : ""
                    }
                    onChange={(e) =>
                      updateDraft({ cylinder: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Bahan Bakar</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.bbm ?? ""}
                    onChange={(e) => updateDraft({ bbm: e.target.value })}
                  />
                </div>

                <div>
                  <label className={labelClass}>Asal Kendaraan</label>
                  <SearchableSelect
                    value={
                      typeof draft.kdmilik === "string" ? draft.kdmilik : ""
                    }
                    emptyValue=""
                    emptyLabel="Pilih Asal"
                    loadingLabel="Memuat asal..."
                    searchPlaceholder="Cari asal..."
                    searchValue={milikSearch}
                    onSearchChange={setMilikSearch}
                    options={milikItems.map((item) => ({
                      id: item.kdmilik,
                      label: `${item.kdmilik} - ${item.milik}`,
                    }))}
                    selectedFallbackLabel={
                      draft.kdmilik ? `Asal (${draft.kdmilik})` : null
                    }
                    loading={milikLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) =>
                      updateDraft({ kdmilik: String(nextId) })
                    }
                  />
                  {milikError ? (
                    <div className="mt-1 text-xs text-red-500">
                      {milikError}
                    </div>
                  ) : null}
                </div>

                <div>
                  <label className={labelClass}>Kepemilikan</label>
                  <SearchableSelect
                    value={draft.kdguna ?? ""}
                    emptyValue=""
                    emptyLabel="Pilih Kepemilikan"
                    loadingLabel="Memuat kepemilikan..."
                    searchPlaceholder="Cari kepemilikan..."
                    searchValue={gunaSearch}
                    onSearchChange={setGunaSearch}
                    options={gunaItems.map((item) => ({
                      id: item.kdguna,
                      label: `${item.kdguna} - ${item.guna}`,
                    }))}
                    selectedFallbackLabel={
                      draft.kdguna ? `Kepemilikan (${draft.kdguna})` : null
                    }
                    loading={gunaLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) =>
                      updateDraft({ kdguna: String(nextId) })
                    }
                  />
                  {gunaError ? (
                    <div className="mt-1 text-xs text-red-500">{gunaError}</div>
                  ) : null}
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Pajak Terakhir (tgl awal s.d tgl akhir)
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={(draft.awalskp ?? "") as string}
                        onChange={(e) =>
                          updateDraft({ awalskp: e.target.value })
                        }
                      />
                    </div>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={(draft.akhirskp ?? "") as string}
                        onChange={(e) =>
                          updateDraft({ akhirskp: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>SKP Terakhir</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.lastskp ?? ""}
                    onChange={(e) => updateDraft({ lastskp: e.target.value })}
                  />
                </div>
              </div>
            </SectionCard>
          ) : null}

          {activeTab === 3 ? (
            <SectionCard
              title="Form BPKB & STNK"
              subtitle="Data dokumen kendaraan"
              isDarkMode={isDarkMode}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                <div>
                  <label className={labelClass}>Nomor Daftar</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.nodaftar ?? ""}
                    onChange={(e) => updateDraft({ nodaftar: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor BPKB</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.nobpkb ?? ""}
                    onChange={(e) => updateDraft({ nobpkb: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor Registrasi</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.nosah1 ?? ""}
                    onChange={(e) => updateDraft({ nosah1: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelClass}>Model Kendaraan</label>
                  <SearchableSelect
                    value={
                      typeof draft.modelid === "string" ? draft.modelid : ""
                    }
                    emptyValue=""
                    emptyLabel="Pilih Model Kendaraan"
                    loadingLabel="Memuat model..."
                    searchPlaceholder="Cari model..."
                    searchValue={modelSearch}
                    onSearchChange={setModelSearch}
                    options={modelItems.map((item) => ({
                      id: item.modelid,
                      label: item.model,
                    }))}
                    selectedFallbackLabel={null}
                    loading={modelLoading}
                    inputClass={inputClass}
                    isDarkMode={isDarkMode}
                    onSelect={(nextId) =>
                      updateDraft({ modelid: String(nextId) })
                    }
                  />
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
                    className={inputClass}
                    value={draft.kodelokasi ?? ""}
                    onChange={(e) =>
                      updateDraft({ kodelokasi: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className={labelClass}>Nomor STNK</label>
                  <input
                    type="text"
                    className={inputClass}
                    value={draft.nostnkb ?? ""}
                    onChange={(e) => updateDraft({ nostnkb: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Masa Berlaku STNK (tgl awal s.d tgl akhir)
                  </label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={(draft.tglstnk ?? "") as string}
                        onChange={(e) =>
                          updateDraft({ tglstnk: e.target.value })
                        }
                      />
                    </div>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={(draft.sdstnk ?? "") as string}
                        onChange={(e) =>
                          updateDraft({ sdstnk: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </SectionCard>
          ) : null}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-md font-bold text-sm transition-colors ${
                isSaving
                  ? "bg-gray-200 text-gray-500"
                  : isDarkMode
                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
              }`}
            >
              <Save size={18} />
              Simpan
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
};
