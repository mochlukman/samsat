import { Calculator, ChevronLeft, Save } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ketetapanApi,
  type KetetapanDetailDTO,
} from "../../../../Api/ketetapan";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

const isAbortError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: unknown }).name === "AbortError";

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan.";
};

const asText = (value: unknown) => String(value ?? "").trim();

const joinParts = (parts: Array<string | null | undefined>) =>
  parts
    .map((v) => asText(v))
    .filter(Boolean)
    .join(" | ");

const formatDateCell = (value: string | null | undefined) => {
  const trimmed = asText(value);
  if (!trimmed) return "-";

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

const toDigitsOnly = (value: unknown) => asText(value).replace(/[^\d]/g, "");

const toIdrIntegerDigitsFromApi = (value: unknown) => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(Math.trunc(value));
  }

  const raw = asText(value);
  if (!raw) return "";

  if (/^\d+\.\d+$/.test(raw)) return raw.split(".")[0] ?? "";
  if (/^\d+,\d+$/.test(raw)) return raw.split(",")[0] ?? "";

  return toDigitsOnly(raw);
};

const formatRupiah = (value: unknown) => {
  const digits = toDigitsOnly(value);
  if (!digits) return "-";
  const numeric = Number(digits);
  if (!Number.isFinite(numeric)) return "-";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(numeric);
};

const formatRupiahOrText = (value: unknown) => {
  const raw = asText(value);
  if (!raw) return "-";
  const digits = toDigitsOnly(raw);
  return digits ? formatRupiah(digits) : raw;
};

const toLocalDateTimeInputValue = (date: Date) => {
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 16);
};

const isoToLocalDateTimeInputValue = (iso: string | null | undefined) => {
  const raw = asText(iso);
  if (!raw) return "";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";
  return toLocalDateTimeInputValue(parsed);
};

const localDateTimeInputValueToIso = (value: string) => {
  const raw = asText(value);
  if (!raw) return new Date().toISOString();
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
};

