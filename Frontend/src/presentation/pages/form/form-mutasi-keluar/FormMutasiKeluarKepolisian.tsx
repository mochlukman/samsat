import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft } from "lucide-react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import type { ApiError } from "../../../../Api/http";
import { jnsPajakApi, type JnsPajak } from "../../../../Api/jnspajak";
import { masterWpApi, type MasterWp, type MutasiKeluarDestination } from "../../../../Api/masterwp";
import { masterKtpApi } from "../../../../Api/masterktp";
import { masterMerkApi, type MasterMerk } from "../../../../Api/mastermerk";
import { jnsKendaraanApi, type JnsKendaraan } from "../../../../Api/jnskendaraan";
import { jnsMilikApi, type JnsMilik } from "../../../../Api/jnsmilik";
import { jnsGunaApi, type JnsGuna } from "../../../../Api/jnsguna";
import { jnsModelApi, type JnsModel } from "../../../../Api/jnsmodel";
import { masterKecamatanApi, type MasterKecamatan } from "../../../../Api/masterkecamatan";
import { masterKelurahanApi, type MasterKelurahan } from "../../../../Api/masterkelurahan";
import { getStoredAccess, isPoliceRole } from "../../../../shared/auth/access";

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
  disabled?: boolean;
  inputClass: string;
  required?: boolean;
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
  disabled = false,
  inputClass,
  required = false,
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
        disabled={disabled}
        aria-required={required}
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
              className={`w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-white"
                  : "bg-white border-gray-300 text-black"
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
                  isDarkMode ? "text-gray-400" : "text-gray-500"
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

const getRequiredLabel = (label: string) => (
  <span>
    {label} <span className="text-red-500 font-bold">*</span>
  </span>
);

export const FormMutasiKeluarKepolisian = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idwp } = useParams();

  const [data, setData] = useState<MasterWp | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<1 | 2 | 3 | 4>(1);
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
  const [jnsPajakId, setJnsPajakId] = useState("");
  const [jnsPajakSearch, setJnsPajakSearch] = useState("");

  const [jenisKendaraanItems, setJenisKendaraanItems] = useState<JnsKendaraan[]>([]);
  const [jenisKendaraanLoading, setJenisKendaraanLoading] = useState(false);
  const [jenisKendaraanError, setJenisKendaraanError] = useState<string | null>(null);
  const [jenisKendaraanId, setJenisKendaraanId] = useState<string>("");
  const [jenisKendaraanSearch, setJenisKendaraanSearch] = useState("");

  const [merkItems, setMerkItems] = useState<MasterMerk[]>([]);
  const [merkLoading, setMerkLoading] = useState(false);
  const [merkError, setMerkError] = useState<string | null>(null);
  const [merkId, setMerkId] = useState<number | null>(null);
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
  const [kecamatanSearch, setKecamatanSearch] = useState("");
  const [kelurahanSearch, setKelurahanSearch] = useState("");

  const [destinationKey, setDestinationKey] = useState("");
  const [kecamatanId, setKecamatanId] = useState(0);
  const [kelurahanId, setKelurahanId] = useState<number>(0);

  const [kabkotaItems, setKabkotaItems] = useState<MutasiKeluarDestination[]>([]);
  const [kabkotaLoading, setKabkotaLoading] = useState(false);
  const [kabkotaError, setKabkotaError] = useState<string | null>(null);

  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([]);
  const [kecamatanLoading, setKecamatanLoading] = useState(false);

  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([]);
  const [kelurahanLoading, setKelurahanLoading] = useState(false);
  const [kelurahanError, setKelurahanError] = useState<string | null>(null);



  const [ktpNik, setKtpNik] = useState<string>("");

  const didInitFromDataRef = useRef(false);

  const access = getStoredAccess();
  const isPoliceGroup = isPoliceRole(access?.kdgroup);

  const labelClass = useMemo(
    () =>
      `block text-xs font-bold uppercase tracking-wider mb-1 ${
        isDarkMode ? "text-gray-400" : "text-gray-500"
      }`,
    [isDarkMode],
  );

  const inputClass = useMemo(
    () =>
      `w-full p-2 rounded border outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-75 ${
        isDarkMode
          ? "bg-slate-900 border-slate-700 text-white"
          : "bg-white border-gray-300 text-black"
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
      setData(null);
      setErrorMessage(null);
      try {
        const result = await masterWpApi.getMutasiKeluarById(idwp);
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

    setDestinationKey(data.idkabkokta ? `local-${data.idkabkokta}` : "");
    setKecamatanId(data.idkecamatan ?? 0);
    setKelurahanId(typeof data.idkelurahan === "number" ? data.idkelurahan : 0);

    const idjnsd =
      typeof data.idjnsd === "string" && data.idjnsd.trim()
        ? data.idjnsd.trim()
        : "";
    setJnsPajakId(idjnsd);

    setTglFaktur(normalizeDateValue(data.tgljualbeli));
    setTglDaftar(normalizeDateValue(data.tgldaftar));

    setJenisKendaraanId(typeof data.jnskendid === "string" ? data.jnskendid : "");
    setMerkId(typeof data.idmerk === "number" && data.idmerk !== 0 ? data.idmerk : null);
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
      namapemilik: "",
      nikpemilik: asText(data.nikpemilik),
      pekerjaan: asText(data.pekerjaan),
      alamat: "",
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
    const ac = new AbortController();
    setKabkotaLoading(true);
    setKabkotaError(null);
    masterWpApi.mutasiKeluarDestinations(ac.signal)
      .then(setKabkotaItems)
      .catch((error) => {
        if (isAbortError(error)) return;
        setKabkotaItems([]);
        setKabkotaError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKabkotaLoading(false));
    return () => ac.abort();
  }, []);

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

  const originalKabkotaId = data?.idkabkokta ?? 0;
  useEffect(() => {
    const ac = new AbortController();
    setKelurahanLoading(true);
    setKelurahanError(null);
    masterKelurahanApi
      .list({ signal: ac.signal })
      .then((all) => setKelurahanItems(all))
      .catch((error) => {
        if (isAbortError(error)) return;
        setKelurahanItems([]);
        setKelurahanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKelurahanLoading(false));

    return () => ac.abort();
  }, []);

  const jnsPajakOptions = useMemo(() => {
    const query = jnsPajakSearch.trim().toLocaleLowerCase("id-ID");
    return jnsPajakItems
      .filter((item) => item.nmjnspjk.toLocaleLowerCase("id-ID").includes(query))
      .map((item) => ({ id: item.kdjnspjk, label: item.nmjnspjk }));
  }, [jnsPajakItems, jnsPajakSearch]);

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

  const destinations = useMemo(() => kabkotaItems.map((item) => ({
    id: item.luar_provinsi ? `external-${item.idkabkotaall}` : `local-${item.idkabkota}`,
    label: `${item.nmkabkota} · ${item.nmprovinsi}`,
    ...item,
  })), [kabkotaItems]);
  const destination = destinations.find((item) => item.id === destinationKey);
  const kabkotaId = destination?.idkabkota ?? null;
  const external = destination?.luar_provinsi === true;
  const kabkotaOptions = useMemo(() => destinations.filter((item) =>
    matchesSearch(item.label, kabkotaSearch)), [destinations, kabkotaSearch]);

  const kecamatanOptions = useMemo(() => kecamatanItems
    .filter((item) => item.idkabkota === kabkotaId && matchesSearch(item.nmkecamatan, kecamatanSearch))
    .map((item) => ({ id: item.idkecamatan, label: item.nmkecamatan })),
  [kecamatanItems, kabkotaId, kecamatanSearch]);

  const kelurahanOptions = useMemo(() => kelurahanItems
    .filter((item) => item.idkecamatan === kecamatanId && matchesSearch(item.nmkelurahan, kelurahanSearch))
    .map((item) => ({ id: item.idkelurahan, label: item.nmkelurahan })),
  [kelurahanItems, kecamatanId, kelurahanSearch]);

  const resetKelurahan = () => {
    setKelurahanId(0);
    setKelurahanSearch("");
    setSaveError(null);
  };

  const restriction = data?.mutasi_restriction ||
    (data && data.idklasifikasi !== "00" ? "Mutasi keluar belum divalidasi oleh UPT." : null) ||
    (external ? data?.external_mutasi_restriction : null);

  const owner = getDraftValue("namapemilik", "").trim();
  const address = getDraftValue("alamat", "").trim();

  const validateRequiredFields = () => {
    if (!destination) return "Pilih Kabupaten/Kota tujuan.";
    if (!external && kabkotaId === originalKabkotaId) {
      return "Gunakan Menu Master Kendaraan untuk pengeditan Alamat dalam Kabupaten/Kota yang sama";
    }
    if (!external && (!kecamatanId || !kelurahanId)) {
      return "Pilih Kecamatan dan Kelurahan/Desa tujuan.";
    }
    if (["", "-", "."].includes(owner) || ["", "-", "."].includes(address)) {
      return "Lengkapi nama dan alamat pemilik tujuan mutasi keluar.";
    }
    return null;
  };

  const handleSimpan = async () => {
    if (!data || !idwp || isSaving || restriction) return;
    setSaveError(null);

    if (!isPoliceGroup) {
      setSaveError("Validasi kepolisian hanya bisa dilakukan oleh user Kepolisian.");
      return;
    }

    const validationError = validateRequiredFields();
    if (validationError) {
      setActiveTab(1);
      setSaveError(validationError);
      return;
    }

    if (!tglValidPolOut) {
      setActiveTab(4);
      setSaveError("Tanggal Validasi Kepolisian wajib diisi.");
      return;
    }

    setIsSaving(true);
    try {
      await masterWpApi.updateMutasiRaw(idwp, {
        tglvalidpolout: tglValidPolOut,
        idkabkokta: kabkotaId,
        idkabkotaall: destination?.idkabkotaall ?? null,
        idkecamatan: external ? null : kecamatanId,
        idkelurahan: external ? null : kelurahanId,
        namapemilik: owner,
        alamat: address,
      });
      navigate("/kendaraan/kendaraan-mutasi-keluar", {
        replace: true,
        state: {
          validated: true,
          objekbadanno: data.objekbadanno,
          message: `Mutasi keluar ${data.objekbadanno} ke ${destination?.label} berhasil disimpan.`,
        },
      });
    } catch (error) {
      setSaveError(normalizeError(error) ?? "Terjadi kesalahan.");
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 1, label: "Form WP" },
    { id: 2, label: "Form Data Kendaraan" },
    { id: 3, label: "Form BPKB & STNK" },
    { id: 4, label: "Validasi Kepolisian" },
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

  if (errorMessage) {
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4">
        <button
          type="button"
          onClick={() => navigate("/kendaraan/kendaraan-mutasi-keluar")}
          className="flex items-center gap-2 text-sm font-bold text-blue-500"
        >
          <ChevronLeft size={18} /> KEMBALI KE DAFTAR MUTASI KELUAR
        </button>
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {errorMessage}
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen space-y-6 p-4 transition-colors duration-300 ${isDarkMode ? "bg-slate-900 text-white" : "bg-gray-50 text-gray-900"}`}>
      <div className="max-w-5xl mx-auto">
        <div className="mb-4">
          <button
            type="button"
            onClick={() => navigate("/kendaraan/kendaraan-mutasi-keluar")}
            disabled={isSaving}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-bold transition-colors ${isDarkMode ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-600 hover:text-blue-600 hover:bg-gray-100"} disabled:opacity-60`}
          >
            <ChevronLeft size={18} /> KEMBALI KE DAFTAR MUTASI KELUAR
          </button>
        </div>
        <div className={`p-8 rounded-lg border shadow-md ${isDarkMode ? "bg-slate-800 border-slate-700" : "bg-white border-gray-200"}`}>
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold">Mutasi Keluar - Kepolisian</h2>
              <p className={`text-xs ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
                {data?.objekbadanno ? `Nopol: ${data.objekbadanno}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSimpan}
              disabled={!data || isLoading || !isPoliceGroup || isSaving || Boolean(restriction)}
              className="px-10 py-2 rounded-md text-xs font-bold tracking-widest text-white shadow-lg transition bg-green-600 hover:bg-green-700 disabled:opacity-60"
            >
              {isSaving ? "MENYIMPAN..." : "SIMPAN"}
            </button>
          </div>
          {saveError ? (
            <div role="alert" className="mb-4 text-sm text-rose-500 font-semibold">{saveError}</div>
          ) : null}
          <div
            className={`mb-4 rounded-lg border px-4 py-3 ${
              isDarkMode
                ? "border-amber-700/50 bg-amber-950/30 text-amber-200"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <div className="text-sm font-bold">
              {restriction || "Periksa data kendaraan sebelum memproses mutasi keluar."}
            </div>
          </div>

          {!isPoliceGroup ? (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
              <div className="text-sm font-bold text-rose-700">
                Halaman ini hanya untuk user Kepolisian.
              </div>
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
                className={`flex-1 min-w-[150px] text-center py-3 border-b-2 text-xs font-bold uppercase tracking-widest transition-all ${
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
                    FORM WAJIB PAJAK (WP)
                  </h3>

                  <div>
                    <label className={labelClass}>Nomor Polisi</label>
                    <div className="flex items-center gap-3">
                      <input
                        disabled
                        type="text"
                        className={`${inputClass} flex-1`}
                        value={getDraftValue("objekbadanno", data.objekbadanno)}
                        onChange={(e) => updateDraft({ objekbadanno: e.target.value })}
                      />
                      <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                        <input
                          disabled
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
                    <label className={labelClass}>{getRequiredLabel("Jenis Pajak")}</label>
                    <SearchableSelect
                      disabled
                      required
                      value={jnsPajakId}
                      emptyValue=""
                      emptyLabel="Pilih Jenis Pajak"
                      loadingLabel="Memuat jenis pajak..."
                      searchPlaceholder="Cari jenis pajak..."
                      searchValue={jnsPajakSearch}
                      onSearchChange={(next) => setJnsPajakSearch(next)}
                      options={jnsPajakOptions}
                      selectedFallbackLabel={
                        jnsPajakItems.find((item) => item.kdjnspjk === jnsPajakId)?.nmjnspjk ?? (jnsPajakId ? `Jenis Pajak (${jnsPajakId})` : null)
                      }
                      loading={jnsPajakLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setJnsPajakId(String(nextId))}
                    />
                    <input type="hidden" name="idjnsd" value={jnsPajakId} />
                    {jnsPajakError ? (
                      <div className="mt-1 text-xs text-red-500">{jnsPajakError}</div>
                    ) : null}
                  </div>


                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nama pemilik tujuan")}</label>
                    <input
                      required
                      maxLength={50}
                      type="text"
                      className={inputClass}
                      value={getDraftValue("namapemilik", "")}
                      onChange={(e) => updateDraft({ namapemilik: e.target.value })}
                    />
                    <p className="mt-1 text-xs">Pemilik asal: {data.namapemilik || data.namabadan}</p>
                  </div>

                  <div>
                    <label className={labelClass}>NIK/KTP</label>
                    <input
                      disabled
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
                      disabled
                      type="text"
                      className={inputClass}
                      value={getDraftValue("pekerjaan", (data as unknown as { pekerjaan?: unknown }).pekerjaan)}
                      onChange={(e) => updateDraft({ pekerjaan: e.target.value })}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelClass}>{getRequiredLabel("Alamat pemilik tujuan")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      maxLength={255}
                      value={getDraftValue("alamat", "")}
                      onChange={(e) => updateDraft({ alamat: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Telp</label>
                    <input
                      disabled
                      type="text"
                      className={inputClass}
                      value={getDraftValue("telepon", data.telepon)}
                      onChange={(e) => updateDraft({ telepon: e.target.value })}
                    />
                  </div>


                  <div>
                    <label className={labelClass}>{getRequiredLabel("Kabupaten/Kota tujuan")}</label>
                    <SearchableSelect
                      required
                      value={destinationKey}
                      emptyValue={""}
                      emptyLabel="Pilih Kab/Kota"
                      loadingLabel="Memuat kab/kota..."
                      searchPlaceholder="Cari kabupaten, kota, atau provinsi..."
                      searchValue={kabkotaSearch}
                      onSearchChange={(next) => setKabkotaSearch(next)}
                      options={kabkotaOptions}
                      selectedFallbackLabel={destination?.label}
                      loading={kabkotaLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => {
                        if (nextId === destinationKey) return;
                        setDestinationKey(String(nextId));
                        setKabkotaSearch("");
                        setKecamatanId(0);
                        setKecamatanSearch("");
                        resetKelurahan();
                      }}
                    />
                    {kabkotaError ? (
                      <div className="mt-1 text-xs text-red-500">{kabkotaError}</div>
                    ) : null}
                  </div>

                  {external ? (
                    <div role="status" className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">
                      Mutasi luar provinsi ke {destination?.label}. Periksa tujuan sebelum menyimpan.
                      Nomor polisi lama akan dinonaktifkan.
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className={labelClass}>{getRequiredLabel("Kecamatan tujuan")}</label>
                        <SearchableSelect
                          disabled={!kabkotaId}
                          required
                          value={kecamatanId}
                          emptyValue={0}
                          emptyLabel="Pilih Kecamatan"
                          loadingLabel="Memuat kecamatan..."
                          searchPlaceholder="Cari kecamatan..."
                          searchValue={kecamatanSearch}
                          onSearchChange={setKecamatanSearch}
                          options={kecamatanOptions}
                          loading={kecamatanLoading}
                          inputClass={inputClass}
                          isDarkMode={isDarkMode}
                          onSelect={(nextId) => {
                            if (Number(nextId) === kecamatanId) return;
                            setKecamatanId(Number(nextId));
                            resetKelurahan();
                          }}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>{getRequiredLabel("Kelurahan/Desa tujuan")}</label>
                        <SearchableSelect
                          disabled={!kecamatanId}
                          required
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
                          }}
                        />
                        {kelurahanError ? (
                          <div className="mt-1 text-xs text-red-500">{kelurahanError}</div>
                        ) : null}
                      </div>

                    </>
                  )}

                  <div>
                    <label className={labelClass}>Fax</label>
                    <input
                      disabled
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
                        disabled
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
                        disabled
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

              {activeTab === 2 ? (
                <fieldset disabled className="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    DATA KENDARAAN
                  </h3>

                  <div>
                    <label className={labelClass}>{getRequiredLabel("Jenis Kendaraan")}</label>
                    <SearchableSelect
                      required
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
                    <label className={labelClass}>{getRequiredLabel("Merk")}</label>
                    <SearchableSelect
                      required
                      value={merkId ?? 0}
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
                    <label className={labelClass}>{getRequiredLabel("Tahun Pembuatan")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("tahunbuat", data.tahunbuat)}
                      onChange={(e) => updateDraft({ tahunbuat: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Tipe Kendaraan")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("tipe", data.tipe)}
                      onChange={(e) => updateDraft({ tipe: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor Rangka")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("norangka", data.norangka)}
                      onChange={(e) => updateDraft({ norangka: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Nomor Mesin")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("nomesin", data.nomesin)}
                      onChange={(e) => updateDraft({ nomesin: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Warna Kendaraan")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("warna", data.warna)}
                      onChange={(e) => updateDraft({ warna: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Kendaraan Ke")}</label>
                    <input
                      required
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
                    <label className={labelClass}>{getRequiredLabel("Asal Kendaraan")}</label>
                    <SearchableSelect
                      required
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
                    <label className={labelClass}>{getRequiredLabel("Kepemilikan")}</label>
                    <SearchableSelect
                      required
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
                </fieldset>
              ) : null}

              {activeTab === 3 ? (
                <fieldset disabled className="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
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
                    <label className={labelClass}>{getRequiredLabel("Nomor BPKB")}</label>
                    <input
                      required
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
                    <label className={labelClass}>{getRequiredLabel("Nomor STNK")}</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("nostnkb", data.nostnkb)}
                      onChange={(e) => updateDraft({ nostnkb: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>{getRequiredLabel("Masa Berlaku (tgl awal)")}</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                      required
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
                </fieldset>
              ) : null}

              {activeTab === 4 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    TANGGAL VALIDASI KEPOLISIAN
                  </h3>

                  <div>
                    <label className={labelClass}>{getRequiredLabel("Tgl Validasi Kepolisian")}</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDarkMode ? "text-white" : "text-black"}`}
                        size={16}
                      />
                      <input
                      required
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

                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
