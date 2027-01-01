// FORM MUTASI KELUAR - ADMIN UPT

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft } from "lucide-react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { masterWpApi, type MasterWp } from "../../../../Api/masterwp";
import type { ApiError } from "../../../../Api/http";
import { jnsPajakApi, type JnsPajak } from "../../../../Api/jnspajak";
import { jnsKendaraanApi, type JnsKendaraan } from "../../../../Api/jnskendaraan";
import { masterMerkApi, type MasterMerk } from "../../../../Api/mastermerk";
import { jnsMilikApi, type JnsMilik } from "../../../../Api/jnsmilik";
import { jnsGunaApi, type JnsGuna } from "../../../../Api/jnsguna";
import { jnsModelApi, type JnsModel } from "../../../../Api/jnsmodel";
import { masterKtpApi } from "../../../../Api/masterktp";
import { getStoredAccess, normalizeGroupCode } from "../../../../shared/auth/access";
import {
  masterKabKotaApi,
  type MasterKabKota,
} from "../../../../Api/masterkabkota";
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

export const FormMutasiKeluarEdit = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const params = useParams();
  const idwp = params.idwp;
  const didInitFromDataRef = useRef(false);

  const [activeTab, setActiveTab] = useState<1 | 2 | 3 | 4>(1);
  const [data, setData] = useState<MasterWp | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [jnsPajakItems, setJnsPajakItems] = useState<JnsPajak[]>([]);
  const [jnsPajakLoading, setJnsPajakLoading] = useState(false);
  const [jnsPajakError, setJnsPajakError] = useState<string | null>(null);
  const [jnsPajakId, setJnsPajakId] = useState("");
  const [jnsPajakSearch, setJnsPajakSearch] = useState("");

  const [draft, setDraft] = useState<Record<string, string>>({});
  const updateDraft = (patch: Record<string, string>) =>
    setDraft((prev) => ({ ...prev, ...patch }));
  const getDraftValue = (key: string, fallback: unknown) =>
    Object.prototype.hasOwnProperty.call(draft, key)
      ? draft[key] ?? ""
      : asText(fallback);

  const [tglFaktur, setTglFaktur] = useState("");
  const [tglDaftar, setTglDaftar] = useState("");

  const [jnsKendaraanItems, setJnsKendaraanItems] = useState<JnsKendaraan[]>([]);
  const [jnsKendaraanLoading, setJnsKendaraanLoading] = useState(false);
  const [jnsKendaraanError, setJnsKendaraanError] = useState<string | null>(null);
  const [jnsKendaraanId, setJnsKendaraanId] = useState<string>("");
  const [jnsKendaraanSearch, setJnsKendaraanSearch] = useState("");

  const [merkItems, setMerkItems] = useState<MasterMerk[]>([]);
  const [merkLoading, setMerkLoading] = useState(false);
  const [merkError, setMerkError] = useState<string | null>(null);
  const [merkId, setMerkId] = useState<number | null>(null);
  const [merkSearch, setMerkSearch] = useState("");
  const [selectedMerkName, setSelectedMerkName] = useState<string | null>(null);
  const [tahunBuat, setTahunBuat] = useState<string>("");

  const [pajakTerakhir, setPajakTerakhir] = useState("");

  const [asalKendaraanItems, setAsalKendaraanItems] = useState<JnsMilik[]>([]);
  const [asalKendaraanLoading, setAsalKendaraanLoading] = useState(false);
  const [asalKendaraanError, setAsalKendaraanError] = useState<string | null>(null);
  const [asalKendaraanId, setAsalKendaraanId] = useState<string>("");
  const [asalKendaraanSearch, setAsalKendaraanSearch] = useState("");

  const [kepemilikanItems, setKepemilikanItems] = useState<JnsGuna[]>([]);
  const [kepemilikanLoading, setKepemilikanLoading] = useState(false);
  const [kepemilikanError, setKepemilikanError] = useState<string | null>(null);
  const [kepemilikanId, setKepemilikanId] = useState<string>("");
  const [kepemilikanSearch, setKepemilikanSearch] = useState("");

  const [modelItems, setModelItems] = useState<JnsModel[]>([]);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [modelId, setModelId] = useState<string>("");
  const [modelSearch, setModelSearch] = useState("");

  const [tglStnkAwal, setTglStnkAwal] = useState("");
  const [tglCetakStnk, setTglCetakStnk] = useState("");
  const [tglStnkAkhir, setTglStnkAkhir] = useState("");


  const [ktpNik, setKtpNik] = useState<string>("");

  const [kecamatanItems, setKecamatanItems] = useState<MasterKecamatan[]>([]);
  const [kecamatanLoading, setKecamatanLoading] = useState(false);
  const [kecamatanError, setKecamatanError] = useState<string | null>(null);

  const [kabkotaItems, setKabkotaItems] = useState<MasterKabKota[]>([]);
  const [kabkotaLoading, setKabkotaLoading] = useState(false);
  const [kabkotaError, setKabkotaError] = useState<string | null>(null);

  const [kelurahanItems, setKelurahanItems] = useState<MasterKelurahan[]>([]);
  const [kelurahanLoading, setKelurahanLoading] = useState(false);
  const [kelurahanError, setKelurahanError] = useState<string | null>(null);

  const [rwItems, setRwItems] = useState<MasterRw[]>([]);
  const [rwLoading, setRwLoading] = useState(false);
  const [rwError, setRwError] = useState<string | null>(null);

  const [rtItems, setRtItems] = useState<MasterRt[]>([]);

  const [kabkotaId, setKabkotaId] = useState<number>(0);
  const [kelurahanId, setKelurahanId] = useState<number>(0);
  const [rwId, setRwId] = useState<number>(0);
  const [rtId, setRtId] = useState<number>(0);

  const [kabkotaSearch, setKabkotaSearch] = useState("");
  const [kelurahanSearch, setKelurahanSearch] = useState("");
  const [rwSearch, setRwSearch] = useState("");
  const [rtSearch, setRtSearch] = useState("");

  const [rtLoading, setRtLoading] = useState(false);
  const [rtError, setRtError] = useState<string | null>(null);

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

  const asText = (value: unknown) => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    return String(value);
  };

  const normalizeDateValue = (value: unknown) => {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed) return "";
    const iso = trimmed.includes("T") ? trimmed.split("T")[0] : trimmed;
    if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    return "";
  };

  const normalizeSearchKey = (value: string) =>
    value.toLowerCase().replace(/\s+/g, " ").trim();

  const matchesSearch = (value: string, query: string) => {
    const q = normalizeSearchKey(query ?? "");
    if (!q) return true;
    return normalizeSearchKey(value).includes(q);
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
    const ac = new AbortController();
    setJnsPajakLoading(true);
    setJnsPajakError(null);
    jnsPajakApi
      .list({ signal: ac.signal })
      .then((items) => {
        setJnsPajakItems(items ?? []);
      })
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
    setKecamatanLoading(true);
    setKecamatanError(null);
    masterKecamatanApi
      .list({ signal: ac.signal })
      .then((items) => {
        setKecamatanItems(items ?? []);
      })
      .catch((error) => {
        if (isAbortError(error)) return;
        setKecamatanItems([]);
        setKecamatanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKecamatanLoading(false));
    return () => ac.abort();
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    setKabkotaLoading(true);
    setKabkotaError(null);
    masterKabKotaApi
      .dropdown(
        { page: 1, limit: 200, search: kabkotaSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => {
        setKabkotaItems(response.items ?? []);
      })
      .catch((error) => {
        if (isAbortError(error)) return;
        setKabkotaItems([]);
        setKabkotaError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKabkotaLoading(false));

    return () => ac.abort();
  }, [kabkotaSearch]);

  useEffect(() => {
    if (kabkotaId === 0) {
      setKelurahanItems([]);
      setKelurahanError(null);
      setKelurahanLoading(false);
      return;
    }

    const ac = new AbortController();
    setKelurahanLoading(true);
    setKelurahanError(null);

    const run = async () => {
      try {
        if (kecamatanLoading) return;
        const allowed = new Set(
          kecamatanItems
            .filter((k) => k.idkabkota === kabkotaId)
            .map((k) => k.idkecamatan),
        );

        if (allowed.size === 0) {
          setKelurahanItems([]);
          return;
        }

        const search = kelurahanSearch.trim();
        if (search) {
          const response = await masterKelurahanApi.dropdown(
            { page: 1, limit: 200, search },
            { signal: ac.signal },
          );
          const filtered = (response.items ?? []).filter((k) =>
            allowed.has(k.idkecamatan),
          );
          setKelurahanItems(filtered);
          return;
        }

        const matches: MasterKelurahan[] = [];
        const limit = 200;
        let page = 1;
        let total: number | null = null;
        const maxPages = 50;

        while (page <= maxPages) {
          const response = await masterKelurahanApi.dropdown(
            { page, limit },
            { signal: ac.signal },
          );
          if (typeof response.total === "number" && Number.isFinite(response.total))
            total = response.total;

          for (const item of response.items ?? []) {
            if (!allowed.has(item.idkecamatan)) continue;
            matches.push(item);
            if (matches.length >= 200) break;
          }

          if (matches.length >= 200) break;
          if (total !== null && page * limit >= total) break;
          if ((response.items ?? []).length < limit) break;
          page += 1;
        }

        setKelurahanItems(matches);
      } catch (error) {
        if (isAbortError(error)) return;
        setKelurahanItems([]);
        setKelurahanError(normalizeError(error) ?? "Terjadi kesalahan.");
      } finally {
        setKelurahanLoading(false);
      }
    };

    void run();

    return () => ac.abort();
  }, [kabkotaId, kelurahanSearch, kecamatanItems, kecamatanLoading]);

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

    const run = async () => {
      try {
        const response = await masterRwApi.dropdown(
          {
            page: 1,
            limit: 200,
            idkelurahan: kelurahanId,
            search: rwSearch.trim() || undefined,
          },
          { signal: ac.signal },
        );
        setRwItems(response.items ?? []);
      } catch (error) {
        if (isAbortError(error)) return;
        setRwItems([]);
        setRwError(normalizeError(error) ?? "Terjadi kesalahan.");
      } finally {
        setRwLoading(false);
      }
    };

    void run();

    return () => ac.abort();
  }, [kelurahanId, rwSearch]);

  useEffect(() => {
    if (!data) return;
    if (didInitFromDataRef.current) return;

    didInitFromDataRef.current = true;

    setKabkotaId(typeof data.idkabkokta === "number" ? data.idkabkokta : 0);
    setKelurahanId(
      typeof data.idkelurahan === "number" ? data.idkelurahan : 0,
    );
    setRwId(typeof data.idrw === "number" ? data.idrw : 0);
    setRtId(typeof data.idrt === "number" ? data.idrt : 0);

    const idjnsd =
      typeof data.idjnsd === "string" && data.idjnsd.trim()
        ? data.idjnsd.trim()
        : "";
    setJnsPajakId(idjnsd);

    setTglFaktur(normalizeDateValue(data.tgljualbeli));
    setTglDaftar(normalizeDateValue(data.tgldaftar));
    setPajakTerakhir(normalizeDateValue(data.tglskp));
    setJnsKendaraanId(typeof data.jnskendid === "string" ? data.jnskendid : "");
    setMerkId(typeof data.idmerk === "number" ? data.idmerk : null);
    setTahunBuat(
      typeof data.tahunbuat === "number" && Number.isFinite(data.tahunbuat)
        ? String(data.tahunbuat)
        : "",
    );
    setAsalKendaraanId(typeof data.kdmilik === "string" ? data.kdmilik : "");
    setKepemilikanId(typeof data.kdguna === "string" ? data.kdguna : "");
    setModelId(typeof data.modelid === "string" ? data.modelid : "");
    setTglStnkAwal(normalizeDateValue(data.tglstnk));
    setTglCetakStnk(normalizeDateValue(data.tglcetakstnk));
    setTglStnkAkhir(normalizeDateValue(data.sdstnk));
    updateDraft({
      objekbadanno: asText(data.objekbadanno),
      namapemilik: asText(data.namabadan ?? data.namapemilik),
      nikpemilik: asText(data.nikpemilik),
      pekerjaan: asText(data.pekerjaan),
      alamat: asText(data.alamat),
      telepon: asText(data.telepon),
      fax: asText(data.fax),
      nopollama: asText(data.nopollama),
      tipe: asText(data.tipe),
      norangka: asText(data.norangka),
      nomesin: asText(data.nomesin),
      warna: asText(data.warna),
      kendke: asText(data.kendke),
      cylinder: asText(data.cylinder),
      bbm: asText(data.bbm),
      kodelokasi: asText(data.kodelokasi),
      kodepolisi: asText(data.kodepolisi),
      nodaftar: asText(data.nodaftar),
      nobpkb: asText(data.nobpkb),
      daftarstnk: asText(data.daftarstnk),
      nostnkb: asText(data.nostnkb),
      lastskp: asText(data.lastskp),
    });
  }, [data]);

  useEffect(() => {
    if (!ktpNik) return;
    const current = (draft.nikpemilik ?? "").trim();
    if (current) return;
    updateDraft({ nikpemilik: ktpNik });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ktpNik]);

  useEffect(() => {
    setSelectedMerkName(null);
    if (!merkId) return;

    const readMerkName = (item: MasterMerk | null | undefined) => {
      if (!item) return null;
      const raw =
        typeof item.nmmerk === "string"
          ? item.nmmerk
          : (item as unknown as { nmmerek?: unknown }).nmmerek;
      return typeof raw === "string" && raw.trim() ? raw.trim() : null;
    };

    const existing = merkItems.find((m) => m.idmerk === merkId);
    const existingName = readMerkName(existing);
    if (existingName) {
      setSelectedMerkName(existingName);
      return;
    }

    const ac = new AbortController();
    masterMerkApi
      .getById(merkId, { signal: ac.signal })
      .then((item) => {
        const name = readMerkName(item);
        if (name) setSelectedMerkName(name);
      })
      .catch(() => {
        // ignore
      });

    return () => ac.abort();
  }, [merkId, merkItems]);

  useEffect(() => {
    const ac = new AbortController();
    setJnsKendaraanLoading(true);
    setJnsKendaraanError(null);
    jnsKendaraanApi
      .dropdown(
        {
          page: 1,
          limit: 200,
          search: jnsKendaraanSearch.trim() || undefined,
        },
        { signal: ac.signal },
      )
      .then((response) => setJnsKendaraanItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setJnsKendaraanItems([]);
        setJnsKendaraanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setJnsKendaraanLoading(false));

    return () => ac.abort();
  }, [jnsKendaraanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setMerkLoading(true);
    setMerkError(null);
    masterMerkApi
      .dropdown(
        {
          page: 1,
          limit: 200,
          search: merkSearch.trim() || undefined,
        },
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
    setAsalKendaraanLoading(true);
    setAsalKendaraanError(null);
    jnsMilikApi
      .dropdown(
        { page: 1, limit: 200, search: asalKendaraanSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setAsalKendaraanItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setAsalKendaraanItems([]);
        setAsalKendaraanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setAsalKendaraanLoading(false));

    return () => ac.abort();
  }, [asalKendaraanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setKepemilikanLoading(true);
    setKepemilikanError(null);
    jnsGunaApi
      .dropdown(
        { page: 1, limit: 200, search: kepemilikanSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setKepemilikanItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setKepemilikanItems([]);
        setKepemilikanError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setKepemilikanLoading(false));

    return () => ac.abort();
  }, [kepemilikanSearch]);

  useEffect(() => {
    const ac = new AbortController();
    setModelLoading(true);
    setModelError(null);
    jnsModelApi
      .dropdown(
        { page: 1, limit: 200, search: modelSearch.trim() || undefined },
        { signal: ac.signal },
      )
      .then((response) => setModelItems(response.items ?? []))
      .catch((error) => {
        if (isAbortError(error)) return;
        setModelItems([]);
        setModelError(normalizeError(error) ?? "Terjadi kesalahan.");
      })
      .finally(() => setModelLoading(false));

    return () => ac.abort();
  }, [modelSearch]);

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

  const filteredRwItems = useMemo(() => {
    if (kelurahanId === 0) return [];
    return rwItems;
  }, [kelurahanId, rwItems]);

  useEffect(() => {
    if (kabkotaId === 0) {
      if (kelurahanId !== 0) setKelurahanId(0);
      if (rwId !== 0) setRwId(0);
      if (rtId !== 0) setRtId(0);
      return;
    }

    if (!filteredKelurahanItems.length) return;
    if (kelurahanId === 0) return;

    const isValid = filteredKelurahanItems.some(
      (k) => k.idkelurahan === kelurahanId,
    );
    if (!isValid) {
      setKelurahanId(0);
      setRwId(0);
      setRtId(0);
    }
  }, [kabkotaId, filteredKelurahanItems]);

  useEffect(() => {
    if (kelurahanId === 0) {
      if (rwId !== 0) setRwId(0);
      if (rtId !== 0) setRtId(0);
      return;
    }

    if (!filteredRwItems.length) return;
    if (rwId === 0) return;

    const isValid = filteredRwItems.some((rw) => Number(rw.idrw) === rwId);
    if (!isValid) {
      setRwId(0);
      setRtId(0);
    }
  }, [kelurahanId, filteredRwItems]);

  useEffect(() => {
    if (rwId === 0) {
      setRtItems([]);
      setRtError(null);
      if (rtId !== 0) setRtId(0);
      return;
    }

    const ac = new AbortController();
    setRtLoading(true);
    setRtError(null);
    masterRtApi
      .dropdown(
        {
          idrw: rwId,
          page: 1,
          limit: 200,
          search: rtSearch.trim() || undefined,
        },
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

  const jnsPajakOptions = useMemo(() => {
    const query = jnsPajakSearch.trim().toLocaleLowerCase("id-ID");
    return jnsPajakItems
      .filter((item) => item.nmjnspjk.toLocaleLowerCase("id-ID").includes(query))
      .map((item) => ({ id: item.kdjnspjk, label: item.nmjnspjk }));
  }, [jnsPajakItems, jnsPajakSearch]);

  const kabkotaOptions = useMemo(() => {
    return kabkotaItems.map((item) => ({ id: item.idkabkota, label: item.nmkabkota }));
  }, [kabkotaItems]);

  const jnsKendaraanOptions = useMemo(() => {
    return jnsKendaraanItems.map((item) => ({
      id: item.jnskendid,
      label: `${item.jnskendid} - ${item.jnskend}`,
    }));
  }, [jnsKendaraanItems]);

  const merkOptions = useMemo(() => {
    return merkItems.map((item) => ({
      id: item.idmerk,
      label:
        (typeof item.nmmerk === "string" ? item.nmmerk : (item as unknown as { nmmerek?: unknown }).nmmerek)
          ?.toString()
          .trim() || String(item.idmerk),
    }));
  }, [merkItems]);

  const asalKendaraanOptions = useMemo(() => {
    return asalKendaraanItems.map((item) => ({
      id: item.kdmilik,
      label: `${item.kdmilik} - ${item.milik}`,
    }));
  }, [asalKendaraanItems]);

  const kepemilikanOptions = useMemo(() => {
    return kepemilikanItems.map((item) => ({
      id: item.kdguna,
      label: `${item.kdguna} - ${item.guna}`,
    }));
  }, [kepemilikanItems]);

  const modelOptions = useMemo(() => {
    return modelItems.map((item) => ({
      id: item.modelid,
      label: `${item.modelid} - ${item.model}`,
    }));
  }, [modelItems]);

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
      const fallback = (item as unknown as { label?: unknown }).label;
      if (typeof fallback === "string" && fallback.trim()) return fallback.trim();
      return String(item.idrw);
    };
    return filteredRwItems
      .filter((item) => matchesSearch(toLabel(item), rwSearch))
      .map((item) => ({
        id: item.idrw,
        label: `RW ${toLabel(item)}`,
      }));
  }, [filteredRwItems, rwSearch]);

  const rtOptions = useMemo(() => {
    const toRtCode = (item: MasterRt) => {
      const raw = (typeof item.kdrt === "string" ? item.kdrt : "") || "";
      const trimmed = raw.trim();
      if (trimmed) {
        const digitsOnly = trimmed.replace(/\D/g, "");
        if (digitsOnly && digitsOnly.length < 3) return digitsOnly.padStart(3, "0");
        return trimmed;
      }
      const fallback = (item as unknown as { label?: unknown }).label;
      if (typeof fallback === "string" && fallback.trim()) return fallback.trim();
      return String(item.idrt);
    };

    const toRtSortNumber = (item: MasterRt) => {
      const digits = toRtCode(item).replace(/\D/g, "");
      if (!digits) return Number.POSITIVE_INFINITY;
      const parsed = Number(digits);
      return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
    };

    return rtItems
      .filter((item) =>
        matchesSearch(`${toRtCode(item)} ${item.idrt}`, rtSearch),
      )
      .sort((a, b) => {
        const numberDiff = toRtSortNumber(a) - toRtSortNumber(b);
        if (numberDiff !== 0) return numberDiff;
        const codeA = toRtCode(a);
        const codeB = toRtCode(b);
        const codeDiff = codeA.localeCompare(codeB, "id-ID", {
          numeric: true,
          sensitivity: "base",
        });
        if (codeDiff !== 0) return codeDiff;
        return a.idrt - b.idrt;
      })
      .map((item) => ({
        id: item.idrt,
        label: `RT ${toRtCode(item)}`,
      }));
  }, [rtItems, rtSearch]);

  const access = getStoredAccess();
  const groupCode = normalizeGroupCode(access?.kdgroup);
  const isAdminUpt = groupCode === "ADMINUPT";
  const approved = data?.idklasifikasi === "00";
  const invalidKendke = data && (data.kendke ?? 0) < 1;
  const restriction = isAdminUpt ? data?.mutasi_restriction : "Halaman ini hanya untuk Admin UPT.";
  const actionLabel = approved ? "Hapus Validasi Mutasi Keluar" : "Validasi Mutasi Keluar";

  const handleValidasiUpt = async () => {
    if (!data || !idwp || restriction || isLoading || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await masterWpApi.saveMutasiKeluarUpt(idwp, approved ? "hapus-validasi-upt" : "validasi-upt");
      navigate("/kendaraan/kendaraan-mutasi-keluar", {
        replace: true,
        state: {
          validated: true,
          objekbadanno: data.objekbadanno,
          message: approved
            ? "Validasi mutasi keluar berhasil dihapus."
            : "Mutasi keluar berhasil divalidasi oleh UPT.",
        },
      });
    } catch (error) {
      setSaveError(normalizeError(error) ?? "Terjadi kesalahan.");
    } finally {
      setIsSaving(false);
    }
  };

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
              <h2 className="text-lg font-bold">Mutasi Keluar / Validasi UPT</h2>
              <p className={`text-xs ${isDarkMode ? "text-slate-400" : "text-gray-500"}`}>
                {data?.objekbadanno ? `Nopol: ${data.objekbadanno}` : ""}
              </p>
            </div>
            {data && !restriction && (
              <button
                type="button"
                onClick={handleValidasiUpt}
                disabled={isLoading || isSaving}
                className={`px-5 py-2 rounded-md text-xs font-bold uppercase tracking-wide text-white shadow transition disabled:opacity-60 ${approved ? "bg-rose-600 hover:bg-rose-700" : "bg-green-600 hover:bg-green-700"}`}
              >
                {isSaving ? "Menyimpan..." : actionLabel}
              </button>
            )}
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
              {restriction || (invalidKendke
                ? "Kendaraan Ke harus lebih dari 0. Perbaiki di Master Kendaraan tanpa menghapus validasi UPT."
                : approved
                ? "UPT sudah memvalidasi mutasi keluar. Jika validasi dihapus, Kepolisian tidak dapat melanjutkan proses."
                : "Periksa data kendaraan sebelum melakukan validasi. Tanggal dan petugas akan dicatat otomatis.")}
            </div>
            {isAdminUpt && invalidKendke && !data.tglvalidpolout && (
              <button
                type="button"
                className="mt-2 text-sm font-semibold underline"
                onClick={() => navigate(`/kendaraan/kendaraan-master/edit/${idwp}`)}
              >
                Perbaiki di Master Kendaraan
              </button>
            )}
          </div>

          <div
            className="flex mb-6 overflow-x-auto"
            role="tablist"
            aria-label="Form validasi mutasi keluar"
          >
            {[
              { id: 1 as const, label: "Form WP" },
              { id: 2 as const, label: "Form Data Kendaraan" },
              { id: 3 as const, label: "Form BPKB & STNK" },
              { id: 4 as const, label: "Validasi UPT" },
            ].map((tab) => (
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

          {isLoading ? (
            <div
              className={`text-sm ${
                isDarkMode ? "text-slate-300" : "text-slate-700"
              }`}
            >
              Memuat data...
            </div>
          ) : !data ? (
            <div
              className={`text-sm ${
                isDarkMode ? "text-slate-300" : "text-slate-700"
              }`}
            >
              Data belum tersedia.
            </div>
          ) : (
            <>
              {activeTab === 1 ? (
                <fieldset disabled className="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    FORM WAJIB PAJAK (WP)
                  </h3>
                  <div>
                    <label className={labelClass}>Nomor Polisi</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={getDraftValue("objekbadanno", data.objekbadanno)}
                      onChange={(e) => updateDraft({ objekbadanno: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Jenis Pajak</label>
                    <SearchableSelect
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
                      onSelect={(nextId) => {
                        setJnsPajakId(String(nextId));
                      }}
                    />
                    <input type="hidden" name="idjnsd" value={jnsPajakId} />
                    {jnsPajakError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {jnsPajakError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Nama Pemilik</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("namapemilik", data.namabadan ?? data.namapemilik)}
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
                      value={getDraftValue("pekerjaan", data.pekerjaan)}
                      onChange={(e) => updateDraft({ pekerjaan: e.target.value })}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className={labelClass}>Alamat Pemilik</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("alamat", data.alamat)}
                      onChange={(e) => updateDraft({ alamat: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Wilayah</label>
                    <SearchableSelect
                      value={kabkotaId}
                      emptyValue={0}
                      emptyLabel="Pilih Wilayah"
                      loadingLabel="Memuat wilayah..."
                      searchPlaceholder="Cari wilayah..."
                      searchValue={kabkotaSearch}
                      onSearchChange={(next) => setKabkotaSearch(next)}
                      options={kabkotaOptions}
                      selectedFallbackLabel={
                        typeof data.nmkabkota === "string" && data.nmkabkota.trim()
                          ? data.nmkabkota.trim()
                          : kabkotaId
                            ? `Wilayah (${kabkotaId})`
                            : null
                      }
                      loading={kabkotaLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setKabkotaId(Number(nextId))}
                    />
                    {kabkotaError ? (
                      <div className="mt-1 text-xs text-red-500">{kabkotaError}</div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Kelurahan/Desa</label>
                    <SearchableSelect
                      required
                      value={kelurahanId}
                      emptyValue={0}
                      emptyLabel={
                        kabkotaId ? "Pilih Kelurahan" : "Pilih Wilayah terlebih dahulu"
                      }
                      loadingLabel="Memuat kelurahan..."
                      searchPlaceholder="Cari kelurahan..."
                      searchValue={kelurahanSearch}
                      onSearchChange={(next) => setKelurahanSearch(next)}
                      options={kelurahanOptions}
                      selectedFallbackLabel={
                        typeof data.nmkelurahan === "string" && data.nmkelurahan.trim()
                          ? data.nmkelurahan.trim()
                          : kelurahanId
                            ? `Kelurahan (${kelurahanId})`
                            : null
                      }
                      loading={kelurahanLoading || kecamatanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setKelurahanId(Number(nextId))}
                    />
                    {kelurahanError || kecamatanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {kelurahanError ?? kecamatanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>RW</label>
                    <SearchableSelect
                      value={rwId}
                      emptyValue={0}
                      emptyLabel={
                        kelurahanId ? "Pilih RW" : "Pilih Kelurahan terlebih dahulu"
                      }
                      loadingLabel="Memuat RW..."
                      searchPlaceholder="Cari RW..."
                      searchValue={rwSearch}
                      onSearchChange={(next) => setRwSearch(next)}
                      options={rwOptions}
                      selectedFallbackLabel={rwId ? `RW (${rwId})` : null}
                      loading={rwLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setRwId(Number(nextId))}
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
                      emptyLabel={rwId ? "Pilih RT" : "Pilih RW terlebih dahulu"}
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
                    <label className={labelClass}>Telp</label>
                    <input
                      type="text"
                      className={inputClass}
                      value={getDraftValue("telepon", data.telepon)}
                      onChange={(e) => updateDraft({ telepon: e.target.value })}
                    />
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
                    <label className={labelClass}>Tanggal Faktur</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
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
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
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
                </fieldset>
              ) : null}

              {activeTab === 2 ? (
                <fieldset disabled className="grid min-w-0 grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <h3 className="col-span-full text-blue-500 font-bold border-b border-gray-100 dark:border-slate-700 pb-2 mb-2">
                    DATA KENDARAAN
                  </h3>
                  <div>
                    <label className={labelClass}>Jenis Kendaraan</label>
                    <SearchableSelect
                      required
                      value={jnsKendaraanId}
                      emptyValue=""
                      emptyLabel="Pilih Jenis Kendaraan"
                      loadingLabel="Memuat jenis kendaraan..."
                      searchPlaceholder="Cari jenis kendaraan..."
                      searchValue={jnsKendaraanSearch}
                      onSearchChange={(next) => setJnsKendaraanSearch(next)}
                      options={jnsKendaraanOptions}
                      selectedFallbackLabel={
                        jnsKendaraanId ? `Jenis Kendaraan (${jnsKendaraanId})` : null
                      }
                      loading={jnsKendaraanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setJnsKendaraanId(String(nextId))}
                    />
                    {jnsKendaraanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {jnsKendaraanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Merk</label>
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
                      selectedFallbackLabel={
                        merkId
                          ? (selectedMerkName ?? `Merk (${merkId})`)
                          : null
                      }
                      loading={merkLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setMerkId(Number(nextId))}
                    />
                    {merkError ? (
                      <div className="mt-1 text-xs text-red-500">{merkError}</div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Tipe Kendaraan</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("tipe", data.tipe)}
                      onChange={(e) => updateDraft({ tipe: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Nomor Rangka</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("norangka", data.norangka)}
                      onChange={(e) => updateDraft({ norangka: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Nomor Mesin</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("nomesin", data.nomesin)}
                      onChange={(e) => updateDraft({ nomesin: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Warna Kendaraan</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("warna", data.warna)}
                      onChange={(e) => updateDraft({ warna: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Kendaraan Ke</label>
                    <input
                      required
                      type="text"
                      className={inputClass}
                      value={getDraftValue("kendke", data.kendke)}
                      onChange={(e) => updateDraft({ kendke: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Tahun Pembuatan</label>
                    <input
                      required
                      type="number"
                      className={inputClass}
                      value={tahunBuat}
                      onChange={(e) => setTahunBuat(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Isi Silinder (cc)</label>
                    <input
                      type="number"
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
                      required
                      value={asalKendaraanId}
                      emptyValue=""
                      emptyLabel="Pilih Asal Kendaraan"
                      loadingLabel="Memuat asal kendaraan..."
                      searchPlaceholder="Cari asal kendaraan..."
                      searchValue={asalKendaraanSearch}
                      onSearchChange={(next) => setAsalKendaraanSearch(next)}
                      options={asalKendaraanOptions}
                      selectedFallbackLabel={
                        asalKendaraanId ? `Asal (${asalKendaraanId})` : null
                      }
                      loading={asalKendaraanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setAsalKendaraanId(String(nextId))}
                    />
                    {asalKendaraanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {asalKendaraanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Kepemilikan</label>
                    <SearchableSelect
                      required
                      value={kepemilikanId}
                      emptyValue=""
                      emptyLabel="Pilih Kepemilikan"
                      loadingLabel="Memuat kepemilikan..."
                      searchPlaceholder="Cari kepemilikan..."
                      searchValue={kepemilikanSearch}
                      onSearchChange={(next) => setKepemilikanSearch(next)}
                      options={kepemilikanOptions}
                      selectedFallbackLabel={
                        kepemilikanId ? `Kepemilikan (${kepemilikanId})` : null
                      }
                      loading={kepemilikanLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setKepemilikanId(String(nextId))}
                    />
                    {kepemilikanError ? (
                      <div className="mt-1 text-xs text-red-500">
                        {kepemilikanError}
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>Pajak Terakhir</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={pajakTerakhir}
                        onChange={(e) => setPajakTerakhir(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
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
                    <label className={labelClass}>Nomor BPKB</label>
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
                      value={modelId}
                      emptyValue=""
                      emptyLabel="Pilih Model Kendaraan"
                      loadingLabel="Memuat model kendaraan..."
                      searchPlaceholder="Cari model kendaraan..."
                      searchValue={modelSearch}
                      onSearchChange={(next) => setModelSearch(next)}
                      options={modelOptions}
                      selectedFallbackLabel={modelId ? `Model (${modelId})` : null}
                      loading={modelLoading}
                      inputClass={inputClass}
                      isDarkMode={isDarkMode}
                      onSelect={(nextId) => setModelId(String(nextId))}
                    />
                    {modelError ? (
                      <div className="mt-1 text-xs text-red-500">{modelError}</div>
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
                      required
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
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
                        size={16}
                      />
                      <input
                      required
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={tglStnkAwal}
                        onChange={(e) => setTglStnkAwal(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Masa Berlaku (tgl akhir)</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={tglStnkAkhir}
                        onChange={(e) => setTglStnkAkhir(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Tanggal Cetak</label>
                    <div className="relative">
                      <Calendar
                        className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                          isDarkMode ? "text-white" : "text-black"
                        }`}
                        size={16}
                      />
                      <input
                        type="date"
                        className={`${inputClass} pl-10`}
                        style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                        value={tglCetakStnk}
                        onChange={(e) => setTglCetakStnk(e.target.value)}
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
                <dl className="grid gap-4 md:grid-cols-3 text-sm">
                  <div>
                    <dt className={labelClass}>Status UPT</dt>
                    <dd>{approved ? "Sudah divalidasi" : "Belum divalidasi"}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Tanggal validasi</dt>
                    <dd>{data.tglvaliduptout || "—"}</dd>
                  </div>
                  <div>
                    <dt className={labelClass}>Petugas</dt>
                    <dd>{data.validoutbyupt || "—"}</dd>
                  </div>
                </dl>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
