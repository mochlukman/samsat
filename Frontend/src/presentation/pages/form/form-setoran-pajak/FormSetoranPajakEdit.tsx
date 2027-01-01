import { Save, ChevronDown, ChevronLeft, Search } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useLocation, useNavigate, useParams, useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  getBendaharaList,
  getSetoranDetail,
  updateSetoranHeader,
  type Bendahara,
  type CreateSetoranPayload,
} from "../../../../Api/setoranpajak";
import { getErrorMessage } from "../../../../shared/helpers";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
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
  const location = useLocation();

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

        if (!detailData.can_edit) {
          navigate("/setoran/setoran-pajak", { replace: true });
          return;
        }
        setBendaharaList(bendData.filter(b => b.idupt === detailData.idupt));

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
  }, [idsts, navigate]);

  const doUpdate = async () => {
    // Validasi: pastikan idbend sudah terpilih jika user ingin update
    if (!formState.tglsts || !formState.keterangan.trim()) {
      setDialog({
        title: "Validasi Gagal",
        message: "Tanggal dan Keterangan wajib diisi.",
        variant: "error",
      });
      return;
    }

    const payload: Partial<CreateSetoranPayload> = {
      tglsts: formState.tglsts,
      keterangan: formState.keterangan.trim(),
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
        onConfirm: () => navigate("/setoran/setoran-pajak", { replace: true, state: location.state }),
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

  const gridRowClass = `grid grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)] gap-1 sm:gap-4 p-3 sm:px-5 text-sm border-b ${isDarkMode ? "border-slate-700" : "border-slate-200"}`;
  const labelCellClass = "px-2 sm:py-4 font-semibold";
  const inputSurfaceClass = isDarkMode ? "bg-slate-900 border-slate-700 text-white" : "bg-white border-gray-300 text-black";
  const fieldClass = `w-full p-2 rounded border focus:ring-2 focus:ring-blue-500 outline-none ${inputSurfaceClass}`;

  if (initialLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-10 space-y-2">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        <p className="text-xs">Memuat data detail...</p>
      </div>
    );
  }

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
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

      <SectionCard title="Edit Setoran Pajak" subtitle="Informasi setoran pajak (STS)" isDarkMode={isDarkMode} noPadding>
        <div className="overflow-visible">

        {/* Tanggal STS */}
        <div className={gridRowClass}>
          <label htmlFor="sts-date" className={labelCellClass}>Tanggal STS</label>
          <div className="px-2 py-1.5 flex items-center">
            <input
              id="sts-date"
              type="date"
              max={new Date().toLocaleDateString("sv-SE")}
              value={formState.tglsts}
              onChange={(e) => setFormState((p) => ({ ...p, tglsts: e.target.value }))}
              className={`${fieldClass} w-36 text-sm ${isDarkMode ? "[color-scheme:dark]" : "[color-scheme:light]"}`}
            />
          </div>
        </div>

        {/* UPT Penyetor (Read Only - Teks dari uptd_penyetor) */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>UPT Penyetor</div>
          <div className="px-2 py-1.5">
            <div className={`${fieldClass} flex min-h-11 max-w-lg items-center cursor-not-allowed`}>
              <span className="truncate">{formState.uptd_penyetor}</span>
            </div>
            <p className="text-[10px] mt-1 text-gray-400 italic font-medium">* UPT tidak dapat diubah.</p>
          </div>
        </div>

        {/* Bendahara (Searchable Dropdown) */}
        <div className={gridRowClass}>
          <div id="sts-Bend" className={labelCellClass}>Bendahara</div>
          <div className="px-2 py-1.5" ref={bendRef}>
            <div className="relative w-full max-w-lg" onKeyDown={event => {
              if (event.key === "Escape") {
                setShowBendDropdown(false);
                event.currentTarget.querySelector("button")?.focus();
              }
            }}>
              <button type="button" aria-labelledby="sts-Bend sts-Bend-value" aria-expanded={showBendDropdown}
                onClick={() => setShowBendDropdown(!showBendDropdown)}
                className={`${fieldClass} flex items-center justify-between gap-2 text-left text-sm font-normal cursor-pointer`}
              >
                <span id="sts-Bend-value" className="truncate">
                  {/* Tampilkan penyetor_name dari detail, atau nama dari list bendahara jika sudah dipilih */}
                  {formState.idbend 
                    ? bendaharaList.find((b) => String(b.idbend) === formState.idbend)?.nama 
                    : formState.penyetor_name || "Pilih Bendahara..."}
                </span>
                <ChevronDown size={14} className={showBendDropdown ? "rotate-180 transition-transform" : "transition-transform"} />
              </button>
              
              {showBendDropdown && (
                <div className={`absolute z-[100] w-full mt-1 border rounded-md shadow-xl ${isDarkMode ? "bg-slate-800 border-slate-600 text-slate-100" : "bg-white border-gray-300 text-gray-700"}`}>
                  <div className="p-1 border-b dark:border-slate-600 flex items-center px-2 bg-gray-50 dark:bg-slate-900">
                    <Search size={12} className="text-gray-400 mr-2" />
                    <input
                      autoFocus
                      placeholder="Cari Bendahara..."
                      aria-label="Cari bendahara"
                      value={bendSearch}
                      onChange={(e) => setBendSearch(e.target.value)}
                      className="w-full h-7 bg-transparent outline-none text-[11px]"
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto scrollbar-thin">
                    {filteredBend.map((bend) => (
                        <button type="button" style={{width: "100%", textAlign: "left"}}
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
                        </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Keterangan */}
        <div className={gridRowClass}>
          <label htmlFor="sts-note" className={labelCellClass}>Keterangan</label>
          <div className="px-2 py-1.5">
            <textarea
              id="sts-note"
              maxLength={100}
              value={formState.keterangan}
              onChange={(e) => setFormState((p) => ({ ...p, keterangan: e.target.value }))}
              className={`${fieldClass} min-h-[60px] text-sm`}
              placeholder="Masukkan keterangan..."
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap justify-end items-center gap-3 px-4 py-3">
          {error && <span role="alert" className="text-sm text-rose-700 dark:text-rose-300 mr-auto">{error}</span>}
          <button
            type="button"
            onClick={() => navigate("/setoran/setoran-pajak", { state: location.state })}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-bold transition-colors ${isDarkMode ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-600 hover:text-blue-600 hover:bg-gray-100"}`}
          >
            <ChevronLeft size={18} /> Kembali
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-bold text-white bg-blue-700 hover:bg-blue-800"
          >
            <Save size={16} /> Simpan perubahan
          </button>
        </div>
        </div>
      </SectionCard>
    </div>
  );
};
