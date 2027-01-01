import {
  exportHitungTarifDoc,
  exportHitungTarifPdf,
  exportHitungTarifXlsx,
  loadCetakLogos,
} from "./cetakHitungTarif";

import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  Loader2,
  Pencil,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import { taxReliefApi, type TaxReliefProgram } from "../../../../Api/taxrelief";
import {
  hitungTarifApi,
  type CalculateResponseData,
  type HitungTarifKendaraanItem,
  type PreCalculateResponseData,
} from "../../../../Api/hitungtarif";
import { AppDialog } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

type FormHitungTarifNavState = {
  kendaraan?: HitungTarifKendaraanItem;
  kdflow?: string;
  nmflow?: string;
  penerbitan_stnk?: boolean;
  penerbitan_tnkb?: boolean;
  pengesahan_stnk?: boolean;
  perpanjangan_stnk?: boolean;
  returnToListState?: Record<string, unknown>;
  returnToListPath?: string;
};

type HitungTarifDisplayData = PreCalculateResponseData | CalculateResponseData;

const isAbortError = (error: unknown) => {
  if (!error) return false;
  if (
    typeof error === "object" &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  )
    return true;
  if (error instanceof Error && error.message.toLowerCase().includes("aborted"))
    return true;
  return false;
};

const asText = (value: unknown): string =>
  typeof value === "string"
    ? value.trim()
    : value === null || value === undefined
      ? ""
      : String(value);

const toNumber = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const formatPlainAmount = (value: unknown): string =>
  new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    toNumber(value),
  );

const localTodayIso = () => {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
};

const formatDateDisplay = (value?: string | null): string => {
  const trimmed = asText(value);
  if (!trimmed) return "-";
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  return trimmed;
};

const parseDate = (dateStr?: string | null): Date | null => {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
    );
  }
  const ddmmyyyyMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (ddmmyyyyMatch) {
    return new Date(
      Number(ddmmyyyyMatch[3]),
      Number(ddmmyyyyMatch[2]) - 1,
      Number(ddmmyyyyMatch[1]),
    );
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isNaN(timestamp)) {
    return new Date(timestamp);
  }
  return null;
};

const calculateYearsBetween = (
  startStr?: string | null,
  endStr?: string | null,
): number => {
  const start = parseDate(startStr);
  const end = parseDate(endStr);
  if (!start || !end) return 1;
  let diff = end.getFullYear() - start.getFullYear();
  if (diff <= 0) diff = 1;
  return diff;
};

const parsePeriodeYears = (periode?: string | null): number | null => {
  if (!periode) return null;
  const match = periode.match(/(\d+)/);
  if (match) {
    const val = parseInt(match[1], 10);
    return val > 0 ? val : null;
  }
  return null;
};

