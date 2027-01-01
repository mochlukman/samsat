import { ChevronLeft, Printer, Save } from "lucide-react";
import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  pembayaranApi,
  type PembayaranDetailDTO,
} from "../../../../Api/pembayaran";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { jsPDF } from "jspdf";
import { REGION_NAME } from "../../../../shared/config";

export const FormCetakBukti = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idpenetapan: idRaw } = useParams();
  const idpenetapan = Number(idRaw);

  const [printing, setPrinting] = useState(false);
  const [detail, setDetail] = useState<PembayaranDetailDTO | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [noseri, setNoseri] = useState("");
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    variant: "success" | "error" | "warning";
  } | null>(null);

  const asText = (value: unknown) =>
    typeof value === "string"
      ? value.trim()
      : value === null || value === undefined
        ? ""
        : String(value);

  const toNumber = (value: unknown) => {
    if (typeof value === "number") return value;
    if (typeof value === "string") {
      const cleaned = value.replace(/[^\d.-]/g, "");
      const parsed = Number(cleaned);
      return Number.isFinite(parsed) ? parsed : 0;
    }
    return 0;
  };

  const readText = (
    obj: Record<string, unknown> | null | undefined,
    keys: string[],
  ) => {
    if (!obj) return "";
    for (const key of keys) {
      const value = obj[key];
      const text = asText(value); // Sekarang aman karena asText sudah diinisialisasi
      if (text) return text;
    }
    return "";
  };

  // Helper untuk format tanggal ke DD/MM/YYYY
  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "-";
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return dateString; // Kembalikan string asli jika format bukan ISO
      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const year = date.getFullYear();
      return `${day}/${month}/${year}`;
    } catch {
      return dateString;
    }
  };

  const fetchDetail = async () => {
    if (!idpenetapan) return;
    setIsLoading(true);
    try {
      const auth = getStoredAuth() ?? undefined;
      const res = await pembayaranApi.detail(idpenetapan, { auth });
      if (res.data) {
        setDetail(res.data);
        const existingNoSeri = res.data.pajakdetail?.[0]?.noseri || "";
        setNoseri(existingNoSeri);
      }
    } catch (err) {
      console.error("Fetch Detail Error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetail();
  }, [idpenetapan]);

  const handleUpdateNoSeri = async () => {
    const cleanNoSeri = noseri.trim();
    if (!/^[0-9]{10}$/.test(cleanNoSeri) || cleanNoSeri.endsWith("00000000")) {
      setDialog({
        title: "Perhatian",
        message: "Masukkan dua digit tahun bayar dan delapan digit nomor seri yang tidak semuanya nol.",
        variant: "warning",
      });
      return;
    }

    if (!detail?.idkohir) return;
    setIsSaving(true);
    try {
      const auth = getStoredAuth() ?? undefined;
      const res = await pembayaranApi.updateNoSeri(
        { idkohir: detail.idkohir, noseri: cleanNoSeri },
        { auth },
      );

      if (res?.status?.toLowerCase() === "success") {
        setDialog({
          title: "Berhasil",
          message: "Nomor seri berhasil diperbarui.",
          variant: "success",
        });
        fetchDetail();
      } else {
        setDialog({
          title: "Gagal",
          message: res?.message || "Gagal update nomor seri.",
          variant: "error",
        });
      }
    } catch (err: any) {
      setDialog({
        title: "Error",
        message: err?.message || "Gagal koneksi ke server.",
        variant: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const detailRecord = useMemo(
    () => (detail ?? {}) as unknown as Record<string, unknown>,
    [detail],
  );

  const isNtpd = useMemo(() => {
    const raw = readText(detailRecord, [
      "status",
      "statbayar",
      "stat_bayar",
      "frontend_label",
      "label_status",
    ]);
    const normalized = String(raw)
      .replace(/[^a-z]/gi, "")
      .toLowerCase();
    return normalized.startsWith("ntpd");
  }, [detailRecord]);

  const kodeBayar = useMemo(
    () => readText(detailRecord, ["kodebayar", "kode_bayar", "kdbayar"]),
    [detailRecord],
  );

  const formatIdr = (value: unknown) => {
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

  const formatDateDisplay = (value?: string | null) => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) return "-";

    const iso = normalizeIsoDate(trimmed);
    if (iso) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
      if (match) {
        const [, year, month, day] = match;
        return `${day}/${month}/${year}`;
      }
      return iso;
    }

    const short = trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
    return short;
  };

  const [showPrintDropdown, setShowPrintDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Menutup dropdown jika klik di luar area
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setShowPrintDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCetakTBP = async () => {
    const kode = asText(kodeBayar);
    if (!kode || isLoading || isSaving || printing) return;

    const popup = window.open("", "_blank");
    if (!popup) {
      setDialog({
        title: "Popup diblokir",
        message: "Izinkan pop-up untuk melihat hasil cetak.",
        variant: "warning",
      });
      return;
    }

    setPrinting(true);
    try {
      const auth = getStoredAuth() ?? undefined;
      const res = await pembayaranApi.cetak({ kodebayar: kode }, { auth });

      if (res.status !== "success" || !res.data) {
        popup.close();
        throw new Error(res.message || "Gagal mengambil data cetak.");
      }

      const data = res.data;
      const doc = new jsPDF({ unit: "mm", format: "a4" });

      // -- HEADER --
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(`PEMERINTAH PROVINSI ${REGION_NAME}`, 105, 15, {
        align: "center",
      });
      doc.text("UPTD PENGELOLAAN PENDAPATAN DAERAH KOTA TERNATE", 105, 21, {
        align: "center",
      });
      doc.setLineWidth(0.5);
      doc.line(20, 25, 190, 25);

      // -- JUDUL --
      doc.setFontSize(12);
      doc.text("TANDA BUKTI PEMBAYARAN", 105, 35, { align: "center" });
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text(`Nomor : ${data.ntpd || data.kodebayar || "-"}`, 105, 41, {
        align: "center",
      });

      // -- KOTAK NOMINAL --
      doc.text("Telah menerima uang sebesar :", 25, 55);
      doc.setLineWidth(0.2);
      doc.rect(75, 50, 60, 10);
      doc.setFont("helvetica", "bold");
      doc.text(
        `Rp. ${formatIdr(data.total_bayar).replace("Rp", "").trim()}`,
        105,
        56.5,
        { align: "center" },
      );

      // -- DETAIL --
      doc.setFont("helvetica", "normal");
      doc.text("Terbilang  :", 25, 68);
      doc.text(
        "(Tiga Ratus Dua Puluh Lima Ribu Empat Ratus Sembilan Puluh Empat Rupiah)",
        48,
        68,
      ); // Contoh statis, bisa pakai library terbilang jika ada

      doc.text("dari Wajib Pajak :", 40, 80);
      doc.text(`Nama       : ${data.pemilik || "-"}`, 40, 87);
      doc.text(`Kendaraan : ${data.nopol || "-"}`, 40, 93);
      doc.text(`Alamat     : ${data.alamat || "-"}`, 40, 99);

      doc.text(`Untuk pembayaran : ${data.nmjnspendapatan || "-"}`, 25, 110);

      // -- TANDA TANGAN --
      const tgl = data.tglkodebayar
        ? formatDateDisplay(data.tglkodebayar)
        : formatDateDisplay(todayIso());
      doc.text(`Tanggal Terima uang`, 150, 125, { align: "center" });
      doc.text(tgl, 150, 131, { align: "center" });

      doc.text("Mengetahui", 40, 145, { align: "center" });
      doc.text("Kepala UPTD Samsat", 40, 150, { align: "center" });

      doc.text("Bendahara Penerima", 105, 150, { align: "center" });

      doc.text("Penyetor", 165, 150, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.text(data.ketuaupt || "SITI CHAIRANI MUBARUN, SE", 40, 175, {
        align: "center",
      });
      doc.text(data.bendahara || "ABDULLAH ALHADAR", 105, 175, {
        align: "center",
      });
      doc.text(data.penyetor || data.pemilik || "-", 165, 175, {
        align: "center",
      });

      const blobUrl = doc.output("bloburl");
      popup.location.href = String(blobUrl);
    } catch (err: any) {
      setDialog({
        title: "Gagal Cetak",
        message: err.message || "Terjadi kesalahan saat memproses PDF.",
        variant: "error",
      });
    } finally {
      setPrinting(false);
    }
  };

  const handleCetakNotice = async () => {
    const kode = asText(kodeBayar);
    if (!kode || isLoading || isSaving || printing) return;

    const popup = window.open("", "_blank");
    if (!popup) return;

    setPrinting(true);
    try {
      const auth = getStoredAuth() ?? undefined;
      const res = await pembayaranApi.cetak({ kodebayar: kode }, { auth });

      if (res.status !== "success" || !res.data) {
        popup.close();
        return;
      }

      const data = res.data;
      const dk = data.data_kendaraan || {}; // Mencegah error 'dk is possibly null'

      // Gunakan format A4 standar (Portrait)
      const doc = new jsPDF({ unit: "mm", format: "a4" });

      // Kita buat layout Notice-nya di area kotak tertentu (misal 200mm x 100mm)
      // agar menyerupai bentuk STNK asli di atas kertas A4
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");

      // Baris 1
      doc.text(asText(data.nopol), 20, 20);
      doc.text(asText(data.nmflow).toUpperCase() || "DAFTAR ULANG", 160, 20);

      // Baris 2
      doc.setFont("helvetica", "normal");
      doc.text(asText(data.pemilik), 20, 26);
      doc.text(
        `${asText(data.idkohir)}, ${asText(data.nokohir)} / E / ${new Date().getFullYear()}`,
        115,
        26,
      );

      // Baris 3
      doc.text(asText(data.alamat) || "-", 20, 32);

      // Area Detail Kendaraan (Kiri)
      let y = 45;
      doc.text(`${asText(dk.merk)} ${asText(dk.tipe)}`, 20, y);
      y += 5;
      doc.text(asText(dk.jnskend), 20, y);
      y += 5;
      doc.text(asText(data.model) || "Sepeda Motor Solo", 20, y);
      y += 5;
      doc.text(`${asText(dk.tahunbuat)} / ${asText(dk.cylinder)} CC`, 20, y);
      y += 5;
      doc.text(asText(dk.warna), 20, y);
      y += 5;
      doc.text(`${asText(data.norangka)} / ${asText(data.nomesin)}`, 20, y);
      y += 5;
      doc.text(asText(data.nobpkb), 20, y);

      // Area Rincian Biaya (Kanan)
      const pkb = data.pajakprovinsi?.pkb || 0;
      const swd = data.pajakpokok?.pokok_swdkllj || 0;
      const pnbp = data.pajakpokok?.pokok_pnbp || 0;
      const total = data.total_bayar || 0;

      // Kolom: Pokok | Denda | Jumlah
      doc.text(formatAmountNoRp(pkb), 125, 45, { align: "right" });
      doc.text("0", 155, 45, { align: "right" });
      doc.text(formatAmountNoRp(pkb), 190, 45, { align: "right" });

      doc.text(formatAmountNoRp(swd), 125, 50, { align: "right" });
      doc.text("0", 155, 50, { align: "right" });
      doc.text(formatAmountNoRp(swd), 190, 50, { align: "right" });

      doc.text(formatAmountNoRp(pnbp), 125, 55, { align: "right" });
      doc.text("0", 155, 55, { align: "right" });
      doc.text(formatAmountNoRp(pnbp), 190, 55, { align: "right" });

      // Garis Total
      doc.line(110, 68, 195, 68);
      doc.setFont("helvetica", "bold");
      doc.text(formatAmountNoRp(total), 190, 73, { align: "right" });

      // Footer
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(formatDateDisplay(data.tglpenetapan), 20, 85);
      doc.text(asText(data.guna).toUpperCase() || "PRIBADI", 60, 85);
      doc.text(formatDateDisplay(data.masaakhir), 105, 85);
      doc.text("ACHMAD A SE", 140, 85);
      doc.text("SITI CHAIRANI MUBARUN, SE", 185, 85, { align: "center" });

      // Garis bantu potong (opsional)
      doc.setLineDashPattern([2, 2], 0);
      doc.line(10, 100, 200, 100);

      const blobUrl = doc.output("bloburl");
      popup.location.href = String(blobUrl);
    } catch (err) {
      popup.close();
      console.error(err);
    } finally {
      setPrinting(false);
    }
  };

  // Helper untuk format angka tanpa simbol Rp
  const formatAmountNoRp = (val: any) => {
    const numeric = typeof val === "string" ? parseFloat(val) : val;
    return new Intl.NumberFormat("id-ID").format(numeric || 0);
  };

  const labelClass = `text-[11px] font-semibold uppercase ${isDarkMode ? "text-slate-400" : "text-slate-500"}`;
  const valueClass = `text-sm font-medium ${isDarkMode ? "text-slate-200" : "text-slate-800"}`;
  const inputClass = `w-full rounded border px-3 py-1.5 text-sm outline-none transition-all focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "bg-slate-900 border-slate-700 text-white"
      : "bg-white border-gray-300 text-gray-700"
  }`;

  return (
    <div className="space-y-4">
      <SavingOverlay
        open={isSaving || isLoading}
        isDarkMode={isDarkMode}
        label={isLoading ? "Memuat..." : "Menyimpan..."}
      />

      {dialog && (
        <AppDialog
          open={true}
          isDarkMode={isDarkMode}
          {...dialog}
          onClose={() => setDialog(null)}
          onConfirm={() => setDialog(null)}
        />
      )}

      <SectionCard
        title="Cetak Bukti Bayar"
        action={
          <div className="flex gap-2">
            {/* Tombol Cetak Dropdown - Muncul hanya jika status NTPD */}
            {isNtpd && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowPrintDropdown(!showPrintDropdown)}
                  disabled={isLoading || isSaving || printing}
                  className={`px-3 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 border bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50`}
                >
                  <Printer size={14} />
                  Cetak PDF
                </button>

                {showPrintDropdown && (
                  <div
                    className={`absolute right-0 z-50 mt-2 w-44 origin-top-right rounded-md shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none ${
                      isDarkMode
                        ? "bg-slate-800 border border-slate-700"
                        : "bg-white border border-gray-200"
                    }`}
                  >
                    <div className="py-1">
                      <button
                        type="button"
                        onClick={() => {
                          handleCetakNotice();
                          setShowPrintDropdown(false);
                        }}
                        className={`flex w-full items-center gap-2 px-4 py-2 text-left text-xs ${
                          isDarkMode
                            ? "text-gray-200 hover:bg-slate-700"
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        <Printer size={12} /> Cetak Notice
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleCetakTBP();
                          setShowPrintDropdown(false);
                        }}
                        className={`flex w-full items-center gap-2 px-4 py-2 text-left text-xs ${
                          isDarkMode
                            ? "text-gray-200 hover:bg-slate-700"
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        <Printer size={12} /> Cetak TBP
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <button
              onClick={() => navigate(-1)}
              className="px-3 py-1.5 rounded-md text-xs font-bold inline-flex items-center gap-2 border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            >
              <ChevronLeft size={14} /> Kembali
            </button>
          </div>
        }
        isDarkMode={isDarkMode}
      >
        <div className="space-y-6">
          {/* Header Info: No Polisi & SKP */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-4 border-b pb-4">
            <div className="space-y-1">
              <span className={labelClass}>No. Polisi</span>
              <div className="text-2xl font-bold tracking-widest text-blue-600 dark:text-blue-400 uppercase">
                {detail?.nopol || "-"}
              </div>
              <div className="text-xs text-slate-400">
                {detail?.model || "Sepeda Motor"} |{" "}
                {formatDate(detail?.pajakdetail?.[0]?.tbp || "-")} |{" "}
                {detail?.guna || "Pribadi"}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className={labelClass}>Nomor SKP</span>
                <div className={valueClass}>{detail?.idkohir || "-"}</div>
              </div>
              <div>
                <span className={labelClass}>Masa Pajak</span>
                <div className={valueClass}>
                  {formatDate(detail?.masaawal)} s/d{" "}
                  {formatDate(detail?.masaakhir)}
                </div>
              </div>
            </div>
          </div>

          {/* Body Info: Detail Kendaraan & Biaya */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-2">
            <div className="space-y-3">
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Rangka / Mesin</span>
                <span className={valueClass}>
                  {detail?.norangka} / {detail?.nomesin}
                </span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>BPKB / STNK</span>
                <span className={valueClass}>
                  {detail?.nobpkb} / {detail?.nostnk}
                </span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Nama Pemilik</span>
                <span className={valueClass}>{detail?.pemilik}</span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Alamat</span>
                <span
                  className={`${valueClass} text-right max-w-[250px] leading-tight`}
                >
                  {detail?.alamat}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Tanggal Penetapan</span>
                <span className={valueClass}>
                  {formatDate(detail?.tglpenetapan)}
                </span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Jatuh Tempo</span>
                <span className={valueClass}>
                  {formatDate(detail?.tgljatuhtempo)}
                </span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1">
                <span className={labelClass}>Kode Bayar / NTPD</span>
                <span className={valueClass}>
                  {detail?.kodebayar} / {detail?.ntpd}
                </span>
              </div>
              <div className="flex justify-between border-b border-dashed py-1 text-blue-600 font-bold bg-blue-50/50 dark:bg-blue-900/20 px-2 rounded">
                <span className={labelClass}>Total Bayar</span>
                <span>
                  Rp {Number(detail?.total_bayar || 0).toLocaleString("id-ID")}
                </span>
              </div>
            </div>
          </div>

          {/* Footer Info & Update Nomor Seri */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 pt-6 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-700">
            <div className="space-y-3">
              <div>
                <span className={labelClass}>Penyetor</span>
                <div className={valueClass}>{detail?.penyetor || "-"}</div>
              </div>
              <div>
                <span className={labelClass}>Lokasi Pembayaran</span>
                <div className={valueClass}>{detail?.pembayaran_di || "-"}</div>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold uppercase text-red-500 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                Input Nomor Seri STNK (10 Digit)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={noseri}
                  onChange={(e) => setNoseri(e.target.value.replace(/\D/g, ""))}
                  className={`${inputClass} font-mono tracking-widest text-center text-lg`}
                  aria-label="Nomor seri STNK"
                  placeholder="0000000000"
                />
                <button
                  onClick={handleUpdateNoSeri}
                  disabled={noseri.length !== 10 || isSaving}
                  className="px-6 py-2 bg-blue-600 text-white rounded-md text-sm font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition-colors shadow-md"
                >
                  <Save size={16} /> Update
                </button>
              </div>
              <div className="flex justify-between items-center">
                <p className="text-[10px] text-slate-400 italic">
                  Format: Angka saja tanpa spasi
                </p>
                <p
                  className={`text-[10px] font-bold ${noseri.length === 10 ? "text-emerald-500" : "text-slate-400"}`}
                >
                  {noseri.length}/10 Digit
                </p>
              </div>
            </div>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};
