import { Save, ChevronDown, ChevronLeft, Search } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { appUserMe, getStoredAuth } from "../../../../Api/appuser";
import { masterUptApi, type MasterUptRead } from "../../../../Api/masterupt";
import {
  createSetoranPajak,
  getBendaharaList,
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
    tglsts: new Date().toLocaleDateString("sv-SE"),
    keterangan: "",
    idupt: "",
    idbend: "",
  });

  // State untuk Custom Dropdown
  const [bendSearch, setBendSearch] = useState("");
  const [showBendDropdown, setShowBendDropdown] = useState(false);

  // Ref untuk mendeteksi klik di luar dropdown
  const bendRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;

    let active = true;

    const loadData = async () => {
      const profileRequest = appUserMe(auth).catch(() => null);
      try {
        const [uptData, bendData] = await Promise.all([
          masterUptApi.list(auth),
          getBendaharaList(),
        ]);
        if (!active) return;
        setUptList(uptData);
        setBendaharaList(Array.isArray(bendData) ? bendData : []);

        const profile = await profileRequest;
        if (!active || profile?.idupt == null) return;

        const idupt = String(profile.idupt);
        if (!uptData.some((upt) => String(upt.idupt) === idupt)) {
          const defaultUpt = await masterUptApi.getById(auth, idupt).catch(() => null);
          if (!active || !defaultUpt) return;
          setUptList([...uptData, defaultUpt]);
        }

        setFormState((previous) =>
          previous.idupt ? previous : { ...previous, idupt },
        );
      } catch {
        if (active) setError("Gagal memuat data dropdown");
      }
    };

    void loadData();

    // Close dropdown when clicking outside
    const handleClickOutside = (event: MouseEvent) => {
      if (bendRef.current && !bendRef.current.contains(event.target as Node))
        setShowBendDropdown(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      active = false;
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const doSubmit = async () => {
  // 1. Validasi input
  if (
    !formState.tglsts ||
    !formState.idupt ||
    !formState.idbend ||
    !formState.keterangan.trim()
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
  const filteredBend = bendaharaList.filter((b) => b.idupt === Number(formState.idupt) &&
    b.nama?.toLowerCase().includes(bendSearch.toLowerCase()),
  );

  const gridRowClass = `grid grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)] gap-1 sm:gap-4 p-3 sm:px-5 text-sm border-b ${isDarkMode ? "border-slate-700" : "border-slate-200"}`;
  const labelCellClass = "px-2 sm:py-4 font-semibold";
  const inputSurfaceClass = isDarkMode
    ? "bg-slate-900 border-slate-700 text-white"
    : "bg-white border-gray-300 text-black";
  const fieldClass = `w-full p-2 rounded border focus:ring-2 focus:ring-blue-500 outline-none ${inputSurfaceClass}`;

  return (
    <div className={`-mb-6 -mt-3 flex min-h-0 flex-col gap-3 text-sm ${isDarkMode ? "text-gray-300" : "text-gray-700"}`}>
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
      <SectionCard title="Tambah Setoran Pajak" subtitle="Informasi setoran pajak (STS)" isDarkMode={isDarkMode} noPadding>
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
              onChange={(e) =>
                setFormState((p) => ({ ...p, tglsts: e.target.value }))
              }
              className={`${fieldClass} w-36 text-sm ${isDarkMode ? "[color-scheme:dark]" : "[color-scheme:light]"}`}
            />
          </div>
        </div>

        {/* UPT Penyetor (Custom Searchable Dropdown) */}
        <div className={gridRowClass}>
          <div id="sts-Upt" className={labelCellClass}>UPT Penyetor</div>
          <div className="px-2 py-1.5">
            <select aria-labelledby="sts-Upt" className={fieldClass} value={formState.idupt}
              onChange={event => {
                const idupt = event.target.value;
                setFormState(previous => ({ ...previous, idupt, idbend: "" }));
                setBendSearch("");
              }}>
              <option value="">Pilih UPT Penyetor</option>
              {uptList.filter(unit => String(unit.idupt) === formState.idupt ||
                bendaharaList.some(b => b.idupt === unit.idupt)).map(unit => (
                <option key={unit.idupt} value={unit.idupt}>{unit.nmupt}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Bendahara (Custom Searchable Dropdown) */}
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
              </button>

              {showBendDropdown && (
                <div
                  className={`absolute z-[100] w-full mt-1 border rounded-md shadow-xl ${isDarkMode ? "bg-slate-800 border-slate-600 text-slate-100" : "bg-white border-gray-300 text-gray-700"}`}
                >
                  <div className="p-1 border-b dark:border-slate-600 flex items-center px-2 bg-opacity-50 bg-gray-50 dark:bg-slate-900">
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
                    {filteredBend.length > 0 ? (
                      filteredBend.map((bend) => (
                        <button type="button" style={{width: "100%", textAlign: "left"}}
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
                        </button>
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
          <label htmlFor="sts-note" className={labelCellClass}>Keterangan</label>
          <div className="px-2 py-1.5">
            <textarea
              id="sts-note"
              maxLength={100}
              value={formState.keterangan}
              onChange={(e) =>
                setFormState((p) => ({ ...p, keterangan: e.target.value }))
              }
              className={`${fieldClass} min-h-[60px] text-sm`}
              placeholder="Masukkan keterangan..."
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div
          className="flex flex-wrap justify-end items-center gap-3 px-4 py-3"
        >
          {error && (
            <span role="alert" className="text-sm text-rose-700 dark:text-rose-300 mr-auto">
              {error}
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate("/setoran/setoran-pajak")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-bold transition-colors ${isDarkMode ? "text-slate-400 hover:text-white hover:bg-slate-800" : "text-gray-600 hover:text-blue-600 hover:bg-gray-100"}`}
          >
            <ChevronLeft size={18} /> Kembali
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-bold text-white bg-blue-700 hover:bg-blue-800"
          >
            <Save size={16} /> Simpan data
          </button>
        </div>
        </div>
      </SectionCard>
    </div>
  );
};
