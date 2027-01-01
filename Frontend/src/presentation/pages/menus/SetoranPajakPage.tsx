import { useEffect, useMemo, useState, useCallback } from "react";
import { Edit, Plus, Search, Trash2, EyeIcon, PrinterIcon } from "lucide-react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  SectionCard,
  SortableHeader,
  AppDialog,
  SavingOverlay,
} from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import {
  listSetoranPajak,
  deleteSetoran,
  type SetoranPajakItem,
  type ListSetoranParams,
} from "../../../Api/setoranpajak";
import type { MasterUptRead } from "../../../Api/masterupt";
import { getStoredAuth } from "../../../Api/appuser";
import { masterUptApi } from "../../../Api/masterupt";
import { getErrorMessage } from "../../../shared/helpers";

type SetoranPajakColumn = {
  key: string;
  label: string;
  align?: "center";
  font?: "bold" | "mono";
};

const formatRupiah = (value: unknown) => {
  const numeric =
    typeof value === "number"
      ? value
      : Number(String(value ?? "").replace(/[^\d.-]/g, ""));

  if (!Number.isFinite(numeric)) return "Rp 0";

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numeric);
};

type SetoranPajakConfig = {
  columns: SetoranPajakColumn[];
  data: SetoranPajakItem[];
};

type SetoranPajakListState = {
  sortConfig: SortConfig;
  currentPage: number;
  itemsPerPage: number;
  searchQuery: string;
  searchField: string;
  matchExact: boolean;
  year: number;
  uptd: string;
};

const getFallbackConfig = (): SetoranPajakConfig => {
  return {
    columns: [
      { key: "nosts", label: "Nomor STS", align: "center" },
      { key: "uptd_penyetor", label: "UPTD Penyetor" },
      { key: "penyetor", label: "Penyetor" },
      { key: "tglsts", label: "Tanggal" },
      { key: "jumlah", label: "Jumlah", align: "center" },
    ],
    data: [],
  };
};

