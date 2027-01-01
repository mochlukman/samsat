import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft } from "lucide-react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import type { ApiError } from "../../../../Api/http";
import { getStoredUserId } from "../../../../Api/appuser";
import { jnsPajakApi, type JnsPajak } from "../../../../Api/jnspajak";
import { masterWpApi, type MasterWp } from "../../../../Api/masterwp";
import { masterKtpApi } from "../../../../Api/masterktp";
import { masterMerkApi, type MasterMerk } from "../../../../Api/mastermerk";
import { jnsKendaraanApi, type JnsKendaraan } from "../../../../Api/jnskendaraan";
import { jnsMilikApi, type JnsMilik } from "../../../../Api/jnsmilik";
import { jnsGunaApi, type JnsGuna } from "../../../../Api/jnsguna";
import { jnsModelApi, type JnsModel } from "../../../../Api/jnsmodel";
import { masterKabKotaApi, type MasterKabKota } from "../../../../Api/masterkabkota";
import { masterKecamatanApi, type MasterKecamatan } from "../../../../Api/masterkecamatan";
import { masterKelurahanApi, type MasterKelurahan } from "../../../../Api/masterkelurahan";
import { masterRwApi, type MasterRw } from "../../../../Api/masterrw";
import { masterRtApi, type MasterRt } from "../../../../Api/masterrt";
import { getStoredAccess, normalizeGroupCode } from "../../../../shared/auth/access";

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
              className={`w-full border rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? "bg-slate-900 border-slate-600 text-white"
                  : "bg-gray-50 border-gray-300 text-gray-800"
              }`}
            />
          </div>
          <div className="max-h-64 overflow-auto">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 text-sm hover:${
                isDarkMode ? "bg-slate-800" : "bg-gray-100"
              } ${isEmpty ? "font-bold" : ""}`}
              onClick={() => {
                onSelect(emptyValue);
                setOpen(false);
              }}
            >
              {emptyLabel}
            </button>

            {loading ? (
              <div className="px-3 py-2 space-y-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-8 w-full rounded ${skeletonItemBaseClass}`}
                  />
                ))}
              </div>
            ) : options.length === 0 ? (
              <div
                className={`px-3 py-2 text-sm ${
                  isDarkMode ? "text-slate-300" : "text-gray-600"
                }`}
              >
                Data tidak ditemukan.
              </div>
            ) : (
              options.map((option) => (
                <button
                  key={String(option.id)}
                  type="button"
                  className={`w-full text-left px-3 py-2 text-sm hover:${
                    isDarkMode ? "bg-slate-800" : "bg-gray-100"
                  } ${option.id === value ? "font-bold" : ""}`}
                  onClick={() => {
                    onSelect(option.id);
                    setOpen(false);
                  }}
                >
                  {option.label}
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};

const normalizeJnsPajakKey = (value: string) =>
  value
    .toUpperCase()
    .replace(/\\s+/g, " ")
    .trim();

const isOpsenPajak = (item: JnsPajak) =>
  normalizeJnsPajakKey(item.nmjnspjk ?? "").startsWith("OPSEN");

const getParentName = (item: JnsPajak) => {
  const key = normalizeJnsPajakKey(item.nmjnspjk ?? "");
  if (key.startsWith("OPSEN ")) return key.replace(/^OPSEN\\s+/, "").trim();
  return key;
};

const getJnsPajakLabel = (item: JnsPajak) => {
  const keterangan =
    typeof item.keterangan === "string" && item.keterangan.trim()
      ? ` - ${item.keterangan.trim()}`
      : "";
  return `${item.kdjnspjk} - ${item.nmjnspjk}${keterangan}`;
};

const normalizeDateValue = (value: unknown) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const iso = trimmed.includes("T") ? trimmed.split("T")[0] : trimmed;
  if (/^\\d{4}-\\d{2}-\\d{2}$/.test(iso)) return iso;
  return "";
};

const normalizeError = (error: unknown) => {
  if (typeof error === "object" && error !== null) {
    const apiError = error as Partial<ApiError>;
    if (typeof apiError.name === "string" && apiError.name === "AbortError")
      return null;
    if (typeof apiError.message === "string" && apiError.message.trim())
      return apiError.message;
    if (typeof apiError.status === "number")
      return `Request gagal (${apiError.status})`;
  }
  return "Terjadi kesalahan saat mengambil data.";
};

const isAbortError = (error: unknown) => {
  if (typeof error !== "object" || error === null) return false;
  const raw = error as { name?: unknown; message?: unknown };
  if (raw.name === "AbortError") return true;
  if (typeof raw.message === "string") {
    const msg = raw.message.toLowerCase();
    if (msg.includes("aborted")) return true;
  }
  return false;
};

const normalizeSearchKey = (value: string) =>
  value.toLowerCase().replace(/\\s+/g, " ").trim();

const matchesSearch = (value: string, query: string) => {
  const q = normalizeSearchKey(query ?? "");
  if (!q) return true;
  return normalizeSearchKey(value).includes(q);
};

const readTruthy = (value: unknown) => {
  if (value === true) return true;
  if (value === false) return false;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const trimmed = value.trim().toLowerCase();
    if (trimmed === "1" || trimmed === "true" || trimmed === "y") return true;
  }
  return false;
};

