import { Save, ChevronDown, Search } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { getStoredAuth } from "../../../../Api/appuser";
import { masterUptApi, type MasterUptRead } from "../../../../Api/masterupt";
import {
  createSetoranPajak,
  getBendaharaList,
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
  idupt: string;
  idbend: string;
};

export const FormSetoranPajakTambah = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [uptList, setUptList] = useState<MasterUptRead[]>([]);
  const [bendaharaList, setBendaharaList] = useState<Bendahara[]>([]);
  const [formState, setFormState] = useState<FormState>({
    tglsts: new Date().toISOString().split("T")[0],
    keterangan: "",
    idupt: "",
    idbend: "",
  });

  // State untuk Custom Dropdown
  const [uptSearch, setUptSearch] = useState("");
  const [bendSearch, setBendSearch] = useState("");
  const [showUptDropdown, setShowUptDropdown] = useState(false);
  const [showBendDropdown, setShowBendDropdown] = useState(false);

  // Ref untuk mendeteksi klik di luar dropdown
  const uptRef = useRef<HTMLDivElement>(null);
  const bendRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;

    const loadData = async () => {
      try {
        const [uptData, bendData] = await Promise.all([
          masterUptApi.list(auth),
          getBendaharaList({} as Bendahara),
        ]);
        setUptList(uptData);
        setBendaharaList(Array.isArray(bendData) ? bendData : []);
      } catch {
        setError("Gagal memuat data dropdown");
      }
    };

    void loadData();

    // Close dropdown when clicking outside
    const handleClickOutside = (event: MouseEvent) => {
      if (uptRef.current && !uptRef.current.contains(event.target as Node))
        setShowUptDropdown(false);
      if (bendRef.current && !bendRef.current.contains(event.target as Node))
        setShowBendDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const doSubmit = async () => {
  // 1. Validasi input
  if (
    !formState.tglsts ||
    !formState.idupt ||
    !formState.idbend ||
    !formState.keterangan
  ) {
    setDialog({
      title: "Validasi Gagal",
      message: "Semua field wajib diisi.",
      variant: "error",
    });
    return;
  }

  // 2. Definisi payload secara eksplisit (Ini solusinya)
  const payload: CreateSetoranPayload = {
    tglsts: formState.tglsts.trim(),
    keterangan: formState.keterangan.trim(),
    idupt: Number(formState.idupt),
    idbend: Number(formState.idbend),
  };

  setLoading(true);
  try {
    // 3. Kirim variabel payload ke API
    await createSetoranPajak(payload); 
    
    setDialog({
      title: "Berhasil",
      message: "Setoran pajak berhasil ditambahkan.",
      variant: "success",
      onConfirm: () => navigate("/setoran/setoran-pajak", { replace: true }),
    });
  } catch (e) {
    const msg = getErrorMessage(e);
    setError(msg);
    setDialog({
      title: "Gagal",
      message: msg,
      variant: "error",
    });
  } finally {
    setLoading(false);
  }
};

  // Filter Logic
  const filteredUpt = uptList.filter((u) =>
    u.nmupt?.toLowerCase().includes(uptSearch.toLowerCase()),
  );
  const filteredBend = bendaharaList.filter((b) =>
    b.nama?.toLowerCase().includes(bendSearch.toLowerCase()),
  );

  const gridRowClass = `grid grid-cols-[180px_1fr] text-xs border-t ${isDarkMode ? "border-slate-600" : "border-gray-300"}`;
  const labelCellClass = `px-3 py-2 border-r font-semibold ${isDarkMode ? "border-slate-600 bg-slate-700 text-slate-100" : "border-gray-300 bg-gray-100 text-gray-700"}`;
  const inputSurfaceClass = isDarkMode
    ? "bg-slate-900 border-slate-500 text-slate-100"
    : "bg-gray-100 border-gray-300 text-gray-700";

  return (
    <div className="w-full overflow-x-auto pb-20">
      {" "}
      {/* pb-20 agar dropdown bawah tidak terpotong */}
      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""} // Pastikan string, bukan undefined
        message={dialog?.message ?? ""} // Pastikan string, bukan undefined
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel}
        onClose={() => setDialog(null)}
        onConfirm={() => {
          if (dialog?.onConfirm) {
            dialog.onConfirm();
          } else {
            setDialog(null);
          }
        }}
      />
      <SavingOverlay
        open={loading}
        isDarkMode={isDarkMode}
        label="Menyimpan data..."
      />
      <div
        className={`min-w-[860px] border rounded-md ${isDarkMode ? "border-slate-600 bg-slate-800" : "border-gray-300 bg-white"}`}
      >
        <div
          className={`px-3 py-1 text-center text-[13px] font-bold rounded-t-md ${isDarkMode ? "bg-slate-700 text-slate-100" : "bg-[#9dbbe8] text-[#12213d]"}`}
        >
          Form Tambah Setoran Pajak (STS)
        </div>

        {/* Tanggal STS */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>Tanggal STS</div>
          <div className="px-2 py-1.5 flex items-center">
            <input
              type="date"
              value={formState.tglsts}
              onChange={(e) =>
                setFormState((p) => ({ ...p, tglsts: e.target.value }))
              }
              className={`h-6 px-2 border rounded-sm text-xs focus:ring-1 focus:ring-blue-500 outline-none ${inputSurfaceClass} ${isDarkMode ? "[color-scheme:dark]" : "[color-scheme:light]"}`}
            />
          </div>
        </div>

        {/* UPT Penyetor (Custom Searchable Dropdown) */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>UPT Penyetor</div>
          <div className="px-2 py-1.5" ref={uptRef}>
            <div className="relative w-[400px]">
              <div
                onClick={() => setShowUptDropdown(!showUptDropdown)}
                className={`h-6 px-2 border rounded-sm text-xs flex items-center justify-between cursor-pointer ${inputSurfaceClass}`}
              >
                <span className="truncate">
                  {uptList.find((u) => String(u.idupt) === formState.idupt)
                    ?.nmupt || "Pilih UPT..."}
                </span>
                <ChevronDown
                  size={14}
                  className={
                    showUptDropdown
                      ? "rotate-180 transition-transform"
                      : "transition-transform"
                  }
                />
              </div>

              {showUptDropdown && (
                <div
                  className={`absolute z-50 w-full mt-1 border rounded-sm shadow-xl ${isDarkMode ? "bg-slate-800 border-slate-600 text-slate-100" : "bg-white border-gray-300 text-gray-700"}`}
                >
                  <div className="p-1 border-b dark:border-slate-600 flex items-center px-2 bg-opacity-50 bg-gray-50 dark:bg-slate-900">
                    <Search size={12} className="text-gray-400 mr-2" />
                    <input
                      autoFocus
                      placeholder="Cari UPT..."
                      value={uptSearch}
                      onChange={(e) => setUptSearch(e.target.value)}
                      className="w-full h-7 bg-transparent outline-none text-[11px]"
                    />
                  </div>
                  <div className="max-h-[200px] overflow-y-auto scrollbar-thin">
                    {filteredUpt.length > 0 ? (
                      filteredUpt.map((upt) => (
                        <div
                          key={upt.idupt}
                          onClick={() => {
                            setFormState((p) => ({
                              ...p,
                              idupt: String(upt.idupt),
                            }));
                            setShowUptDropdown(false);
                            setUptSearch("");
                          }}
                          className={`px-3 py-1.5 hover:bg-blue-600 hover:text-white cursor-pointer text-[11px] border-b border-gray-50 dark:border-slate-700 last:border-0 ${formState.idupt === String(upt.idupt) ? "bg-blue-500 text-white" : ""}`}
                        >
                          {upt.nmupt}
                        </div>
                      ))
                    ) : (
                      <div className="p-2 text-center text-gray-500 italic text-[11px]">
                        Data tidak ditemukan
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bendahara (Custom Searchable Dropdown) */}
        <div className={gridRowClass}>
          <div className={labelCellClass}>Bendahara</div>
          <div className="px-2 py-1.5" ref={bendRef}>
            <div className="relative w-[400px]">
              <div
                onClick={() => setShowBendDropdown(!showBendDropdown)}
                className={`h-6 px-2 border rounded-sm text-xs flex items-center justify-between cursor-pointer ${inputSurfaceClass}`}
              >
                <span className="truncate">
                  {bendaharaList.find(
                    (b) => String(b.idbend) === formState.idbend,
                  )?.nama || "Pilih Bendahara..."}
                </span>
                <ChevronDown
                  size={14}
                  className={
                    showBendDropdown
                      ? "rotate-180 transition-transform"
                      : "transition-transform"
                  }
                />
              </div>

              {showBendDropdown && (
                <div
                  className={`absolute z-50 w-full mt-1 border rounded-sm shadow-xl ${isDarkMode ? "bg-slate-800 border-slate-600 text-slate-100" : "bg-white border-gray-300 text-gray-700"}`}
                >
                  <div className="p-1 border-b dark:border-slate-600 flex items-center px-2 bg-opacity-50 bg-gray-50 dark:bg-slate-900">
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
                    {filteredBend.length > 0 ? (
                      filteredBend.map((bend) => (
                        <div
                          key={bend.idbend}
                          onClick={() => {
                            setFormState((p) => ({
                              ...p,
                              idbend: String(bend.idbend),
                            }));
                            setShowBendDropdown(false);
                            setBendSearch("");
                          }}
                          className={`px-3 py-1.5 hover:bg-blue-600 hover:text-white cursor-pointer text-[11px] border-b border-gray-50 dark:border-slate-700 last:border-0 ${formState.idbend === String(bend.idbend) ? "bg-blue-500 text-white" : ""}`}
                        >
                          <div className="font-semibold">{bend.nama}</div>
                          {bend.nipbend && (
                            <div className="text-[10px] opacity-80">
                              NIP: {bend.nipbend}
                            </div>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-2 text-center text-gray-500 italic text-[11px]">
                        Data tidak ditemukan
                      </div>
                    )}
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
              onChange={(e) =>
                setFormState((p) => ({ ...p, keterangan: e.target.value }))
              }
              className={`w-full min-h-[60px] p-2 border rounded-sm text-xs outline-none focus:ring-1 focus:ring-blue-500 ${inputSurfaceClass}`}
              placeholder="Masukkan keterangan..."
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div
          className={`flex justify-end items-center gap-2 px-2 py-2 border-t ${isDarkMode ? "border-slate-600" : "border-gray-300"}`}
        >
          {error && (
            <span className="text-[10px] text-rose-500 mr-auto ml-2 font-bold uppercase">
              {error}
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate("/setoran/setoran-pajak")}
            className={`h-7 px-4 rounded-full border text-[11px] font-bold ${isDarkMode ? "bg-slate-700 border-slate-500 text-slate-100 hover:bg-slate-600" : "bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200"}`}
          >
            BATAL
          </button>
          <button
            type="button"
            onClick={() =>
              setDialog({
                title: "Konfirmasi",
                message: "Yakin ingin simpan data?",
                variant: "warning",
                showCancel: true,
                onConfirm: doSubmit,
              })
            }
            disabled={loading}
            className={`h-7 px-4 rounded-full border text-[11px] font-bold flex items-center gap-2 ${isDarkMode ? "bg-blue-700 border-blue-500 text-white" : "bg-gradient-to-b from-blue-500 to-blue-600 border-blue-700 text-white"}`}
          >
            <Save size={14} /> SIMPAN DATA
          </button>
        </div>
      </div>
    </div>
  );
};
