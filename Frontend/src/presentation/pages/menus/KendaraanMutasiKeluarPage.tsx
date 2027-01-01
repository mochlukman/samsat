import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit, Search } from "lucide-react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import { SectionCard } from "../../../shared/ui";
import { masterWpApi } from "../../../Api/masterwp";
import type { ApiError } from "../../../Api/http";
import type { MasterWp } from "../../../Api/masterwp";
import { jnsKendaraanApi } from "../../../Api/jnskendaraan";
import {
  getStoredAccess,
  normalizeGroupCode,
} from "../../../shared/auth/access";

export const KendaraanMutasiKeluarPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const [objekBadanNo, setObjekBadanNo] = useState("");
  const [items, setItems] = useState<MasterWp[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [jnsKendaraanById, setJnsKendaraanById] = useState<
    Record<string, string>
  >({});

  const access = getStoredAccess();
  const groupCode = normalizeGroupCode(access?.kdgroup);
  const isPoliceGroup = groupCode.includes("POLISI") || groupCode === "POLISI";

  const canSearch = useMemo(
    () => objekBadanNo.trim().length > 0,
    [objekBadanNo],
  );

  const normalizeError = (error: unknown) => {
    if (typeof error === "object" && error !== null) {
      const apiError = error as Partial<ApiError>;
      if (
        typeof apiError.message === "string" &&
        apiError.message.trim() !== ""
      )
        return apiError.message;
      if (typeof apiError.status === "number")
        return `Request gagal (${apiError.status})`;
    }
    return "Terjadi kesalahan saat mengambil data.";
  };

  const runSearch = useCallback(
    async (override?: string) => {
      const value = (override ?? objekBadanNo).trim();
      if (!value && !isPoliceGroup) {
        setItems([]);
        setErrorMessage(null);
        return;
      }

      setIsLoading(true);
      setErrorMessage(null);
      try {
        if (isPoliceGroup) {
          const result = await masterWpApi.list({
            objekbadanno: value || undefined,
            is_match: false,
            is_local: false,
            is_mutasi_keluar: true,
            is_mutasi_masuk: false,
            page: currentPage,
            limit: itemsPerPage,
          });
          setItems(result.items ?? []);
          setTotalCount(typeof result.count === "number" ? result.count : null);
        } else {
          const result = await masterWpApi.mutasiKeluar({
            objekbadanno: value,
          });
          setItems(result.items ?? []);
        }
      } catch (error) {
        setItems([]);
        setErrorMessage(normalizeError(error));
      } finally {
        setIsLoading(false);
      }
    },
    [currentPage, isPoliceGroup, itemsPerPage, objekBadanNo],
  );

  useEffect(() => {
    if (!isPoliceGroup) return;
    void runSearch(objekBadanNo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPoliceGroup, currentPage]);

  useEffect(() => {
    const state = location.state as unknown as {
      validated?: boolean;
      objekbadanno?: unknown;
      message?: unknown;
    } | null;
    if (!state?.validated) return;
    const nopol =
      typeof state.objekbadanno === "string" ? state.objekbadanno.trim() : "";
    const message =
      typeof state.message === "string" && state.message.trim()
        ? state.message.trim()
        : "Data kendaraan berhasil tervalidasi.";
    setFlashMessage(message);
    if (nopol) {
      setObjekBadanNo(nopol);
      void runSearch(nopol);
    }
    navigate(".", { replace: true, state: null });
  }, [location.state, navigate, runSearch]);

  const readString = (value: unknown): string | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === "string") {
      const trimmed = value.trim();
      return trimmed === "" ? null : trimmed;
    }
    const str = String(value).trim();
    return str === "" ? null : str;
  };

  const pickField = (item: MasterWp, keys: string[]): string | null => {
    const raw = item as unknown as Record<string, unknown>;
    for (const key of keys) {
      if (!(key in raw)) continue;
      const value = readString(raw[key]);
      if (value) return value;
    }
    return null;
  };

  useEffect(() => {
    const ids = new Set<string>();
    for (const item of items) {
      const id =
        (typeof item.jnskendid === "string" ? item.jnskendid.trim() : "") ||
        (typeof item.idjnsd === "string" ? item.idjnsd.trim() : "");
      if (id) ids.add(id);
    }

    const missing = Array.from(ids).filter((id) => !(id in jnsKendaraanById));
    if (missing.length === 0) return;

    const ac = new AbortController();
    void (async () => {
      try {
        const pairs = await Promise.all(
          missing.map(async (id) => {
            try {
              const result = await jnsKendaraanApi.getById(id, {
                signal: ac.signal,
              });
              const label =
                typeof result?.jnskend === "string"
                  ? result.jnskend.trim()
                  : "";
              return label ? ([id, label] as const) : null;
            } catch {
              return null;
            }
          }),
        );
        if (ac.signal.aborted) return;
        const next: Record<string, string> = {};
        for (const pair of pairs) {
          if (!pair) continue;
          const [id, label] = pair;
          next[id] = label;
        }
        if (Object.keys(next).length === 0) return;
        setJnsKendaraanById((prev) => ({ ...prev, ...next }));
      } catch {
        // ignore
      }
    })();

    return () => ac.abort();
  }, [items, jnsKendaraanById]);

  const columns = useMemo(
    () => [
      { key: "no_polisi", label: "No. Polisi" },
      { key: "tnk", label: "TNK" },
      { key: "pemilik", label: "Pemilik" },
      { key: "wilayah", label: "Wilayah" },
      { key: "no_lama", label: "No. Lama" },
      { key: "jenis", label: "Jenis" },
      { key: "tgl_validasi_upt", label: "Tgl Validasi UPT" },
      ...(isPoliceGroup
        ? [{ key: "tgl_validasi_kepolisian", label: "Tgl Validasi Kepolisian" }]
        : []),
    ],
    [isPoliceGroup],
  );

  const totalPages = useMemo(() => {
    if (!isPoliceGroup) return 1;
    if (typeof totalCount !== "number" || !Number.isFinite(totalCount))
      return 1;
    return Math.max(1, Math.ceil(totalCount / itemsPerPage));
  }, [isPoliceGroup, itemsPerPage, totalCount]);

  const visiblePages = useMemo(() => {
    const maxVisible = 5;
    const total = totalPages;
    if (total <= maxVisible)
      return Array.from({ length: total }, (_, i) => i + 1);

    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = start + maxVisible - 1;
    if (end > total) {
      end = total;
      start = Math.max(1, end - maxVisible + 1);
    }
    return Array.from({ length: end - start + 1 }, (_, i) => start + i);
  }, [currentPage, totalPages]);

  const indexOfFirstItem = useMemo(
    () => (currentPage - 1) * itemsPerPage,
    [currentPage, itemsPerPage],
  );

  const resolveJenisKendaraan = (item: MasterWp): string => {
    const id =
      (typeof item.jnskendid === "string" ? item.jnskendid.trim() : "") ||
      (typeof item.idjnsd === "string" ? item.idjnsd.trim() : "");
    const mapped = id ? jnsKendaraanById[id] : undefined;
    if (typeof mapped === "string" && mapped.trim() !== "")
      return mapped.trim();

    const fallback =
      pickField(item, ["jnskend", "jenis_kendaraan", "jenis"]) ??
      (id ? id : null);
    return fallback ?? "-";
  };

  return (
    <div className="p-4">
      <SectionCard
        title="Mutasi Keluar"
        subtitle="Pencarian default berdasarkan Nomor Polisi (objekbadanno)."
        action={
          isPoliceGroup ? (
            <div
              className={`flex items-center gap-2 text-xs font-bold ${
                isDarkMode ? "text-gray-400" : "text-gray-500"
              }`}
            >
              <span>Tampilkan</span>
              <select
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
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
              </select>
              <span>entri</span>
            </div>
          ) : null
        }
        isDarkMode={isDarkMode}
      >
        <div className="flex flex-col gap-3">
          <div className="flex gap-2 w-full sm:w-auto items-center">
            <div className="relative w-full sm:w-80">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type="text"
                placeholder={
                  isPoliceGroup
                    ? "Filter Nomor Polisi (opsional)"
                    : "Cari Nomor Polisi (contoh: DG999SB)"
                }
                aria-label="Cari Nomor Polisi"
                value={objekBadanNo}
                onChange={(event) => {
                  setObjekBadanNo(event.target.value);
                  if (isPoliceGroup) setCurrentPage(1);
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  runSearch();
                }}
                className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300"
                }`}
              />
            </div>
            <button
              type="button"
              onClick={() => void runSearch()}
              disabled={(!canSearch && !isPoliceGroup) || isLoading}
              className={`px-4 py-2 rounded-md font-bold text-sm transition-colors flex items-center gap-2 ${
                (!canSearch && !isPoliceGroup) || isLoading
                  ? isDarkMode
                    ? "bg-slate-700 text-slate-400"
                    : "bg-gray-200 text-gray-500"
                  : "bg-blue-600 text-white hover:bg-blue-700"
              }`}
              title="Cari"
            >
              <Search size={16} /> Cari
            </button>
          </div>

          {errorMessage ? (
            <div className="text-sm text-red-500 font-semibold">
              {errorMessage}
            </div>
          ) : null}
          {flashMessage ? (
            <div className="text-sm text-green-600 font-semibold">
              {flashMessage}
            </div>
          ) : null}

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead
                className={`text-xs uppercase font-bold ${
                  isDarkMode
                    ? "bg-slate-700 text-gray-300"
                    : "bg-gray-50 text-gray-500"
                } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
              >
                <tr>
                  <th className="px-6 py-3 text-center">No</th>
                  {columns.map((col) => (
                    <th key={col.key} className="px-6 py-3">
                      {col.label}
                    </th>
                  ))}
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
              >
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={columns.length + 2}
                      className={`px-6 py-6 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      Memuat data...
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + 2}
                      className={`px-6 py-6 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {isPoliceGroup
                        ? "Data tidak ditemukan."
                        : canSearch
                          ? "Data tidak ditemukan."
                          : "Masukkan Nomor Polisi lalu tekan Enter atau klik Cari."}
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const noPolisi = item.objekbadanno ?? "-";
                    const tnk = item.kdplat ?? "-";
                    const pemilik = item.namapemilik ?? item.namabadan ?? "-";
                    const wilayah =
                      item.nmkabkota ??
                      item.kodelokasi ??
                      item.kodepolisi ??
                      "-";
                    const noLama = item.nopollama ?? "-";
                    const jenis = resolveJenisKendaraan(item);
                    const itemIdwp = item.idwp;
                    const canEdit =
                      itemIdwp !== null &&
                      itemIdwp !== undefined &&
                      String(itemIdwp).trim() !== "";
                    const tglValidasiUpt =
                      pickField(item, [
                        "tglvaliduptout",
                        "tgl_validuptout",
                        "tgl_validasi_upt",
                        "tglvalidasiupt",
                        "tglvalidasi_upt",
                        "tglvalidasi",
                        "tgl_validasi",
                      ]) ?? null;
                    const tglValidasiPol =
                      pickField(item, [
                        "tglvalidpolout",
                        "tgl_validpolout",
                        "tgl_validasi_pol",
                        "tglvalidasipol",
                      ]) ?? null;

                    return (
                      <tr
                        key={String(item.idwp ?? item.objekbadanno ?? idx)}
                        className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                      >
                        <td
                          className={`px-6 py-4 text-center text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {indexOfFirstItem + idx + 1}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          <span className="font-bold text-gray-800 dark:text-white">
                            {noPolisi}
                          </span>
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {tnk}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {pemilik}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {wilayah}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {noLama}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {jenis}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {tglValidasiUpt ? tglValidasiUpt : "Kosong"}
                        </td>
                        {isPoliceGroup ? (
                          <td
                            className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                          >
                            {tglValidasiPol ? tglValidasiPol : "Kosong"}
                          </td>
                        ) : null}
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end items-center gap-1">
                            <button
                              type="button"
                              disabled={!canEdit}
                              className={`p-2 rounded-lg transition-all duration-200 group ${
                                isDarkMode
                                  ? "text-amber-400 hover:bg-amber-400/10"
                                  : "text-amber-600 hover:bg-amber-50"
                              } disabled:opacity-50 disabled:cursor-not-allowed`}
                              title="Edit Data"
                              onClick={() => {
                                if (!canEdit) return;
                                const target = isPoliceGroup
                                  ? `/kendaraan/kendaraan-mutasi-keluar-kepolisian/${String(itemIdwp)}`
                                  : `/kendaraan/kendaraan-mutasi-keluar/${String(itemIdwp)}`;
                                navigate(target);
                              }}
                            >
                              <Edit
                                size={18}
                                className="group-hover:scale-110 transition-transform"
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {isPoliceGroup ? (
            <div
              className={`px-6 py-4 border-t flex justify-between items-center ${
                isDarkMode ? "border-slate-700" : "border-gray-100"
              }`}
            >
              <span className="text-xs text-gray-500 font-medium">
                Menampilkan {items.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
                {items.length > 0 ? indexOfFirstItem + items.length : 0} dari{" "}
                {typeof totalCount === "number" ? totalCount : items.length}{" "}
                data
              </span>
              <div className="flex gap-1 items-center">
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1 || totalPages <= 1}
                  className={`px-3 py-1 text-xs font-bold rounded border ${
                    isDarkMode
                      ? "border-slate-600 text-gray-400"
                      : "border-gray-300 text-gray-600"
                  } disabled:opacity-50`}
                >
                  Prev
                </button>
                {visiblePages.map((page) => (
                  <button
                    type="button"
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    disabled={page === currentPage}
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
                  type="button"
                  onClick={() =>
                    setCurrentPage(Math.min(totalPages, currentPage + 1))
                  }
                  disabled={currentPage === totalPages || totalPages <= 1}
                  className={`px-3 py-1 text-xs font-bold rounded border ${
                    isDarkMode
                      ? "border-slate-600 text-gray-400"
                      : "border-gray-300 text-gray-600"
                  } disabled:opacity-50`}
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </SectionCard>
    </div>
  );
};