export const FormKetetapanEdit = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idpenetapan } = useParams<{ idpenetapan: string }>();
  const [searchParams] = useSearchParams();

  const parsedId = useMemo(() => {
    const id = Number(idpenetapan);
    return Number.isFinite(id) ? id : null;
  }, [idpenetapan]);

  const backToList = () => {
    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
    );
    navigate(`/transaksi/transaksi-ketetapan?page=${page}`);
  };

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<KetetapanDetailDTO | null>(null);
  const [dendaRaw, setDendaRaw] = useState("");
  const [tglDenda, setTglDenda] = useState(() =>
    toLocalDateTimeInputValue(new Date()),
  );
  const [keterangan, setKeterangan] = useState("");
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const calculationRequest = useRef<AbortController | null>(null);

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

  const infoLabelClass = isDarkMode ? "text-slate-400" : "text-slate-500";
  const infoValueClass = isDarkMode ? "text-slate-100" : "text-slate-900";

  const inputClass = `w-full px-3 py-2 rounded-md border text-sm outline-none transition-colors focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "bg-slate-900 border-slate-700 text-white placeholder:text-slate-500"
      : "bg-white border-gray-200 text-gray-700 placeholder:text-gray-400"
  }`;

  useEffect(() => {
    if (!parsedId) {
      setError("ID ketetapan tidak valid.");
      return;
    }

    const controller = new AbortController();
    let isMounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setCalculating(false);
        setError(null);

        const result = await ketetapanApi.detail(parsedId, {
          signal: controller.signal,
        });
        if (!isMounted) return;

        if (
          String(result.status ?? "").toLowerCase() !== "success" ||
          !result.data
        ) {
          setError(result.message ?? "Gagal memuat detail ketetapan.");
          setDetail(null);
          return;
        }

        setDetail(result.data);
        setDendaRaw(toIdrIntegerDigitsFromApi(result.data.denda));
        setTglDenda(
          isoToLocalDateTimeInputValue(result.data.tgldenda) ||
            toLocalDateTimeInputValue(new Date()),
        );
        setKeterangan(asText(result.data.keterangan));
      } catch (err) {
        if (!isMounted || controller.signal.aborted || isAbortError(err))
          return;
        console.error("[API Error] Gagal memuat detail ketetapan:", err);
        setError(
          "Gagal memuat data dari server. Coba refresh atau periksa koneksi/API.",
        );
        setDetail(null);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void load();

    return () => {
      isMounted = false;
      controller.abort();
      calculationRequest.current?.abort();
      calculationRequest.current = null;
    };
  }, [parsedId]);

  const kendaraanSummary = useMemo(() => {
    const dk = detail?.data_kendaraan;
    const safe =
      dk && typeof dk === "object" ? (dk as Record<string, unknown>) : {};
    const cylinderRaw = safe.cylinder;
    const cylinder =
      typeof cylinderRaw === "number" && Number.isFinite(cylinderRaw)
        ? `${cylinderRaw} CC`
        : asText(cylinderRaw);

    return (
      joinParts([
        asText(safe.jnskendid),
        asText(safe.jnskend),
        cylinder,
        asText(safe.tahunbuat),
        asText(safe.warna),
        asText(safe.bbm),
        asText(safe.merk),
        asText(safe.tipe),
      ]) || "-"
    );
  }, [detail?.data_kendaraan]);

  const checkFineDate = () => {
    if (tglDenda && (!detail?.tgljatuhtempo || tglDenda.slice(0, 10) >= detail.tgljatuhtempo.slice(0, 10))) return true;
    setDialog({
      title: "Tanggal denda tidak valid",
      message: "Tanggal denda wajib diisi dan tidak boleh sebelum jatuh tempo.",
      variant: "warning",
      onConfirm: closeDialog,
    });
    return false;
  };

  const handleCalculate = async () => {
    if (!parsedId || calculationRequest.current || !checkFineDate()) return;

    const controller = new AbortController();
    calculationRequest.current = controller;
    setCalculating(true);
    try {
      const result = await ketetapanApi.calculateDenda(parsedId, tglDenda.slice(0, 10), {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (result.status !== "success" || !result.data) {
        throw new Error(result.message ?? "Gagal menghitung denda.");
      }
      setDendaRaw(toIdrIntegerDigitsFromApi(result.data.denda));
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      setDialog({
        title: "Gagal menghitung denda",
        message: getErrorMessage(err),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      if (calculationRequest.current === controller) {
        calculationRequest.current = null;
        setCalculating(false);
      }
    }
  };

  const performSave = async () => {
    if (!parsedId) return;

    try {
      setSaving(true);
      await ketetapanApi.updateDenda(parsedId, {
        denda: Number(dendaRaw || 0),
        tgldenda: localDateTimeInputValueToIso(tglDenda),
        keterangan: asText(keterangan) ? asText(keterangan) : null,
      });

      setDialog({
        title: "Berhasil disimpan",
        message: "Data denda berhasil disimpan.",
        variant: "success",
        confirmText: "Kembali",
        onConfirm: () => {
          closeDialog();
          backToList();
        },
      });
    } catch (err) {
      console.error("[API Error] Gagal simpan denda:", err);
      setDialog({
        title: "Gagal menyimpan",
        message: getErrorMessage(err),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = () => {
    if (Number(dendaRaw) > 0 && !checkFineDate()) return;
    setDialog({
      title: "Konfirmasi",
      message: "Simpan perubahan data denda?",
      variant: "warning",
      showCancel: true,
      confirmText: "Simpan",
      cancelText: "Batal",
      onConfirm: () => {
        closeDialog();
        void performSave();
      },
    });
  };

  return (
    <div className="space-y-6">
      <SavingOverlay
        open={saving}
        isDarkMode={isDarkMode}
        label="Menyimpan denda..."
      />

      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        confirmText={dialog?.confirmText}
        cancelText={dialog?.cancelText}
        showCancel={dialog?.showCancel}
        onClose={closeDialog}
        onConfirm={() => {
          const handler = dialog?.onConfirm;
          if (handler) handler();
          else closeDialog();
        }}
      />

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={backToList}
          className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold transition-colors ${
            isDarkMode
              ? "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
              : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          <ChevronLeft size={18} /> Kembali
        </button>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <SectionCard
        title="Informasi Kendaraan & Pemilik"
        subtitle={detail?.nopol ? `Nopol: ${detail.nopol}` : undefined}
        isDarkMode={isDarkMode}
      >
        {loading ? (
          <div
            className={`h-16 w-full rounded ${
              isDarkMode ? "bg-slate-700/70" : "bg-slate-200"
            } animate-pulse`}
          />
        ) : detail ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>No. Polisi</span>
                <span
                  className={`font-mono font-bold ${
                    isDarkMode ? "text-white" : "text-slate-900"
                  }`}
                >
                  {detail.nopol ?? "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Data Kendaraan</span>
                <span className={infoValueClass}>
                  {kendaraanSummary || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Nama Pemilik</span>
                <span className={infoValueClass}>{detail.pemilik ?? "-"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Alamat Pemilik</span>
                <span className={infoValueClass}>{detail.alamat ?? "-"}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Kode Rekening</span>
                <span className={infoValueClass}>
                  {joinParts([
                    detail.kdrek ?? detail.kdflow,
                    detail.nmjnspendapatan ?? detail.nmflow,
                  ]) || "-"}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Rangka | Mesin</span>
                <span className={infoValueClass}>
                  {joinParts([detail.norangka, detail.nomesin]) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>BPKB | STNK</span>
                <span className={infoValueClass}>
                  {joinParts([detail.nobpkb, detail.nostnk]) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Ketetapan Pokok</span>
                <span className={infoValueClass}>
                  {formatRupiah(detail.tarifpajak)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Pembayaran</span>
                <span className={infoValueClass}>
                  {formatRupiahOrText(detail.statbayar)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div
            className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
          >
            Data tidak tersedia.
          </div>
        )}
      </SectionCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SectionCard title="Dokumen & Waktu" isDarkMode={isDarkMode}>
          {loading ? (
            <div
              className={`h-16 w-full rounded ${
                isDarkMode ? "bg-slate-700/70" : "bg-slate-200"
              } animate-pulse`}
            />
          ) : detail ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Nomor SKP</span>
                <span className={infoValueClass}>
                  {detail.idkohir ?? "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Masa Pajak</span>
                <span className={infoValueClass}>
                  {detail.masaawal || detail.masaakhir
                    ? `${formatDateCell(detail.masaawal)} s.d. ${formatDateCell(detail.masaakhir)}`
                    : "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Tanggal Penetapan</span>
                <span className={infoValueClass}>
                  {formatDateCell(detail.tglpenetapan)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Penetapan Oleh</span>
                <span className={infoValueClass}>
                  {detail.user_penetapan ?? "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className={infoLabelClass}>Jatuh Tempo</span>
                <span className={infoValueClass}>
                  {formatDateCell(detail.tgljatuhtempo)}
                </span>
              </div>
            </div>
          ) : (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
            >
              Data tidak tersedia.
            </div>
          )}
        </SectionCard>

        <SectionCard title="Denda" isDarkMode={isDarkMode}>
          {loading ? (
            <div
              className={`h-16 w-full rounded ${
                isDarkMode ? "bg-slate-700/70" : "bg-slate-200"
              } animate-pulse`}
            />
          ) : detail ? (
            <div>
              <label
                className={`text-xs font-bold ${
                  isDarkMode ? "text-gray-300" : "text-gray-600"
                }`}
              >
                Nominal Denda
              </label>
              <input
                className={`mt-1 ${inputClass}`}
                value={dendaRaw ? formatRupiah(dendaRaw) : ""}
                onChange={(event) =>
                  setDendaRaw(toDigitsOnly(event.target.value))
                }
                placeholder="Masukkan denda"
                inputMode="numeric"
                disabled={calculating}
              />

              <label
                className={`mt-4 block text-xs font-bold ${
                  isDarkMode ? "text-gray-300" : "text-gray-600"
                }`}
              >
                Tanggal Denda
              </label>
              <input
                type="datetime-local"
                className={`mt-1 ${inputClass}`}
                style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                value={tglDenda}
                onChange={(event) => setTglDenda(event.target.value)}
                disabled={calculating}
              />

              <label
                className={`mt-4 block text-xs font-bold ${
                  isDarkMode ? "text-gray-300" : "text-gray-600"
                }`}
              >
                Keterangan
              </label>
              <textarea
                className={`mt-1 ${inputClass}`}
                rows={3}
                value={keterangan}
                onChange={(event) => setKeterangan(event.target.value)}
                placeholder="Keterangan denda..."
              />

              <p
                className={`mt-1 text-[11px] ${isDarkMode ? "text-gray-400" : "text-gray-500"}`}
              >
                Klik Simpan untuk memperbarui nilai denda.
              </p>
            </div>
          ) : (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
            >
              Data tidak tersedia.
            </div>
          )}

          <div
            className={`mt-4 pt-4 border-t ${isDarkMode ? "border-slate-700" : "border-gray-100"} flex flex-wrap justify-end gap-2`}
          >
            <button
              type="button"
              onClick={() => void handleCalculate()}
              disabled={!detail || loading || !tglDenda || calculating || saving}
              className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold disabled:opacity-60 ${
                isDarkMode
                  ? "border-slate-700 text-slate-200 hover:bg-slate-800"
                  : "border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Calculator size={16} /> {calculating ? "Menghitung..." : "Hitung Denda"}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!detail || loading || calculating || saving}
              className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <Save size={16} /> {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
};
