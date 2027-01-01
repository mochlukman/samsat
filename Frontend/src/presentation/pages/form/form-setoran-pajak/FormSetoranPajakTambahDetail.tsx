import { Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  getSetoranDetail,
  getAvailablePayments,
  saveDetailsBulk,
  type BulkDetailItem,
  type SaveDetailsPayload,
} from "../../../../Api/setoranpajak";
import { masterRekdApi, type MasterRekdRead } from "../../../../Api/masterrekd";
import { getErrorMessage } from "../../../../shared/helpers";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

type DialogState = {
  title: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
  showCancel?: boolean;
  confirmText?: string;
  cancelText?: string;
  onConfirm?: (() => void) | null;
};

interface SelectedItemState extends BulkDetailItem {
  uniqueKey: string;
}

const makeRowKey = (item: any, index: number) => {
  // Backend mengizinkan idbayar duplikat, jadi key harus unik per baris.
  // Pakai fingerprint + index sebagai tie-breaker agar React key tidak bentrok.
  const idbayar = Number(item?.idbayar || 0);
  const fingerprint = JSON.stringify([
    Number.isFinite(idbayar) ? idbayar : 0,
    item?.noseri ?? "",
    item?.skp ?? "",
    item?.nopol ?? "",
    item?.kdrek ?? "",
    item?.jumlah ?? 0,
    item?.masa_stnk ?? "",
    item?.jenis_tarif ?? "",
  ]);
  return `${fingerprint}::${index}`;
};

const unwrapAvailablePaymentsList = (raw: any): any[] => {
  if (Array.isArray(raw)) return raw;

  const obj = raw ?? {};
  if (obj && typeof obj === "object") {
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.items)) return obj.items;
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data;
      if (Array.isArray(inner.data)) return inner.data;
      if (Array.isArray(inner.items)) return inner.items;
    }
  }

  return [];
};

