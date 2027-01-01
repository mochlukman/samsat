import { useEffect, useMemo, useState } from "react";
import { Calendar, ChevronLeft, Save } from "lucide-react";
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import {
  pendataanApi,
  type CalculateTaxResponseData,
  type MasaPajakDetailDTO,
  type PendataanFlowDTO,
  type PendataanHistoryDTO,
} from "../../../../Api/pendataan";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { getErrorMessage } from "../../../../shared/helpers";

type FormPendataanNavState = {
  kdflow?: string;
  isLuarWilayah?: boolean;
  isMatch?: boolean;
};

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

const asText = (value: unknown) =>
  typeof value === "string"
    ? value.trim()
    : value === null || value === undefined
      ? ""
      : String(value);

const toNumber = (value: number | string) =>
  typeof value === "number"
    ? value
    : Number(String(value).replace(/[^\d.-]/g, ""));

const formatIdr = (value: number | string) => {
  const numeric = toNumber(value);
  if (!Number.isFinite(numeric)) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(numeric);
};

const todayIso = () => {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const normalizeIsoDate = (value: unknown) => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
};

const isIsoDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

const formatSlashDate = (value: unknown) => {
  const raw = asText(value);
  if (!raw) return "-";

  const iso = normalizeIsoDate(raw);
  if (isIsoDate(iso)) {
    const [yyyy, mm, dd] = iso.split("-");
    return `${dd}/${mm}/${yyyy}`;
  }

  const dmy = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${dd}/${mm}/${yyyy}`;
  }

  const ymd = raw.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (ymd) {
    const [, yyyy, mm, dd] = ymd;
    return `${dd}/${mm}/${yyyy}`;
  }

  return raw;
};

const formatRange = (start?: string | null, end?: string | null) => {
  const left = start ? formatSlashDate(start) : "-";
  const right = end ? formatSlashDate(end) : "-";
  return `${left} s.d. ${right}`;
};

const addDaysIso = (startIso: string, days: number) => {
  const normalized = normalizeIsoDate(startIso);
  if (!isIsoDate(normalized)) return "";
  const date = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const addYearsIso = (startIso: string, years: number) => {
  const normalized = normalizeIsoDate(startIso);
  if (!isIsoDate(normalized)) return "";
  const date = new Date(`${normalized}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  date.setFullYear(date.getFullYear() + years);
  return date.toISOString().slice(0, 10);
};

const endOfDurationIso = (startIso: string, years: number) => {
  const endExclusive = addYearsIso(startIso, years);
  return endExclusive ? addDaysIso(endExclusive, -1) : "";
};

const resolveHistoryStatusLabel = (status: unknown) => {
  const raw = String(status ?? "").trim();
  if (!raw) return "-";
  const normalized = raw.toLowerCase();
  if (normalized === "terdata") return "Terdata";
  if (normalized === "skp") return "SKP";
  if (normalized === "skp_ketetapan") return "SKP Ketetapan";
  if (normalized === "kb") return "KB";
  return raw;
};

const isTerdataHistory = (row: PendataanHistoryDTO) => {
  const raw = String(row.status ?? "")
    .trim()
    .toLowerCase();
  return raw === "terdata" || raw === "1";
};