const getDisplayedAkhirSkp = (
  startStr?: string | null,
  originalEndStr?: string | null,
  years?: number,
): string => {
  if (!startStr) return originalEndStr ?? "-";
  const startDate = parseDate(startStr);
  if (!startDate || !years) return originalEndStr ?? "-";

  const endDate = new Date(
    startDate.getFullYear() + years,
    startDate.getMonth(),
    startDate.getDate(),
  );
  const yyyy = endDate.getFullYear();
  const mm = String(endDate.getMonth() + 1).padStart(2, "0");
  const dd = String(endDate.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan.";
};

const isCalculatedData = (
  data: HitungTarifDisplayData | null,
): data is CalculateResponseData => !!data && "jumlah_tagihan" in data;

export const FormHitungTarif = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();

  const navState = (location.state ?? {}) as FormHitungTarifNavState;
  const kendaraan = navState.kendaraan;
  const kdflow = navState.kdflow ?? "21";
  const options = useMemo(
    () => ({
      penerbitan_stnk: navState.penerbitan_stnk ?? false,
      penerbitan_tnkb: navState.penerbitan_tnkb ?? false,
      pengesahan_stnk: navState.pengesahan_stnk ?? false,
      perpanjangan_stnk: navState.perpanjangan_stnk ?? false,
    }),
    [
      navState.penerbitan_stnk,
      navState.penerbitan_tnkb,
      navState.pengesahan_stnk,
      navState.perpanjangan_stnk,
    ],
  );

  const [isLoading, setIsLoading] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [data, setData] = useState<HitungTarifDisplayData | null>(null);
  const [preCalculateData, setPreCalculateData] =
    useState<PreCalculateResponseData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedTahun, setSelectedTahun] = useState<number>(1);
  const [selectedUnit, setSelectedUnit] = useState<string>("thn");
  const [selectedTarifBulan, setSelectedTarifBulan] = useState<number>(12);
  const [reliefPrograms, setReliefPrograms] = useState<TaxReliefProgram[]>([]);
  const [selectedReliefProgramId, setSelectedReliefProgramId] = useState("");
  const [reliefLoadError, setReliefLoadError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
  }>({ open: false, title: "", message: "", variant: "info" });
  const [isPrinting, setIsPrinting] = useState(false);

  const closeDialog = () => setDialog((d) => ({ ...d, open: false }));
  const handleBack = () => {
    if (navState.returnToListPath && navState.returnToListState) {
      navigate(navState.returnToListPath, {
        state: navState.returnToListState,
      });
      return;
    }
    navigate(-1);
  };

  useEffect(() => {
    if (!kendaraan?.idwp) {
      setLoadError("Data kendaraan tidak ditemukan.");
      return;
    }
    const controller = new AbortController();
    const auth = getStoredAuth();
    setIsLoading(true);
    setLoadError(null);
    setData(null);
    setPreCalculateData(null);

    hitungTarifApi
      .preCalculate(
        { idwp: kendaraan.idwp, kdflow, ...options },
        { auth: auth ?? undefined, signal: controller.signal },
      )
      .then((response) => {
        if (
          String(response.status ?? "").toLowerCase() !== "success" ||
          !response.data
        ) {
          throw new Error(
            response.message || "Gagal memuat data hitung tarif.",
          );
        }
        setPreCalculateData(response.data);
        setData(response.data);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setLoadError(getErrorMessage(error));
      })
      .finally(() => setIsLoading(false));

    return () => controller.abort();
  }, [kendaraan?.idwp, kdflow, options]);

  useEffect(() => {
    const controller = new AbortController();
    const today = localTodayIso();
    taxReliefApi
      .list({ signal: controller.signal })
      .then((programs) => {
        const eligiblePrograms = programs.filter(
          (program) =>
            program.active &&
            program.start_date <= today &&
            today <= program.end_date,
        );
        setReliefPrograms(eligiblePrograms);
        setSelectedReliefProgramId((current) =>
          eligiblePrograms.some((program) => String(program.id) === current)
            ? current
            : "",
        );
        setReliefLoadError(null);
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setReliefPrograms([]);
        setReliefLoadError(getErrorMessage(error));
      });

    return () => controller.abort();
  }, []);

  const awalSkp = data?.masa_pajak?.awalskp ?? data?.data_kendaraan?.awalskp;
  const akhirSkp = data?.masa_pajak?.akhirskp ?? data?.data_kendaraan?.akhirskp;

  useEffect(() => {
    if (data) {
      const calcYears =
        data.yearcount ??
        (calculateYearsBetween(awalSkp, akhirSkp) ||
          parsePeriodeYears(data?.masa_pajak?.periode) ||
          1);
      setSelectedTahun(calcYears);
    }
  }, [data, awalSkp, akhirSkp]);

  const displayedAkhirSkp = useMemo(
    () => getDisplayedAkhirSkp(awalSkp, akhirSkp, selectedTahun),
    [awalSkp, akhirSkp, selectedTahun],
  );

  const yearOptions = useMemo(() => {
    const opts = Array.from({ length: 11 }, (_, i) => i + 1);
    if (selectedTahun > 11 && !opts.includes(selectedTahun)) {
      opts.push(selectedTahun);
      opts.sort((a, b) => a - b);
    }
    return opts;
  }, [selectedTahun]);

  const isMasaPajakLebihDari11Tahun = selectedTahun > 11;

  const handleCalculate = async () => {
    if (!kendaraan?.idwp) return;
    setIsCalculating(true);
    try {
      const auth = getStoredAuth();
      const response = await hitungTarifApi.calculate(
        {
          idwp: kendaraan.idwp,
          kdflow,
          yearcount: selectedTahun,
          ...options,
          ...(selectedReliefProgramId
            ? { tax_relief_program_id: Number(selectedReliefProgramId) }
            : {}),
        },
        { auth: auth ?? undefined },
      );
      if (
        String(response.status ?? "").toLowerCase() !== "success" ||
        !response.data
      ) {
        throw new Error(response.message || "Gagal menghitung tarif.");
      }
      setData(response.data);
      setPrintMenuOpen(false);
      setDialog({
        open: true,
        title: "Berhasil",
        message: "Perhitungan tarif berhasil diproses.",
        variant: "success",
      });
    } catch (error) {
      setDialog({
        open: true,
        title: "Gagal",
        message: getErrorMessage(error),
        variant: "error",
      });
    } finally {
      setIsCalculating(false);
    }
  };
  const handleCetak = async (format: "PDF" | "XLSX" | "DOC") => {
    if (!kendaraan?.idwp) return;
    try {
      setIsPrinting(true);
      const auth = getStoredAuth() ?? undefined;
      const res = await hitungTarifApi.cetak(
        {
          idwp: kendaraan.idwp,
          kdflow: kdflow,
          penerbitan_stnk: options.penerbitan_stnk,
          penerbitan_tnkb: options.penerbitan_tnkb,
          pengesahan_stnk: options.pengesahan_stnk,
          perpanjangan_stnk: options.perpanjangan_stnk,
          yearcount: selectedTahun,
          ...(selectedReliefProgramId
            ? { tax_relief_program_id: Number(selectedReliefProgramId) }
            : {}),
        },
        { auth },
      );

      if (res.status === "success" && res.data?.cetak_payload) {
        const payload = res.data.cetak_payload;
        const logos = await loadCetakLogos();

        if (format === "PDF") {
          exportHitungTarifPdf(payload, logos);
        } else if (format === "XLSX") {
          exportHitungTarifXlsx(payload, logos);
        } else if (format === "DOC") {
          exportHitungTarifDoc(payload, logos);
        }
      } else {
        setDialog({
          open: true,
          title: "Gagal Cetak",
          message: res.message || "Gagal mengambil data cetak dari server.",
          variant: "error",
        });
      }
    } catch (error) {
      if (isAbortError(error)) return;
      setDialog({
        open: true,
        title: "Gagal Cetak",
        message: getErrorMessage(error),
        variant: "error",
      });
    } finally {
      setIsPrinting(false);
    }
  };

  const kendaraanData = data?.data_kendaraan;
  const calculated = isCalculatedData(data);
  const selectedReliefProgram = reliefPrograms.find(
    (program) => String(program.id) === selectedReliefProgramId,
  );
  const appliedReliefs = calculated ? data.applied_reliefs ?? [] : [];
  const totalRelief = appliedReliefs.reduce(
    (total, relief) => total + toNumber(relief.relief_amount),
    0,
  );

  const vehicleLine1 = [
    asText(kendaraanData?.jnskendid || kendaraanData?.jnskend),
    kendaraanData?.cylinder ? `${kendaraanData.cylinder} CC` : "",
    kendaraanData?.tahunbuat ? `Tahun ${kendaraanData.tahunbuat}` : "",
  ]
    .filter(Boolean)
    .join("  |  ");
  const vehicleLine2 = [
    asText(kendaraanData?.warna),
    asText(kendaraanData?.bbm || kendaraanData?.kodebbm),
    kendaraanData?.kendke ? `Kendaraan ke ${kendaraanData.kendke}` : "",
    asText(kendaraanData?.kdguna),
  ]
    .filter(Boolean)
    .join("  |  ");
  const vehicleLine3 = [
    asText(kendaraanData?.merk),
    asText(kendaraanData?.tipe),
  ]
    .filter(Boolean)
    .join("  |  ");

  const amount = (key: keyof CalculateResponseData) =>
    calculated ? formatPlainAmount(data[key]) : "0";

  const pageClass = isDarkMode
    ? "border-slate-700 bg-slate-900 text-white"
    : "border-gray-200 bg-white text-gray-900";
  const sectionClass = `rounded-lg border shadow-sm ${
    isDarkMode
      ? "border-slate-700 bg-slate-800"
      : "border-gray-200 bg-white"
  }`;
  const labelClass = `text-[10px] font-bold uppercase tracking-wider ${
    isDarkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const valueClass = `truncate text-[12px] font-semibold ${
    isDarkMode ? "text-slate-100" : "text-slate-900"
  }`;
  const inputClass = `h-7 w-full rounded border px-2 text-right text-[12px] font-bold outline-none transition focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "border-slate-700 bg-slate-900 text-slate-100"
      : "border-gray-300 bg-white text-gray-900"
  }`;
  const selectClass = `h-7 rounded border px-2 text-[12px] font-bold outline-none transition focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "border-slate-700 bg-slate-900 text-slate-100"
      : "border-gray-300 bg-white text-gray-900"
  }`;
  const mutedBoxClass = `rounded-md border px-2 py-1 ${
    isDarkMode
      ? "border-slate-700 bg-slate-900"
      : "border-gray-200 bg-gray-50"
  }`;
  const amountRows: Array<{
    pokokLabel: string;
    pokokKey: keyof CalculateResponseData;
    dendaLabel?: string;
    dendaKey?: keyof CalculateResponseData;
  }> = [
    {
      pokokLabel: "Pokok PKB",
      pokokKey: "pokok_pkb",
      dendaLabel: "Denda PKB",
      dendaKey: "denda_pkb",
    },
    {
      pokokLabel: "Pokok BBN-KB",
      pokokKey: "pokok_bbnkb",
      dendaLabel: "Denda BBN-KB",
      dendaKey: "denda_bbnkb",
    },
    {
      pokokLabel: "Pokok SWDKLLJ",
      pokokKey: "pokok_swdkllj",
      dendaLabel: "Denda SWDKLLJ",
      dendaKey: "denda_swdkllj",
    },
    {
      pokokLabel: "Pokok Adm STNK",
      pokokKey: "admin_stnk",
      dendaLabel: "Denda Adm STNK",
      dendaKey: "denda_admin_stnk",
    },
    {
      pokokLabel: "Pokok Adm TNKB",
      pokokKey: "admin_tnkb",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2
            className={`h-8 w-8 animate-spin ${isDarkMode ? "text-blue-400" : "text-blue-600"}`}
          />
          <span
            className={`text-sm font-semibold ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
          >
            Memuat data hitung tarif...
          </span>
        </div>
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="flex flex-col gap-4 p-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex w-fit items-center gap-1 rounded bg-gray-100 px-3 py-1 text-xs font-bold text-gray-700 hover:bg-gray-200"
        >
          <ChevronLeft size={15} /> Kembali
        </button>
        <div className="rounded border border-red-200 bg-red-50 p-6 text-center text-sm font-semibold text-red-600">
          {loadError}
        </div>
      </div>
    );
  }

  return (
    <div className={`max-h-[calc(100vh-112px)] overflow-y-auto rounded-lg border shadow-md ${pageClass}`}>
      <AppDialog
        open={dialog.open}
        isDarkMode={isDarkMode}
        title={dialog.title}
        message={dialog.message}
        variant={dialog.variant}
        onConfirm={closeDialog}
        onClose={closeDialog}
      />

      <div className="flex min-h-full flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight text-blue-500">
              Hitung Tarif
            </h2>
            <div className="mt-1 flex min-w-0 items-center gap-2">
              <span className={labelClass}>Jenis Layanan</span>
              <span className="truncate rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                {navState.nmflow || kdflow}
              </span>
            </div>
          </div>
          {/* <div className={`rounded-md px-3 py-1.5 text-right ${isDarkMode ? "bg-slate-800" : "bg-blue-50"}`}>
            <div className={labelClass}>Jumlah Tagihan</div>
            <div className="text-lg font-extrabold leading-tight text-red-600">
              {amount("jumlah_tagihan")}
            </div>
          </div> */}
        </div>
        <div className={`mb-1 grid grid-cols-1 gap-2 rounded-lg border px-2 py-1.5 sm:grid-cols-[minmax(190px,0.7fr)_minmax(0,1.3fr)] sm:items-center ${isDarkMode ? "border-slate-700 bg-slate-900/80" : "border-slate-200 bg-slate-50"}`}>
          <label className={`flex items-center gap-2 text-[10px] font-bold ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}>
            <span className="shrink-0">Promo Pajak</span>
            <select
              aria-label="Pilih promo pajak"
              value={selectedReliefProgramId}
              disabled={isCalculating || reliefPrograms.length === 0}
              onChange={(event) => {
                setSelectedReliefProgramId(event.target.value);
                if (calculated && preCalculateData) setData(preCalculateData);
              }}
              className={`h-7 min-w-0 flex-1 rounded border px-2 text-[11px] font-semibold outline-none focus:ring-1 focus:ring-blue-500/40 disabled:opacity-60 ${isDarkMode ? "border-slate-600 bg-slate-950 text-slate-100" : "border-slate-300 bg-white text-slate-900"}`}
            >
              <option value="">Tanpa promo</option>
              {reliefPrograms.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name} ({program.code})
                </option>
              ))}
            </select>
          </label>
          <div className={`min-h-5 text-[10px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            {reliefLoadError ? (
              <span role="status">Daftar promo tidak tersedia: {reliefLoadError}</span>
            ) : selectedReliefProgram ? (
              <span>
                Berlaku {formatDateDisplay(selectedReliefProgram.start_date)} s.d. {formatDateDisplay(selectedReliefProgram.end_date)}
                {selectedReliefProgram.description ? ` · ${selectedReliefProgram.description}` : ""}
              </span>
            ) : reliefPrograms.length === 0 ? (
              <span>Tidak ada program aktif yang berlaku hari ini.</span>
            ) : (
              <span>Opsional. Tanpa pilihan, tarif dihitung normal.</span>
            )}
          </div>
        </div>

        <div className="grid flex-none grid-cols-12 gap-3">
          <section className={`col-span-7 p-3 ${sectionClass}`}>
            <div className="mb-2 flex items-center justify-between border-b border-gray-100 pb-2 dark:border-slate-700">
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-blue-500">
                Data Kendaraan
              </h3>
              <span className="rounded-md bg-blue-600 px-2 py-1 text-[12px] font-extrabold text-white">
                {asText(data?.objekbadanno || kendaraan?.objekbadanno) || "-"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2">
              <div className="min-w-0">
                <div className={labelClass}>Spesifikasi</div>
                <div className={valueClass}>{vehicleLine1 || "-"}</div>
              </div>
              <div className="min-w-0">
                <div className={labelClass}>Nama Pemilik</div>
                <div className={valueClass}>
                  {asText(
                    data?.namabadan ||
                      kendaraanData?.namabadan ||
                      kendaraan?.namabadan,
                  ) || "-"}
                </div>
              </div>
              <div className="min-w-0">
                <div className={labelClass}>Detail</div>
                <div className={valueClass}>{vehicleLine2 || "-"}</div>
              </div>
              <div className="min-w-0">
                <div className={labelClass}>Alamat Pemilik</div>
                <div className={valueClass}>
                  {asText(data?.alamat || kendaraanData?.alamat) || "-"}
                </div>
              </div>
              <div className="min-w-0">
                <div className={labelClass}>Merk / Tipe</div>
                <div className={valueClass}>{vehicleLine3 || "-"}</div>
              </div>
              <div className="min-w-0">
                <div className={labelClass}>Kode Rekening</div>
                <div className={valueClass}>
                  {[
                    asText(data?.kdrek),
                    asText(data?.nmjnspendapatan || kendaraan?.nmjnspendapatan),
                  ]
                    .filter(Boolean)
                    .join(" - ") || "-"}
                </div>
              </div>
            </div>
          </section>

          <section className={`col-span-5 p-3 ${sectionClass}`}>
            <h3 className="mb-2 border-b border-gray-100 pb-2 text-[12px] font-bold uppercase tracking-wider text-blue-500 dark:border-slate-700">
              Masa Pajak
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <div className={mutedBoxClass}>
                <div className={labelClass}>Awal</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] font-bold text-red-600">
                  <Calendar size={14} />
                  {formatDateDisplay(awalSkp)}
                </div>
              </div>
              <div className={mutedBoxClass}>
                <div className={labelClass}>Akhir</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] font-bold">
                  <Calendar size={14} />
                  {formatDateDisplay(displayedAkhirSkp)}
                </div>
              </div>
              <div className={mutedBoxClass}>
                <div className={labelClass}>Tanggal Hitung</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] font-bold">
                  <Calendar size={14} />
                  {formatDateDisplay(data?.tanggal_hitung)}
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <div className={labelClass}>Periode</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <select
                    value={selectedTahun}
                    onChange={(e) => setSelectedTahun(Number(e.target.value))}
                    className={`${selectClass} w-16`}
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedUnit}
                    onChange={(e) => setSelectedUnit(e.target.value)}
                    className={`${selectClass} w-20`}
                  >
                    <option value="thn">thn</option>
                    {/* <option value="bln">bln</option> */}
                  </select>
                  <Pencil
                    size={15}
                    className={isDarkMode ? "text-slate-300" : "text-gray-500"}
                  />
                </div>
              </div>
              <div>
                <div className={labelClass}>Perhitungan Tarif</div>
                <select
                  value={selectedTarifBulan}
                  disabled={selectedUnit !== "bln"}
                  onChange={(e) =>
                    setSelectedTarifBulan(Number(e.target.value))
                  }
                  className={`${selectClass} mt-1 w-full disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((m) => (
                    <option key={m} value={m}>
                      {m} bln
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
        </div>

        <section className={`flex-none p-3 ${sectionClass}`}>
          <div className="mb-2 grid grid-cols-2 gap-3">
            <h3 className="border-b border-gray-100 pb-2 text-[12px] font-bold uppercase tracking-wider text-blue-500 dark:border-slate-700">
              Pokok
            </h3>
            <h3 className="border-b border-gray-100 pb-2 text-[12px] font-bold uppercase tracking-wider text-blue-500 dark:border-slate-700">
              Denda
            </h3>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
            {amountRows.map((row) => (
              <div key={row.pokokKey} className="contents">
                <div className="grid grid-cols-[minmax(120px,1fr)_minmax(120px,0.85fr)] items-center gap-2">
                  <label className={labelClass}>{row.pokokLabel}</label>
                  <input
                    readOnly
                    value={amount(row.pokokKey)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-[minmax(120px,1fr)_minmax(120px,0.85fr)] items-center gap-2">
                  <label className={labelClass}>{row.dendaLabel ?? ""}</label>
                  {row.dendaKey ? (
                    <input
                      readOnly
                      value={amount(row.dendaKey)}
                      className={inputClass}
                    />
                  ) : (
                    <div />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className={`min-h-[58px] rounded-md border px-3 py-2 ${isDarkMode ? "border-slate-700 bg-slate-900" : "border-red-100 bg-red-50"}`}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                Jumlah Pokok
              </div>
              <div className="text-right text-base font-extrabold text-red-600">
                {amount("jumlah_pokok")}
              </div>
            </div>
            <div className={`min-h-[58px] rounded-md border px-3 py-2 ${isDarkMode ? "border-slate-700 bg-slate-900" : "border-red-100 bg-red-50"}`}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-red-600">
                Jumlah Denda
              </div>
              <div className="text-right text-base font-extrabold text-red-600">
                {amount("jumlah_denda")}
              </div>
            </div>
            <div className={`min-h-[58px] rounded-md border px-3 py-2 ${isDarkMode ? "border-blue-500/50 bg-blue-950/30" : "border-blue-200 bg-blue-50"}`}>
              <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                Jumlah Tagihan
              </div>
              <div className="text-right text-lg font-extrabold text-blue-600">
                {amount("jumlah_tagihan")}
              </div>
            </div>
          </div>
          {calculated && selectedReliefProgramId ? (
            <div className="mt-2 grid grid-cols-2 gap-3">
              <div className={`rounded-md border px-3 py-2 ${isDarkMode ? "border-emerald-700/60 bg-emerald-950/30" : "border-emerald-200 bg-emerald-50"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Total Relief · {selectedReliefProgram?.name ?? "Promo Pajak"}
                </div>
                <div className="text-right text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                  {formatPlainAmount(totalRelief)}
                </div>
              </div>
              <div className={`rounded-md border px-3 py-2 ${isDarkMode ? "border-blue-500/50 bg-blue-950/30" : "border-blue-200 bg-blue-50"}`}>
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  Tagihan Setelah Relief
                </div>
                <div className="text-right text-base font-extrabold text-blue-700 dark:text-blue-300">
                  {formatPlainAmount(data.jumlah_tagihan_payable ?? data.jumlah_tagihan)}
                </div>
              </div>
            </div>
          ) : null}
        </section>

        <div className="flex flex-none items-center justify-end gap-2">
          {calculated && !isMasaPajakLebihDari11Tahun ? (
            <div className="relative">
              <button
                type="button"
                disabled={isPrinting}
                onClick={() => setPrintMenuOpen((open) => !open)}
                className="inline-flex min-w-[132px] items-center justify-center gap-1 rounded-md bg-blue-600 px-4 py-2 text-[12px] font-bold tracking-wider text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPrinting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    MENCETAK...
                  </>
                ) : (
                  <>
                    CETAK DATA
                    <ChevronDown size={14} />
                  </>
                )}
              </button>
              {printMenuOpen && (
                <div
                  className={`absolute right-0 bottom-full z-20 mb-1 min-w-[150px] overflow-hidden rounded-md border shadow-lg ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}
                >
                  {(["PDF", "XLSX", "DOC"] as const).map((format) => (
                    <button
                      key={format}
                      type="button"
                      onClick={() => {
                        setPrintMenuOpen(false);
                        handleCetak(format);
                      }}
                      className={`block w-full px-3 py-2 text-left text-[12px] font-bold tracking-widest ${isDarkMode ? "text-slate-100 hover:bg-slate-700" : "text-gray-800 hover:bg-gray-100"}`}
                    >
                      {format}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCalculate}
              disabled={isCalculating || !data}
              className="min-w-[132px] rounded-md bg-blue-600 px-4 py-2 text-[12px] font-bold tracking-wider text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCalculating ? "MEMPROSES..." : "LANJUTKAN"}
            </button>
          )}
          <button
            type="button"
            onClick={handleBack}
            className={`inline-flex min-w-[112px] items-center justify-center gap-1 rounded-md border px-4 py-2 text-[12px] font-bold tracking-wider shadow-sm transition ${isDarkMode ? "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700" : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"}`}
          >
            <ChevronLeft size={14} />
            KEMBALI
          </button>
        </div>
      </div>
    </div>
  );
};