export const SetoranPajakPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = location.state as {
    setoranPajakList?: SetoranPajakListState;
  } | null;
  const savedList = navigationState?.setoranPajakList;

  // State Utama
  const [dataList, setDataList] = useState<SetoranPajakItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [totalItems, setTotalItems] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [dialog, setDialog] = useState<{
    show: boolean;
    title: string;
    message: string;
    idsts?: number;
    variant: "info" | "success" | "warning" | "error";
  }>({ show: false, title: "", message: "", variant: "info" });

  // State Filter & Pagination
  const [sortConfig, setSortConfig] = useState<SortConfig>(
    savedList?.sortConfig ?? { key: "nomorSTS", direction: "asc" },
  );
  const [currentPage, setCurrentPage] = useState(savedList?.currentPage ?? 1);
  const [itemsPerPage, setItemsPerPage] = useState(savedList?.itemsPerPage ?? 5);
  const [searchQuery, setSearchQuery] = useState(savedList?.searchQuery ?? "");
  const [searchField, setSearchField] = useState(savedList?.searchField ?? "sts");
  const [matchExact, setMatchExact] = useState(savedList?.matchExact ?? false);
  const [year, setYear] = useState(savedList?.year ?? new Date().getFullYear());
  const [uptd, setUptd] = useState(savedList?.uptd ?? "");

  const listState = useMemo<SetoranPajakListState>(
    () => ({
      sortConfig,
      currentPage,
      itemsPerPage,
      searchQuery,
      searchField,
      matchExact,
      year,
      uptd,
    }),
    [sortConfig, currentPage, itemsPerPage, searchQuery, searchField, matchExact, year, uptd],
  );

  // Keep the current history entry ready for the browser Back button as well.
  useEffect(() => {
    if (navigationState?.setoranPajakList === listState) return;
    void navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: { ...navigationState, setoranPajakList: listState },
    });
  }, [listState, location.hash, location.pathname, location.search, navigate, navigationState]);

  const formNavigationOptions = { state: { setoranPajakList: listState } };

  // State User & Master
  const [uptdList, setUptdList] = useState<MasterUptRead[]>([]);
  const [allowedUnits, setAllowedUnits] = useState<number | number[] | null>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const fallbackConfig = useMemo(() => getFallbackConfig(), []);
  const activeConfig = { columns: fallbackConfig.columns, data: dataList };

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;
    const controller = new AbortController();
    const loadUnits = async () => {
      const units: MasterUptRead[] = [];
      for (let page = 1; ; page++) {
        const rows = await masterUptApi.list(auth, { page, limit: 200 }, { signal: controller.signal });
        units.push(...rows);
        if (rows.length < 200) break;
      }
      if (!controller.signal.aborted) setUptdList(units);
    };
    void loadUnits().catch(() => {
      if (!controller.signal.aborted) setFetchError("Daftar UPT tidak dapat dimuat.");
    });
    return () => controller.abort();
  }, []);

  // Fungsi Fetch Data (Bisa dipanggil ulang untuk Refresh)
  const fetchData = useCallback(async () => {
    try {
      const auth = getStoredAuth();
      if (!auth) return;

      setFetchError("");

      // Params API
      const params: ListSetoranParams = {
        tahun: year,
        idupt: uptd ? Number(uptd) : undefined,
        limit: itemsPerPage,
        page: currentPage,
      };

      if (searchQuery.trim()) {
        if (searchField === "sts") params.nosts = searchQuery;
        else if (searchField === "penyetor") params.penyetor = searchQuery;
        else if (searchField === "tglSetor") params.tglsts = searchQuery;
        else if (searchField === "rekening") params.kdrek = searchQuery;
        if (matchExact) params.is_match = true;
      }

      const response = await listSetoranPajak(params);
      if (response?.data) {
        setCanCreate(response.data.can_create);
        setAllowedUnits(response.data.allowed_units);
        setDataList(response.data.items || []);
        setTotalItems(response.data.total ?? 0);
        setServerTotalPages(response.data.total_pages ?? 1);
      }
    } catch (error) {
      setFetchError(getErrorMessage(error));
      setCanCreate(false);
      setDataList([]);
      setTotalItems(0);
      setServerTotalPages(1);
    }
  }, [
    year,
    uptd,
    searchField,
    searchQuery,
    matchExact,
    currentPage,
    itemsPerPage,
  ]);

  // Effect untuk Fetch Data otomatis saat filter berubah
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handler Hapus Data
  const handleDelete = async (idsts: number) => {
    setLoading(true);
    try {
      await deleteSetoran(idsts);

      // Update Dialog ke Sukses
      setDialog({
        show: true,
        title: "Berhasil",
        message: "Data setoran pajak berhasil dihapus.",
        variant: "success",
      });

      // REFRESH DATA OTOMATIS tanpa reload halaman
      await fetchData();
    } catch (error) {
      const msg = getErrorMessage(error);
      setDialog({
        show: true,
        title: "Gagal Hapus",
        message: msg,
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  // Logic UI lainnya (Sort & Filter)
  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const filteredUptdList = uptdList.filter((unit) =>
    allowedUnits === null || (Array.isArray(allowedUnits)
      ? allowedUnits.includes(unit.idupt) : unit.idupt === allowedUnits)
  );

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList];
    if (sortConfig.key) {
      sortedItems.sort((a, b) => {
        const left = a[sortConfig.key as keyof SetoranPajakItem];
        const right = b[sortConfig.key as keyof SetoranPajakItem];
        if (left === right) return 0;
        if (left === undefined) return 1;
        if (right === undefined) return -1;
        return left < right
          ? sortConfig.direction === "asc"
            ? -1
            : 1
          : sortConfig.direction === "asc"
            ? 1
            : -1;
      });
    }
    return sortedItems;
  }, [dataList, sortConfig]);

  const totalPages = Math.max(1, serverTotalPages);
  const currentItems = filteredData; // Karena pagination sudah dihandle API
  const indexOfFirstItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const indexOfLastItem = Math.min(
    (currentPage - 1) * itemsPerPage + currentItems.length,
    totalItems || (currentPage - 1) * itemsPerPage + currentItems.length,
  );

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

  return (
    <div className="-mb-6 -mt-3 flex min-h-0 flex-col gap-2">
      <AppDialog
        open={dialog.show}
        isDarkMode={isDarkMode}
        title={dialog.title}
        message={dialog.message}
        variant={dialog.variant}
        showCancel={dialog.variant === "warning"}
        onClose={() => setDialog({ ...dialog, show: false })}
        onConfirm={() => {
          if (dialog.variant === "warning" && dialog.idsts) {
            handleDelete(dialog.idsts);
          } else {
            setDialog({ ...dialog, show: false });
          }
        }}
      />

      <SavingOverlay
        open={loading}
        isDarkMode={isDarkMode}
        label="Menghapus data..."
      />

      {fetchError && <div role="alert" className="text-sm text-red-600">{fetchError}</div>}
      {/* Header & Filter Controls */}
      <div className="flex shrink-0 flex-wrap gap-2">
        <select
            aria-label="Tahun"
          value={year}
          onChange={(e) => {
            setYear(Number(e.target.value));
            setCurrentPage(1);
          }}
          className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"}`}
        >
          {Array.from({ length: 5 }, (_, i) => {
            const y = new Date().getFullYear() - i;
            return (
              <option key={y} value={y}>
                {y}
              </option>
            );
          })}
        </select>

        {typeof allowedUnits === "number" ? (
          <div className="flex items-center gap-2">
            <span
              className={`text-sm font-semibold ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}
            >
              UPTD:
            </span>
            <div
              className={`px-3 py-2 border rounded-md text-sm ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"}`}
            >
              {filteredUptdList[0]?.nmupt || `UPTD ${allowedUnits}`}
            </div>
          </div>
        ) : (
          <select
            aria-label="UPTD"
            value={uptd}
            onChange={(e) => {
              setUptd(e.target.value);
              setCurrentPage(1);
            }}
            className={`px-3 py-2 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"}`}
          >
            <option value="">Pilih UPTD</option>
            {filteredUptdList.map((u) => (
              <option key={u.idupt} value={u.idupt}>
                {u.nmupt}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Action Bar */}
      <div
        className={`shrink-0 rounded-lg border p-2 flex flex-col sm:flex-row justify-between items-center gap-2 ${isDarkMode ? "bg-slate-800 border-slate-700" : "bg-white border-gray-200"}`}
      >
        <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(e) => {
              setSearchField(e.target.value);
              setSearchQuery("");
              setCurrentPage(1);
            }}
            className={`min-w-0 flex-1 px-3 py-2 border rounded-md text-sm font-semibold sm:w-48 sm:flex-none ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"}`}
          >
            <option value="sts">Nomor STS</option>
            <option value="penyetor">UPTD Penyetor</option>
            <option value="tglSetor">Tgl Setor</option>
            <option value="rekening">Rekening</option>
          </select>
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            {searchField === "tglSetor" ? (
              <input
                type="date"
            aria-label="Tanggal setoran"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className={`px-3 py-2 w-full border rounded-md text-sm ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300 text-gray-700"}`}
                style={{ colorScheme: isDarkMode ? "dark" : "light" }}
              />
            ) : (
              <>
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
                <input
                  type="text"
                  placeholder="Cari data..."
                  aria-label="Cari setoran"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm ${isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300"}`}
                />
              </>
            )}
          </div>
          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase ${isDarkMode ? "text-slate-300" : "text-gray-500"}`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(e) => setMatchExact(e.target.checked)}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
        {canCreate && (<button
          className="shrink-0 px-3 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
          onClick={() => navigate("/setoran/setoran-pajak/tambah")}
        >
          <Plus size={16} /> Tambah Data
        </button>)}
      </div>

      <SectionCard
        title="Daftar Setoran Pajak"
        subtitle="Manajemen data setoran pajak aktif"
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
          >
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className={`border rounded p-1 text-xs ${isDarkMode ? "bg-slate-700 border-slate-600 text-white" : "bg-white border-gray-300 text-gray-700"}`}
            >
              {[5, 10, 20].map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <span>entri</span>
          </div>
        }
      >
        <div className="max-h-[calc(100vh-20rem)] min-h-[12rem] overflow-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${isDarkMode ? "bg-slate-700 text-gray-300" : "bg-gray-50 text-gray-500"} border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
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
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {dataList.length > 0 ? (
                dataList.map((item) => (
                  <tr
                    key={item.idsts}
                    className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                  >
                    {activeConfig.columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-2.5 text-xs ${col.align === "center" ? "text-center" : ""} ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {col.key === "jumlah"
                          ? formatRupiah(item[col.key as keyof SetoranPajakItem])
                          : String(item[col.key as keyof SetoranPajakItem] || "-")}
                      </td>
                    ))}
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex justify-end items-center gap-1">
                        <button
                          className="p-2 rounded-lg transition-all group text-green-400"
                          onClick={() =>
                            navigate(`/setoran/setoran-pajak/detail-setoran-pajak/${item.idsts}`, formNavigationOptions)
                          }
                        >
                          <EyeIcon
                            size={18}
                            className="group-hover:scale-110"
                          />
                        </button>
                        {item.can_edit && (<button
                          className="p-2 rounded-lg transition-all group text-amber-400"
                          onClick={() =>
                            navigate(`/setoran/setoran-pajak/form-setoran-pajak-edit/${item.idsts}`, formNavigationOptions)
                          }
                        >
                          <Edit size={18} className="group-hover:scale-110" />
                        </button>)}
                        {item.can_delete && (<button
                          className="p-2 rounded-lg transition-all group text-red-400"
                          onClick={() =>
                            setDialog({
                              show: true,
                              title: "Konfirmasi Hapus",
                              message: `Hapus data STS ${item.nosts}?`,
                              idsts: Number(item.idsts),
                              variant: "warning",
                            })
                          }
                        >
                          <Trash2 size={18} className="group-hover:scale-110" />
                        </button>)}
                        <button
                          className="p-2 rounded-lg transition-all group text-green-500"
                          onClick={() =>
                            navigate(`/setoran/setoran-pajak/form-cetak-setoran-pajak/${item.idsts}`, formNavigationOptions)
                          }
                          title="Cetak STS"
                        >
                          <PrinterIcon size={18} className="group-hover:scale-110" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-10 text-center text-gray-500"
                  >
                    Tidak ada data ditemukan
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div
          className={`px-4 py-3 border-t flex justify-between items-center ${isDarkMode ? "border-slate-700" : "border-gray-100"}`}
        >
          <span className="text-xs text-gray-500 font-medium">
            {totalItems > 0
              ? `Menampilkan ${indexOfFirstItem} - ${indexOfLastItem} dari ${totalItems} data`
              : "Menampilkan 0 data"}
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 text-xs font-bold rounded border disabled:opacity-50"
            >
              Sebelumnya
            </button>
            {visiblePages.map((p) => (
              <button
                key={p}
                onClick={() => setCurrentPage(p)}
                className={`px-3 py-1 text-xs font-bold rounded border ${p === currentPage ? "bg-blue-600 text-white border-blue-600" : ""}`}
              >
                {p}
              </button>
            ))}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 text-xs font-bold rounded border disabled:opacity-50"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
