import { getStoredAccess, normalizeGroupCode } from "../../../shared/auth/access";
import { hasPenetapanGrant } from "../../../shared/auth/access";
import { useEffect, useMemo, useState, useRef } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { ChevronRight, Search, X } from "lucide-react";
import {
  pendataanApi,
  type PendataanAntreanDTO,
  type PendataanFlowDTO,
  type PendataanNopolSearchDTO,
} from "../../../Api/pendataan";
import { SectionCard } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

const DEFAULT_LIMIT = 10;

type PendataanListState = {
  selectedFlow: string;
  isLuarWilayah: boolean;
  nopolInput: string;
  pengajuanIdwp?: number;
  antreanPage: number;
  antreanLimit: number;
};

type PencarianNopol = {
  nopol: string;
  luarWilayah: boolean;
  debounce?: boolean;
  pengajuanIdwp?: number;
};

type HasilPencarian = {
  pencarian: PencarianNopol;
  kendaraan?: PendataanNopolSearchDTO;
  error?: string;
};

type HasilPengajuan = {
  page: number;
  limit: number;
  items: PendataanAntreanDTO[];
  total: number;
  error?: string;
};

const normalizeErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan.";
};

const statusHelpText = (status: string) => {
  if (status === "blokir") {
    return "Tidak bisa lanjut. Buka blokir terlebih dulu.";
  }
  if (status === "stnk") {
    return "Data belum valid. Cek master kendaraan.";
  }
  return "";
};

const resolveStatusBadge = (
  status: string,
  isDarkMode: boolean,
) => {
  const normalized = status.toLowerCase();
  const base =
    "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold";
  const classes =
    normalized === "terdata"
      ? isDarkMode
        ? "bg-emerald-500/20 text-emerald-200"
        : "bg-emerald-100 text-emerald-700"
      : normalized === "blokir"
        ? isDarkMode
          ? "bg-rose-500/20 text-rose-200"
          : "bg-rose-100 text-rose-700"
        : normalized === "stnk"
          ? isDarkMode
            ? "bg-amber-500/20 text-amber-200"
            : "bg-amber-100 text-amber-700"
          : isDarkMode
            ? "bg-slate-600/30 text-slate-200"
            : "bg-slate-100 text-slate-700";

  return <span className={`${base} ${classes}`}>{status}</span>;
};

