import { Loader2, PencilLine, RefreshCcw, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { getStoredAccess, normalizeGroupCode } from "../../../shared/auth/access";
import { getStoredAuth } from "../../../Api/appuser";
import {
  hitungTarifApi,
  type HitungTarifFlowItem,
  type HitungTarifKendaraanItem,
  type HitungTarifKendaraanListParams,
  type HitungTarifSearchKey,
} from "../../../Api/hitungtarif";
import { SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

type ColumnKey = "objekbadanno" | "pemilik" | "jenis" | "wilayah";

type SearchOption = {
  label: string;
  key: HitungTarifSearchKey;
};

const searchOptions: SearchOption[] = [
  { label: "Nomor Polisi", key: "objekbadanno" },
  { label: "Nomor Lama", key: "nopollama" },
  { label: "Nama Badan", key: "namabadan" },
  { label: "Nama Pemilik", key: "namapemilik" },
  { label: "NIK Pemilik", key: "nikpemilik" },
  { label: "Alamat", key: "alamat" },
  { label: "ID Kab/Kota", key: "idkabkokta" },
  { label: "ID Kab/Kota Alias", key: "idkabkota" },
  { label: "ID Kecamatan", key: "idkecamatan" },
  { label: "ID Kelurahan", key: "idkelurahan" },
  { label: "Nomor STNK", key: "nostnkb" },
  { label: "Nomor BPKB", key: "nobpkb" },
  { label: "Nomor Rangka", key: "norangka" },
  { label: "Nomor Mesin", key: "nomesin" },
  { label: "Warna", key: "warna" },
  { label: "Tipe Kendaraan", key: "tipe" },
  { label: "Merk", key: "merk" },
  { label: "Tahun Buat", key: "tahunbuat" },
  { label: "Cylinder", key: "cylinder" },
  { label: "BBM", key: "bbm" },
  { label: "Kode Plat", key: "kdplat" },
  { label: "Tgl Daftar", key: "tgldaftar" },
  { label: "Awal Masa Pajak", key: "awalskp" },
  { label: "Akhir Masa Pajak", key: "akhirskp" },
  { label: "Nopol Alias", key: "nopol" },
  { label: "Nomor Polisi Alias", key: "nomorpolisi" },
  { label: "NIK / KTP", key: "nik" },
  { label: "Kelurahan", key: "kelurahan" },
  { label: "Nama Kelurahan", key: "nmkelurahan" },
  { label: "Kecamatan", key: "kecamatan" },
  { label: "Nama Kecamatan", key: "nmkecamatan" },
  { label: "Kab/Kota", key: "kabkota" },
  { label: "Nama Kab/Kota", key: "nmkabkota" },
  { label: "Wilayah", key: "wilayah" },
];

const columns: Array<{ key: ColumnKey; label: string; className?: string }> = [
  { key: "objekbadanno", label: "Nopol", className: "text-center" },
  { key: "pemilik", label: "Pemilik" },
  { key: "jenis", label: "Jenis" },
  { key: "wilayah", label: "Wilayah" },
];

const isAbortError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: unknown }).name === "AbortError";

const normalizeErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Gagal memuat data hitung tarif.";
};

const readRecordValue = (
  item: HitungTarifKendaraanItem,
  keys: string[],
) => {
  const record = item as unknown as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    const text = String(value ?? "").trim();
    if (text) return text;
  }
  return "-";
};

const readCellValue = (item: HitungTarifKendaraanItem, key: ColumnKey) => {
  switch (key) {
    case "objekbadanno":
      return readRecordValue(item, ["objekbadanno", "nopol"]);
    case "pemilik":
      return readRecordValue(item, ["namabadan", "namapemilik", "pemilik"]);
    case "jenis":
      return readRecordValue(item, ["nmjnspendapatan", "jenis", "jnskend"]);
    case "wilayah":
      return readRecordValue(item, ["wilayah", "lokasi"]);
    default:
      return "-";
  }
};

