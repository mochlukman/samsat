import { vehicleAllowed } from "../../../shared/auth/vehicle";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Ban, Edit, Plus, Search, X } from "lucide-react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import { SectionCard } from "../../../shared/ui";
import { masterWpApi } from "../../../Api/masterwp";
import type { ApiError } from "../../../Api/http";
import type { MasterWp } from "../../../Api/masterwp";
import { getStoredAuth } from "../../../Api/appuser";
import { formatNopol } from "../../../Api/masterwpDummy";
import { jnsKendaraanApi } from "../../../Api/jnskendaraan";

export const KendaraanMutasiMasukPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const canProcess = vehicleAllowed("incoming");
  const location = useLocation();
  const [filterInput, setFilterInput] = useState("");
  const [isManualEntry, setIsManualEntry] = useState(false);

  const [flashMessage, setFlashMessage] = useState<string | null>(null);
  const [items, setItems] = useState<MasterWp[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelItem, setCancelItem] = useState<MasterWp | null>(null);
  const cancelNopol = cancelItem?.objekbadanno ?? "";
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [jnsKendaraanById, setJnsKendaraanById] = useState<
    Record<string, string>
  >({});

  const getAuthPayload = () => {
    const auth = getStoredAuth();
    if (!auth) return undefined;
    return { token: auth.token, tokenType: auth.tokenType };
  };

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

  const runFetchList = useCallback(async (query = "") => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = query
        ? await masterWpApi.mutasiMasuk({ objekbadanno: query })
        : await masterWpApi.list({ is_local: true, is_mutasi_masuk: true, page: 1, limit: 10 });
      setItems(result.items ?? []);
    } catch (error) {
      setItems([]);
      setErrorMessage(normalizeError(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  const submitSearch = () => {
    if (!isLoading) void runFetchList(filterInput.trim());
  };

  const openCancel = async (item: MasterWp) => {
    if (!item.idwp) return;
    setCancelError(null);
    setCancelLoading(true);
    setCancelDialogOpen(true);
    try {
      const detail = await masterWpApi.incomingDetail(item.idwp);
      setCancelItem(detail);
      if (!detail.can_cancel) setCancelError("Riwayat mutasi keluar (mk1) tidak lengkap.");
    } catch (error) {
      setCancelError(normalizeError(error));
    } finally {
      setCancelLoading(false);
    }
  };

  const closeCancelDialog = useCallback(() => {
    if (cancelLoading) return;
    setCancelDialogOpen(false);
    setCancelItem(null);
    setCancelError(null);
  }, [cancelLoading]);

  const confirmCancelMutasi = useCallback(async () => {
    const nopol = cancelNopol.trim();
    if (!nopol || !cancelItem?.idwp) {
      setCancelError("Nopol wajib diisi.");
      return;
    }

    const auth = getAuthPayload();
    if (!auth) {
      setCancelError("Token tidak ditemukan. Silakan login ulang.");
      return;
    }

    setCancelLoading(true);
    setCancelError(null);
    try {
      await masterWpApi.mutasiMasukCancel({ idwp: cancelItem.idwp, objekbadanno: nopol }, { auth });
      setFlashMessage(`Berhasil batal mutasi masuk untuk ${nopol}.`);
      closeCancelDialog();
      setFilterInput("");
      await runFetchList();
    } catch (error) {
      setCancelError(normalizeError(error));
    } finally {
      setCancelLoading(false);
    }
  }, [cancelItem, cancelNopol, closeCancelDialog, runFetchList]);

  useEffect(() => {
    void runFetchList();
  }, [runFetchList]);

  useEffect(() => {
    const ids = new Set<string>();
    const collect = (item: MasterWp) => {
      if (typeof item.jnskendid === "string" && item.jnskendid.trim() !== "")
        ids.add(item.jnskendid.trim());
    };
    items.forEach(collect);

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

  useEffect(() => {
    const state = location.state as unknown as {
      created?: boolean;
      objekbadanno?: unknown;
      message?: unknown;
    } | null;
    if (!state?.created) return;

    const message =
      typeof state.message === "string" && state.message.trim()
        ? state.message.trim()
        : "Data mutasi masuk berhasil disimpan.";
    setFlashMessage(message);

    navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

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

  const columns = useMemo(
    () => [
      { key: "no_polisi", label: "No. Polisi" },
      { key: "pemilik", label: "Pemilik" },
      { key: "alamat", label: "Alamat" },
      { key: "wilayah", label: "Wilayah" },
      { key: "jenis", label: "Jenis Kendaraan" },
    ],
    [],
  );

  const resolveJenisKendaraan = (item: MasterWp): string => {
    const id = typeof item.jnskendid === "string" ? item.jnskendid.trim() : "";
    const mapped = id ? jnsKendaraanById[id] : undefined;
    if (typeof mapped === "string" && mapped.trim() !== "")
      return mapped.trim();

    const fallback =
      pickField(item, ["jnskend", "jenis_kendaraan", "jenis"]) ??
      (typeof item.jnskendid === "string" ? item.jnskendid : null) ??
      (typeof item.idjnsd === "string" ? item.idjnsd : null);

    return fallback ?? "-";
  };

  return (
    <div className="space-y-6">
      {cancelDialogOpen ? (
        <div className="fixed inset-0 z-[999] flex items-center justify-center px-4 backdrop-blur-sm transition-all">
          <div
            className={`absolute inset-0 ${isDarkMode ? "bg-black/70" : "bg-slate-900/40"}`}
            onClick={closeCancelDialog}
          />

          <div
            className={`relative w-full max-w-md rounded-2xl border transition-all transform animate-in fade-in zoom-in duration-200 ${
              isDarkMode
                ? "bg-slate-900 border-slate-700 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
                : "bg-white border-slate-200 shadow-2xl"
            }`}
          >
            <button
              onClick={closeCancelDialog}
              disabled={cancelLoading}
              className={`absolute right-4 top-4 p-1.5 rounded-xl border transition-colors ${
                isDarkMode
                  ? "border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-red-400"
                  : "border-gray-200 text-gray-400 hover:bg-gray-100 hover:text-red-500"
              } disabled:opacity-50 disabled:cursor-not-allowed`}
              aria-label="Tutup dialog"
            >
              <X size={18} />
            </button>

            <div className="p-8">
              <div className="flex flex-col items-center text-center">
                <div
                  className={`w-16 h-16 rounded-full border-2 flex items-center justify-center mb-4 ${
                    isDarkMode
                      ? "border-red-400/20 bg-red-400/10"
                      : "border-red-100 bg-red-50"
                  }`}
                >
                  <AlertCircle
                    size={32}
                    className={isDarkMode ? "text-red-400" : "text-red-600"}
                  />
                </div>

                <div className="space-y-2">
                  <h3
                    className={`text-lg font-bold leading-tight ${
                      isDarkMode ? "text-white" : "text-slate-900"
                    }`}
                  >
                    Batal Mutasi Masuk
                  </h3>
                  <p
                    className={`text-sm leading-relaxed ${
                      isDarkMode ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    Wilayah dan alamat kendaraan akan dikembalikan ke data sebelum mutasi keluar.
                    {cancelItem && <span className="block mt-2">{cancelItem.namabadan} · {cancelItem.alamat}</span>}
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                <label
                  className={`block text-xs font-bold uppercase tracking-wider ${
                    isDarkMode ? "text-gray-400" : "text-gray-500"
                  }`}
                >
                  Nopol
                </label>
                <input
                  type="text"
                  value={cancelNopol}
                  disabled={cancelLoading}
                  className={`w-full px-4 py-2 rounded-md text-sm border focus:ring-2 focus:ring-blue-500 outline-none ${
                    isDarkMode
                      ? "bg-slate-800 border-slate-700 text-white"
                      : "bg-white border-gray-300"
                  } disabled:opacity-70`}
                  placeholder="Contoh: DG2324QX"
                  readOnly
                />
                {cancelError ? (
                  <div className="text-xs text-red-500">{cancelError}</div>
                ) : null}
              </div>

              <div className="mt-8 flex flex-col-reverse sm:flex-row justify-center gap-3">
                <button
                  type="button"
                  onClick={closeCancelDialog}
                  disabled={cancelLoading}
                  className={`flex-1 px-5 py-2.5 rounded-xl text-xs font-bold tracking-widest uppercase transition-all ${
                    isDarkMode
                      ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={confirmCancelMutasi}
                  disabled={cancelLoading || !cancelItem || !!cancelError}
                  className={`flex-1 px-5 py-2.5 rounded-xl text-xs font-bold tracking-widest uppercase text-white shadow-lg shadow-blue-900/20 transition-all active:scale-95 ${
                    cancelLoading ? "bg-red-400" : "bg-red-600 hover:bg-red-700"
                  } disabled:cursor-not-allowed`}
                >
                  {cancelLoading ? "Memproses..." : "Ya, Batalkan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              aria-label="Cari kendaraan untuk mutasi masuk"
              placeholder="Cari kendaraan"
              value={filterInput}
              onChange={(event) => {
                setFilterInput(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                submitSearch();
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
            onClick={submitSearch}
            disabled={isLoading}
            className={`px-4 py-2 rounded-md font-bold text-sm transition-colors ${
              isLoading
                ? "bg-gray-200 text-gray-500"
                : isDarkMode
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            Cari
          </button>
        </div>
        {canProcess && <div className="flex gap-2">
          <label
            className={`flex items-center gap-2 px-3 py-2 rounded-md border text-sm font-semibold select-none ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-gray-200"
                : "bg-white border-gray-200 text-gray-700"
            }`}
          >
            <input
              type="checkbox"
              checked={isManualEntry}
              onChange={(event) => setIsManualEntry(event.target.checked)}
              disabled={isLoading}
              className="h-4 w-4"
            />
            Entri manual
          </label>
          {/* Tombol Tambah Data Eksisting */}
          <button
            type="button"
            disabled={isLoading}
            onClick={() =>
              navigate(
                isManualEntry
                  ? "/kendaraan/kendaraan-mutasi-masuk/tambah-entry-manual"
                  : "/kendaraan/kendaraan-mutasi-masuk/tambah",
              )
            }
            className={`px-4 py-2 rounded-md font-bold text-sm transition-colors flex items-center gap-2 ${
              isLoading
                ? "bg-gray-200 text-gray-500"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
            title="Tambah Data"
          >
            <Plus size={16} /> Tambah Data
          </button>
        </div>}
      </div>

      <SectionCard
        title="Daftar Mutasi Masuk"
        subtitle="Maksimal 10 kendaraan. Cari nopol tujuan untuk validasi atau pembatalan."
        noPadding
        isDarkMode={isDarkMode}
      >
        {errorMessage ? (
          <div className="px-6 pt-4 text-sm text-red-500 font-semibold">
            {errorMessage}
          </div>
        ) : null}
        {flashMessage ? (
          <div className="px-6 pt-4 text-sm text-green-600 font-semibold">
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
                    className="px-6 py-8 text-sm text-gray-500"
                  >
                    Memuat data...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="px-6 py-8 text-sm text-gray-500"
                  >
                    Data tidak ditemukan.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const noPolisi = formatNopol(item) || "-";
                  const pemilik =
                    item.namabadan ??
                    item.namapemilik ??
                    pickField(item, ["namabadan", "namapemilik", "pemilik"]) ??
                    "-";
                  const alamat =
                    item.alamat ?? pickField(item, ["alamat"]) ?? "-";
                  const wilayah =
                    item.nmkabkota ??
                    item.kodelokasi ??
                    item.kodepolisi ??
                    pickField(item, [
                      "nmkabkota",
                      "kodelokasi",
                      "kodepolisi",
                      "wilayah",
                      "kota",
                      "kabkota",
                    ]) ??
                    "-";
                  const jenis = resolveJenisKendaraan(item);
                  const itemIdwp = item.idwp;
                  const canAct = canProcess && Boolean(itemIdwp && item.idklasifikasi && item.idklasifikasi !== "00");
                  return (
                    <tr
                      key={String(itemIdwp ?? item.objekbadanno ?? idx)}
                      className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                    >
                      <td
                        className={`px-6 py-4 text-center text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {idx + 1}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                          {noPolisi}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {pemilik}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {alamat}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {wilayah}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                      >
                        {jenis}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end items-center gap-1">
                          <button
                            type="button"
                            disabled={!canAct}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-amber-400 hover:bg-amber-400/10"
                                : "text-amber-600 hover:bg-amber-50"
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                            title={
                              canAct ? "Input Nopol Baru" : "Tidak bisa edit"
                            }
                            onClick={() => {
                              if (!canAct) return;
                              navigate(
                                `/kendaraan/kendaraan-mutasi-masuk/edit/${item.idwp}`,
                                { state: { masterWp: item } },
                              );
                            }}
                          >
                            <Edit
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                          <button
                            type="button"
                            disabled={!canAct}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-red-400 hover:bg-red-400/10"
                                : "text-red-600 hover:bg-red-50"
                            } disabled:opacity-50 disabled:cursor-not-allowed`}
                            title={canAct ? "Batal" : "Tidak bisa batal"}
                            onClick={() => {
                              if (!canAct) return;
                              void openCancel(item);
                            }}
                          >
                            <Ban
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

      </SectionCard>
    </div>
  );
};
