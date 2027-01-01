import { useEffect, useMemo, useState, useRef } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { ChevronRight, Search, X } from "lucide-react";
import {
  pendataanApi,
  type PendataanAntreanDTO,
  type PendataanFlowDTO,
  type PendataanKendaraanDTO,
} from "../../../Api/pendataan";
import type { ApiError } from "../../../Api/http";
import { SectionCard } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

const DEFAULT_LIMIT = 10;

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

const isTerdata = (row: PendataanKendaraanDTO) =>
  String(row.status_label ?? "").toLowerCase() === "terdata";

const statusHelpText = (row: PendataanKendaraanDTO) => {
  const status = String(row.status_label ?? "");
  if (status.toLowerCase() === "blokir") {
    return "Tidak bisa lanjut. Buka blokir terlebih dulu.";
  }
  if (status.toLowerCase() === "stnk") {
    return "Data belum valid. Cek master kendaraan.";
  }
  return "";
};

const resolveStatusBadge = (
  row: PendataanKendaraanDTO,
  isDarkMode: boolean,
) => {
  const status = String(row.status_label ?? "-");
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

  const [flows, setFlows] = useState<PendataanFlowDTO[]>([]);
  const [flowError, setFlowError] = useState<string | null>(null);
  const [selectedFlow, setSelectedFlow] = useState<string>("");

  const [isLuarWilayah, setIsLuarWilayah] = useState(false);
  const [isMatch, setIsMatch] = useState(false);

  const [nopolInput, setNopolInput] = useState("");
  const [nopolFilter, setNopolFilter] = useState<string | null>(null);

  const [antreanPage, setAntreanPage] = useState(1);
  const [antreanLimit, setAntreanLimit] = useState(DEFAULT_LIMIT);
  const [antrean, setAntrean] = useState<PendataanAntreanDTO[]>([]);
  const [antreanTotal, setAntreanTotal] = useState(0);
  const [antreanLoading, setAntreanLoading] = useState(false);
  const [antreanError, setAntreanError] = useState<string | null>(null);

  const [selectedAntreanIdwp, setSelectedAntreanIdwp] = useState<number | null>(
    null,
  );

  const [kendaraan, setKendaraan] = useState<PendataanKendaraanDTO[]>([]);
  const [kendaraanLoading, setKendaraanLoading] = useState(false);
  const [kendaraanError, setKendaraanError] = useState<string | null>(null);

  const kendaraanSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFlowError(null);
    pendataanApi
      .flowList({ signal: controller.signal })
      .then((res) => {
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
        if (isAbortError(error)) return;
        setFlows([]);
        setFlowError(normalizeErrorMessage(error));
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setAntreanLoading(true);
    setAntreanError(null);

    pendataanApi
      .antreanList(
        {
          nopol: nopolFilter,
          page: antreanPage,
          limit: antreanLimit,
          luar_wilayah: isLuarWilayah,
          is_match: isMatch,
        },
        { signal: controller.signal },
      )
      .then((res) => {
        setAntrean(res.data?.items ?? []);
        setAntreanTotal(res.data?.total ?? 0);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setAntrean([]);
        setAntreanTotal(0);
        setAntreanError(normalizeErrorMessage(error));
      })
      .finally(() => setAntreanLoading(false));

    return () => controller.abort();
  }, [antreanLimit, antreanPage, isLuarWilayah, isMatch, nopolFilter]);

  const antreanTotalPages = useMemo(() => {
    const totalPages = Math.ceil((antreanTotal || 0) / antreanLimit);
    return totalPages > 0 ? totalPages : 1;
  }, [antreanLimit, antreanTotal]);

  const antreanVisiblePages = useMemo(() => {
    const maxVisible = 3;
    if (antreanTotalPages <= maxVisible) {
      return Array.from({ length: antreanTotalPages }, (_, idx) => idx + 1);
    }
    const start = Math.min(
      Math.max(1, antreanPage - 1),
      antreanTotalPages - (maxVisible - 1),
    );
    return Array.from({ length: maxVisible }, (_, idx) => start + idx);
  }, [antreanPage, antreanTotalPages]);

  const antreanIndexOfFirstItem = (antreanPage - 1) * antreanLimit;
  const antreanFrom = antreanTotal > 0 ? antreanIndexOfFirstItem + 1 : 0;
  const antreanTo = Math.min(
    antreanIndexOfFirstItem + antrean.length,
    antreanTotal,
  );

  const handleLoadKendaraan = async (idwp: number) => {
    const controller = new AbortController();
    setSelectedAntreanIdwp(idwp);
    setKendaraanLoading(true);
    setKendaraanError(null);
    try {
      const res = await pendataanApi.kendaraanDetail(idwp, {
        signal: controller.signal,
      });
      setKendaraan(Array.isArray(res.data) ? res.data : []);
    } catch (error: unknown) {
      if (isAbortError(error)) return;
      setKendaraan([]);
      const message =
        (error as ApiError | undefined)?.message ??
        normalizeErrorMessage(error);
      setKendaraanError(message);
    } finally {
      setKendaraanLoading(false);
    }
  };

  const canGoPrev = antreanPage > 1;
  const canGoNext = antreanPage < antreanTotalPages;

  useEffect(() => {
    const trimmed = nopolInput.trim();
    const handle = setTimeout(() => {
      setAntreanPage((page) => (page === 1 ? page : 1));
      setNopolFilter(trimmed ? trimmed : null);
    }, 400);
    return () => clearTimeout(handle);
  }, [nopolInput]);

  useEffect(() => {
    setAntreanPage((page) =>
      page > antreanTotalPages ? antreanTotalPages : page,
    );
  }, [antreanTotalPages]);

  const clearNopolFilter = () => {
    setNopolInput("");
    setAntreanPage(1);
    setNopolFilter(null);
  };

  const actionControls = (
    <div
      className={`flex items-center gap-2 text-xs font-bold ${
        isDarkMode ? "text-gray-400" : "text-gray-500"
      }`}
    >
      <span>Tampilkan</span>
      <select
        value={antreanLimit}
        onChange={(e) => {
          setAntreanLimit(Number(e.target.value));
          setAntreanPage(1);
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
          title="Data Kendaraan (Hasil Pilihan Antrean)"
          subtitle="Pilih antrean lalu klik Proses. Data akan ditampilkan di tabel ini."
          isDarkMode={isDarkMode}
          noPadding
        >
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
                ) : kendaraan.length ? (
                  kendaraan.map((row) => {
                    const allowed = isTerdata(row);
                    const help = statusHelpText(row);
                    return (
                      <tr
                        key={`${row.idwp}-${row.nopol}`}
                        className={`hover:${
                          isDarkMode ? "bg-slate-700" : "bg-gray-50"
                        } transition-colors`}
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
                          {row.jenis}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {row.wilayah}
                        </td>
                        <td
                          className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                        >
                          {resolveStatusBadge(row, isDarkMode)}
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

                              if (!allowed) {
                                alert(
                                  help ||
                                    "Status kendaraan tidak bisa diproses.",
                                );
                                return;
                              }

                              navigate(
                                `/transaksi/transaksi-pendataan/proses/${row.idwp}`,
                                {
                                  state: {
                                    kdflow: selectedFlow,
                                    isLuarWilayah,
                                    isMatch,
                                  },
                                },
                              );
                            }}
                            className={`px-4 py-2 rounded-md text-xs font-bold transition-colors inline-flex items-center gap-2 ${
                              allowed
                                ? isDarkMode
                                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                  : "bg-emerald-600 text-white hover:bg-emerald-700"
                                : isDarkMode
                                  ? "bg-slate-700 text-gray-300 opacity-50 cursor-not-allowed"
                                  : "bg-gray-200 text-gray-500 opacity-70 cursor-not-allowed"
                            }`}
                          >
                            Proses <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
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

          {kendaraan.length ? (
            <div className="px-6 py-4 text-xs">
              <div className={isDarkMode ? "text-gray-400" : "text-gray-500"}>
                Keterangan status:
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {resolveStatusBadge(
                  { status_label: "Terdata" } as PendataanKendaraanDTO,
                  isDarkMode,
                )}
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
                {resolveStatusBadge(
                  { status_label: "Blokir" } as PendataanKendaraanDTO,
                  isDarkMode,
                )}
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
                {resolveStatusBadge(
                  { status_label: "STNK" } as PendataanKendaraanDTO,
                  isDarkMode,
                )}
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
        title="Antrean Pendataan"
        subtitle={
          <div className="flex items-center gap-2">
            <span>Total: {antreanTotal}</span>
            <span className={isDarkMode ? "text-slate-500" : "text-gray-300"}>
              •
            </span>
            <span>
              Halaman {antreanPage} / {antreanTotalPages}
            </span>
          </div>
        }
        action={actionControls}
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
                placeholder="Cari nopol..."
                value={nopolInput}
                onChange={(e) => setNopolInput(e.target.value)}
                className={`pl-10 pr-9 py-2 w-full border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
              />
              {nopolInput.trim() ? (
                <button
                  type="button"
                  onClick={clearNopolFilter}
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

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isLuarWilayah}
                onChange={(e) => {
                  setAntreanPage(1);
                  setIsLuarWilayah(e.target.checked);
                }}
                className="w-4 h-4 accent-blue-600"
              />
              Luar Wilayah
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isMatch}
                onChange={(e) => {
                  setAntreanPage(1);
                  setIsMatch(e.target.checked);
                }}
                className="w-4 h-4 accent-blue-600"
              />
              Match
            </label>
          </div>
        </div>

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
              {antreanLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                  >
                    Memuat data antrean...
                  </td>
                </tr>
              ) : antrean.length ? (
                antrean.map((row) => (
                  <tr
                    key={row.idwp}
                    className={`hover:${
                      isDarkMode ? "bg-slate-700" : "bg-gray-50"
                    } transition-colors ${
                      selectedAntreanIdwp === row.idwp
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
                        onClick={() => {
                          handleLoadKendaraan(row.idwp);

                          kendaraanSectionRef.current?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }}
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
                    {antreanError ?? "Belum ada data antrean."}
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
            Menampilkan {antreanFrom} - {antreanTo} dari {antreanTotal} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              type="button"
              onClick={() => setAntreanPage((p) => Math.max(1, p - 1))}
              disabled={!canGoPrev}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Prev
            </button>
            {antreanVisiblePages.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setAntreanPage(page)}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === antreanPage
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
                setAntreanPage((p) => Math.min(antreanTotalPages, p + 1))
              }
              disabled={!canGoNext}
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
      </SectionCard>
    </div>
  );
};