// ---------------------------------------------------------------------------
// Flow → checkbox defaults mapping
// ---------------------------------------------------------------------------
type CheckboxState = {
  penerbitan_stnk: boolean;
  penerbitan_tnkb: boolean;
  pengesahan_stnk: boolean;
  perpanjangan_stnk: boolean;
};

type TransaksiHitungPageState = {
  currentPage?: number;
  itemsPerPage?: number;
  searchField?: HitungTarifSearchKey;
  searchInput?: string;
  debouncedSearchInput?: string;
  startDate?: string;
  endDate?: string;
  matchExact?: boolean;
  selectedKdflow?: string;
  checkboxes?: Partial<CheckboxState>;
  sortConfig?: SortConfig;
};

const FLOW_CHECKBOX_DEFAULTS: Record<string, CheckboxState> = {
  "11": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "21": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: false },
  "22": { penerbitan_stnk: false, penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: true  },
  "23": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: true  },
  "31": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "32": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: false },
  "41": { penerbitan_stnk: false, penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: true  },
  "42": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "43": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "44": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "51": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: true  },
  "52": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: true  },
  "53": { penerbitan_stnk: false, penerbitan_tnkb: false, pengesahan_stnk: false, perpanjangan_stnk: true  },
  "61": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "62": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
  "63": { penerbitan_stnk: true,  penerbitan_tnkb: true,  pengesahan_stnk: false, perpanjangan_stnk: false },
};

const DEFAULT_FLOW_KDFLOW = "21";

const getCheckboxDefaults = (kdflow: string): CheckboxState =>
  FLOW_CHECKBOX_DEFAULTS[kdflow] ?? {
    penerbitan_stnk: false,
    penerbitan_tnkb: false,
    pengesahan_stnk: false,
    perpanjangan_stnk: false,
  };

