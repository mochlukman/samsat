import { Calendar, Edit, Filter, Printer, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import { appUserMe, getStoredAuth } from "../../../Api/appuser";
import {
  ketetapanApi,
  type KetetapanListItemDTO,
  type KetetapanListParams,
} from "../../../Api/ketetapan";
import { getErrorMessage } from "../../../shared/helpers";
import { AppDialog, SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import {
  appGroupUserApi,
  type AppGroupUserRead,
} from "../../../Api/appgroupuser";

type ModuleColumn = {
  key: string;
  label: string;
  align?: "center";
  font?: "bold" | "mono";
};

type ModuleConfig = {
  columns: ModuleColumn[];
  data: Array<Record<string, string | number | boolean>>;
};

type SearchField =
  | "tglProses"
  | "nopol"
  | "nomorLama"
  | "namaPemilik"
  | "alamatPemilik"
  | "nomorSkp"
  | "tanggalSkp"
  | "jatuhTempo";

const title = "Ketetapan";

const columns: ModuleColumn[] = [
  { key: "nopol", label: "Nopol", font: "mono" },
  { key: "tnk", label: "TNK", align: "center" },
  { key: "pemilik", label: "Pemilik", align: "center" },
  { key: "jenis", label: "Jenis" },
  { key: "penetapan", label: "Penetapan", align: "center" },
  { key: "idkohir", label: "SKP", align: "center", font: "mono" },
  { key: "lokasi", label: "Lokasi" },
];

const formatDateCell = (value: string | null | undefined) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  return trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
};

const formatDateDisplay = (value: unknown) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";

  const iso = trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }

  const dmyMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})/.exec(trimmed);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${day}/${month}/${year}`;
  }

  return iso;
};

const toRow = (
  item: KetetapanListItemDTO,
): Record<string, string | number | boolean> => ({
  id: item.idpenetapan,
  nopol: item.nopol ?? "",
  tnk: item.tnk ?? "",
  pemilik: item.pemilik ?? "",
  jenis: item.jenis ?? "",
  penetapan: formatDateCell(item.tglpenetapan),
  idkohir: String(item.idkohir ?? "").trim(),
  lokasi: item.lokasi ?? "",
});

const toModuleConfig = (list: KetetapanListItemDTO[]): ModuleConfig => ({
  columns,
  data: list.map(toRow),
});

const emptyConfig: ModuleConfig = { columns, data: [] };

const isAbortError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: unknown }).name === "AbortError";

const normalizeDateValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : "";

const toLocalIsoDate = (date: Date) => {
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 10);
};

export const TransaksiKetetapanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialPage = Math.max(
    1,
    Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
  );

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "penetapan",
    direction: "desc",
  });
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [searchField, setSearchField] = useState<SearchField>("tglProses");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [tglProsesAwal, setTglProsesAwal] = useState(() =>
    toLocalIsoDate(new Date()),
  );
  const [tglProsesAkhir, setTglProsesAkhir] = useState(() =>
    toLocalIsoDate(new Date()),
  );
  const [matchExact, setMatchExact] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());

  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<null | {
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
    showCancel?: boolean;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: (() => void) | null;
  }>(null);

  const closeDialog = () => setDialog(null);

  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null);
  const [permissionToken, setPermissionToken] = useState<string | null>(null);


  const getPermissionAuth = () => {
    const auth = getStoredAuth();
    return auth && auth.token === permissionToken ? auth : null;
  };
  const role = getPermissionAuth() ? groupPerm?.kdgroup?.trim().toLowerCase() : undefined;
  const canPrint = role === "adminupt" || role === "administrator";
  const canManage = canPrint || role === "penetapan";
  const canEdit = canManage && groupPerm?.stupdate === "Y";
  const canDelete = canManage && groupPerm?.stdelete === "Y";

  const searchFieldOptions = useMemo(
    () => [
      { label: "Tgl Proses", key: "tglProses" },
      { label: "Nomor Polisi", key: "nopol" },
      { label: "Nomor Lama", key: "nomorLama" },
      { label: "Nama Pemilik", key: "namaPemilik" },
      { label: "Alamat Pemilik", key: "alamatPemilik" },
      { label: "Nomor SKP", key: "nomorSkp" },
      { label: "Tanggal SKP", key: "tanggalSkp" },
      { label: "Jatuh Tempo", key: "jatuhTempo" },
    ],
    [],
  );

  const isRangeSearch = searchField === "tglProses";
  const isDateSearch =
    searchField === "tanggalSkp" || searchField === "jatuhTempo";

  const setPageInUrl = (page: number) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next, { replace: true });
  };

  const goToPage = (page: number) => {
    const nextPage = Math.max(1, page);
    setCurrentPage(nextPage);
    setPageInUrl(nextPage);
  };

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;

    const controller = new AbortController();

    const loadMe = async () => {
      try {
        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;
        if (me.kdgroup) {
          const group = await appGroupUserApi.getById(auth, me.kdgroup);
          if (!controller.signal.aborted) {
            setGroupPerm(group);
            setPermissionToken(auth.token);
          }
        }
      } catch (err) {
        console.error("Gagal load user / group permission", err);
      }
    };

    void loadMe();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (isRangeSearch || isDateSearch) {
      setDebouncedSearchQuery(searchQuery);
      return;
    }

    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery, isRangeSearch, isDateSearch]);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;

    const load = async () => {
      try {
        setIsLoading(true);
        setLoadError(null);

        const auth = getStoredAuth() ?? undefined;
        const authPayload = auth
          ? { token: auth.token, tokenType: auth.tokenType }
          : undefined;

        const params: KetetapanListParams = {
          page: currentPage,
          limit: itemsPerPage,
          is_match: matchExact,
        };

        if (searchField === "tglProses") {
          params.tglproses_awal = normalizeDateValue(tglProsesAwal);
          params.tglproses_akhir = normalizeDateValue(tglProsesAkhir);
        } else {
          const effectiveQuery = isDateSearch
            ? normalizeDateValue(searchQuery)
            : debouncedSearchQuery.trim();

          if (effectiveQuery) {
            if (searchField === "nopol") {
              params.nopol = effectiveQuery.replace(/\s+/g, "").toUpperCase();
            } else if (searchField === "nomorLama") {
              params.nomor_lama = effectiveQuery;
            } else if (searchField === "namaPemilik") {
              params.nama_pemilik = effectiveQuery;
            } else if (searchField === "alamatPemilik") {
              params.alamat_pemilik = effectiveQuery;
            } else if (searchField === "nomorSkp") {
              params.idkohir = effectiveQuery;
            } else if (searchField === "tanggalSkp") {
              params.tglpenetapan = effectiveQuery;
            } else if (searchField === "jatuhTempo") {
              params.tgljatuhtempo = effectiveQuery;
            }
          }
        }

        const result = await ketetapanApi.list(params, {
          auth: authPayload,
          signal: controller.signal,
        });

        if (!isMounted) return;

        if (String(result.status ?? "").toLowerCase() !== "success") {
          setLoadError(result.message ?? "Gagal memuat data ketetapan.");
          setTotalCount(0);
          setModuleConfig(toModuleConfig([]));
          return;
        }

        const pageData = result.data ?? {
          total: 0,
          items: [],
          page: 1,
          limit: itemsPerPage,
        };
        setTotalCount(typeof pageData.total === "number" ? pageData.total : 0);
        setModuleConfig(toModuleConfig(pageData.items ?? []));
      } catch (error) {
        if (!isMounted || controller.signal.aborted || isAbortError(error))
          return;
        console.error(
          "[API Error] Terjadi kesalahan saat mengambil data ketetapan:",
          error,
        );
        setLoadError(
          "Gagal memuat data dari server. Coba refresh atau periksa koneksi/API.",
        );
        setTotalCount(null);
        setModuleConfig(toModuleConfig([]));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void load();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [
    currentPage,
    itemsPerPage,
    searchField,
    isDateSearch,
    searchQuery,
    debouncedSearchQuery,
    tglProsesAwal,
    tglProsesAkhir,
    matchExact,
    refreshToken,
  ]);

  const activeConfig = moduleConfig ?? emptyConfig;

  const [dataList, setDataList] = useState(activeConfig.data);

  useEffect(() => {
    setDataList(activeConfig.data);
  }, [activeConfig.data]);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList];
    if (!sortConfig.key) return sortedItems;

    sortedItems.sort((a, b) => {
      const sortKey = sortConfig.key;
      const left = a[sortKey];
      const right = b[sortKey];
      if (left === right) return 0;
      if (left === undefined) return 1;
      if (right === undefined) return -1;

      if (sortKey === "penetapan") {
        const leftTime = typeof left === "string" ? Date.parse(left) : NaN;
        const rightTime = typeof right === "string" ? Date.parse(right) : NaN;
        if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) {
          return sortConfig.direction === "asc"
            ? leftTime - rightTime
            : rightTime - leftTime;
        }
      }

      return left < right
        ? sortConfig.direction === "asc"
          ? -1
          : 1
        : sortConfig.direction === "asc"
          ? 1
          : -1;
    });

    return sortedItems;
  }, [dataList, sortConfig]);

  const currentItems = filteredData;
  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;

  const totalPages = useMemo(() => {
    const total = totalCount ?? 0;
    return Math.max(1, Math.ceil(total / itemsPerPage));
  }, [itemsPerPage, totalCount]);

  const visiblePages = useMemo(() => {
    const maxVisible = 3;
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const start = Math.min(
      Math.max(1, currentPage - 1),
      totalPages - (maxVisible - 1),
    );
    return Array.from({ length: maxVisible }, (_, idx) => start + idx);
  }, [currentPage, totalPages]);

  const allCurrentSelected = useMemo(() => {
    if (currentItems.length === 0) return false;
    return currentItems.every((item) => selectedIds.has(Number(item.id)));
  }, [currentItems, selectedIds]);

  const toggleSelectAllCurrent = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      currentItems.forEach((item) => {
        const id = Number(item.id);
        if (!Number.isFinite(id)) return;
        if (checked) next.add(id);
        else next.delete(id);
      });
      return next;
    });
  };

  const toggleRowSelected = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const handlePrintRow = (row: Record<string, string | number | boolean>) => {
    if (!canPrint || !getPermissionAuth()) return;

    const doc = new jsPDF();
    doc.text("Ketetapan", 14, 15);

    autoTable(doc, {
      startY: 20,
      body: [
        ["Nopol", String(row.nopol ?? "")],
        ["TNK", String(row.tnk ?? "")],
        ["Pemilik", String(row.pemilik ?? "")],
        ["Jenis", String(row.jenis ?? "")],
        ["Penetapan", formatDateDisplay(row.penetapan)],
        ["SKP", String(row.idkohir ?? "")],
        ["Lokasi", String(row.lokasi ?? "")],
      ],
    });

    window.open(doc.output("bloburl"), "_blank");
  };

  const doDelete = async (idpenetapan: number) => {
    const auth = getPermissionAuth();
    if (!auth || !canDelete) return;

    try {
      setDeletingId(idpenetapan);

      await ketetapanApi.delete(idpenetapan, { auth });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(idpenetapan);
        return next;
      });
      setRefreshToken((prev) => prev + 1);
    } catch (error) {
      console.error("[API Error] Gagal hapus ketetapan:", error);
      setDialog({
        title: "Gagal menghapus",
        message: getErrorMessage(error, "Gagal menghapus data ketetapan. Coba lagi."),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setDeletingId((prev) => (prev === idpenetapan ? null : prev));
    }
  };

  const handleDelete = (idpenetapan: number) => {
    if (!canDelete || !Number.isFinite(idpenetapan)) return;
    setDialog({
      title: "Konfirmasi",
      message: "Hapus data ketetapan ini?",
      variant: "warning",
      showCancel: true,
      confirmText: "Ya, Hapus",
      cancelText: "Batal",
      onConfirm: () => {
        closeDialog();
        void doDelete(idpenetapan);
      },
    });
  };

  const subtitleContent = (
    <div className="flex flex-wrap items-center gap-3">
      <span>Daftar data {title}</span>
      {totalCount !== null ? (
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Total: {totalCount}
        </span>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0 w-full">
          <select
            aria-label="Kolom pencarian ketetapan"
            value={searchField}
            onChange={(event) => {
              const nextField = event.target.value as SearchField;
              setSearchField(nextField);
              if (
                nextField !== "tglProses" &&
                (nextField === "tanggalSkp" || nextField === "jatuhTempo")
              ) {
                setSearchQuery((prev) => normalizeDateValue(prev));
              }
              goToPage(1);
            }}
            className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            {searchFieldOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>

          {isRangeSearch ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full sm:w-[28rem] max-w-full">
              <div className="relative w-full">
                <Calendar
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                    isDarkMode ? "text-white" : "text-black"
                  }`}
                  size={16}
                />
                <input
                  type="date"
                  aria-label="Tgl Proses Awal"
                  style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                  value={normalizeDateValue(tglProsesAwal)}
                  onChange={(event) => {
                    setTglProsesAwal(event.target.value);
                    goToPage(1);
                  }}
                  className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-600 text-white"
                      : "bg-gray-50 border-gray-300"
                  }`}
                />
              </div>
              <div className="relative w-full">
                <Calendar
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                    isDarkMode ? "text-white" : "text-black"
                  }`}
                  size={16}
                />
                <input
                  type="date"
                  aria-label="Tgl Proses Akhir"
                  style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                  value={normalizeDateValue(tglProsesAkhir)}
                  onChange={(event) => {
                    setTglProsesAkhir(event.target.value);
                    goToPage(1);
                  }}
                  className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-600 text-white"
                      : "bg-gray-50 border-gray-300"
                  }`}
                />
              </div>
            </div>
          ) : (
            <div className="relative w-full sm:w-64">
              {isDateSearch ? (
                <Calendar
                  className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                    isDarkMode ? "text-white" : "text-black"
                  }`}
                  size={16}
                />
              ) : (
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
              )}
              <input
                type={isDateSearch ? "date" : "text"}
                placeholder={isDateSearch ? undefined : `Cari data ${title}...`}
                aria-label={
                  isDateSearch
                    ? "Cari berdasarkan tanggal"
                    : `Cari data ${title}`
                }
                style={
                  isDateSearch
                    ? { colorScheme: isDarkMode ? "dark" : "light" }
                    : undefined
                }
                value={
                  isDateSearch ? normalizeDateValue(searchQuery) : searchQuery
                }
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  goToPage(1);
                }}
                className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300"
                }`}
              />
            </div>
          )}

          <button
            className={`p-2 border rounded-md ${
              isDarkMode ? "border-slate-600" : "border-gray-300"
            }`}
            title="Filter"
          >
            <Filter size={18} />
          </button>

          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => {
                setMatchExact(event.target.checked);
                goToPage(1);
              }}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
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
                goToPage(1);
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? "bg-slate-700 border-slate-600 text-white"
                  : "bg-white border-gray-300 text-gray-700"
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${
                isDarkMode ? "border-slate-600" : "border-gray-200"
              }`}
            >
              <tr>
                {activeConfig.columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === "center" ? "text-center" : ""}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
                <th className="px-6 py-3 text-center">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua (halaman ini)"
                    checked={allCurrentSelected}
                    onChange={(event) =>
                      toggleSelectAllCurrent(event.target.checked)
                    }
                    className="w-4 h-4 accent-blue-600"
                  />
                </th>
              </tr>
            </thead>

            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {isLoading && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 2}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                  >
                    Loading...
                  </td>
                </tr>
              ) : null}

              {!isLoading && loadError ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 2}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? "text-red-300" : "text-red-600"}`}
                  >
                    {loadError}
                  </td>
                </tr>
              ) : null}

              {!isLoading && !loadError && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 2}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                  >
                    Tidak ada data
                  </td>
                </tr>
              ) : null}

              {currentItems.map((item, idx) => {
                const id = Number(item.id);
                const isSelected = Number.isFinite(id)
                  ? selectedIds.has(id)
                  : false;

                return (
                  <tr
                    key={String(item.id ?? `${item.nopol}-${idx}`)}
                    className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                  >
                    {activeConfig.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-6 py-4 ${
                          col.align === "center" ? "text-center" : ""
                        } text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        <span
                          className={
                            col.font === "bold"
                              ? "font-bold text-gray-800 dark:text-white"
                              : col.font === "mono"
                                ? "font-mono text-blue-600"
                                : ""
                          }
                        >
                          {col.key === "penetapan"
                            ? formatDateDisplay(item[col.key])
                            : String(item[col.key] ?? "")}
                        </span>
                      </td>
                    ))}

                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-1">
                        {canEdit ? (
                          <button
                            onClick={() =>
                              navigate(`edit/${String(id)}?page=${currentPage}`)
                            }
                            disabled={!Number.isFinite(id)}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-amber-400 hover:bg-amber-400/10"
                                : "text-black-600 hover:bg-black-50"
                            } disabled:opacity-50`}
                            title="Edit"
                          >
                            <Edit
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                        ) : !canPrint && !canDelete && (
                          <span className="text-xs italic text-gray-400">
                            Aksi (Tidak Diizinkan)
                          </span>
                        )}

                        {canDelete && (
                          <button
                            onClick={() => handleDelete(id)}
                            disabled={!Number.isFinite(id) || deletingId === id}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-red-400 hover:bg-red-400/10"
                                : "text-red-600 hover:bg-red-50"
                            } disabled:opacity-50`}
                            title="Hapus"
                          >
                            <Trash2
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                        )}

                        {canPrint && (
                          <button
                            onClick={() => handlePrintRow(item)}
                            disabled={!Number.isFinite(id)}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-blue-400 hover:bg-blue-400/10"
                                : "text-blue-600 hover:bg-blue-50"
                            } disabled:opacity-50`}
                            title="Cetak"
                          >
                            <Printer
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${String(item.nopol ?? "")}`}
                        checked={isSelected}
                        onChange={(event) => {
                          if (!Number.isFinite(id)) return;
                          toggleRowSelected(id, event.target.checked);
                        }}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
            {currentItems.length > 0
              ? indexOfFirstItem + currentItems.length
              : 0}{" "}
            dari {totalCount ?? 0} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => goToPage(Math.max(1, currentPage - 1))}
              disabled={isLoading || currentPage === 1}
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
              onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
              disabled={isLoading || currentPage === totalPages}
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
          const handler = dialog?.onConfirm;
          if (handler) handler();
          else closeDialog();
        }}
      />
    </div>
  );
};
