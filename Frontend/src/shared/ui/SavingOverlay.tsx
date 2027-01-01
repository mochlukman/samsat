import { Loader2 } from 'lucide-react';

type SavingOverlayProps = {
  open: boolean;
  isDarkMode: boolean;
  label?: string;
};

export const SavingOverlay = ({ open, isDarkMode, label = 'Menyimpan data...' }: SavingOverlayProps) => {
  if (!open) return null;

  const panelClass = isDarkMode
    ? 'bg-slate-900 border-slate-700 text-white shadow-[0_20px_50px_rgba(0,0,0,0.5)]'
    : 'bg-white border-slate-200 text-slate-900 shadow-2xl';

  const skeletonClass = isDarkMode ? 'bg-slate-700/70' : 'bg-slate-200';

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center px-4 backdrop-blur-sm transition-all">
      <div className={`absolute inset-0 ${isDarkMode ? 'bg-black/70' : 'bg-slate-900/40'}`} />

      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className={`relative w-full max-w-md rounded-2xl border p-6 transition-all transform animate-in fade-in zoom-in duration-200 ${panelClass}`}
      >
        <div className="flex items-center gap-3">
          <Loader2 className={`h-5 w-5 animate-spin ${isDarkMode ? 'text-blue-400' : 'text-blue-600'}`} />
          <div className="text-sm font-bold">{label}</div>
        </div>

        <div className="mt-5 space-y-3 animate-pulse">
          <div className={`h-3 w-5/6 rounded ${skeletonClass}`} />
          <div className={`h-3 w-4/6 rounded ${skeletonClass}`} />
          <div className={`h-3 w-3/6 rounded ${skeletonClass}`} />
        </div>
      </div>
    </div>
  );
};