export const TransaksiHitungPage = () => {
  const lookupOnly = normalizeGroupCode(getStoredAccess()?.kdgroup) === "DEALER";
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const restoredState = (location.state ?? {}) as TransaksiHitungPageState;

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: restoredState.sortConfig?.key ?? "objekbadanno",
    direction: restoredState.sortConfig?.direction ?? "asc",
  });
  const [currentPage, setCurrentPage] = useState(restoredState.currentPage ?? 1);
  const [itemsPerPage, setItemsPerPage] = useState(restoredState.itemsPerPage ?? 5);
  const [searchField, setSearchField] =
    useState<HitungTarifSearchKey>(restoredState.searchField ?? "objekbadanno");
  const [searchInput, setSearchInput] = useState(restoredState.searchInput ?? "");
  const [debouncedSearchInput, setDebouncedSearchInput] = useState(
    restoredState.debouncedSearchInput ?? restoredState.searchInput?.trim() ?? "",
  );
  const [startDate, setStartDate] = useState(restoredState.startDate ?? "");
  const [endDate, setEndDate] = useState(restoredState.endDate ?? "");
  const [matchExact, setMatchExact] = useState(restoredState.matchExact ?? false);
  const [refreshToken, setRefreshToken] = useState(0);

  const [items, setItems] = useState<HitungTarifKendaraanItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Flow list & selection state
  const [flowList, setFlowList] = useState<HitungTarifFlowItem[]>([]);
  const [selectedKdflow, setSelectedKdflow] = useState<string>(
    restoredState.selectedKdflow ?? DEFAULT_FLOW_KDFLOW,
  );
  const [checkboxes, setCheckboxes] = useState<CheckboxState>(
    {
      ...getCheckboxDefaults(restoredState.selectedKdflow ?? DEFAULT_FLOW_KDFLOW),
      ...restoredState.checkboxes,
    },
  );

  const isDateRangeSearch = searchField === "tgldaftar";

  // Fetch flow list on mount
  useEffect(() => {
    if (lookupOnly) return;
    const controller = new AbortController();
    const auth = getStoredAuth();
    hitungTarifApi
      .flowList({ auth: auth ?? undefined, signal: controller.signal })
      .then((response) => {
        if (String(response.status ?? "").toLowerCase() === "success") {
          setFlowList(response.data ?? []);
        }
      })
      .catch((error: unknown) => {
        if (
          typeof error === "object" &&
          error !== null &&
          "name" in error &&
          (error as { name?: unknown }).name === "AbortError"
        )
          return;
      });
    return () => controller.abort();
  }, [lookupOnly]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const nextSearchInput = searchInput.trim();
      setDebouncedSearchInput((current) => {
        if (current === nextSearchInput) return current;
        setCurrentPage(1);
        return nextSearchInput;
      });
    }, 400);

    return () => window.clearTimeout(handle);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const auth = getStoredAuth();

    setIsLoading(true);
    setLoadError(null);

    const params: HitungTarifKendaraanListParams = {
      page: currentPage,
      limit: itemsPerPage,
      is_match: matchExact,
    };

    if (isDateRangeSearch) {
      params.start_date = startDate || null;
      params.end_date = endDate || null;
    } else if (debouncedSearchInput) {
      params.search_key = searchField;
      params.search_value =
        searchField === "objekbadanno"
          ? debouncedSearchInput.replace(/\s+/g, "").toUpperCase()
          : debouncedSearchInput;
    }

    hitungTarifApi
      .kendaraanList(params, {
        auth: auth ?? undefined,
        signal: controller.signal,
      })
      .then((response) => {
        if (String(response.status ?? "").toLowerCase() !== "success") {
          setItems([]);
          setTotalItems(0);
          setLoadError(response.message ?? "Gagal memuat data hitung tarif.");
          return;
        }

        setItems(response.data?.items ?? []);
        setTotalItems(response.data?.total ?? 0);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || isAbortError(error)) return;
        setItems([]);
        setTotalItems(0);
        setLoadError(normalizeErrorMessage(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    currentPage,
    debouncedSearchInput,
    endDate,
    isDateRangeSearch,
    itemsPerPage,
    matchExact,
    refreshToken,
    searchField,
    startDate,
  ]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(totalItems / itemsPerPage)),
    [itemsPerPage, totalItems],
  );

  useEffect(() => {
    if (isLoading) return;
    setCurrentPage((page) => (page > totalPages ? totalPages : page));
  }, [isLoading, totalPages]);

  const sortedItems = useMemo(() => {
    const sorted = [...items];
    if (!sortConfig.key) return sorted;

    sorted.sort((a, b) => {
      const left = readCellValue(a, sortConfig.key as ColumnKey).toLowerCase();
      const right = readCellValue(b, sortConfig.key as ColumnKey).toLowerCase();
      if (left === right) return 0;
      const order = left < right ? -1 : 1;
      return sortConfig.direction === "asc" ? order : -order;
    });

    return sorted;
  }, [items, sortConfig]);

  const visiblePages = useMemo(() => {
    const maxVisible = 3;
    const start = Math.min(
      Math.max(1, currentPage - 1),
      Math.max(1, totalPages - (maxVisible - 1)),
    );
    return Array.from(
      { length: Math.min(maxVisible, totalPages) },
      (_, idx) => start + idx,
    );
  }, [currentPage, totalPages]);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const goToPage = (page: number) => {
    setCurrentPage(Math.min(Math.max(1, page), totalPages));
  };

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;
  const from = totalItems > 0 ? indexOfFirstItem + 1 : 0;
  const to = Math.min(indexOfFirstItem + sortedItems.length, totalItems);

  return (
    <div className="-mb-6 -mt-3 flex min-h-0 flex-col gap-2">
      <div
        className={`shrink-0 rounded-lg border p-2 flex flex-col lg:flex-row justify-between items-center gap-2 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="flex w-full min-w-0 flex-wrap gap-2 lg:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(event) => {
              setSearchField(event.target.value as HitungTarifSearchKey);
              setSearchInput("");
              setDebouncedSearchInput("");
              setStartDate("");
              setEndDate("");
              setCurrentPage(1);
            }}
            className={`min-w-0 flex-1 px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 sm:w-48 sm:flex-none ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            {searchOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>

          {isDateRangeSearch ? (
            <div className="flex min-w-0 flex-1 flex-wrap gap-2 sm:flex-none">
              <input
                type="date"
            aria-label="Tanggal awal"
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  setCurrentPage(1);
                }}
                className={`px-3 py-2 min-w-0 flex-1 border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 sm:w-44 sm:flex-none ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
                style={{ colorScheme: isDarkMode ? "dark" : "light" }}
              />
              <input
                type="date"
            aria-label="Tanggal akhir"
                value={endDate}
                onChange={(event) => {
                  setEndDate(event.target.value);
                  setCurrentPage(1);
                }}
                className={`px-3 py-2 min-w-0 flex-1 border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 sm:w-44 sm:flex-none ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
                style={{ colorScheme: isDarkMode ? "dark" : "light" }}
              />
            </div>
          ) : (
            <div className="relative min-w-0 flex-1 sm:w-72 sm:flex-none">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Cari kendaraan..."
            aria-label="Cari kendaraan"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300"
                }`}
              />
            </div>
          )}

          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => {
                setMatchExact(event.target.checked);
                setCurrentPage(1);
              }}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>

        <button
          type="button"
          onClick={() => setRefreshToken((value) => value + 1)}
          disabled={isLoading}
          className="shrink-0 px-3 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCcw size={16} className={isLoading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {/* Flow & Checkbox Panel */}
      {!lookupOnly && <div
        className={`shrink-0 rounded-lg border p-3 flex flex-col gap-3 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        {/* Flow Dropdown */}
        <div className="flex flex-wrap items-center gap-3">
          <label
            className={`text-xs font-bold uppercase ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            Jenis Layanan
          </label>
          <select
            aria-label="Jenis proses"
            value={selectedKdflow}
            onChange={(event) => {
              const kdflow = event.target.value;
              setSelectedKdflow(kdflow);
              setCheckboxes(getCheckboxDefaults(kdflow));
            }}
            className={`px-3 py-1.5 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            {flowList.length === 0 ? (
              <option value={DEFAULT_FLOW_KDFLOW}>Daftar Ulang</option>
            ) : (
              flowList.map((flow) => (
                <option key={flow.kdflow} value={flow.kdflow}>
                  {flow.nmflow}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Checkboxes */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span
            className={`text-xs font-bold uppercase ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            Opsi
          </span>
          {(
            [
              { key: "penerbitan_stnk", label: "Penerbitan STNK" },
              { key: "penerbitan_tnkb", label: "Penerbitan TNKB" },
              { key: "pengesahan_stnk", label: "Pengesahan STNK" },
              { key: "perpanjangan_stnk", label: "Perpanjangan STNK" },
            ] as { key: keyof CheckboxState; label: string }[]
          ).map(({ key, label }) => (
            <label
              key={key}
              className={`flex items-center gap-1.5 text-xs font-semibold cursor-pointer select-none ${
                isDarkMode ? "text-slate-300" : "text-gray-600"
              }`}
            >
              <input
                type="checkbox"
                checked={checkboxes[key]}
                onChange={(event) =>
                  setCheckboxes((prev) => ({
                    ...prev,
                    [key]: event.target.checked,
                  }))
                }
                className="w-4 h-4 accent-blue-600"
              />
              {label}
            </label>
          ))}
        </div>
      </div>}

      <SectionCard
        title={lookupOnly ? "Pencarian Kendaraan" : "Hitung Tarif"}
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isDarkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value));
                setCurrentPage(1);
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? "bg-slate-700 border-slate-600 text-white"
                  : "bg-white border-gray-300 text-gray-700"
              }`}
            >
              {[5, 10, 20].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <span>entri</span>
          </div>
        }
      >
        {loadError ? (
          <div className="px-4 py-3">
            <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {loadError}
            </div>
          </div>
        ) : null}

        <div className="max-h-[calc(100vh-18rem)] min-h-[12rem] overflow-auto">
          <table className="w-full min-w-[900px] text-left">
            <thead
              className={`text-xs uppercase font-bold sticky top-0 z-10 ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                {columns.map((column) => (
                  <SortableHeader
                    key={column.key}
                    label={column.label}
                    sortKey={column.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                    className={column.className}
                  />
                ))}
                {!lookupOnly && <th className="px-6 py-3 text-center">Hitung</th>}
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? "divide-slate-700" : "divide-gray-100"
              }`}
            >
              {isLoading ? (
                <tr>
                  <td
                    colSpan={columns.length + (lookupOnly ? 0 : 1)}
                    className={`px-6 py-12 text-center text-xs font-semibold ${
                      isDarkMode ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Loader2
                        className={`h-6 w-6 animate-spin ${
                          isDarkMode ? "text-blue-400" : "text-blue-600"
                        }`}
                      />
                      <span>Memuat data...</span>
                    </div>
                  </td>
                </tr>
              ) : sortedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + (lookupOnly ? 0 : 1)}
                    className={`px-6 py-8 text-center text-xs font-semibold ${
                      isDarkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                sortedItems.map((item) => (
                  <tr
                    key={item.idwp}
                    className={`hover:${
                      isDarkMode ? "bg-slate-700" : "bg-gray-50"
                    } transition-colors`}
                  >
                    <td
                      className={`px-6 py-2.5 text-center text-xs font-mono ${
                        isDarkMode ? "text-gray-200" : "text-gray-700"
                      }`}
                    >
                      {readCellValue(item, "objekbadanno")}
                    </td>
                    <td
                      className={`px-6 py-2.5 text-xs font-semibold ${
                        isDarkMode ? "text-gray-200" : "text-gray-700"
                      }`}
                    >
                      {readCellValue(item, "pemilik")}
                    </td>
                    <td
                      className={`px-6 py-2.5 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {readCellValue(item, "jenis")}
                    </td>
                    <td
                      className={`px-6 py-2.5 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {readCellValue(item, "wilayah")}
                    </td>
                    {!lookupOnly && <td className="px-6 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          const selectedFlow = flowList.find((f) => f.kdflow === selectedKdflow);
                          const returnToListState = {
                            currentPage,
                            itemsPerPage,
                            searchField,
                            searchInput,
                            debouncedSearchInput,
                            startDate,
                            endDate,
                            matchExact,
                            selectedKdflow,
                            checkboxes,
                            sortConfig,
                          };
                          navigate(
                            `/transaksi/transaksi-hitung/proses/${item.idwp}`,
                            {
                              state: {
                                kendaraan: item,
                                kdflow: selectedKdflow,
                                nmflow: selectedFlow?.nmflow || "",
                                penerbitan_stnk: checkboxes.penerbitan_stnk,
                                penerbitan_tnkb: checkboxes.penerbitan_tnkb,
                                pengesahan_stnk: checkboxes.pengesahan_stnk,
                                perpanjangan_stnk: checkboxes.perpanjangan_stnk,
                                returnToListState,
                                returnToListPath: location.pathname,
                              },
                            },
                          );
                        }}
                        className={`inline-flex items-center justify-center rounded-md p-1.5 transition-colors ${
                          isDarkMode
                            ? "text-amber-300 hover:bg-amber-300/10"
                            : "text-amber-600 hover:bg-amber-50"
                        }`}
                        title="Hitung Tarif"
                      >
                        <PencilLine size={17} />
                      </button>
                    </td>}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          className={`px-4 py-3 border-t flex flex-col sm:flex-row justify-between items-center gap-2 ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            {totalItems > 0
              ? `Menampilkan ${from} - ${to} dari ${totalItems} data`
              : "Menampilkan 0 data"}
          </span>
          <div className="flex gap-1 items-center">
            <button
              type="button"
              onClick={() => goToPage(currentPage - 1)}
              disabled={currentPage === 1 || isLoading}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            {visiblePages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => goToPage(page)}
                disabled={isLoading}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                } disabled:opacity-50`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => goToPage(currentPage + 1)}
              disabled={currentPage === totalPages || isLoading}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