export const FormPendataan = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  const idwp = useMemo(() => Number(params.idwp), [params.idwp]);

  const navState = (location.state ?? {}) as FormPendataanNavState;
  const kdflow = typeof navState.kdflow === "string" ? navState.kdflow : "";
  const isLuarWilayah = navState.isLuarWilayah === true;
  const isMatch = navState.isMatch === true;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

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

  const showSuccess = (
    title: string,
    message: string,
    onConfirm?: (() => void) | null,
  ) => {
    setDialog({
      title,
      message,
      variant: "success",
      confirmText: "OK",
      onConfirm: onConfirm ?? null,
    });
  };

  const showError = (title: string, message: string) => {
    setDialog({
      title,
      message,
      variant: "error",
      confirmText: "OK",
      onConfirm: null,
    });
  };

  const [calc, setCalc] = useState<CalculateTaxResponseData | null>(null);
  const [history, setHistory] = useState<PendataanHistoryDTO[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [flowLabel, setFlowLabel] = useState("");

  const [masaAwal, setMasaAwal] = useState("");
  const [masaAkhir, setMasaAkhir] = useState("");
  const [durasiTahun, setDurasiTahun] = useState(1);
  const [tglPendataan, setTglPendataan] = useState(todayIso);
  const [masaInitializedFromTerdata, setMasaInitializedFromTerdata] =
    useState(false);

  const tarifBulan = useMemo(() => durasiTahun * 12, [durasiTahun]);

  useEffect(() => {
    if (!kdflow) {
      setFlowLabel("");
      return;
    }

    const controller = new AbortController();

    pendataanApi
      .flowList({ signal: controller.signal })
      .then((res) => {
        const items = (res.data ?? []) as PendataanFlowDTO[];
        const found = items.find((row) => row.kdflow === kdflow);
        setFlowLabel(found?.nmflow ?? "");
      })
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        setFlowLabel("");
      });

    return () => controller.abort();
  }, [kdflow]);

  useEffect(() => {
    if (!Number.isFinite(idwp) || !idwp) {
      setError("ID kendaraan tidak valid.");
      return;
    }
    if (!kdflow) {
      setError("Parameter pendataan belum dipilih.");
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const load = async () => {
      try {
        const res = await pendataanApi.calculateTax(
          {
            idwp,
            idwpdata: idwp,
            kdflow,
            is_luar_wilayah: isLuarWilayah,
            is_match: isMatch,
          },
          { signal: controller.signal },
        );
        setCalc(res.data);
      } catch (err: unknown) {
        if (isAbortError(err)) return;
        const message = getErrorMessage(err, "Gagal memuat data kendaraan.");
        setCalc(null);
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    void load();
    return () => controller.abort();
  }, [idwp, kdflow, isLuarWilayah, isMatch]);

  useEffect(() => {
    if (!Number.isFinite(idwp) || !idwp) return;
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError(null);

    pendataanApi
      .historyList(
        { id_wp: idwp, page: 1, limit: 10, sort: "masaakhir", order: "desc" },
        { signal: controller.signal },
      )
      .then((res) => setHistory(res.data?.items ?? []))
      .catch((err: unknown) => {
        if (isAbortError(err)) return;
        setHistory([]);
        setHistoryError(
          getErrorMessage(err, "Gagal memuat riwayat pendataan."),
        );
      })
      .finally(() => setHistoryLoading(false));

    return () => controller.abort();
  }, [idwp]);

  const reloadHistory = async () => {
    if (!Number.isFinite(idwp) || !idwp) return;
    const controller = new AbortController();
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await pendataanApi.historyList(
        { id_wp: idwp, page: 1, limit: 10, sort: "masaakhir", order: "desc" },
        { signal: controller.signal },
      );
      setHistory(res.data?.items ?? []);
    } catch (err: unknown) {
      if (isAbortError(err)) return;
      setHistory([]);
      setHistoryError(getErrorMessage(err, "Gagal memuat riwayat pendataan."));
    } finally {
      setHistoryLoading(false);
    }
  };

  const reloadCalculate = async () => {
    if (!Number.isFinite(idwp) || !idwp) return;
    if (!kdflow) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    try {
      const res = await pendataanApi.calculateTax(
        {
          idwp,
          idwpdata: idwp,
          kdflow,
          is_luar_wilayah: isLuarWilayah,
          is_match: isMatch,
        },
        { signal: controller.signal },
      );
      setCalc(res.data);
    } catch (err: unknown) {
      if (isAbortError(err)) return;
      setCalc(null);
      setError(getErrorMessage(err, "Gagal memuat perhitungan pajak."));
    } finally {
      setLoading(false);
    }
  };

  const lastTerdataMasaAkhir = useMemo(() => {
    const terdata = history.filter(isTerdataHistory);
    const dates = terdata
      .map((h) => normalizeIsoDate(h.masaakhir))
      .filter((v) => isIsoDate(v))
      .sort();
    return dates.length ? dates[dates.length - 1] : "";
  }, [history]);

  const sortedHistory = useMemo(() => {
    const items = [...history];
    items.sort((a, b) => {
      const aAkhir = normalizeIsoDate(a.masaakhir);
      const bAkhir = normalizeIsoDate(b.masaakhir);
      if (aAkhir && bAkhir && aAkhir !== bAkhir)
        return bAkhir.localeCompare(aAkhir);

      const aTgl = normalizeIsoDate(a.tglpendataan);
      const bTgl = normalizeIsoDate(b.tglpendataan);
      if (aTgl && bTgl && aTgl !== bTgl) return bTgl.localeCompare(aTgl);

      return (b.idpendataan ?? 0) - (a.idpendataan ?? 0);
    });
    return items;
  }, [history]);

  const masaAwalMin = useMemo(() => {
    const fallback =
      normalizeIsoDate(calc?.masa_pajak?.[0]?.awal) ||
      normalizeIsoDate(calc?.awalskp) ||
      normalizeIsoDate(calc?.tglstnk);
    return isIsoDate(fallback) ? fallback : "";
  }, [calc]);

  useEffect(() => {
    if (!masaAwalMin) return;
    setMasaAwal((prev) => (!prev || prev < masaAwalMin ? masaAwalMin : prev));
  }, [masaAwalMin]);

  useEffect(() => {
    if (!lastTerdataMasaAkhir) return;
    if (masaInitializedFromTerdata) return;
    const base = normalizeIsoDate(lastTerdataMasaAkhir);
    const resolved =
      masaAwalMin && base && base < masaAwalMin ? masaAwalMin : base;
    setMasaAwal(resolved);
    setMasaAkhir(endOfDurationIso(resolved, durasiTahun));
    setMasaInitializedFromTerdata(true);
  }, [
    lastTerdataMasaAkhir,
    durasiTahun,
    masaInitializedFromTerdata,
    masaAwalMin,
  ]);

  useEffect(() => {
    if (masaInitializedFromTerdata) return;
    if (masaAwal) return;
    const base =
      normalizeIsoDate(calc?.akhirskp) || normalizeIsoDate(calc?.awalskp);
    if (!base) return;
    const resolved =
      masaAwalMin && base && base < masaAwalMin ? masaAwalMin : base;
    setMasaAwal(resolved);
    setMasaAkhir(endOfDurationIso(resolved, durasiTahun));
  }, [calc, durasiTahun, masaAwal, masaInitializedFromTerdata]);

  useEffect(() => {
    if (!masaAwal) return;
    const next = endOfDurationIso(masaAwal, durasiTahun);
    if (!next) return;
    setMasaAkhir(next);
  }, [masaAwal, durasiTahun]);

  const kodeRekeningPkb = useMemo(() => {
    if (!calc) return "-";
    if (calc.kdrek) {
      const label = calc.nmjnspendapatan ? ` - ${calc.nmjnspendapatan}` : "";
      return `${calc.kdrek}${label}`;
    }
    const raw = calc as unknown as Record<string, unknown>;
    const candidates = [
      raw.kode_rekening_pkb,
      raw.kd_rekening_pkb,
      raw.kdrekening_pkb,
      raw.kdrekpkb,
      raw.kode_rekening,
    ];
    const found = candidates.map(asText).find((v) => v);
    return found || "-";
  }, [calc]);

  const dataKendaraanRingkas = useMemo(() => {
    const d = calc?.data_kendaraan;
    if (!d) return "-";

    const parts = [
      d.jnskend ? `Jenis: ${d.jnskend}` : null,
      d.cylinder !== null && d.cylinder !== undefined
        ? `CC: ${d.cylinder}`
        : null,
      d.tahunbuat ? `Tahun: ${d.tahunbuat}` : null,
      d.warna ? `Warna: ${d.warna}` : null,
      d.bbm ? `BBM: ${d.bbm}` : null,
      d.kendke !== null && d.kendke !== undefined
        ? `Kendaraan ke-${d.kendke}`
        : null,
      d.guna ? `Fungsi: ${d.guna}` : null,
    ].filter(Boolean);

    return parts.length ? parts.join(" • ") : "-";
  }, [calc]);

  const saveDisabled = !calc || loading || isSaving;

  const handleSave = async () => {
    if (!calc) return;
    try {
      if (isSaving) return;
      setIsSaving(true);
      setError(null);

      const awalTerpilih = normalizeIsoDate(masaAwal) || masaAwalMin;
      const akhirTerpilih = endOfDurationIso(awalTerpilih, durasiTahun);

      if (!awalTerpilih || !akhirTerpilih) {
        showError("Gagal", "Masa pajak belum valid.");
        return;
      }

      if (masaAwalMin && awalTerpilih < masaAwalMin) {
        showError(
          "Gagal",
          `Masa pajak awal tidak boleh sebelum ${formatSlashDate(masaAwalMin)}.`,
        );
        return;
      }

      const masa_pajak_details: MasaPajakDetailDTO[] = [
        {
          awal: awalTerpilih,
          akhir: akhirTerpilih,
          pajak: calc.total_pajak,
          denda: calc.total_denda,
          status: "Terdata",
        },
      ];

      await pendataanApi.save({
        idwp,
        idwpdata: idwp,
        kdflow,
        spt: calc.spt,
        is_luar_wilayah: isLuarWilayah,
        masa_pajak_details,
      });
      showSuccess("Berhasil", "Pendataan berhasil disimpan.");

      try {
        const refreshed = await pendataanApi.historyList({
          id_wp: idwp,
          page: 1,
          limit: 10,
        });
        setHistory(refreshed.data?.items ?? []);
      } catch {
        const awal = masa_pajak_details[0]?.awal ?? masaAwal;
        const akhir =
          masa_pajak_details[masa_pajak_details.length - 1]?.akhir ?? masaAkhir;
        const tarifpjk = calc.total_pajak;
        setHistory((prev) => [
          {
            idpendataan: Date.now(),
            spt: calc.spt,
            idwpdata: idwp,
            tglpendataan: tglPendataan,
            masaawal: awal,
            masaakhir: akhir,
            tarifpjk,
            kdflow,
            status: "1",
          },
          ...prev,
        ]);
      }

      setMasaAwal("");
      setMasaAkhir("");
      setMasaInitializedFromTerdata(false);

      await Promise.allSettled([reloadHistory(), reloadCalculate()]);
    } catch (err: unknown) {
      showError("Gagal", getErrorMessage(err, "Gagal menyimpan pendataan."));
    } finally {
      setIsSaving(false);
    }
  };

  const labelClass = `text-xs font-bold ${isDarkMode ? "text-gray-300" : "text-gray-600"}`;
  const helpTextClass = `mt-1 text-[11px] leading-relaxed ${
    isDarkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const inputClass = `w-full px-3 py-2 rounded-md border text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:opacity-70 disabled:cursor-not-allowed ${
    isDarkMode
      ? "bg-slate-900 border-slate-700 text-white placeholder:text-gray-500 focus:border-blue-400"
      : "bg-white border-gray-300 text-gray-800 placeholder:text-gray-400 focus:border-blue-500"
  }`;
  const calendarIconClass = `absolute left-3 top-1/2 -translate-y-1/2 ${
    isDarkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const badgeClass = `inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
    isDarkMode
      ? "border-slate-700 bg-slate-900/40 text-gray-200"
      : "border-gray-200 bg-gray-50 text-gray-700"
  }`;

  const buttonSecondaryClass = `inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold transition-colors ${
    isDarkMode
      ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
  }`;

  const buttonPrimaryClass =
    "inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60";

  return (
    <div className="space-y-6">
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
          const action = dialog?.onConfirm;
          if (action) action();
          else closeDialog();
        }}
      />
      <SavingOverlay
        open={isSaving}
        isDarkMode={isDarkMode}
        label="Menyimpan pendataan..."
      />

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className={buttonSecondaryClass}
        >
          <ChevronLeft size={18} /> Kembali
        </button>
      </div>

      {/* <div className="flex flex-wrap gap-2">
        <span className={badgeClass}>Flow: {flowLabel || '-'}</span>
        <span className={badgeClass}>Luar wilayah: {isLuarWilayah ? 'Ya' : 'Tidak'}</span>
        <span className={badgeClass}>Match: {isMatch ? 'Ya' : 'Tidak'}</span>
      </div> */}

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <SectionCard
        title="Informasi Kendaraan & Pemilik"
        subtitle={
          <div className="flex flex-wrap gap-2">
            <span className={badgeClass}>Flow: {flowLabel || "-"}</span>
            <span className={badgeClass}>
              Luar wilayah: {isLuarWilayah ? "Ya" : "Tidak"}
            </span>
          </div>
        }
        isDarkMode={isDarkMode}
      >
        {loading && !calc ? (
          <div
            className={`h-16 w-full rounded ${isDarkMode ? "bg-slate-700/70" : "bg-slate-200"} animate-pulse`}
          />
        ) : null}

        {calc ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  No. Polisi
                </span>
                <span
                  className={`font-mono font-bold ${isDarkMode ? "text-white" : "text-slate-900"}`}
                >
                  {asText(calc.nopol) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Data Kendaraan
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {dataKendaraanRingkas}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Nama Pemilik
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(calc.namabadan) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Alamat Pemilik
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(calc.alamat) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Kode Rekening
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {kodeRekeningPkb}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Rangka | Mesin
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(calc.norangka) || "-"} | {asText(calc.nomesin) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  BPKB | STNK
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(calc.nobpkb) || "-"} | {asText(calc.nostnkb) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pajak Terakhir
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatRange(calc.awalskp, calc.akhirskp)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  SKP Terakhir
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(calc.lastskp) || "-"} •{" "}
                  {formatSlashDate(calc.akhirskp)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Masa Berlaku STNK
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatRange(calc.tglstnk, calc.sdstnk)}
                </span>
              </div>
            </div>
          </div>
        ) : null}
      </SectionCard>

      <SectionCard title="Masa Pajak & Pendataan" isDarkMode={isDarkMode}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div
            className={`rounded-lg border p-4 ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}
          >
            <div
              className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-gray-800"}`}
            >
              Masa Pajak
            </div>
            <p className={helpTextClass}>
              Pilih masa awal, masa akhir akan dihitung otomatis berdasarkan
              durasi.
              {masaAwalMin
                ? ` Minimal mulai ${formatSlashDate(masaAwalMin)}.`
                : null}
            </p>

            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Masa Pajak (Awal)</label>
                <div className="relative mt-1">
                  <Calendar className={calendarIconClass} size={16} />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={masaAwal}
                    min={masaAwalMin || undefined}
                    onChange={(e) => {
                      const next = e.target.value;
                      const clamped =
                        masaAwalMin && next && next < masaAwalMin
                          ? masaAwalMin
                          : next;
                      setMasaAwal(clamped);
                      setMasaInitializedFromTerdata(true);
                    }}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Masa Pajak (Akhir)</label>
                <div className="relative mt-1">
                  <Calendar className={calendarIconClass} size={16} />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={masaAkhir}
                    min={masaAwal || masaAwalMin || undefined}
                    disabled
                  />
                </div>
                <p className={helpTextClass}>
                  Otomatis mengikuti masa awal + durasi.
                </p>
              </div>

              <div className="md:col-span-2">
                <label className={labelClass}>Durasi</label>
                <select
                  value={durasiTahun}
                  onChange={(e) => setDurasiTahun(Number(e.target.value))}
                  className={`mt-1 ${inputClass}`}
                >
                  <option value={1}>1 tahun</option>
                  <option value={2}>2 tahun</option>
                  <option value={3}>3 tahun</option>
                  <option value={4}>4 tahun</option>
                  <option value={5}>5 tahun</option>
                </select>
              </div>
            </div>
          </div>

          <div
            className={`rounded-lg border p-4 ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}
          >
            <div
              className={`text-sm font-bold ${isDarkMode ? "text-white" : "text-gray-800"}`}
            >
              Pendataan
            </div>
            <p className={helpTextClass}>
              Tanggal pendataan default hari ini, bisa kamu ubah bila perlu.
            </p>

            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tanggal Pendataan</label>
                <div className="relative mt-1">
                  <Calendar className={calendarIconClass} size={16} />
                  <input
                    type="date"
                    className={`${inputClass} pl-10`}
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    value={tglPendataan}
                    onChange={(e) => setTglPendataan(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Perhitungan Tarif</label>
                <div
                  className={`mt-1 px-3 py-2 rounded-md border text-sm font-semibold ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-white border-gray-300 text-gray-800"
                  }`}
                >
                  {tarifBulan} bulan ({durasiTahun} tahun)
                </div>
                <p className={helpTextClass}>
                  Mengikuti durasi yang kamu pilih.
                </p>
              </div>
            </div>
            <div
              className={`mt-4 pt-4 border-t ${isDarkMode ? "border-slate-700" : "border-gray-100"} flex justify-end`}
            >
              <button
                type="button"
                disabled={saveDisabled}
                onClick={() => void handleSave()}
                className={buttonPrimaryClass}
              >
                <Save size={16} /> Simpan
              </button>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* <div className="mt-6">
          <div className={`text-sm font-bold ${isDarkMode ? 'text-white' : 'text-gray-800'}`}>
            Masa Pajak (Pembayaran Terakhir)
          </div>
          <div className={`mt-1 text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            Data ini bisa 1 tahun atau lebih (telat/nunggak).
          </div>

          <div
            className={`mt-3 overflow-x-auto rounded-lg border ${
              isDarkMode ? 'border-slate-700' : 'border-gray-200'
            }`}
          >
            <table className="min-w-[720px] w-full text-left">
              <thead
                className={`text-xs uppercase font-bold ${
                  isDarkMode
                    ? 'bg-slate-700 text-gray-300'
                    : 'bg-gray-50 text-gray-500'
                } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
              >
                <tr>
                  <th className="px-6 py-3">Awal</th>
                  <th className="px-6 py-3">Akhir</th>
                  <th className="px-6 py-3">Pajak</th>
                  <th className="px-6 py-3">Denda</th>
                  <th className="px-6 py-3">Status</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}
              >
                {(calc?.masa_pajak ?? []).length ? (
                  (calc?.masa_pajak ?? []).map((row, idx) => (
                    <tr
                      key={`${row.awal}-${row.akhir}-${idx}`}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{row.awal}</td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{row.akhir}</td>
                      <td className={`px-6 py-4 text-xs font-semibold ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {formatIdr(row.pajak)}
                      </td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{formatIdr(row.denda ?? 0)}</td>
                      <td className={`px-6 py-4 text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>{row.status ?? '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className={`px-6 py-6 text-sm text-center ${isDarkMode ? 'text-gray-300' : 'text-gray-500'}`}
                    >
                      Tidak ada data masa pajak.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {calc ? (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                <div className={labelClass}>Total Pajak</div>
                <div className="mt-1 font-bold">{formatIdr(calc.total_pajak)}</div>
              </div>
              <div className={`text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                <div className={labelClass}>Total Denda</div>
                <div className="mt-1 font-bold">{formatIdr(calc.total_denda)}</div>
              </div>
              <div className={`text-sm ${isDarkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                <div className={labelClass}>Grand Total</div>
                <div className="mt-1 font-extrabold">{formatIdr(calc.grand_total)}</div>
              </div>
            </div>
          ) : null}
        </div> */}

      <SectionCard title="Riwayat Pendataan" isDarkMode={isDarkMode} noPadding>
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
                <th className="px-6 py-3">Awal</th>
                <th className="px-6 py-3">Akhir</th>
                <th className="px-6 py-3">Pajak</th>
                <th className="px-6 py-3">Pendataan</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {historyLoading ? (
                <tr>
                  <td
                    colSpan={5}
                    className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                  >
                    Memuat riwayat pendataan...
                  </td>
                </tr>
              ) : history.length ? (
                sortedHistory.map((row, idx) => (
                  <tr
                    key={row.idpendataan}
                    className={`${
                      idx % 2 === 0
                        ? isDarkMode
                          ? "bg-slate-900/10"
                          : "bg-white"
                        : isDarkMode
                          ? "bg-slate-900/20"
                          : "bg-gray-50/40"
                    } hover:${isDarkMode ? "bg-slate-700/60" : "bg-gray-100/60"} transition-colors`}
                  >
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {formatSlashDate(row.masaawal)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {formatSlashDate(row.masaakhir)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs font-semibold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                    >
                      {formatIdr(row.tarifpjk)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      {formatSlashDate(row.tglpendataan)}
                    </td>
                    <td
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold border ${
                          isTerdataHistory(row)
                            ? isDarkMode
                              ? "border-emerald-900/60 bg-emerald-950/40 text-emerald-200"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : isDarkMode
                              ? "border-slate-700 bg-slate-900/40 text-gray-200"
                              : "border-gray-200 bg-gray-50 text-gray-700"
                        }`}
                      >
                        {resolveHistoryStatusLabel(row.status)}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={5}
                    className={`px-6 py-6 text-sm text-center ${isDarkMode ? "text-gray-300" : "text-gray-500"}`}
                  >
                    {historyError ?? "Belum ada riwayat pendataan."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
