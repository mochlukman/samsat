import { ChevronLeft, Save, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  penetapanApi,
  type DeletePendataanRequest,
  type PenetapanDetailDTO,
  type PenetapanPendingDTO,
  type ProcessPenetapanResponseData,
} from "../../../../Api/penetapan";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

type FormPenetapanNavState = {
  penetapan?: PenetapanPendingDTO;
  idpendataan?: number;
  idwpdata?: number;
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

const formatIdr = (value: number | string | null | undefined) => {
  const numeric = toNumber(value ?? 0);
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

const formatDateDisplay = (value?: string | null) => {
  const iso = normalizeIsoDate(value);
  if (!iso) return value ? value : "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
};

const buildVehicleLabel = (payload: PenetapanDetailDTO["data_kendaraan"]) => {
  const data = (payload ?? {}) as Record<string, unknown>;
  const parts: string[] = [];
  const push = (value: unknown) => {
    const text = asText(value);
    if (text) parts.push(text);
  };
  push(data.jnskendid);
  push(data.cylinder ? `${asText(data.cylinder)} CC` : "");
  push(data.tahunbuat);
  push(data.warna);
  push(data.bbm);
  push(data.merk);
  push(data.tipe);
  return parts.length ? parts.join(" / ") : "-";
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan.";
};

export const FormPenetapan = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();

  const navState = (location.state ?? {}) as FormPenetapanNavState;

  const idpendataan = useMemo(() => {
    if (
      typeof navState.idpendataan === "number" &&
      Number.isFinite(navState.idpendataan)
    ) {
      return navState.idpendataan;
    }
    const fromRow = navState.penetapan?.idpendataan;
    return typeof fromRow === "number" && Number.isFinite(fromRow)
      ? fromRow
      : null;
  }, [navState.idpendataan, navState.penetapan?.idpendataan]);

  const [loading, setLoading] = useState(false);
  const [operation, setOperation] = useState<"process" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [loadedDetail, setLoadedDetail] = useState<{
    requestedId: number;
    data: PenetapanDetailDTO;
  } | null>(null);
  const detail =
    loadedDetail?.requestedId === idpendataan ? loadedDetail.data : null;
  const [dueDate, setDueDate] = useState("");
  const [tglPenetapan, setTglPenetapan] = useState(todayIso());

  const [dialog, setDialog] = useState<null | {
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
    showCancel?: boolean;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: (() => void) | null;
    onClose?: () => void;
  }>(null);

  const closeDialog = () => setDialog(null);

  useEffect(() => {
    if (!idpendataan) {
      setLoading(false);
      setLoadedDetail(null);
      setError(
        "Data penetapan belum dipilih. Silakan kembali ke daftar penetapan dan klik Proses.",
      );
      return;
    }

    const controller = new AbortController();
    const auth = getStoredAuth();

    setLoading(true);
    setError(null);
    setLoadedDetail(null);

    penetapanApi
      .detail(idpendataan, {
        auth: auth ?? undefined,
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        const data = res.data;
        setLoadedDetail({ requestedId: idpendataan, data });
        setDueDate(normalizeIsoDate(data?.pendataan?.jatuhtempo));
        const pendataanDate = normalizeIsoDate(data?.pendataan?.tglpendataan);
        setTglPenetapan((prev) => (prev ? prev : pendataanDate || todayIso()));
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setLoadedDetail(null);
        setError(getErrorMessage(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [idpendataan]);

  const pendataan = detail?.pendataan ?? null;
  const pajakPokok = detail?.pajakpokok ?? null;
  const pajakProvinsi = detail?.pajakprovinsi ?? null;

  const handleProses = async () => {
    if (!detail || operation) return;

    const pendataanDetail = detail.pendataan;
    if (!pendataanDetail) {
      setDialog({
        title: "Data belum lengkap",
        message:
          "Detail pendataan tidak ditemukan. Tidak bisa memproses penetapan.",
        variant: "warning",
        onConfirm: closeDialog,
      });
      return;
    }

    if (!detail.pajakprovinsi || !detail.pajakpokok) {
      setDialog({
        title: "Data belum lengkap",
        message: "Detail pajak belum tersedia. Tidak bisa memproses penetapan.",
        variant: "warning",
        onConfirm: closeDialog,
      });
      return;
    }

    const normalizedPenetapan = normalizeIsoDate(tglPenetapan) || todayIso();
    const normalizedJatuhTempo = dueDate;
    if (!normalizedJatuhTempo || normalizedPenetapan > todayIso() || normalizedJatuhTempo < normalizedPenetapan) {
      setDialog({
        title: "Data belum lengkap",
        message: "Tanggal penetapan tidak boleh setelah hari ini atau jatuh tempo.",
        variant: "warning",
        onConfirm: closeDialog,
      });
      return;
    }

    setOperation("process");
    setError(null);

    const auth = getStoredAuth();

    try {
      const res = await penetapanApi.process(
        {
          idpendataan: detail.idpendataan,
          idwpdata: detail.idwpdata,
          tglpenetapan: normalizedPenetapan,
          tgljatuhtempo: normalizedJatuhTempo,
          pajakprovinsi: detail.pajakprovinsi,
          pajakpokok: detail.pajakpokok,
        },
        { auth: auth ?? undefined },
      );

      const data = res.data as ProcessPenetapanResponseData;
      setDialog({
        title: "Berhasil diproses",
        message: `Id. Kohir: ${asText(data?.idkohir) || "-"}`,
        variant: "success",
        confirmText: "Kembali",
        onConfirm: () => {
          closeDialog();
          navigate(-1);
        },
      });
    } catch (err: unknown) {
      setDialog({
        title: "Gagal memproses",
        message: getErrorMessage(err),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setOperation(null);
    }
  };

  const handleDeletePendataan = async (payload: DeletePendataanRequest) => {
    setOperation("delete");
    setError(null);

    try {
      const auth = getStoredAuth();
      const res = await penetapanApi.deletePendataan(payload, {
        auth: auth ?? undefined,
      });
      setLoadedDetail(null);
      setDialog({
        title: "Data pendataan dihapus",
        message: res.message ?? "Data pendataan berhasil dihapus.",
        variant: "success",
        confirmText: "Kembali",
        onClose: () => {
          closeDialog();
          navigate(-1);
        },
      });
    } catch (err: unknown) {
      setDialog({
        title: "Gagal menghapus data pendataan",
        message: getErrorMessage(err),
        variant: "error",
      });
    } finally {
      setOperation(null);
    }
  };

  const confirmDeletePendataan = () => {
    if (!detail || operation) return;

    const { nopol, idpendataan } = detail;
    setDialog({
      title: "Hapus data pendataan?",
      message: `Semua SPT yang masih menunggu penetapan pada transaksi ${nopol} ini akan dihapus.`,
      variant: "warning",
      showCancel: true,
      confirmText: "Hapus",
      onConfirm: () => {
        closeDialog();
        void handleDeletePendataan({ nopol, idpendataan });
      },
    });
  };

  const dismissDialog = dialog?.onClose ?? closeDialog;
  const transactionActionsDisabled =
    !detail || loading || operation !== null || dialog !== null;

  return (
    <div className="space-y-6">
      <SavingOverlay
        open={operation !== null}
        isDarkMode={isDarkMode}
        label={
          operation === "delete"
            ? "Menghapus data pendataan..."
            : "Memproses penetapan..."
        }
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
        onClose={dismissDialog}
        onConfirm={dialog?.onConfirm ?? dismissDialog}
      />

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          disabled={operation !== null || dialog !== null}
          className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold transition-colors disabled:opacity-60 ${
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
        isDarkMode={isDarkMode}
      >
        {loading ? (
          <div
            className={`h-16 w-full rounded ${isDarkMode ? "bg-slate-700/70" : "bg-slate-200"} animate-pulse`}
          />
        ) : detail ? (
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
                  {detail.nopol}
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
                  {asText(detail.kdrek) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Jenis Pendapatan
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(detail.nmjnspendapatan) || "-"}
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
                  {buildVehicleLabel(detail.data_kendaraan)}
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
                  {asText(detail.namabadan) || "-"}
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
                  {asText(detail.alamat) || "-"}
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
                  {asText(detail.norangka) || "-"} |{" "}
                  {asText(detail.nomesin) || "-"}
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
                  {asText(detail.nobpkb) || "-"} |{" "}
                  {asText(detail.nostnk) || "-"}{" "}
                  {detail.tglstnk
                    ? `(${formatDateDisplay(detail.tglstnk)})`
                    : ""}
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
                  {formatDateDisplay(detail.sdstnk)}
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
        <SectionCard title="Detail Biaya" isDarkMode={isDarkMode}>
          {loading ? (
            <div
              className={`h-16 w-full rounded ${isDarkMode ? "bg-slate-700/70" : "bg-slate-200"} animate-pulse`}
            />
          ) : (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pokok PKB
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatIdr(pajakPokok?.pokokpkb ?? 0)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pokok BBN-KB
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatIdr(pajakPokok?.pokokbbnkb ?? 0)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pokok SWDKLLJ
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatIdr(pajakPokok?.pokokswdkljj ?? 0)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pokok PNBP
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatIdr(pajakPokok?.pokokpnbp ?? 0)}
                </span>
              </div>
              <div
                className={`mt-3 flex justify-between gap-4 rounded-md border px-3 py-2 ${isDarkMode ? "border-slate-700 bg-slate-900/30" : "border-slate-200 bg-slate-50"}`}
              >
                <span className="font-bold">Nilai Ketetapan</span>
                <span className="font-bold">
                  {formatIdr(pajakPokok?.total ?? 0)}
                </span>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Administrasi & Tanggal" isDarkMode={isDarkMode}>
          {loading ? (
            <div
              className={`h-16 w-full rounded ${isDarkMode ? "bg-slate-700/70" : "bg-slate-200"} animate-pulse`}
            />
          ) : (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Pendataan oleh
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {asText(pendataan?.uptd) || "-"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Tanggal Pendataan
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatDateDisplay(pendataan?.tglpendataan)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Masa Pajak
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  {formatDateDisplay(pendataan?.awal)} s.d.{" "}
                  {formatDateDisplay(pendataan?.akhir)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Penetapan
                </span>
                <input
                  style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                  type="date"
                  aria-label="Tanggal penetapan" max={todayIso()}
                  value={normalizeIsoDate(tglPenetapan) || todayIso()}
                  onChange={(e) => setTglPenetapan(e.target.value)}
                  className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode
                      ? "bg-slate-900 border-slate-700 text-white"
                      : "bg-white border-gray-200 text-gray-700"
                  }`}
                />
              </div>
              <div className="flex justify-between gap-4">
                <span
                  className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                >
                  Jatuh Tempo
                </span>
                <span
                  className={isDarkMode ? "text-slate-100" : "text-slate-900"}
                >
                  <input type="date" aria-label="Tanggal jatuh tempo"
                    className="w-44 rounded-md border bg-transparent px-3 py-2 text-sm"
                    min={tglPenetapan} value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)} />
                </span>
              </div>

              <div className={`mt-4 pt-4 border-t ${isDarkMode ? 'border-slate-700' : 'border-gray-100'} flex flex-wrap justify-end gap-2`}>
                <button
                  type="button"
                  disabled={transactionActionsDisabled}
                  onClick={confirmDeletePendataan}
                  className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-bold disabled:opacity-60 ${
                    isDarkMode
                      ? "border-rose-700 text-rose-400 hover:bg-rose-950"
                      : "border-rose-200 text-rose-700 hover:bg-rose-50"
                  }`}
                >
                  <Trash2 size={16} /> Hapus Data
                </button>
                <button
                  type="button"
                  disabled={transactionActionsDisabled}
                  onClick={() =>
                    setDialog({
                      title: "Konfirmasi",
                      message: "Proses penetapan dan simpan data?",
                      variant: "warning",
                      showCancel: true,
                      confirmText: "Proses",
                      cancelText: "Batal",
                      onConfirm: () => {
                        closeDialog();
                        void handleProses();
                      },
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  <Save size={16} /> Proses
                </button>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Tabel Opsen" isDarkMode={isDarkMode} noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                {/* Header Kolom Kiri */}
                <th className="px-6 py-3">Komponen Provinsi</th>
                <th className="px-6 py-3 text-right">Nilai</th>
                {/* Divider Header */}
                <th
                  className={`w-px p-0 ${isDarkMode ? "bg-slate-600" : "bg-gray-200"}`}
                ></th>
                {/* Header Kolom Kanan */}
                <th className="px-6 py-3">Komponen Opsen</th>
                <th className="px-6 py-3 text-right">Nilai</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {[
                {
                  leftLab: "PKB Provinsi",
                  leftVal: pajakProvinsi?.pkb ?? 0,
                  rightLab: "Opsen PKB",
                  rightVal: pajakProvinsi?.opsenpkb ?? 0,
                },
                {
                  leftLab: "BBN-KB Provinsi",
                  leftVal: pajakProvinsi?.bbnkb ?? 0,
                  rightLab: "Opsen BBN-KB",
                  rightVal: pajakProvinsi?.opsenbbnkb ?? 0,
                },
                {
                  leftLab: "Provinsi (Total)",
                  leftVal: pajakProvinsi?.totalprovinsi ?? 0,
                  rightLab: "Opsen (Total)",
                  rightVal: pajakProvinsi?.totalopsen ?? 0,
                },
              ].map((row, idx) => (
                <tr key={idx}>
                  {/* Sisi Kiri: Provinsi */}
                  <td
                    className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                  >
                    {row.leftLab}
                  </td>
                  <td
                    className={`px-6 py-4 text-xs text-right font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                  >
                    {formatIdr(row.leftVal)}
                  </td>
                  {/* Divider Vertical Tengah */}
                  <td
                    className={`w-px p-0 ${isDarkMode ? "bg-slate-700" : "bg-gray-100"}`}
                  ></td>
                  {/* Sisi Kanan: Opsen */}
                  <td
                    className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                  >
                    {row.rightLab}
                  </td>
                  <td
                    className={`px-6 py-4 text-xs text-right font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                  >
                    {formatIdr(row.rightVal)}
                  </td>
                </tr>
              ))}
              {/* Baris Grand Total (Footer) */}
              <tr
                className={`${isDarkMode ? "bg-slate-800/50" : "bg-blue-50/50"}`}
              >
                <td
                  colSpan={3}
                  className={`px-6 py-4 text-sm font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                >
                  Grand Total
                </td>
                <td
                  colSpan={2}
                  className={`px-6 py-4 text-sm text-right font-black ${isDarkMode ? "text-blue-400" : "text-blue-700"}`}
                >
                  {formatIdr(pajakProvinsi?.grandtotal ?? 0)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};