export const FormMutasiKeluarKepolisian = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idwp } = useParams();

  const [data, setData] = useState<MasterWp | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [draft, setDraft] = useState<Record<string, string>>({});
  const updateDraft = (patch: Record<string, string>) =>
    setDraft((prev) => ({ ...prev, ...patch }));
  const asText = (value: unknown) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    return String(value);
  };
  const getDraftValue = (key: string, fallback: unknown) =>
    Object.prototype.hasOwnProperty.call(draft, key)
      ? draft[key] ?? ""
      : asText(fallback);

  const [jnsPajakItems, setJnsPajakItems] = useState<JnsPajak[]>([]);
  const [jnsPajakLoading, setJnsPajakLoading] = useState(false);
  const [jnsPajakError, setJnsPajakError] = useState<string | null>(null);
  const [jnsPajakParentId, setJnsPajakParentId] = useState<string>("");
  const [jnsPajakDetailId, setJnsPajakDetailId] = useState<string>("");
  const [jnsPajakParentSearch, setJnsPajakParentSearch] = useState("");
  const [jnsPajakDetailSearch, setJnsPajakDetailSearch] = useState("");
  const resolvedIdjnsd = useMemo(
    () => (jnsPajakDetailId ? jnsPajakDetailId : jnsPajakParentId),
    [jnsPajakDetailId, jnsPajakParentId],
  );

  const [jenisKendaraanItems, setJenisKendaraanItems] = useState<JnsKendaraan[]>([]);
  const [jenisKendaraanLoading, setJenisKendaraanLoading] = useState(false);
  const [jenisKendaraanError, setJenisKendaraanError] = useState<string | null>(null);
  const [jenisKendaraanId, setJenisKendaraanId] = useState<string>("");
  const [jenisKendaraanSearch, setJenisKendaraanSearch] = useState("");

  const [merkItems, setMerkItems] = useState<MasterMerk[]>([]);
  const [merkLoading, setMerkLoading] = useState(false);
  const [merkError, setMerkError] = useState<string | null>(null);
  const [merkId, setMerkId] = useState<number>(0);
  const [merkSearch, setMerkSearch] = useState("");
  const [selectedMerkName, setSelectedMerkName] = useState<string | null>(null);

  const [jnsMilikItems, setJnsMilikItems] = useState<JnsMilik[]>([]);
  const [jnsMilikLoading, setJnsMilikLoading] = useState(false);
  const [jnsMilikError, setJnsMilikError] = useState<string | null>(null);
  const [jnsMilikSearch, setJnsMilikSearch] = useState("");

  const [jnsGunaItems, setJnsGunaItems] = useState<JnsGuna[]>([]);
  const [jnsGunaLoading, setJnsGunaLoading] = useState(false);
  const [jnsGunaError, setJnsGunaError] = useState<string | null>(null);
  const [jnsGunaSearch, setJnsGunaSearch] = useState("");

  const [jnsModelItems, setJnsModelItems] = useState<JnsModel[]>([]);
  const [jnsModelLoading, setJnsModelLoading] = useState(false);
  const [jnsModelError, setJnsModelError] = useState<string | null>(null);
  const [jnsModelSearch, setJnsModelSearch] = useState("");

  const [putihChecked, setPutihChecked] = useState(false);
  const [tglFaktur, setTglFaktur] = useState("");
  const [tglDaftar, setTglDaftar] = useState("");
  const [tglValidPolOut, setTglValidPolOut] = useState("");

  const [kabkotaSearch, setKabkotaSearch] = useState("");
  const [kelurahanSearch, setKelurahanSearch] = useState("");
  const [rwSearch, setRwSearch] = useState("");
  const [rtSearch, setRtSearch] = useState("");

  const [kabkotaId, setKabkotaId] = useState<number>(0);
  const [kelurahanId, setKelurahanId] = useState<number>(0);
  const [rwId, setRwId] = useState<number>(0);
  const [rtId, setRtId] = useState<number>(0);

  const [kabkotaItems, setKabkotaItems] = useState<MasterKabKota[]>([]);
  const [kabkotaLoading, setKabkotaLoading] = useState(false);
  const [kabkotaError, setKabkotaError] = useState<string | null>(null);

  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([]);
  const [kecamatanLoading, setKecamatanLoading] = useState(false);

  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([]);
  const [kelurahanLoading, setKelurahanLoading] = useState(false);
  const [kelurahanError, setKelurahanError] = useState<string | null>(null);

  const [rwItems, setRwItems] = useState<MasterRw[]>([]);
  const [rwLoading, setRwLoading] = useState(false);
  const [rwError, setRwError] = useState<string | null>(null);

  const [rtItems, setRtItems] = useState<MasterRt[]>([]);
  const [rtLoading, setRtLoading] = useState(false);
  const [rtError, setRtError] = useState<string | null>(null);

  const [ktpNik, setKtpNik] = useState<string>("");

  const didInitFromDataRef = useRef(false);

  const access = getStoredAccess();
  const groupCode = normalizeGroupCode(access?.kdgroup);
  const isPoliceGroup = groupCode.includes("POLISI") || groupCode === "POLISI";
  const currentUserId = getStoredUserId() ?? "system";

  const labelClass = useMemo(
    () =>
      `block text-xs font-bold uppercase tracking-wider mb-1 ${
        isDarkMode ? "text-slate-300" : "text-gray-600"
      }`,
    [isDarkMode],
  );

  const inputClass = useMemo(
    () =>
      `w-full border rounded-md px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
        isDarkMode
          ? "bg-slate-900 border-slate-600 text-white"
          : "bg-gray-50 border-gray-300 text-gray-800"
      }`,
    [isDarkMode],
  );

  useEffect(() => {
    if (!idwp) {
      setData(null);
      setErrorMessage("IDWP tidak ditemukan pada URL.");
      return;
    }

    let mounted = true;
    const load = async () => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const result = await masterWpApi.getById(idwp);
        if (!mounted) return;
        setData(result);
      } catch (error) {
        if (!mounted) return;
        setData(null);
        setErrorMessage(normalizeError(error));
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void load();
    return () => {
      mounted = false;
    };
  }, [idwp]);

  useEffect(() => {
    didInitFromDataRef.current = false;
  }, [idwp]);

  useEffect(() => {
    if (!data) return;
    if (didInitFromDataRef.current) return;
    didInitFromDataRef.current = true;

    setPutihChecked(readTruthy((data as unknown as { putih?: unknown }).putih));

    setKabkotaId(typeof data.idkabkokta === "number" ? data.idkabkokta : 0);
    setKelurahanId(typeof data.idkelurahan === "number" ? data.idkelurahan : 0);
    setRwId(typeof data.idrw === "number" ? data.idrw : 0);
    setRtId(typeof data.idrt === "number" ? data.idrt : 0);

    const idjnsd =
      typeof data.idjnsd === "string" && data.idjnsd.trim()
        ? data.idjnsd.trim()
        : "";
    setJnsPajakDetailId(idjnsd);

    setTglFaktur(normalizeDateValue(data.tgljualbeli));
    setTglDaftar(normalizeDateValue(data.tgldaftar));

    setJenisKendaraanId(typeof data.jnskendid === "string" ? data.jnskendid : "");
    setMerkId(typeof data.idmerk === "number" ? data.idmerk : 0);
    setSelectedMerkName(typeof data.merk === "string" && data.merk.trim() ? data.merk.trim() : null);

    const raw = data as unknown as Record<string, unknown>;
    const normalizedPol =
      normalizeDateValue(
        raw.tglvalidpolout ??
          raw.tgl_validpolout ??
          raw.tgl_validasi_pol ??
          raw.tglvalidasipol,
      ) || "";
    if (normalizedPol) {
      setTglValidPolOut(normalizedPol);
    } else {
      const todayIso = new Date().toISOString().slice(0, 10);
      setTglValidPolOut(todayIso);
    }

    updateDraft({
      objekbadanno: asText(data.objekbadanno),
      namapemilik: asText(data.namapemilik ?? data.namabadan),
      nikpemilik: asText(data.nikpemilik),
      pekerjaan: asText(data.pekerjaan),
      alamat: asText(data.alamat),
      telepon: asText(data.telepon),
      fax: asText(data.fax),

      nopollama: asText(data.nopollama),

      jnskendid: asText(data.jnskendid),
      merk: asText(data.merk),
      tipe: asText(data.tipe),
      norangka: asText(data.norangka),
      nomesin: asText(data.nomesin),
      warna: asText(data.warna),
      kendke: asText(data.kendke),
      tahunbuat: asText(data.tahunbuat),
      cylinder: asText(data.cylinder),
      bbm: asText(data.bbm),
      kdmilik: asText(data.kdmilik),
      kdguna: asText(data.kdguna),
      tglskp: asText(data.tglskp),
      awalskp: asText(data.awalskp),
      akhirskp: asText(data.akhirskp),
      lastskp: asText(data.lastskp),

      nodaftar: asText(data.nodaftar),
      nobpkb: asText(data.nobpkb),
      daftarstnk: asText(data.daftarstnk),
      modelid: asText(data.modelid),
      kodelokasi: asText(data.kodelokasi),
      nostnkb: asText(data.nostnkb),
      tglstnk: asText(data.tglstnk),
      sdstnk: asText(data.sdstnk),
      tglcetakstnk: asText(data.tglcetakstnk),
    });
  }, [data]);

  useEffect(() => {
    const ac = new AbortController();
    setJnsPajakLoading(true);
    setJnsPajakError(null);
    jnsPajakApi
      .list({ signal: ac.signal })
      .then((items) => setJnsPajakItems(items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJnsPajakItems([]);
        setJnsPajakError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJnsPajakLoading(false));

    return () => ac.abort();
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    setJenisKendaraanLoading(true);
    setJenisKendaraanError(null);
    jnsKendaraanApi
      .dropdown(
        { page: 1, limit: 200, search: jenisKendaraanSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setJenisKendaraanItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJenisKendaraanItems([]);
        setJenisKendaraanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJenisKendaraanLoading(false));

    return () => ac.abort();
  }, [jenisKendaraanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setMerkLoading(true);
    setMerkError(null);
    masterMerkApi
      .dropdown(
        { page: 1, limit: 200, search: merkSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setMerkItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setMerkItems([]);
        setMerkError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setMerkLoading(false));

    return () => ac.abort();
  }, [merkSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setJnsMilikLoading(true);
    setJnsMilikError(null);

    jnsMilikApi
      .dropdown(
        { page: 1, limit: 200, search: jnsMilikSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setJnsMilikItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJnsMilikItems([]);
        setJnsMilikError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJnsMilikLoading(false));

    return () => ac.abort();
  }, [jnsMilikSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setJnsGunaLoading(true);
    setJnsGunaError(null);

    jnsGunaApi
      .dropdown(
        { page: 1, limit: 200, search: jnsGunaSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setJnsGunaItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJnsGunaItems([]);
        setJnsGunaError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJnsGunaLoading(false));

    return () => ac.abort();
  }, [jnsGunaSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setJnsModelLoading(true);
    setJnsModelError(null);

    jnsModelApi
      .dropdown(
        { page: 1, limit: 200, search: jnsModelSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setJnsModelItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJnsModelItems([]);
        setJnsModelError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJnsModelLoading(false));

    return () => ac.abort();
  }, [jnsModelSearch]);

  useEffect(() => {
    if (!data) {
      setKtpNik("");
      return;
    }
    if (typeof data.nikpemilik === "string" && data.nikpemilik.trim()) {
      setKtpNik("");
      return;
    }
    if (typeof data.idktp !== "number" || !Number.isFinite(data.idktp) || data.idktp === 0) {
      setKtpNik("");
      return;
    }

    const ac = new AbortController();
    masterKtpApi
      .getById(data.idktp, { signal: ac.signal })
      .then((ktp) => {
        setKtpNik(typeof ktp.nik === "string" ? ktp.nik : "");
      })
      .catch(() => {
        setKtpNik("");
      });

    return () => ac.abort();
  }, [data]);

  useEffect(() => {
    if (!jnsPajakItems.length) return;
    if (!jnsPajakDetailId) return;

    const selected = jnsPajakItems.find(
      (item) => item.kdjnspjk === jnsPajakDetailId,
    );
    if (!selected) return;

    if (!isOpsenPajak(selected)) {
      if (jnsPajakParentId !== selected.kdjnspjk)
        setJnsPajakParentId(selected.kdjnspjk);
      return;
    }

    const parentName = getParentName(selected);
    const parent = jnsPajakItems.find(
      (candidate) =>
        !isOpsenPajak(candidate) && getParentName(candidate) === parentName,
    );
    const nextParentId = parent?.kdjnspjk ?? "";
    if (nextParentId && jnsPajakParentId !== nextParentId)
      setJnsPajakParentId(nextParentId);
  }, [jnsPajakDetailId, jnsPajakItems]);

  useEffect(() => {
    if (!jnsPajakParentId) {
      if (jnsPajakDetailId) setJnsPajakDetailId("");
      return;
    }

    if (!jnsPajakDetailId) return;

    const selectedDetail = jnsPajakItems.find(
      (item) => item.kdjnspjk === jnsPajakDetailId,
    );
    if (!selectedDetail) return;

    const parentName = (() => {
      const parent = jnsPajakItems.find(
        (item) => item.kdjnspjk === jnsPajakParentId,
      );
      return parent ? getParentName(parent) : "";
    })();

    if (!parentName) return;

    const detailParent = getParentName(selectedDetail);
    if (isOpsenPajak(selectedDetail) && detailParent === parentName) return;

    setJnsPajakDetailId("");
  }, [jnsPajakParentId]);

  useEffect(() => {
    const ac = new AbortController();
    setKabkotaLoading(true);
    setKabkotaError(null);
    masterKabKotaApi
      .dropdown(
        { page: 1, limit: 200, search: kabkotaSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((res) => setKabkotaItems(res.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setKabkotaItems([]);
        setKabkotaError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKabkotaLoading(false));
    return () => ac.abort();
  }, [kabkotaSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setKecamatanLoading(true);
    masterKecamatanApi
      .list({ signal: ac.signal })
      .then((items) => setKecamatanItems(items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setKecamatanItems([]);
      })
      .finally(() => setKecamatanLoading(false));
    return () => ac.abort();
  }, []);

  useEffect(() => {
    if (kabkotaId === 0) {
      setKelurahanItems([]);
      setKelurahanError(null);
      setKelurahanLoading(false);
      return;
    }
    if (kecamatanLoading) return;

    const ac = new AbortController();
    setKelurahanLoading(true);
    setKelurahanError(null);
    masterKelurahanApi
      .list({ signal: ac.signal })
      .then((all) => {
        const allowed = new Set(
          kecamatanItems
            .filter((k) => k.idkabkota === kabkotaId)
            .map((k) => k.idkecamatan),
        );
        setKelurahanItems(all.filter((k) => allowed.has(k.idkecamatan)));
      })
      .catch((error) => {
        if (isAbortError(error)) return;
        setKelurahanItems([]);
        setKelurahanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKelurahanLoading(false));

    return () => ac.abort();
  }, [kabkotaId, kecamatanItems, kecamatanLoading]);

  useEffect(() => {
    if (kelurahanId === 0) {
      setRwItems([]);
      setRwError(null);
      setRwLoading(false);
      return;
    }

    const ac = new AbortController();
    setRwLoading(true);
    setRwError(null);
    masterRwApi
      .dropdown(
        {
          page: 1,
          limit: 200,
          idkelurahan: kelurahanId,
          search: rwSearch.trim() || undefined,
        },
        { signal: ac.signal },
      )
      .then((res) => setRwItems(res.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setRwItems([]);
        setRwError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setRwLoading(false));

    return () => ac.abort();
  }, [kelurahanId, rwSearch]);

  useEffect(() => {
    if (rwId === 0) {
      setRtItems([]);
      setRtError(null);
      setRtLoading(false);
      return;
    }

    const ac = new AbortController();
    setRtLoading(true);
    setRtError(null);
    masterRtApi
      .dropdown(
        { idrw: rwId, page: 1, limit: 200, search: rtSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setRtItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setRtItems([]);
        setRtError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setRtLoading(false));

    return () => ac.abort();
  }, [rwId, rtSearch]);

  const jnsPajakParentOptions = useMemo(() => {
    return jnsPajakItems
      .filter((item) => !isOpsenPajak(item))
      .filter((item) =>
        matchesSearch(getJnsPajakLabel(item), jnsPajakParentSearch),
      )
      .map((item) => ({ id: item.kdjnspjk, label: getJnsPajakLabel(item) }));
  }, [jnsPajakItems, jnsPajakParentSearch]);

  const jnsPajakDetailOptions = useMemo(() => {
    const parent = jnsPajakItems.find((item) => item.kdjnspjk === jnsPajakParentId);
    const parentName = parent ? getParentName(parent) : "";
    if (!parentName) return [];

    return jnsPajakItems
      .filter((item) => isOpsenPajak(item) && getParentName(item) === parentName)
      .filter((item) =>
        matchesSearch(getJnsPajakLabel(item), jnsPajakDetailSearch),
      )
      .map((item) => ({ id: item.kdjnspjk, label: getJnsPajakLabel(item) }));
  }, [jnsPajakItems, jnsPajakParentId, jnsPajakDetailSearch]);

  const jenisKendaraanOptions = useMemo(() => {
    return jenisKendaraanItems
      .filter((item) =>
        matchesSearch(`${item.jnskendid} - ${item.jnskend}`, jenisKendaraanSearch),
      )
      .map((item) => ({ id: item.jnskendid, label: `${item.jnskendid} - ${item.jnskend}` }));
  }, [jenisKendaraanItems, jenisKendaraanSearch]);

  const merkOptions = useMemo(() => {
    return merkItems.map((item) => ({
      id: item.idmerk,
      label:
        (typeof item.nmmerk === "string"
          ? item.nmmerk
          : (item as unknown as { nmmerek?: unknown }).nmmerek)
          ?.toString()
          .trim() || String(item.idmerk),
    }));
  }, [merkItems]);

  const jnsMilikOptions = useMemo(() => {
    return jnsMilikItems
      .map((item) => {
        const id = String(item.kdmilik ?? "").trim();
        const label = `${id} - ${String(item.milik ?? "").trim()}`.trim();
        return { id, label };
      })
      .filter((item) => item.id);
  }, [jnsMilikItems]);

  const jnsGunaOptions = useMemo(() => {
    return jnsGunaItems
      .map((item) => {
        const id = String(item.kdguna ?? "").trim();
        const label = `${id} - ${String(item.guna ?? "").trim()}`.trim();
        return { id, label };
      })
      .filter((item) => item.id);
  }, [jnsGunaItems]);

  const jnsModelOptions = useMemo(() => {
    return jnsModelItems
      .map((item) => {
        const id = String(item.modelid ?? "").trim();
        const label = `${id} - ${String(item.model ?? "").trim()}`.trim();
        return { id, label };
      })
      .filter((item) => item.id);
  }, [jnsModelItems]);

  const kabkotaOptions = useMemo(() => {
    return kabkotaItems
      .filter((item) => matchesSearch(item.nmkabkota ?? "", kabkotaSearch))
      .map((item) => ({ id: item.idkabkota, label: item.nmkabkota }));
  }, [kabkotaItems, kabkotaSearch]);

  const allowedKecamatanIds = useMemo(() => {
    if (kabkotaId === 0) return new Set<number>();
    return new Set(
      kecamatanItems
        .filter((k) => k.idkabkota === kabkotaId)
        .map((k) => k.idkecamatan),
    );
  }, [kabkotaId, kecamatanItems]);

  const filteredKelurahanItems = useMemo(() => {
    if (kabkotaId === 0) return [];
    return kelurahanItems.filter((k) => allowedKecamatanIds.has(k.idkecamatan));
  }, [kabkotaId, kelurahanItems, allowedKecamatanIds]);

  const kelurahanOptions = useMemo(() => {
    return filteredKelurahanItems
      .filter((item) => matchesSearch(item.nmkelurahan ?? "", kelurahanSearch))
      .map((item) => ({ id: item.idkelurahan, label: item.nmkelurahan }));
  }, [filteredKelurahanItems, kelurahanSearch]);

  const rwOptions = useMemo(() => {
    const toLabel = (item: MasterRw) => {
      const raw = (typeof item.kdrw === "string" ? item.kdrw : "") || "";
      const trimmed = raw.trim();
      if (trimmed) return trimmed;
      return String(item.idrw);
    };
    return rwItems
      .filter((item) => matchesSearch(toLabel(item), rwSearch))
      .map((item) => ({ id: item.idrw, label: `RW ${toLabel(item)}` }));
  }, [rwItems, rwSearch]);

  const rtOptions = useMemo(() => {
    return rtItems
      .filter((item) =>
        matchesSearch(`${item.kdrt ?? ""} ${item.idrt}`, rtSearch),
      )
      .map((item) => ({ id: item.idrt, label: `RT ${item.kdrt ?? item.idrt}` }));
  }, [rtItems, rtSearch]);

  const hasBlockedStatus = () => {
    if (!data) return false;
    const raw = data as unknown as Record<string, unknown>;
    const ket = typeof raw.keteblokir === "string" ? raw.keteblokir.trim() : "";
    const group = typeof raw.groupblokir === "string" ? raw.groupblokir.trim() : "";
    const st =
      typeof (raw as { stblokir?: unknown }).stblokir === "string"
        ? String((raw as { stblokir?: unknown }).stblokir).trim()
        : "";
    return Boolean(ket || group || st);
  };

  const hasTunggakanPajak = () => {
    if (!data) return false;
    const raw = data as unknown as Record<string, unknown>;
    const akhir = normalizeDateValue(raw.akhirskp);
    if (!akhir) return false;
    const referenceIso = (() => {
      const picked = normalizeDateValue(tglValidPolOut);
      if (picked) return picked;
      const today = new Date();
      return today.toISOString().slice(0, 10);
    })();
    const referenceDate = new Date(`${referenceIso}T00:00:00`);
    const akhirDate = new Date(`${akhir}T00:00:00`);
    if (!Number.isFinite(akhirDate.getTime())) return false;
    return akhirDate.getTime() < referenceDate.getTime();
  };

  const buildValidasiPayload = (): Record<string, unknown> => {
    const raw = data as unknown as Record<string, unknown>;

    const payload: Record<string, unknown> = { ...raw };

    delete payload.idwp;
    delete payload.nmkabkota;
    delete payload.nmkecamatan;
    delete payload.nmkelurahan;
    for (const key of [
      "tglvaliduptout",
      "validoutbyupt",
      "tgl_validuptout",
      "validout_byupt",
      "tglvalidasiupt",
      "tglvalidasi_upt",
    ]) {
      if (key in payload) delete (payload as Record<string, unknown>)[key];
    }

    payload.objekbadanno = String(getDraftValue("objekbadanno", raw.objekbadanno)).trim();
    payload.namapemilik = String(getDraftValue("namapemilik", raw.namapemilik)).trim();
    payload.nikpemilik = String(getDraftValue("nikpemilik", raw.nikpemilik)).trim();
    payload.pekerjaan = String(getDraftValue("pekerjaan", raw.pekerjaan)).trim();
    payload.alamat = String(getDraftValue("alamat", raw.alamat)).trim();
    payload.telepon = String(getDraftValue("telepon", raw.telepon)).trim();
    payload.fax = String(getDraftValue("fax", raw.fax)).trim();

    payload.idjnsd = resolvedIdjnsd ? String(resolvedIdjnsd).trim() : null;
    payload.jnskendid = jenisKendaraanId || "";
    payload.idmerk = merkId || 0;

    payload.idkabkokta = kabkotaId || null;
    payload.idkelurahan = kelurahanId || null;
    payload.idrw = rwId || null;
    payload.idrt = rtId || null;

    payload.tgljualbeli = tglFaktur || null;
    payload.tgldaftar = tglDaftar || null;

    payload.putih = putihChecked ? "1" : "0";

    payload.tipe = String(getDraftValue("tipe", raw.tipe)).trim();
    payload.norangka = String(getDraftValue("norangka", raw.norangka)).trim();
    payload.nomesin = String(getDraftValue("nomesin", raw.nomesin)).trim();
    payload.warna = String(getDraftValue("warna", raw.warna)).trim();

    payload.kendke = (() => {
      const fallback = typeof raw.kendke === "number" ? raw.kendke : 0;
      const value = String(getDraftValue("kendke", raw.kendke)).trim();
      if (!value) return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    })();
    payload.cylinder = (() => {
      const fallback = typeof raw.cylinder === "number" ? raw.cylinder : 0;
      const value = String(getDraftValue("cylinder", raw.cylinder)).trim();
      if (!value) return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    })();
    payload.tahunbuat = (() => {
      const fallback = typeof raw.tahunbuat === "number" ? raw.tahunbuat : 0;
      const value = String(getDraftValue("tahunbuat", raw.tahunbuat)).trim();
      if (!value) return fallback;
      const parsed = Number(value);
      return Number.isFinite(parsed) ? parsed : fallback;
    })();

    payload.bbm = String(getDraftValue("bbm", raw.bbm)).trim();
    payload.kdmilik = String(getDraftValue("kdmilik", raw.kdmilik)).trim();
    payload.kdguna = String(getDraftValue("kdguna", raw.kdguna)).trim();

    payload.nodaftar = String(getDraftValue("nodaftar", raw.nodaftar)).trim();
    payload.nobpkb = String(getDraftValue("nobpkb", raw.nobpkb)).trim();
    payload.daftarstnk = String(getDraftValue("daftarstnk", raw.daftarstnk)).trim();
    payload.modelid = String(getDraftValue("modelid", raw.modelid)).trim();
    payload.kodelokasi = String(getDraftValue("kodelokasi", raw.kodelokasi)).trim();
    payload.nostnkb = String(getDraftValue("nostnkb", raw.nostnkb)).trim();

    payload.tglstnk = normalizeDateValue(getDraftValue("tglstnk", raw.tglstnk)) || null;
    payload.sdstnk = normalizeDateValue(getDraftValue("sdstnk", raw.sdstnk)) || null;
    payload.tglcetakstnk = normalizeDateValue(getDraftValue("tglcetakstnk", raw.tglcetakstnk)) || null;

    payload.tglvalidpolout = tglValidPolOut || null;
    if (typeof raw.validoutbypol !== "undefined") payload.validoutbypol = currentUserId;
    if (typeof raw.validoutbykepolisian !== "undefined") payload.validoutbykepolisian = currentUserId;
    payload.updated_by = currentUserId;

    return payload;
  };

  const handleSimpan = async () => {
    if (!data || !idwp) return;
    setSaveError(null);

    if (!isPoliceGroup) {
      setSaveError("Validasi kepolisian hanya bisa dilakukan oleh user Kepolisian.");
      return;
    }

    if (!tglValidPolOut) {
      setSaveError("Tanggal Validasi Kepolisian wajib diisi.");
      return;
    }

    if (hasTunggakanPajak()) {
      setSaveError("Tidak dapat validasi: kendaraan masih memiliki tunggakan pajak.");
      return;
    }

    if (hasBlockedStatus()) {
      setSaveError("Tidak dapat validasi: kendaraan berstatus blokir.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = buildValidasiPayload();
      await masterWpApi.updateMutasiRaw(idwp, payload);
      navigate("/kendaraan/kendaraan-mutasi-keluar", {
        replace: true,
        state: {
          validated: true,
          objekbadanno: payload.objekbadanno,
          message: "data kendaraan berhasil tervalidasi untuk mutasi keluar",
        },
      });
    } catch (error) {
      setSaveError(normalizeError(error) ?? "Terjadi kesalahan.");
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 1, label: "Mutasi Keluar" },
    { id: 2, label: "Data Mutasi Keluar" },
    { id: 3, label: "Data Kendaraan" },
    { id: 4, label: "BPKB dan STNK" },
    { id: 5, label: "Validasi Kepolisian" },
  ] as const;

  if (isLoading) {
    return (
      <div className="p-4">
        <div className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
          Memuat data...
        </div>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={`inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs font-bold border ${
            isDarkMode
              ? "border-slate-600 text-slate-200 hover:bg-slate-800"
              : "border-gray-300 text-gray-700 hover:bg-gray-100"
          }`}
        >
          <ChevronLeft size={16} /> Kembali
        </button>
        <div className="text-right">
          <div className={`text-base font-bold ${isDarkMode ? "text-white" : "text-gray-800"}`}>
            Form Mutasi Keluar - Kepolisian
          </div>
          <div className="text-xs text-slate-500">
            {data?.objekbadanno ? `Nopol: ${data.objekbadanno}` : ""}
          </div>
        </div>
      </div>

      <div
        className={`mb-4 rounded-lg border px-4 py-3 ${
          isDarkMode
            ? "border-amber-700/50 bg-amber-950/30 text-amber-200"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        <div className="text-sm font-bold">
          Data Kendaraan ini akan di mutasi keluar, pastikan proses mutasi ini valid.
        </div>
      </div>

      {!isPoliceGroup ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
          <div className="text-sm font-bold text-rose-700">
            Halaman ini hanya untuk user Kepolisian.
          </div>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
          <div className="text-sm font-bold text-rose-700">Gagal memuat</div>
          <div className="mt-1 text-xs text-rose-600">{errorMessage}</div>
        </div>
      ) : null}

      <div
        className="flex mb-6 overflow-x-auto"
        role="tablist"
        aria-label="Form mutasi keluar kepolisian"
      >
        {tabs.map((tab) => (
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

      {!data ? (
        <div className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
          Data tidak ditemukan.
        </div>
      ) : (
        <>
          {activeTab === 1 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                VALIDASI MUTASI KELUAR
              </h3>

              <div>
                <label className={labelClass}>Nomor Polisi</label>
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    className={`${inputClass} flex-1`}
                    value={getDraftValue("objekbadanno", data.objekbadanno)}
                    onChange={(e) => updateDraft({ objekbadanno: e.target.value })}
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={putihChecked}
                      onChange={(e) => setPutihChecked(e.target.checked)}
                    />
                    Putih
                  </label>
                </div>
              </div>

              <div>
                <label className={labelClass}>Jenis Pajak (Utama)</label>
                <SearchableSelect
                  value={jnsPajakParentId}
                  emptyValue=""
                  emptyLabel="Pilih Jenis Pajak (Utama)"
                  loadingLabel="Memuat jenis pajak..."
                  searchPlaceholder="Cari jenis pajak..."
                  searchValue={jnsPajakParentSearch}
                  onSearchChange={(next) => setJnsPajakParentSearch(next)}
                  options={jnsPajakParentOptions}
                  selectedFallbackLabel={
                    jnsPajakParentId ? `Jenis Pajak (${jnsPajakParentId})` : null
                  }
                  loading={jnsPajakLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => setJnsPajakParentId(String(nextId))}
                />
                <input type="hidden" name="idjnsd" value={resolvedIdjnsd} />
                {jnsPajakError ? (
                  <div className="mt-1 text-xs text-red-500">{jnsPajakError}</div>
                ) : null}
              </div>

              <div>
                <label className={labelClass}>Jenis Pajak (Detail)</label>
                <SearchableSelect
                  value={jnsPajakDetailId}
                  emptyValue=""
                  emptyLabel="Pilih Jenis Pajak (Detail)"
                  loadingLabel="Memuat jenis pajak..."
                  searchPlaceholder="Cari jenis pajak detail..."
                  searchValue={jnsPajakDetailSearch}
                  onSearchChange={(next) => setJnsPajakDetailSearch(next)}
                  options={jnsPajakDetailOptions}
                  selectedFallbackLabel={
                    jnsPajakDetailId ? `Jenis Pajak Detail (${jnsPajakDetailId})` : null
                  }
                  loading={jnsPajakLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => setJnsPajakDetailId(String(nextId))}
                />
              </div>

              <div>
                <label className={labelClass}>Nama Pemilik</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("namapemilik", data.namapemilik ?? data.namabadan)}
                  onChange={(e) => updateDraft({ namapemilik: e.target.value })}
                />
              </div>

              <div>
                <label className={labelClass}>NIK/KTP</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue(
                    "nikpemilik",
                    typeof data.nikpemilik === "string" && data.nikpemilik.trim()
                      ? data.nikpemilik
                      : ktpNik,
                  )}
                  onChange={(e) => updateDraft({ nikpemilik: e.target.value })}
                />
              </div>

              <div>
                <label className={labelClass}>Pekerjaan</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("pekerjaan", (data as unknown as { pekerjaan?: unknown }).pekerjaan)}
                  onChange={(e) => updateDraft({ pekerjaan: e.target.value })}
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Alamat Pemilik</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("alamat", data.alamat)}
                  onChange={(e) => updateDraft({ alamat: e.target.value })}
                />
              </div>
            </div>
          ) : null}

          {activeTab === 2 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                DATA MUTASI KELUAR
              </h3>

              <div>
                <label className={labelClass}>Nama Pemilik</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("namapemilik", data.namapemilik ?? data.namabadan)}
                  onChange={(e) => updateDraft({ namapemilik: e.target.value })}
                />
              </div>

              <div>
                <label className={labelClass}>Telp</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("telepon", data.telepon)}
                  onChange={(e) => updateDraft({ telepon: e.target.value })}
                />
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Alamat Pemilik</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("alamat", data.alamat)}
                  onChange={(e) => updateDraft({ alamat: e.target.value })}
                />
              </div>

              <div>
                <label className={labelClass}>Kab/Kota</label>
                <SearchableSelect
                  value={kabkotaId}
                  emptyValue={0}
                  emptyLabel="Pilih Kab/Kota"
                  loadingLabel="Memuat kab/kota..."
                  searchPlaceholder="Cari kab/kota..."
                  searchValue={kabkotaSearch}
                  onSearchChange={(next) => setKabkotaSearch(next)}
                  options={kabkotaOptions}
                  selectedFallbackLabel={kabkotaId ? `Kab/Kota (${kabkotaId})` : null}
                  loading={kabkotaLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => {
                    setKabkotaId(Number(nextId));
                    setKelurahanId(0);
                    setRwId(0);
                    setRtId(0);
                  }}
                />
                {kabkotaError ? (
                  <div className="mt-1 text-xs text-red-500">{kabkotaError}</div>
                ) : null}
              </div>

              <div>
                <label className={labelClass}>Kel/Desa</label>
                <SearchableSelect
                  value={kelurahanId}
                  emptyValue={0}
                  emptyLabel="Pilih Kel/Desa"
                  loadingLabel="Memuat kelurahan..."
                  searchPlaceholder="Cari kelurahan..."
                  searchValue={kelurahanSearch}
                  onSearchChange={(next) => setKelurahanSearch(next)}
                  options={kelurahanOptions}
                  selectedFallbackLabel={kelurahanId ? `Kel/Desa (${kelurahanId})` : null}
                  loading={kelurahanLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => {
                    setKelurahanId(Number(nextId));
                    setRwId(0);
                    setRtId(0);
                  }}
                />
                {kelurahanError ? (
                  <div className="mt-1 text-xs text-red-500">{kelurahanError}</div>
                ) : null}
              </div>

              <div>
                <label className={labelClass}>RW</label>
                <SearchableSelect
                  value={rwId}
                  emptyValue={0}
                  emptyLabel="Pilih RW"
                  loadingLabel="Memuat RW..."
                  searchPlaceholder="Cari RW..."
                  searchValue={rwSearch}
                  onSearchChange={(next) => setRwSearch(next)}
                  options={rwOptions}
                  selectedFallbackLabel={rwId ? `RW (${rwId})` : null}
                  loading={rwLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => {
                    setRwId(Number(nextId));
                    setRtId(0);
                  }}
                />
                {rwError ? (
                  <div className="mt-1 text-xs text-red-500">{rwError}</div>
                ) : null}
              </div>

              <div>
                <label className={labelClass}>RT</label>
                <SearchableSelect
                  value={rtId}
                  emptyValue={0}
                  emptyLabel="Pilih RT"
                  loadingLabel="Memuat RT..."
                  searchPlaceholder="Cari RT..."
                  searchValue={rtSearch}
                  onSearchChange={(next) => setRtSearch(next)}
                  options={rtOptions}
                  selectedFallbackLabel={rtId ? `RT (${rtId})` : null}
                  loading={rtLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => setRtId(Number(nextId))}
                />
                {rtError ? (
                  <div className="mt-1 text-xs text-red-500">{rtError}</div>
                ) : null}
              </div>

              <div>
                <label className={labelClass}>Fax</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("fax", data.fax)}
                  onChange={(e) => updateDraft({ fax: e.target.value })}
                />
              </div>

              <div>
                <label className={labelClass}>Tgl Faktur</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={tglFaktur}
                    onChange={(e) => setTglFaktur(e.target.value)}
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
                    value={tglDaftar}
                    onChange={(e) => setTglDaftar(e.target.value)}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {activeTab === 3 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                DATA KENDARAAN
              </h3>

              <div>
                <label className={labelClass}>Jenis Kendaraan</label>
                <SearchableSelect
                  value={jenisKendaraanId}
                  emptyValue=""
                  emptyLabel="Pilih Jenis Kendaraan"
                  loadingLabel="Memuat jenis kendaraan..."
                  searchPlaceholder="Cari jenis kendaraan..."
                  searchValue={jenisKendaraanSearch}
                  onSearchChange={(next) => setJenisKendaraanSearch(next)}
                  options={jenisKendaraanOptions}
                  selectedFallbackLabel={
                    jenisKendaraanId ? `Jenis Kendaraan (${jenisKendaraanId})` : null
                  }
                  loading={jenisKendaraanLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => setJenisKendaraanId(String(nextId))}
                />
                {jenisKendaraanError ? (
                  <div className="mt-1 text-xs text-red-500">{jenisKendaraanError}</div>
                ) : null}
              </div>
              <div>
                <label className={labelClass}>Merk</label>
                <SearchableSelect
                  value={merkId}
                  emptyValue={0}
                  emptyLabel="Pilih Merk"
                  loadingLabel="Memuat merk..."
                  searchPlaceholder="Cari merk..."
                  searchValue={merkSearch}
                  onSearchChange={(next) => setMerkSearch(next)}
                  options={merkOptions}
                  selectedFallbackLabel={selectedMerkName}
                  loading={merkLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => {
                    const next = Number(nextId);
                    setMerkId(next);
                    const label = merkOptions.find((item) => item.id === next)?.label ?? null;
                    setSelectedMerkName(label);
                  }}
                />
                {merkError ? (
                  <div className="mt-1 text-xs text-red-500">{merkError}</div>
                ) : null}
              </div>
              <div>
                <label className={labelClass}>Tahun Pembuatan</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("tahunbuat", data.tahunbuat)}
                  onChange={(e) => updateDraft({ tahunbuat: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Tipe Kendaraan</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("tipe", data.tipe)}
                  onChange={(e) => updateDraft({ tipe: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Nomor rangka</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("norangka", data.norangka)}
                  onChange={(e) => updateDraft({ norangka: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Nomor Mesin</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("nomesin", data.nomesin)}
                  onChange={(e) => updateDraft({ nomesin: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Warna Kendaraan</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("warna", data.warna)}
                  onChange={(e) => updateDraft({ warna: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Kendaraan Ke</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("kendke", data.kendke)}
                  onChange={(e) => updateDraft({ kendke: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Isi silinder (cc)</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("cylinder", data.cylinder)}
                  onChange={(e) => updateDraft({ cylinder: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Bahan Bakar</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("bbm", data.bbm)}
                  onChange={(e) => updateDraft({ bbm: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Asal Kendaraan</label>
                <SearchableSelect
                  value={getDraftValue("kdmilik", data.kdmilik)}
                  emptyValue=""
                  emptyLabel="Pilih Asal Kendaraan"
                  loadingLabel="Memuat asal kendaraan..."
                  searchPlaceholder="Cari asal kendaraan..."
                  searchValue={jnsMilikSearch}
                  onSearchChange={(next) => setJnsMilikSearch(next)}
                  options={jnsMilikOptions}
                  selectedFallbackLabel={(() => {
                    const picked = String(getDraftValue("kdmilik", data.kdmilik)).trim();
                    return picked ? `Asal Kendaraan (${picked})` : null;
                  })()}
                  loading={jnsMilikLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => updateDraft({ kdmilik: String(nextId) })}
                />
                {jnsMilikError ? (
                  <div className="mt-1 text-xs text-red-500">{jnsMilikError}</div>
                ) : null}
              </div>
              <div>
                <label className={labelClass}>Kepemilikan</label>
                <SearchableSelect
                  value={getDraftValue("kdguna", data.kdguna)}
                  emptyValue=""
                  emptyLabel="Pilih Kepemilikan"
                  loadingLabel="Memuat kepemilikan..."
                  searchPlaceholder="Cari kepemilikan..."
                  searchValue={jnsGunaSearch}
                  onSearchChange={(next) => setJnsGunaSearch(next)}
                  options={jnsGunaOptions}
                  selectedFallbackLabel={(() => {
                    const picked = String(getDraftValue("kdguna", data.kdguna)).trim();
                    return picked ? `Kepemilikan (${picked})` : null;
                  })()}
                  loading={jnsGunaLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => updateDraft({ kdguna: String(nextId) })}
                />
                {jnsGunaError ? (
                  <div className="mt-1 text-xs text-red-500">{jnsGunaError}</div>
                ) : null}
              </div>
              <div>
                <label className={labelClass}>Pajak Terakhir (Tgl awal)</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={normalizeDateValue(getDraftValue("awalskp", data.awalskp))}
                    onChange={(e) => updateDraft({ awalskp: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Pajak Terakhir (Tgl akhir)</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={normalizeDateValue(getDraftValue("akhirskp", data.akhirskp))}
                    onChange={(e) => updateDraft({ akhirskp: e.target.value })}
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className={labelClass}>SKP Terakhir</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("lastskp", data.lastskp)}
                  onChange={(e) => updateDraft({ lastskp: e.target.value })}
                />
              </div>
            </div>
          ) : null}

          {activeTab === 4 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                BPKB DAN STNK
              </h3>

              <div>
                <label className={labelClass}>Nomor Daftar</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("nodaftar", data.nodaftar)}
                  onChange={(e) => updateDraft({ nodaftar: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Nomor BPKB</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("nobpkb", data.nobpkb)}
                  onChange={(e) => updateDraft({ nobpkb: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Nomor Register BPKB</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("daftarstnk", data.daftarstnk)}
                  onChange={(e) => updateDraft({ daftarstnk: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Model Kendaraan</label>
                <SearchableSelect
                  value={getDraftValue("modelid", data.modelid)}
                  emptyValue=""
                  emptyLabel="Pilih Model Kendaraan"
                  loadingLabel="Memuat model kendaraan..."
                  searchPlaceholder="Cari model kendaraan..."
                  searchValue={jnsModelSearch}
                  onSearchChange={(next) => setJnsModelSearch(next)}
                  options={jnsModelOptions}
                  selectedFallbackLabel={(() => {
                    const picked = String(getDraftValue("modelid", data.modelid)).trim();
                    return picked ? `Model (${picked})` : null;
                  })()}
                  loading={jnsModelLoading}
                  inputClass={inputClass}
                  isDarkMode={isDarkMode}
                  onSelect={(nextId) => updateDraft({ modelid: String(nextId) })}
                />
                {jnsModelError ? (
                  <div className="mt-1 text-xs text-red-500">{jnsModelError}</div>
                ) : null}
              </div>
              <div>
                <label className={labelClass}>Kode Lokasi</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("kodelokasi", data.kodelokasi)}
                  onChange={(e) => updateDraft({ kodelokasi: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Nomor STNK</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("nostnkb", data.nostnkb)}
                  onChange={(e) => updateDraft({ nostnkb: e.target.value })}
                />
              </div>
              <div>
                <label className={labelClass}>Masa Berlaku (tgl awal)</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={normalizeDateValue(getDraftValue("tglstnk", data.tglstnk))}
                    onChange={(e) => updateDraft({ tglstnk: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Masa Berlaku (tgl akhir)</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={normalizeDateValue(getDraftValue("sdstnk", data.sdstnk))}
                    onChange={(e) => updateDraft({ sdstnk: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Tgl Cetak</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={normalizeDateValue(getDraftValue("tglcetakstnk", data.tglcetakstnk))}
                    onChange={(e) => updateDraft({ tglcetakstnk: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Lokasi Cetak</label>
                <input
                  type="text"
                  className={inputClass}
                  value={getDraftValue("kodelokasi", data.kodelokasi)}
                  onChange={(e) => updateDraft({ kodelokasi: e.target.value })}
                />
              </div>
            </div>
          ) : null}

          {activeTab === 5 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                TANGGAL VALIDASI KEPOLISIAN
              </h3>

              <div>
                <label className={labelClass}>Tgl Validasi Kepolisian</label>
                <div className="relative">
                  <Calendar
                    className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                    size={16}
                  />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={tglValidPolOut}
                    onChange={(e) => setTglValidPolOut(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!isPoliceGroup || isSaving}
                  onClick={handleSimpan}
                  className={`px-6 py-2 rounded-md text-xs font-bold tracking-widest text-white shadow-lg transition ${
                    !isPoliceGroup || isSaving
                      ? "bg-slate-500 opacity-60"
                      : "bg-green-600 hover:bg-green-700"
                  }`}
                >
                  {isSaving ? "MENYIMPAN..." : "SIMPAN"}
                </button>
              </div>

              {saveError ? (
                <div className="col-span-full text-sm text-rose-500 font-semibold">
                  {saveError}
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};
