import { Save, ChevronDown, Search, ArrowLeft } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useNavigate, useParams, useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  getBendaharaList,
  getSetoranDetail,
  updateSetoranHeader,
  type Bendahara,
  type CreateSetoranPayload,
} from "../../../../Api/setoranpajak";
import { getErrorMessage } from "../../../../shared/helpers";
import { AppDialog, SavingOverlay } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

type DialogState = {
  title: string;
  message: string;
  variant: "info" | "success" | "warning" | "error";
  showCancel?: boolean;
  onConfirm?: (() => void) | null;
};

type FormState = {
  tglsts: string;
  keterangan: string;
  uptd_penyetor: string; // Teks nama UPT dari API Detail
  penyetor_name: string; // Teks nama Bendahara dari API Detail (untuk tampilan)
  idbend: string;        // ID Bendahara yang dipilih (untuk payload update)
};

export const FormSetoranPajakEdit = () => {
  const { idsts } = useParams<{ idsts: string }>();
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  
  const [bendaharaList, setBendaharaList] = useState<Bendahara[]>([]);
  const [formState, setFormState] = useState<FormState>({
    tglsts: "",
    keterangan: "",
    uptd_penyetor: "",
    penyetor_name: "",
    idbend: "",
  });

  const [bendSearch, setBendSearch] = useState("");
  const [showBendDropdown, setShowBendDropdown] = useState(false);
  const bendRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth || !idsts) return;

    const loadData = async () => {
      try {
        setInitialLoading(true);
        // Ambil data detail setoran dan daftar bendahara
        const [detailData, bendData] = await Promise.all([
          getSetoranDetail(Number(idsts)),
          getBendaharaList()
        ]);

        setBendaharaList(Array.isArray(bendData) ? bendData : []);

        // Mapping field dari response API Detail
        setFormState({
          tglsts: detailData.tglsts ? detailData.tglsts.split("T")[0] : "",
          keterangan: detailData.keterangan || "",
          uptd_penyetor: detailData.uptd_penyetor || "", // Nama UPT
          penyetor_name: detailData.penyetor || "",      // Nama Bendahara (Teks)
          idbend: "", // Awalnya kosong, akan terisi jika user memilih dari dropdown
        });

      } catch (e) {
        setError("Gagal memuat detail data");
        console.error(e);
      } finally {
        setInitialLoading(false);
      }
    };

    void loadData();

    const handleClickOutside = (event: MouseEvent) => {
      if (bendRef.current && !bendRef.current.contains(event.target as Node))
        setShowBendDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [idsts]);

  const doUpdate = async () => {
    // Validasi: pastikan idbend sudah terpilih jika user ingin update
    if (!formState.tglsts || !formState.keterangan) {
      setDialog({
        title: "Validasi Gagal",
        message: "Tanggal dan Keterangan wajib diisi.",
        variant: "error",
      });
      return;
    }

    const payload: Partial<CreateSetoranPayload> = {
      tglsts: formState.tglsts,
      keterangan: formState.keterangan,
      // Jika idbend masih kosong (user tidak ubah), pastikan backend menangani 
      // atau kirim ID bendahara yang lama jika tersedia.
      idbend: formState.idbend ? Number(formState.idbend) : undefined,
    };

    setLoading(true);
    try {
      await updateSetoranHeader(Number(idsts), payload);
      setDialog({
        title: "Berhasil",
        message: "Perubahan data berhasil disimpan.",
        variant: "success",
        onConfirm: () => navigate("/setoran/setoran-pajak", { replace: true }),
      });
    } catch (e) {
      const msg = getErrorMessage(e);
      setDialog({ title: "Gagal Update", message: msg, variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  const filteredBend = bendaharaList.filter((b) => 
    b.nama?.toLowerCase().includes(bendSearch.toLowerCase())
  );

  const gridRowClass = `grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? "border-slate-600" : "border-gray-300"}`;
  const labelCellClass = `px-3 py-2 border-r font-semibold ${isDarkMode ? "border-slate-600 bg-slate-700 text-slate-100" : "border-gray-300 bg-gray-100 text-gray-700"}`;
  const inputSurfaceClass = isDarkMode ? "bg-slate-900 border-slate-500 text-slate-100" : "bg-gray-100 border-gray-300 text-gray-700";

  if (initialLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-10 space-y-2">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <p className="text-xs">Memuat data detail...</p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-20">
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel}
        onClose={() => setDialog(null)}
        onConfirm={() => dialog?.onConfirm ? dialog.onConfirm() : setDialog(null)}
      />
      <SavingOverlay open={loading} isDarkMode={isDarkMode} label="Menyimpan perubahan..." />

      <div className={`min-w-[860px] border rounded-md ${isDarkMode ? "border-slate-600 bg-slate-800" : "border-gray-300 bg-white"}`}>
        <div className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md flex items-center justify-between ${isDarkMode ? "bg-slate-700 text-slate-100" : "bg-[#f1c40f] text-[#423304]"}`}>
           <button onClick={() => navigate(-1)} className="hover:opacity-70"><ArrowLeft size={16}/></button>
           <span>Edit Setoran Pajak</span>
           <div className="w-4"></div>
        </div>

        {/* Tanggal STS */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>Tanggal STS</div>
          <div className="px-2 py-1.5 flex items-center">
            <input
              type="date"
              value={formState.tglsts}
              onChange={(e) => setFormState((p) => ({ ...p, tglsts: e.target.value }))}
              className={`h-6 px-2 border rounded-sm text-xs outline-none focus:ring-1 focus:ring-blue-500 ${inputSurfaceClass} ${isDarkMode ? "[color-scheme:dark]" : "[color-scheme:light]"}`}
            />
          </div>
        </div>

        {/* UPT Penyetor (Read Only - Teks dari uptd_penyetor) */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>UPT Penyetor</div>
          <div className="px-2 py-1.5">
            <div className={`h-6 px-2 border rounded-sm text-xs flex items-center w-[400px] opacity-70 cursor-not-allowed ${isDarkMode ? "bg-slate-700 border-slate-600 text-slate-300" : "bg-gray-200 border-gray-300 text-gray-600"}`}>
              <span className="truncate">{formState.uptd_penyetor}</span>
            </div>
            <p className="text-[10px] mt-1 text-gray-400 italic font-medium">* UPT tidak dapat diubah.</p>
          </div>
        </div>

        {/* Bendahara (Searchable Dropdown) */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>Bendahara</div>
          <div className="px-2 py-1.5" ref={bendRef}>
            <div className="relative w-[400px]">
              <div
                onClick={() => setShowBendDropdown(!showBendDropdown)}
                className={`h-6 px-2 border rounded-sm text-xs flex items-center justify-between cursor-pointer ${inputSurfaceClass}`}
              >
                <span className="truncate">
                  {/* Tampilkan penyetor_name dari detail, atau nama dari list bendahara jika sudah dipilih */}
                  {formState.idbend 
                    ? bendaharaList.find((b) => String(b.idbend) === formState.idbend)?.nama 
                    : formState.penyetor_name || "Pilih Bendahara..."}
                </span>
                <ChevronDown size={14} className={showBendDropdown ? "rotate-180 transition-transform" : "transition-transform"} />
              </div>
              
              {showBendDropdown && (
                <div className={`absolute z-50 w-full mt-1 border rounded-sm shadow-xl ${isDarkMode ? "bg-slate-800 border-slate-600 text-slate-100" : "bg-white border-gray-300 text-gray-700"}`}>
                  <div className="p-1 border-b dark:border-slate-600 flex items-center px-2 bg-gray-50 dark:bg-slate-900">
                    <Search size={12} className="text-gray-400 mr-2" />
                    <input
                      autoFocus
                      placeholder="Cari Bendahara..."
                      value={bendSearch}
                      onChange={(e) => setBendSearch(e.target.value)}
                      className="w-full h-7 bg-transparent outline-none text-[11px]"
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto scrollbar-thin">
                    {filteredBend.map((bend) => (
                      <div
                        key={bend.idbend}
                        onClick={() => {
                          setFormState((p) => ({ ...p, idbend: String(bend.idbend) }));
                          setShowBendDropdown(false);
                          setBendSearch("");
                        }}
                        className={`px-3 py-1.5 hover:bg-blue-600 hover:text-white cursor-pointer text-[11px] border-b dark:border-slate-700 last:border-0 ${formState.idbend === String(bend.idbend) ? "bg-blue-500 text-white" : ""}`}
                      >
                        <div className="font-semibold">{bend.nama}</div>
                        {bend.nipbend && <div className="text-[10px] opacity-80">NIP: {bend.nipbend}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Keterangan */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>Keterangan</div>
          <div className="px-2 py-1.5">
            <textarea
              value={formState.keterangan}
              onChange={(e) => setFormState((p) => ({ ...p, keterangan: e.target.value }))}
              className={`w-full min-h-[60px] p-2 border rounded-sm text-xs outline-none focus:ring-1 focus:ring-blue-500 ${inputSurfaceClass}`}
              placeholder="Masukkan keterangan..."
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className={`flex justify-end items-center gap-2 px-2 py-2 border-t ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}>
          {error && <span className="text-[10px] text-rose-500 mr-auto ml-2 font-bold uppercase">{error}</span>}
          <button
            type="button"
            onClick={() => navigate("/setoran/setoran-pajak")}
            className={`h-7 px-4 rounded-full border text-[11px] font-bold ${isDarkMode ? "bg-slate-700 border-slate-500 text-slate-100 hover:bg-slate-600" : "bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200"}`}
          >
            BATAL
          </button>
          <button
            type="button"
            onClick={() => setDialog({
              title: "Konfirmasi Update",
              message: "Simpan perubahan data setoran ini?",
              variant: "warning",
              showCancel: true,
              onConfirm: doUpdate,
            })}
            disabled={loading}
            className={`h-7 px-4 rounded-full border text-[11px] font-bold flex items-center gap-2 ${isDarkMode ? "bg-blue-700 border-blue-500 text-white" : "bg-gradient-to-b from-blue-500 to-blue-600 border-blue-700 text-white"}`}
          >
            <Save size={14} /> SIMPAN PERUBAHAN
          </button>
        </div>
      </div>
    </div>
  );
};