export const FormSetoranPajakTambahDetail = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const { idsts } = useParams<{ idsts: string }>();

  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [availablePayments, setAvailablePayments] = useState<any[]>([]);
  const [masterRekd, setMasterRekd] = useState<MasterRekdRead[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedItemState[]>([]);
  const [tglBayar, setTglBayar] = useState<string>("");

  const headerClass = useMemo(
    () => `block text-xs font-bold mb-1 ${isDarkMode ? "text-gray-300" : "text-gray-700"}`,
    [isDarkMode],
  );

  const inputClass = useMemo(
    () =>
      `w-full px-3 py-2 rounded-md border text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
        isDarkMode ? "bg-slate-900 border-slate-600 text-white" : "bg-gray-50 border-gray-300"
      }`,
    [isDarkMode],
  );

  // 1. Load Initial Data (Header, Payments, & Master Rekening)
  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth || !idsts) return;

    const loadAllData = async () => {
      setFetchingData(true);
      setError(null);
      try {
        const idstsNum = Number(idsts);
        const [detailRes, paymentsRes, masterRes] = await Promise.all([
          getSetoranDetail(idstsNum),
          getAvailablePayments(idstsNum, tglBayar),
          masterRekdApi.list(auth),
        ]);

        setDetailData(detailRes);
        setMasterRekd(masterRes);
        setAvailablePayments(unwrapAvailablePaymentsList(paymentsRes));
      } catch (err) {
        console.error("Load Error:", err);
        setError("Gagal memuat data pendukung sistem.");
      } finally {
        setFetchingData(false);
      }
    };

    void loadAllData();
  }, [idsts, tglBayar]);

  // Helper untuk mencari ID Master Rekening berdasarkan Kode Rekening
  const findIdRekd = (kdrek: string): number => {
    const match = masterRekd.find((m) => m.kdrek === kdrek);
    return match ? match.idrekd : 0;
  };

  const closeDialog = () => setDialog(null);
  const showError = (title: string, message: string) =>
    setDialog({ title, message, variant: "error", onConfirm: null });

  const paymentRows = useMemo(
    () => availablePayments.map((item, index) => ({ item, rowKey: makeRowKey(item, index) })),
    [availablePayments],
  );

  // 2. Handler Seleksi Baris
  const handleRowSelect = (item: any, rowKey: string) => {
    const uniqueKey = rowKey;
    const isExisting = selectedItems.find((i) => i.uniqueKey === uniqueKey);

    if (isExisting) {
      setSelectedItems(selectedItems.filter((i) => i.uniqueKey !== uniqueKey));
    } else {
      const newItem: SelectedItemState = {
        idjnsd: findIdRekd(item.kdrek) || Number(item.idjnsd || 0),
        nilaists: Number(item.jumlah || 0),
        idbayar: Number(item.idbayar || 0),
        nokohir: String(item.nokohir || ""),
        tipe: String(item.jenis_tarif || ""),
        uniqueKey: uniqueKey,
      };

      setSelectedItems([...selectedItems, newItem]);
    }
  };

  const selectedKeySet = useMemo(() => new Set(selectedItems.map((i) => i.uniqueKey)), [selectedItems]);

  const isPageFullySelected = useMemo(() => {
    if (paymentRows.length === 0) return false;
    return paymentRows.every((r) => selectedKeySet.has(r.rowKey));
  }, [paymentRows, selectedKeySet]);

  // 2. Update Handler Select All
  const handleSelectAll = () => {
    if (isPageFullySelected) {
      const currentPageKeys = new Set(paymentRows.map((row) => row.rowKey));
      setSelectedItems(selectedItems.filter((item) => !currentPageKeys.has(item.uniqueKey)));
      return;
    }

    const mapped: SelectedItemState[] = paymentRows.map(({ item, rowKey }) => ({
      idjnsd: findIdRekd(item.kdrek) || Number(item.idjnsd || 0),
      nilaists: Number(item.jumlah || 0),
      idbayar: Number(item.idbayar || 0),
      nokohir: String(item.nokohir || ""),
      tipe: String(item.jenis_tarif || ""),
      uniqueKey: rowKey,
    }));

    const byKey = new Map<string, SelectedItemState>();
    for (const item of [...selectedItems, ...mapped]) byKey.set(item.uniqueKey, item);
    setSelectedItems(Array.from(byKey.values()));
  };

  // 3. Update Submit Data (Payload mapping)
  const doSubmit = async () => {
    if (selectedItems.length === 0) {
      showError("Data Kosong", "Silakan pilih minimal satu item.");
      return;
    }

    if (selectedItems.some((i) => i.idjnsd === 0)) {
      showError("ID Rekening Hilang", "Terdapat item dengan kode rekening yang tidak valid.");
      return;
    }

    setLoading(true);
    try {
      // Hilangkan uniqueKey sebelum dikirim ke server
      const payload: SaveDetailsPayload = {
        items: selectedItems.map(({ idjnsd, nilaists, idbayar, nokohir, tipe }) => ({
          idjnsd,
          nilaists,
          idbayar,
          nokohir,
          tipe,
        })),
      };

      await saveDetailsBulk(Number(idsts), payload);
      setDialog({
        title: "Berhasil",
        message: "Detail setoran pajak berhasil disimpan.",
        variant: "success",
        onConfirm: () => navigate(`/detail-setoran-pajak/${idsts}`, { replace: true }),
      });
    } catch (e) {
      showError("Gagal Simpan", getErrorMessage(e, "Terjadi kesalahan saat menyimpan ke server."));
    } finally {
      setLoading(false);
    }
  };

  const renderDetailForm = () => {
    if (!detailData) return null;
    return (
      <SectionCard title="Informasi STS" isDarkMode={isDarkMode}>
        <div className="grid grid-cols-1 gap-2">
          <div className="grid grid-cols-1 lg:grid-cols-[160px_minmax(0,1fr)_160px_minmax(0,1fr)] gap-x-3 gap-y-2 items-center text-xs">
            <label className={headerClass}>Nomor STS</label>
            <input
              type="text"
              value={detailData.nosts || ""}
              readOnly
              className={`${inputClass} h-7 px-2 py-1 opacity-60`}
            />
            <label className={headerClass}>UPTD Penyetor</label>
            <input
              type="text"
              value={detailData.uptd_penyetor || ""}
              readOnly
              className={`${inputClass} h-7 px-2 py-1 opacity-60`}
            />

            <label className={headerClass}>Keterangan</label>
            <input
              type="text"
              value={detailData.keterangan || ""}
              readOnly
              className={`${inputClass} h-7 px-2 py-1 opacity-60`}
            />
            <label className={headerClass}>Bendahara</label>
            <input
              type="text"
              value={detailData.penyetor || ""}
              readOnly
              className={`${inputClass} h-7 px-2 py-1 opacity-60`}
            />

            <label className={headerClass}>Tanggal STS</label>
            <input
              type="date"
              value={detailData.tglsts || ""}
              readOnly
              className={`${inputClass} h-7 px-2 py-1`}
            />
            <label className={headerClass}>Tanggal Bayar</label>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={tglBayar}
                onChange={(e) => setTglBayar(e.target.value)}
                className={`${inputClass} h-7 px-2 py-1 w-[150px]`}
              />
              <label className="flex items-center gap-1 text-[11px] select-none whitespace-nowrap">
                <input type="checkbox" className="w-3.5 h-3.5 accent-blue-600" />
                Semua Data
              </label>
            </div>
          </div>
        </div>
      </SectionCard>
    );
  };

  const renderTable = () => (
    <SectionCard title="Pilih Item Pembayaran" isDarkMode={isDarkMode}>
      <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-[11px] ${isDarkMode ? "border-slate-700 bg-slate-900/40 text-slate-200" : "border-gray-200 bg-gray-50 text-gray-700"}`}>
        <div className="flex items-center gap-2">
          <input
            id="select-all-payment"
            type="checkbox"
            checked={isPageFullySelected}
            onChange={handleSelectAll}
            className="w-4 h-4 accent-blue-600"
          />
          <label htmlFor="select-all-payment" className="font-semibold select-none cursor-pointer">
            Pilih Semua
          </label>
          <span className="opacity-70">({selectedItems.length} terpilih)</span>
        </div>
        <div className="opacity-70">Centang item yang akan disimpan</div>
      </div>

      <div className={`overflow-x-auto rounded-md border ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}>
        <table className={`w-full min-w-[1100px] text-left ${isDarkMode ? "bg-slate-800" : "bg-white"}`}>
          <thead className={`text-[11px] font-bold uppercase tracking-wide border-b ${isDarkMode ? "bg-slate-700 border-slate-600 text-gray-300" : "bg-gray-50 border-gray-200 text-gray-600"}`}>
            <tr>
              <th className="px-2 py-2 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isPageFullySelected}
                  onChange={handleSelectAll}
                  aria-label="Pilih semua item pada tabel"
                  className="w-4 h-4 accent-blue-600"
                />
              </th>
              <th className="px-2 py-2 w-[190px]">No. Seri / SKP</th>
              <th className="px-2 py-2 w-[140px]">No. Polisi</th>
              <th className="px-2 py-2">Pemilik</th>
              <th className="px-2 py-2 w-[140px]">Kode Rek.</th>
              <th className="px-2 py-2 w-[110px]">Masa</th>
              <th className="px-2 py-2 w-[120px]">Jenis</th>
              <th className="px-2 py-2 w-[130px] text-right">Jumlah (Rp)</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}>
            {availablePayments.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm opacity-50">
                  Data tidak ditemukan
                </td>
              </tr>
            ) : (
              paymentRows.map(({ item, rowKey }) => {
                const isSelected = selectedKeySet.has(rowKey);
                return (
                  <tr
                    key={rowKey}
                    className={`${isSelected ? (isDarkMode ? "bg-blue-900/15" : "bg-blue-50") : ""} ${isDarkMode ? "hover:bg-slate-700/60" : "hover:bg-gray-50"}`}
                  >
                    <td className="px-2 py-2 text-center align-middle">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => handleRowSelect(item, rowKey)}
                        className="w-4 h-4 accent-blue-600"
                      />
                    </td>
                    <td className="px-2 py-2 text-xs align-middle">
                      <div className="font-semibold leading-tight">{item.noseri}</div>
                      <div className="text-[10px] opacity-70 leading-tight">{item.skp}</div>
                    </td>
                    <td className="px-2 py-2 text-xs align-middle">{item.nopol}</td>
                    <td className="px-2 py-2 text-xs align-middle">
                      <div className="font-medium leading-tight break-words max-h-8 overflow-hidden">{item.pemilik}</div>
                    </td>
                    <td className="px-2 py-2 text-xs align-middle font-mono">{item.kdrek}</td>
                    <td className="px-2 py-2 text-xs align-middle">{item.masa_stnk || "-"}</td>
                    <td className="px-2 py-2 text-xs align-middle">{item.jenis_tarif || "-"}</td>
                    <td className="px-2 py-2 text-right text-xs align-middle font-mono font-semibold">
                      {Number(item.jumlah || 0).toLocaleString("id-ID")}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );

  return (
    <div className="space-y-6">
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel}
        onClose={closeDialog}
        onConfirm={dialog?.onConfirm || closeDialog}
      />
      <SavingOverlay open={loading || fetchingData} isDarkMode={isDarkMode} label={loading ? "Menyimpan..." : "Memuat..."} />

      <div className={`p-4 rounded-lg border flex justify-between items-center ${isDarkMode ? "bg-slate-800 border-slate-700 text-white" : "bg-white border-gray-200"}`}>
        <h1 className="text-lg font-bold">Tambah Detail Setoran</h1>
        <div className="flex gap-2">
          <button onClick={() => navigate(-1)} className="px-4 py-2 text-xs font-bold border rounded-md">Kembali</button>
          <button onClick={doSubmit} className="px-4 py-2 text-xs font-bold bg-blue-600 text-white rounded-md flex items-center gap-2">
            <Save size={14} /> Simpan Terpilih ({selectedItems.length})
          </button>
        </div>
      </div>

      {error && <div className="p-3 bg-red-100 text-red-700 border border-red-200 rounded-md text-xs">{error}</div>}

      {renderDetailForm()}
      {renderTable()}
    </div>
  );
};
