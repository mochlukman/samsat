import { Filter, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  penetapanApi,
  type PenetapanPendingDTO,
} from "../../../Api/penetapan";
import { getStoredAuth } from "../../../Api/appuser";
import { SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

const isAbortError = (error: unknown) => {
  if (!error) return false;
  if (
    typeof error === "object" &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  ) {
    return true;
  }
  if (error instanceof Error && error.message.toLowerCase().includes("aborted"))
    return true;
  return false;
};

const normalizeErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan.";
};

const formatDateDisplay = (value?: string | null) => {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
};

type SearchFieldKey =
  | "nopol"

const toHaystackValue = (row: PenetapanPendingDTO, field: SearchFieldKey) => {
  const normalize = (value: unknown) => String(value ?? "").trim();
  return normalize((row as unknown as Record<string, unknown>)[field]);
};

type PenetapanListState = {
  currentPage: number;
  itemsPerPage: number;
  sortConfig: SortConfig;
  searchField: SearchFieldKey;
  matchExact: boolean;
  searchInput: string;
  searchQuery: string | null;
};

export const TransaksiPenetapanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = location.state as {
    penetapanList?: PenetapanListState;
  } | null;
  const savedList = navigationState?.penetapanList;

  const [sortConfig, setSortConfig] = useState<SortConfig>(
    savedList?.sortConfig ?? { key: "nopol", direction: "asc" },
  );

  const [currentPage, setCurrentPage] = useState(savedList?.currentPage ?? 1);
  const [itemsPerPage, setItemsPerPage] = useState(savedList?.itemsPerPage ?? 10);

  const [searchField, setSearchField] = useState<SearchFieldKey>(
    savedList?.searchField ?? "nopol",
  );
  const [matchExact, setMatchExact] = useState(savedList?.matchExact ?? false);
  const [searchInput, setSearchInput] = useState(savedList?.searchInput ?? "");
  const [searchQuery, setSearchQuery] = useState<string | null>(
    savedList?.searchQuery ?? null,
  );

  const listState = useMemo<PenetapanListState>(
    () => ({
      currentPage,
      itemsPerPage,
      sortConfig,
      searchField,
      matchExact,
      searchInput,
      searchQuery,
    }),
    [currentPage, itemsPerPage, sortConfig, searchField, matchExact, searchInput, searchQuery],
  );

  useEffect(() => {
    if (navigationState?.penetapanList === listState) return;
    void navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: { ...navigationState, penetapanList: listState },
    });
  }, [listState, location.hash, location.pathname, location.search, navigate, navigationState]);

  const [items, setItems] = useState<PenetapanPendingDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === (searchQuery ?? "")) return;
    const handle = setTimeout(() => {
      setCurrentPage((page) => (page === 1 ? page : 1));
      setSearchQuery(trimmed ? trimmed : null);
    }, 400);
    return () => clearTimeout(handle);
  }, [searchInput, searchQuery]);

  useEffect(() => {
    const controller = new AbortController();
    const auth = getStoredAuth();

    setLoading(true);
    setError(null);

    const trimmed = (searchQuery ?? "").trim();
    const serverNopolQuery = searchField === "nopol" ? trimmed : "";

    penetapanApi
      .pendingList(
        {
          nopol: serverNopolQuery ? serverNopolQuery : null,
          is_match: matchExact,
          page: currentPage,
          limit: itemsPerPage,
        },
        { auth: auth ?? undefined, signal: controller.signal },
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        setItems(res.data?.items ?? []);
        setTotal(res.data?.total ?? 0);
        // Clamp only after the API returns the actual total, including after processing a row.
        const lastPage = Math.max(1, Math.ceil((res.data?.total ?? 0) / itemsPerPage));
        if (currentPage > lastPage) setCurrentPage(lastPage);
      })
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        setItems([]);
        setTotal(0);
        setError(normalizeErrorMessage(err));
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [currentPage, itemsPerPage, matchExact, searchField, searchQuery]);

  const totalPages = useMemo(() => {
    const pages = Math.ceil((total || 0) / itemsPerPage);
    return pages > 0 ? pages : 1;
  }, [itemsPerPage, total]);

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

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const filteredItems = useMemo(() => {
    const query = (searchQuery ?? "").trim();
    if (!query) return items;
    const queryLower = query.toLowerCase();

    return items.filter((row) => {
      const haystack = toHaystackValue(row, searchField);
      if (!haystack) return false;
      const raw = haystack.trim();
      if (!raw) return false;
      if (matchExact) return raw.toLowerCase() === queryLower;
      return raw.toLowerCase().includes(queryLower);
    });
  }, [items, matchExact, searchField, searchQuery]);

  const sortedItems = useMemo(() => {
    const sorted = [...filteredItems];
    if (!sortConfig.key) return sorted;

    sorted.sort((a, b) => {
      const left = (a as unknown as Record<string, unknown>)[sortConfig.key];
      const right = (b as unknown as Record<string, unknown>)[sortConfig.key];
      const leftValue = String(left ?? "").toLowerCase();
      const rightValue = String(right ?? "").toLowerCase();
      if (leftValue === rightValue) return 0;
      const order = leftValue < rightValue ? -1 : 1;
      return sortConfig.direction === "asc" ? order : -order;
    });
    return sorted;
  }, [filteredItems, sortConfig.direction, sortConfig.key]);

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;
  const from = total > 0 ? indexOfFirstItem + 1 : 0;
  const to = Math.min(indexOfFirstItem + items.length, total);

  const columns: Array<{ key: keyof PenetapanPendingDTO; label: string }> = [
    { key: "nopol", label: "Nopol" },
    { key: "pemilik", label: "Pemilik" },
    { key: "wilayah", label: "Wilayah" },
    { key: "masaawal", label: "Awal" },
    { key: "masaakhir", label: "Akhir" },
    { key: "tglpendataan", label: "Pendataan (tgl)" },
    { key: "uptd", label: "UPTD Pendata" },
  ];

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode ? "bg-slate-800 border-slate-700" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto flex-wrap">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(e) => setSearchField(e.target.value as SearchFieldKey)}
            className={`px-3 py-2 w-full sm:w-56 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            <option value="nopol">Nomor Polisi</option>
          </select>

          <div className="relative w-full sm:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Cari penetapan..."
              aria-label="Cari penetapan"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300"
              }`}
            />
          </div>

          <button
            type="button"
            className={`p-2 border rounded-md ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}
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
              onChange={(event) => setMatchExact(event.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <SectionCard
        title="Daftar Penetapan"
        // subtitle="Data diambil dari API /penetapan"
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
                isDarkMode ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-300 text-gray-700"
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
                isDarkMode ? "bg-slate-700 text-gray-300" : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                {columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? "divide-slate-700" : "divide-gray-100"
              }`}
            >
              {loading ? (
                Array.from({ length: Math.min(itemsPerPage, 5) }).map(
                  (_, idx) => (
                    <tr key={`skeleton-${idx}`}>
                      {columns.map((col) => (
                        <td
                          key={`${col.key}-${idx}`}
                          className={`px-6 py-4 text-xs ${
                            isDarkMode ? "text-gray-300" : "text-gray-600"
                          }`}
                        >
                          <div
                            className={`h-3 rounded ${
                              isDarkMode ? "bg-slate-700/70" : "bg-slate-200"
                            }`}
                          />
                        </td>
                      ))}
                      <td className="px-6 py-4">
                        <div
                          className={`h-3 rounded ${
                            isDarkMode ? "bg-slate-700/70" : "bg-slate-200"
                          }`}
                        />
                      </td>
                    </tr>
                  ),
                )
              ) : sortedItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className={`px-6 py-8 text-center text-xs font-semibold ${
                      isDarkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                sortedItems.map((row) => (
                  <tr
                    key={`${row.idpendataan}-${row.idwpdata}`}
                    className={`hover:${
                      isDarkMode ? "bg-slate-700" : "bg-gray-50"
                    } transition-colors`}
                  >
                    <td
                      className={`px-6 py-4 text-xs font-mono ${
                        isDarkMode ? "text-gray-200" : "text-gray-700"
                      }`}
                    >
                      {row.nopol}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {row.pemilik}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {row.wilayah}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {formatDateDisplay(row.masaawal)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {formatDateDisplay(row.masaakhir)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {formatDateDisplay(row.tglpendataan)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${
                        isDarkMode ? "text-gray-300" : "text-gray-600"
                      }`}
                    >
                      {row.uptd}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        className="px-3 py-1.5 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 transition-colors"
                        onClick={() =>
                          navigate("/transaksi/transaksi-penetapan/proses", {
                            state: { penetapan: row },
                          })
                        }
                      >
                        Proses
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {from} - {to} dari {total} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1 || loading}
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
                onClick={() => setCurrentPage(page)}
                disabled={loading}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                } disabled:opacity-60`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages || loading}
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