export const TransaksiPendataanPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const navigationState = location.state as {
    pendataanList?: PendataanListState;
  } | null;
  const canSearchOutside = hasPenetapanGrant();
  const savedList = navigationState?.pendataanList;

  const [flows, setFlows] = useState<PendataanFlowDTO[]>([]);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [selectedFlow, setSelectedFlow] = useState(savedList?.selectedFlow ?? "");

  const [isLuarWilayah, setIsLuarWilayah] = useState(
    canSearchOutside && Boolean(savedList?.isLuarWilayah),
  );

  const [nopolInput, setNopolInput] = useState(savedList?.nopolInput ?? "");
  const [pencarian, setPencarian] = useState<PencarianNopol | null>(() => {
    const nopol = nopolInput.trim();
    return nopol
      ? { nopol, luarWilayah: isLuarWilayah, pengajuanIdwp: savedList?.pengajuanIdwp }
      : null;
  });
  const [hasilPencarian, setHasilPencarian] = useState<HasilPencarian | null>(null);
  const hasilAktif = hasilPencarian?.pencarian === pencarian ? hasilPencarian : null;
  const kendaraan = hasilAktif?.kendaraan;
  const kendaraanError = hasilAktif?.error;
  const kendaraanLoading = pencarian !== null && hasilAktif === null;
  const pengajuanIdwp = pencarian?.pengajuanIdwp;

  const [pengajuanPage, setPengajuanPage] = useState(savedList?.antreanPage ?? 1);
  const [pengajuanLimit, setPengajuanLimit] = useState(
    savedList?.antreanLimit ?? DEFAULT_LIMIT,
  );
  const [hasilPengajuan, setHasilPengajuan] = useState<HasilPengajuan | null>(null);
  const pengajuanLoading =
    hasilPengajuan?.page !== pengajuanPage || hasilPengajuan.limit !== pengajuanLimit;
  const pengajuan = pengajuanLoading ? [] : hasilPengajuan.items;
  const pengajuanTotal = hasilPengajuan?.limit === pengajuanLimit ? hasilPengajuan.total : 0;
  const pengajuanError = hasilPengajuan?.error;

  const kendaraanSectionRef = useRef<HTMLDivElement | null>(null);

  const listState = useMemo<PendataanListState>(
    () => ({
      selectedFlow,
      isLuarWilayah,
      nopolInput,
      pengajuanIdwp,
      antreanPage: pengajuanPage,
      antreanLimit: pengajuanLimit,
    }),
    [selectedFlow, isLuarWilayah, nopolInput, pengajuanIdwp, pengajuanPage, pengajuanLimit],
  );

  useEffect(() => {
    if (navigationState?.pendataanList === listState) return;
    void navigate(location.pathname + location.search + location.hash, {
      replace: true,
      state: { ...navigationState, pendataanList: listState },
    });
  }, [listState, location.hash, location.pathname, location.search, navigate, navigationState]);

  useEffect(() => {
    const controller = new AbortController();
    pendataanApi
      .flowList({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const nextFlows = Array.isArray(res.data) ? res.data : [];
        setFlows(nextFlows);
        setSelectedFlow((prev) => {
          if (prev) return prev;
          const kendaraanBaru = nextFlows.find(
            (f) =>
              String(f.nmflow ?? "")
                .toLowerCase()
                .trim() === "kendaraan baru",
          );
          return kendaraanBaru?.kdflow ?? nextFlows[0]?.kdflow ?? "";
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setFlows([]);
        setFlowError(normalizeErrorMessage(error));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = { page: pengajuanPage, limit: pengajuanLimit };

    pendataanApi
      .pengajuanList(params, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const { items, total } = res.data;
        setHasilPengajuan({ ...params, items, total });
        const lastPage = Math.max(1, Math.ceil(total / pengajuanLimit));
        if (pengajuanPage > lastPage) setPengajuanPage(lastPage);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setHasilPengajuan({ ...params, items: [], total: 0, error: normalizeErrorMessage(error) });
      });

    return () => controller.abort();
  }, [pengajuanLimit, pengajuanPage]);

  const pengajuanTotalPages = useMemo(() => {
    const totalPages = Math.ceil((pengajuanTotal || 0) / pengajuanLimit);
    return totalPages > 0 ? totalPages : 1;
  }, [pengajuanLimit, pengajuanTotal]);

  const pengajuanVisiblePages = useMemo(() => {
    const maxVisible = 3;
    if (pengajuanTotalPages <= maxVisible) {
      return Array.from({ length: pengajuanTotalPages }, (_, idx) => idx + 1);
    }
    const start = Math.min(
      Math.max(1, pengajuanPage - 1),
      pengajuanTotalPages - (maxVisible - 1),
    );
    return Array.from({ length: maxVisible }, (_, idx) => start + idx);
  }, [pengajuanPage, pengajuanTotalPages]);

  const pengajuanIndexOfFirstItem = (pengajuanPage - 1) * pengajuanLimit;
  const pengajuanFrom = pengajuan.length ? pengajuanIndexOfFirstItem + 1 : 0;
  const pengajuanTo = pengajuan.length ? pengajuanIndexOfFirstItem + pengajuan.length : 0;

  useEffect(() => {
    if (!pencarian) return;
    const controller = new AbortController();
    const cariKendaraan = async () => {
      try {
        const { data } = await pendataanApi.searchNopol(
          { nopol: pencarian.nopol, luar_wilayah: pencarian.luarWilayah },
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (pencarian.pengajuanIdwp !== undefined && data.idwp !== pencarian.pengajuanIdwp) {
          setHasilPencarian({
            pencarian,
            error: "Nopol ditemukan pada kendaraan yang berbeda dari pengajuan.",
          });
          return;
        }
        setHasilPencarian({ pencarian, kendaraan: data });
      } catch (error: unknown) {
        if (controller.signal.aborted) return;
        setHasilPencarian({ pencarian, error: normalizeErrorMessage(error) });
      }
    };

    const timer = pencarian.debounce ? window.setTimeout(cariKendaraan, 400) : undefined;
    if (!pencarian.debounce) void cariKendaraan();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [pencarian]);

  const canGoPrev = pengajuanPage > 1;
  const canGoNext = pengajuanPage < pengajuanTotalPages;

  const ubahNopol = (value: string) => {
    setNopolInput(value);
    const nopol = value.trim();
    setPencarian(nopol ? { nopol, luarWilayah: isLuarWilayah, debounce: true } : null);
  };

  const ubahLuarWilayah = (luarWilayah: boolean) => {
    setIsLuarWilayah(luarWilayah);
    const nopol = nopolInput.trim();
    setPencarian(nopol ? { nopol, luarWilayah } : null);
  };

  const pilihPengajuan = (row: PendataanAntreanDTO) => {
    const nopol = row.nopol.trim();
    setNopolInput(nopol);
    setIsLuarWilayah(false);
    setPencarian({ nopol, luarWilayah: false, pengajuanIdwp: row.idwp });
    kendaraanSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const statusKendaraan = kendaraan?.status_label.toLowerCase() ?? "";
  const allowed = ["ADMINUPT", "PENDAFTARAN"].includes(normalizeGroupCode(getStoredAccess()?.kdgroup)) &&
    (statusKendaraan === "terdata" || statusKendaraan === "baru");
  const help = statusHelpText(statusKendaraan);

  const actionControls = (
    <div
      className={`flex items-center gap-2 text-xs font-bold ${
        isDarkMode ? "text-gray-400" : "text-gray-500"
      }`}
    >
      <span>Tampilkan</span>
      <select
            aria-label="Jumlah baris per halaman"
        value={pengajuanLimit}
        onChange={(e) => {
          setPengajuanLimit(Number(e.target.value));
          setPengajuanPage(1);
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
  );

  return (
    <div className="p-6">
      <div ref={kendaraanSectionRef}>
        <SectionCard
          title="Data Kendaraan (Hasil Pilihan Pengajuan)"
          subtitle="Cari nopol atau klik Proses pada tabel Pengajuan."
          isDarkMode={isDarkMode}
          noPadding
        >
          {flowError ? (
            <div
              className={`px-6 pt-4 text-xs ${isDarkMode ? "text-rose-300" : "text-rose-700"}`}
            >
              Gagal memuat parameter pendataan: {flowError}
            </div>
          ) : null}

          <div
            className={`px-6 py-4 border-b flex flex-col gap-3 md:flex-row md:items-center md:justify-between ${
              isDarkMode ? "border-slate-700" : "border-gray-100"
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-4 text-xs font-bold ${
                isDarkMode ? "text-gray-300" : "text-gray-600"
              }`}
            >
              <div className="flex items-center gap-2">
                <select
                  aria-label="Parameter Pendataan"
                  value={selectedFlow}
                  onChange={(e) => setSelectedFlow(e.target.value)}
                  className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-600 text-white"
                      : "bg-gray-50 border-gray-300 text-gray-700"
                  }`}
                >
                  {flows.length === 0 ? (
                    <option value="">Memuat...</option>
                  ) : null}
                  {flows.map((flow) => (
                    <option key={flow.kdflow} value={flow.kdflow}>
                      {flow.nmflow}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  size={16}
                />
                <input
                  type="text"
                  aria-label="Cari nopol"
                  placeholder="Cari nopol..."
                  value={nopolInput}
                  onChange={(e) => ubahNopol(e.target.value)}
                  className={`pl-10 pr-9 py-2 w-full border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-600 text-white"
                      : "bg-gray-50 border-gray-300 text-gray-700"
                  }`}
                />
                {nopolInput.trim() ? (
                  <button
                    type="button"
                    onClick={() => ubahNopol("")}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded ${
                      isDarkMode
                        ? "text-gray-300 hover:bg-slate-800"
                        : "text-gray-500 hover:bg-gray-200"
                    }`}
                    title="Bersihkan"
                  >
                    <X size={14} />
                  </button>
                ) : null}
              </div>

              {canSearchOutside && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isLuarWilayah}
                    onChange={(e) => ubahLuarWilayah(e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                  Luar Wilayah
                </label>
              )}

              <label className="flex items-center gap-2 cursor-not-allowed opacity-60">
                <input type="checkbox" disabled className="w-4 h-4" />
            Match
              </label>
            </div>
          </div>

          <div className="overflow-x-auto" aria-busy={kendaraanLoading}>
            <table className="w-full text-left">
              <thead
                className={`text-xs uppercase font-bold ${
                  isDarkMode
                    ? "bg-slate-700 text-gray-300"
                    : "bg-gray-50 text-gray-500"
                } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
              >
                <tr>
                  <th className="px-6 py-3">Nopol</th>
                  <th className="px-6 py-3">Pemilik</th>
                  <th className="px-6 py-3">Jenis</th>
                  <th className="px-6 py-3">Wilayah</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
              >
                {kendaraanLoading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                    >
                      Memuat data kendaraan...
                    </td>
                  </tr>
                ) : kendaraan ? (
                  <tr
                    className={`hover:${
                      isDarkMode ? "bg-slate-700" : "bg-gray-50"
                    } transition-colors`}
                  >
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      <span className="font-mono text-blue-600">
                        {kendaraan.nopol}
                      </span>
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {kendaraan.pemilik}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {kendaraan.jenis}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {kendaraan.wilayah}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {resolveStatusBadge(kendaraan.status_label, isDarkMode)}
                      {help ? (
                        <div
                          className={`mt-1 text-xs ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
                        >
                          {help}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        disabled={!allowed}
                        onClick={() => {
                          if (!selectedFlow) {
                            alert(
                              "Pilih Parameter Pendataan terlebih dulu.",
                            );
                            return;
                          }

                          navigate(
                            `/transaksi/transaksi-pendataan/proses/${kendaraan.idwp}`,
                            {
                              state: {
                                kdflow: selectedFlow,
                                isLuarWilayah,
                                isMatch: false,
                              },
                            },
                          );
                        }}
                        className={`px-4 py-2 rounded-md text-xs font-bold transition-colors inline-flex items-center gap-2 ${
                          allowed
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : isDarkMode
                              ? "bg-slate-700 text-gray-300 opacity-50 cursor-not-allowed"
                              : "bg-gray-200 text-gray-500 opacity-70 cursor-not-allowed"
                        }`}
                      >
                        Proses <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                ) : (
                  <tr>
                    <td
                      colSpan={6}
                      className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                    >
                      {kendaraanError ?? "Belum ada data kendaraan dipilih."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {kendaraan ? (
            <div className="px-6 py-4 text-xs">
              <div className={isDarkMode ? "text-gray-400" : "text-gray-500"}>
                Keterangan status:
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {resolveStatusBadge("Terdata", isDarkMode)}
                <span
                  className={isDarkMode ? "text-gray-400" : "text-gray-500"}
                >
                  bisa lanjut proses
                </span>
                <span
                  className={isDarkMode ? "text-slate-600" : "text-gray-300"}
                >
                  •
                </span>
                {resolveStatusBadge("Blokir", isDarkMode)}
                <span
                  className={isDarkMode ? "text-gray-400" : "text-gray-500"}
                >
                  tidak bisa lanjut
                </span>
                <span
                  className={isDarkMode ? "text-slate-600" : "text-gray-300"}
                >
                  •
                </span>
                {resolveStatusBadge("STNK", isDarkMode)}
                <span
                  className={isDarkMode ? "text-gray-400" : "text-gray-500"}
                >
                  data belum valid
                </span>
              </div>
            </div>
          ) : null}
        </SectionCard>
      </div>

      <SectionCard
        title="Pengajuan"
        subtitle={
          <div className="flex items-center gap-2">
            <span>Total: {pengajuanTotal}</span>
            <span className={isDarkMode ? "text-slate-500" : "text-gray-300"}>
              •
            </span>
            <span>
              Halaman {pengajuanPage} / {pengajuanTotalPages}
            </span>
          </div>
        }
        action={actionControls}
        isDarkMode={isDarkMode}
        noPadding
      >
        <div className="overflow-x-auto" aria-busy={pengajuanLoading}>
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                <th className="px-6 py-3">Nopol</th>
                <th className="px-6 py-3">Pemilik</th>
                <th className="px-6 py-3">Lokasi Bayar</th>
                <th className="px-6 py-3">Diajukan</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {pengajuanLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                  >
                    Memuat data pengajuan...
                  </td>
                </tr>
              ) : pengajuan.length ? (
                pengajuan.map((row) => (
                  <tr
                    key={`${row.idwp}-${row.lokasi_bayar}-${row.diajukan}`}
                    className={`hover:${
                      isDarkMode ? "bg-slate-700" : "bg-gray-50"
                    } transition-colors ${
                      pengajuanIdwp === row.idwp
                        ? isDarkMode
                          ? "bg-slate-700/60"
                          : "bg-blue-50"
                        : ""
                    }`}
                  >
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      <span className="font-mono text-blue-600">
                        {row.nopol}
                      </span>
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {row.pemilik}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {row.lokasi_bayar}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {row.diajukan}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => pilihPengajuan(row)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 transition-colors inline-flex items-center gap-2"
                      >
                        Proses <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                  >
                    {pengajuanError ?? "Belum ada data pengajuan."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span
            className={`text-xs font-medium ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
          >
            Menampilkan {pengajuanFrom} - {pengajuanTo} dari {pengajuanTotal} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              type="button"
              onClick={() => setPengajuanPage((p) => Math.max(1, p - 1))}
              disabled={!canGoPrev}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            {pengajuanVisiblePages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setPengajuanPage(page)}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === pengajuanPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setPengajuanPage((p) => Math.min(pengajuanTotalPages, p + 1))
              }
              disabled={!canGoNext}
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
