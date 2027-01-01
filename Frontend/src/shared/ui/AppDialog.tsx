import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type AppDialogVariant = "info" | "success" | "warning" | "error";

type AppDialogProps = {
  open: boolean;
  isDarkMode: boolean;
  title: string;
  message: string;
  variant?: AppDialogVariant;
  confirmText?: string;
  cancelText?: string;
  showCancel?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

const getVariantConfig = (variant: AppDialogVariant, isDarkMode: boolean) => {
  switch (variant) {
    case "success":
      return {
        Icon: CheckCircle2,
        iconClass: isDarkMode ? "text-green-400" : "text-green-600",
        ringClass: isDarkMode ? "border-green-400/20 bg-green-400/10" : "border-green-100 bg-green-50",
        btnClass: "bg-green-600 hover:bg-green-700",
      };
    case "warning":
      return {
        Icon: AlertCircle,
        iconClass: isDarkMode ? "text-amber-400" : "text-amber-600",
        ringClass: isDarkMode ? "border-amber-400/20 bg-amber-400/10" : "border-amber-100 bg-amber-50",
        btnClass: "bg-amber-600 hover:bg-amber-700",
      };
    case "error":
      return {
        Icon: AlertCircle,
        iconClass: isDarkMode ? "text-red-400" : "text-red-600",
        ringClass: isDarkMode ? "border-red-400/20 bg-red-400/10" : "border-red-100 bg-red-50",
        btnClass: "bg-red-600 hover:bg-red-700",
      };
    case "info":
    default:
      return {
        Icon: Info,
        iconClass: isDarkMode ? "text-blue-400" : "text-blue-600",
        ringClass: isDarkMode ? "border-blue-400/20 bg-blue-400/10" : "border-blue-100 bg-blue-50",
        btnClass: "bg-blue-600 hover:bg-blue-700",
      };
  }
};

export const AppDialog = ({
  open,
  isDarkMode,
  title,
  message,
  variant = "info",
  confirmText = "OK",
  cancelText = "Batal",
  showCancel = false,
  onConfirm,
  onClose,
}: AppDialogProps) => {
  if (!open) return null;

  const { Icon, iconClass, ringClass, btnClass } = getVariantConfig(variant, isDarkMode);
  
  // Penyesuaian Panel agar lebih "deep" di dark mode dibanding background tabel
  const panelClass = isDarkMode
    ? "bg-slate-900 border-slate-700 shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
    : "bg-white border-slate-200 shadow-2xl";

  const closeClass = isDarkMode
    ? "border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-red-400"
    : "border-gray-200 text-gray-400 hover:bg-gray-100 hover:text-red-500";

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center px-4 backdrop-blur-sm transition-all">
      {/* Overlay Gelap */}
      <div className={`absolute inset-0 ${isDarkMode ? 'bg-black/70' : 'bg-slate-900/40'}`} onClick={onClose} />
      
      <div className={`relative w-full max-w-md rounded-2xl border transition-all transform animate-in fade-in zoom-in duration-200 ${panelClass}`}>
        {/* Tombol Close Pojok Kanan Atas */}
        <button
          onClick={onClose}
          className={`absolute right-4 top-4 p-1.5 rounded-xl border transition-colors ${closeClass}`}
          aria-label="Tutup dialog"
        >
          <X size={18} />
        </button>

        <div className="p-8">
          <div className="flex flex-col items-center text-center">
            {/* Icon Container dengan Ring Lembut */}
            <div className={`w-16 h-16 rounded-full border-2 ${ringClass} flex items-center justify-center mb-4`}>
              <Icon size={32} className={iconClass} />
            </div>
            
            <div className="space-y-2">
              <h3 className={`text-lg font-bold leading-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                {title}
              </h3>
              <p className={`text-sm leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {message}
              </p>
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse sm:flex-row justify-center gap-3">
            {showCancel && (
              <button
                type="button"
                onClick={onClose}
                className={`flex-1 px-5 py-2.5 rounded-xl text-xs font-bold tracking-widest uppercase transition-all ${
                  isDarkMode
                    ? "bg-slate-800 text-slate-300 hover:bg-slate-700"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {cancelText}
              </button>
            )}
            <button
              type="button"
              onClick={onConfirm}
              className={`flex-1 px-5 py-2.5 rounded-xl text-xs font-bold tracking-widest uppercase text-white shadow-lg shadow-blue-900/20 transition-all active:scale-95 ${btnClass}`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};