import { useEffect, useState } from "react";
import { ArrowLeft, Plus } from "lucide-react";
import { useLocation, useNavigate, useParams, useOutletContext } from "react-router-dom";
import { SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";
import { getSetoranDetail, type SetoranPajakDetail } from "../../../../Api/setoranpajak";

const formatNumber = (value: string | number | null | undefined) => {
  const parsed = Number(value);
  if (isNaN(parsed) || value === null || value === undefined || value === "") return "0";
  return parsed.toLocaleString("id-ID");
};

const formatCurrency = (value: string | number | null | undefined) => {
  const parsed = Number(value);
  if (isNaN(parsed) || value === null || value === undefined || value === "") return "Rp 0";

  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(parsed);
};

export const DetailSetoranPajak = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const location = useLocation();
  const { idsts } = useParams<{ idsts: string }>();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<SetoranPajakDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!idsts) {
        setError("ID STS tidak ditemukan");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const idstsNum = Number(idsts);
        if (isNaN(idstsNum)) {
          setError("ID STS tidak valid");
          return;
        }

        const detail = await getSetoranDetail(idstsNum);
        setData(detail);
        setError(null);
      } catch (err) {
        console.error("Error fetching detail:", err);
        setError("Gagal memuat data detail setoran pajak");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [idsts]);

  const handleDataBaru = () => navigate(`/setoran/setoran-pajak/form-setoran-pajak-tambah-detail/${idsts}`);
  const handleBack = () => navigate(`/setoran/setoran-pajak`, { state: location.state });

  const renderHeader = () => {
    if (!data) return null;

    const metaCards = [
      { label: "Nomor STS", value: data.nosts },
      { label: "UPTD Penyetor", value: data.uptd_penyetor },
      { label: "Tanggal STS", value: data.tglsts },
      { label: "Penyetor", value: data.penyetor },
    ];

    return (
      <div className={`overflow-hidden rounded-xl border shadow-sm ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}>
        <div className={`border-b px-3 py-2 ${isDarkMode ? "border-slate-700 bg-slate-700/60" : "border-gray-200 bg-slate-50"}`}>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className={`text-base font-bold sm:text-lg ${isDarkMode ? "text-white" : "text-gray-900"}`}>Detail Setoran Pajak</h2>
              <p className={`mt-1 text-xs sm:text-sm ${isDarkMode ? "text-slate-300" : "text-gray-600"}`}>
                STS No. {data.nosts} • {data.uptd_penyetor} • {data.tglsts} • {data.penyetor}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBack}
                className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${isDarkMode ? "bg-slate-600 text-white hover:bg-slate-500" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
              >
                <ArrowLeft size={16} />
                Kembali
              </button>
              {data?.can_add_detail && (<button
                onClick={handleDataBaru}
                className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-bold text-white transition-colors hover:bg-blue-700"
              >
                <Plus size={16} />
                Data Baru
              </button>)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 p-3 sm:grid-cols-2 xl:grid-cols-4">
          {metaCards.map((item) => (
            <div
              key={item.label}
              className={`rounded-lg border px-3 py-2 ${isDarkMode ? "border-slate-700 bg-slate-900/40" : "border-gray-200 bg-gray-50"}`}
            >
              <div className="text-[11px] uppercase tracking-wide text-gray-500">{item.label}</div>
              <div className={`mt-1 text-sm font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.value || "-"}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderTable = () => {
    if (!data) return null;
    if (!data.rekap || data.rekap.length === 0) {
      return <div className={`rounded-lg border p-4 text-center ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}><span className="text-sm text-gray-500">Tidak ada data</span></div>;
    }

    return (
      <div className={`overflow-hidden rounded-lg border ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}>
        <table className="w-full table-fixed text-left text-sm">
          <thead className={`${isDarkMode ? "bg-slate-700 text-gray-300" : "bg-gray-50 text-gray-500"} border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}>
            <tr>
              <th className="px-4 py-2 font-semibold">Rekening</th>
              <th className="px-4 py-2 font-semibold">Jenis Pajak</th>
              <th className="px-4 py-2 font-semibold text-right">Jumlah</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}>
            {(data.rekap as any[]).map((item: any, idx: number) => (
              <tr key={idx} className={`transition-colors ${isDarkMode ? "hover:bg-slate-700/60" : "hover:bg-gray-50"}`}>
                <td className={`px-4 py-2 align-top text-sm font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}>{item.kdrek || "-"}</td>
                <td className={`px-4 py-2 align-top text-sm ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>{item.jenis_pajak || "-"}</td>
                <td className={`px-4 py-2 align-top text-right text-sm font-semibold ${isDarkMode ? "text-white" : "text-gray-900"}`}>{formatCurrency(item.jumlah)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderTableDetails = () => {
    if (!data) return null;
    if (!data.details || data.details.length === 0) {
      return (
        <div
          className={`rounded-lg border p-4 text-center ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}
        >
          <span className="text-sm text-gray-500">Tidak ada data</span>
        </div>
      );
    }

    return (
      <div className="max-h-[calc(100vh-28rem)] min-h-[12rem] overflow-auto">
        <table className="min-w-[1250px] w-full border-collapse text-sm">
          <colgroup>
            <col className="w-[110px]" />
            <col className="w-[120px]" />
            <col className="w-[220px]" />
            <col className="w-[360px]" />
            <col className="w-[120px]" />
            <col className="w-[260px]" />
            <col className="w-[130px]" />
            <col className="w-[120px]" />
          </colgroup>
          <thead
            className={`sticky top-0 z-10 text-xs font-bold ${isDarkMode ? "bg-slate-700 text-gray-300" : "bg-blue-50 text-blue-800"} border-b ${isDarkMode ? "border-slate-600" : "border-blue-200"}`}
          >
            <tr>
              <th className="border-r px-3 py-2 text-center">SKP</th>
              <th className="border-r px-3 py-2 text-center">No Seri</th>
              <th className="border-r px-3 py-2 text-center whitespace-nowrap">Masa</th>
              <th className="border-r px-3 py-2 text-left">Jenis</th>
              <th className="border-r px-3 py-2 text-center">Nopol</th>
              <th className="border-r px-3 py-2 text-left">Pemilik</th>
              <th className="border-r px-3 py-2 text-right">Pokok</th>
              <th className="px-3 py-2 text-right">Denda</th>
            </tr>
          </thead>
          <tbody className={`${isDarkMode ? "divide-slate-700 bg-slate-800" : "divide-slate-300 bg-white"} divide-y`}>
            {data.details.map((item: any, idx: number) => (
              <tr key={`${item.skp ?? "detail"}-${item.noseri ?? idx}`} className={`${idx % 2 === 0 ? (isDarkMode ? "bg-slate-800" : "bg-white") : isDarkMode ? "bg-slate-800/70" : "bg-slate-50/70"} transition-colors ${isDarkMode ? "hover:bg-slate-700/60" : "hover:bg-slate-50"}`}>
                <td className={`border-r px-3 py-1 text-center font-medium ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{item.skp || "-"}</td>
                <td className={`border-r px-3 py-1 text-center font-mono ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{item.noseri || "-"}</td>
                <td className={`border-r px-3 py-1 text-center whitespace-nowrap ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{item.masa_stnk || "-"}</td>
                <td className={`border-r px-3 py-1 text-left ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{item.jenis_kendaraan || "-"}</td>
                <td className={`border-r px-3 py-1 text-center font-mono ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}>{item.nopol || "-"}</td>
                <td className={`border-r px-3 py-1 text-left font-medium ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{item.nama_pemilik || "-"}</td>
                <td className={`border-r px-3 py-1 text-right font-semibold tabular-nums ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{formatCurrency(item.tarif_pajak)}</td>
                <td className={`px-3 py-1 text-right font-semibold tabular-nums ${isDarkMode ? "text-gray-100" : "text-gray-900"}`}>{formatCurrency(item.denda)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderFooter = () => {
    if (!data) return null;

    return (
      <div className={`flex flex-col gap-1 rounded-xl border px-3 py-2 sm:flex-row sm:items-center sm:justify-between ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}>
        <div className={`text-sm font-semibold ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
          Total Data: <span className={isDarkMode ? "text-blue-300" : "text-blue-600"}>{data.details?.length ?? 0}</span>
        </div>
        <div className={`text-sm font-semibold ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
          Total Setoran: <span className={isDarkMode ? "text-green-400" : "text-green-600"}>{formatNumber(data.total_setoran)}</span>
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className={`rounded-lg border p-4 text-center ${isDarkMode ? "border-slate-700 bg-slate-800" : "border-gray-200 bg-white"}`}><span className="text-sm text-gray-500">Memuat data...</span></div>;
  }

  if (error) {
    return <div className={`rounded-lg border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-700 ${isDarkMode ? "border-slate-700 bg-slate-800" : ""}`}>{error}</div>;
  }

  return (
    <div className="-mb-6 -mt-3 flex min-h-0 flex-col gap-1 [&>div]:mb-2">
      {renderHeader()}

      <SectionCard title={`Rekap STS ${data?.nosts}`} subtitle={`Data setoran pajak ${data?.uptd_penyetor}`} isDarkMode={isDarkMode}>
        {renderTable()}
      </SectionCard>

      <SectionCard title={`Detail STS ${data?.nosts}`} subtitle={`Data setoran pajak ${data?.uptd_penyetor}`} isDarkMode={isDarkMode}>
        {renderTableDetails()}
      </SectionCard>

      {renderFooter()}
    </div>
  );
};
