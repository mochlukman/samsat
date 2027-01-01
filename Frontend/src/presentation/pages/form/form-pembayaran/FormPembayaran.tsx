import { ChevronLeft, Printer, RefreshCcw, Save } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { jsPDF } from "jspdf";
import { getStoredAuth } from "../../../../Api/appuser";
import {
  masterBendaharaApi,
  type MasterBendaharaRead,
} from "../../../../Api/masterbendahara";
import {
  pembayaranApi,
  type PembayaranDetailDTO,
} from "../../../../Api/pembayaran";
import { AppDialog, SavingOverlay, SectionCard } from "../../../../shared/ui";
import type { MainLayoutOutletContext } from "../../../layouts/MainLayout";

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

const toNumber = (value: unknown) => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^\d.-]/g, "");
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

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

const readText = (
  obj: Record<string, unknown> | null | undefined,
  keys: string[],
) => {
  if (!obj) return "";
  for (const key of keys) {
    const value = obj[key];
    const text = asText(value);
    if (text) return text;
  }
  return "";
};

const readAmount = (
  obj: Record<string, unknown> | null | undefined,
  keys: string[],
) => {
  if (!obj) return 0;
  for (const key of keys) {
    if (!(key in obj)) continue;
    const numeric = toNumber(obj[key]);
    if (Number.isFinite(numeric) && numeric !== 0) return numeric;
  }
  return 0;
};

const buildVehicleLabel = (payload: PembayaranDetailDTO["data_kendaraan"]) => {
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

type BendaharaSelectProps = {
  value: string;
  onSelect: (next: string) => void;
  disabled?: boolean;
  isDarkMode: boolean;
  inputClass: string;
};

const toNumberOrNull = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
};

const toBendaharaLabel = (bendahara: MasterBendaharaRead) => {
  const id = bendahara.idbend;
  const name = asText(bendahara.namarek);
  const norek = asText(bendahara.norek);
  const uid = asText(bendahara.uid);
  const suffixParts = [norek, uid].filter(Boolean);
  const suffix = suffixParts.length ? ` (${suffixParts.join(" / ")})` : "";
  return name ? `${name}${suffix}` : `Bendahara (${id})`;
};

const BendaharaSelect = ({
  value,
  onSelect,
  disabled = false,
  isDarkMode,
  inputClass,
}: BendaharaSelectProps) => {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MasterBendaharaRead[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const mergedInputClass = useMemo(
    () => `${inputClass} flex items-center justify-between gap-2 text-left`,
    [inputClass],
  );

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (rootRef.current && !rootRef.current.contains(target)) setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => searchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(handle);
  }, [open]);

  useEffect(() => {
    const auth = getStoredAuth();
    const id = toNumberOrNull(value);
    if (!auth || id === null) {
      setSelectedLabel(null);
      return;
    }

    const controller = new AbortController();
    void masterBendaharaApi
      .getById(auth, id, { signal: controller.signal })
      .then((bendahara) => setSelectedLabel(toBendaharaLabel(bendahara)))
      .catch(() => setSelectedLabel(`Bendahara (${id})`));

    return () => controller.abort();
  }, [value]);

  const fetchPage = async (nextPage: number, mode: "replace" | "append") => {
    const auth = getStoredAuth();
    if (!auth) {
      setItems([]);
      setHasMore(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const limit = 20;
      const list = await masterBendaharaApi.list(
        auth,
        { page: nextPage, limit, search: searchValue.trim() || null },
        { signal: controller.signal },
      );

      setHasMore(list.length === limit);
      setPage(nextPage);
      setItems((prev) => {
        const next = mode === "append" ? [...prev, ...list] : [...list];
        const uniq = new Map<number, MasterBendaharaRead>();
        next.forEach((item) => uniq.set(item.idbend, item));
        return Array.from(uniq.values());
      });
    } catch (e) {
      if (isAbortError(e)) return;
      setItems(mode === "append" ? items : []);
      setHasMore(false);
      setError(e instanceof Error ? e.message : "Gagal memuat data bendahara.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handle = window.setTimeout(() => {
      void fetchPage(1, "replace");
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, searchValue]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const selectedText =
    selectedLabel ??
    (value.trim() ? `Bendahara (${value.trim()})` : "Pilih Bendahara");

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className={mergedInputClass}
        onClick={() => setOpen((p) => !p)}
        disabled={disabled}
      >
        <span className={value.trim() ? "" : "text-gray-400"}>
          {selectedText}
        </span>
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
          className={`h-4 w-4 flex-none ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 10.94l3.71-3.71a.75.75 0 1 1 1.06 1.06l-4.24 4.24a.75.75 0 0 1-1.06 0L5.21 8.29a.75.75 0 0 1 .02-1.08Z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open ? (
        <div
          className={`absolute z-50 mt-1 w-full rounded-md border shadow-lg ${
            isDarkMode
              ? "bg-slate-900 border-slate-700"
              : "bg-white border-gray-200"
          }`}
        >
          <div className="p-2">
            <input
              ref={searchInputRef}
              type="text"
              className={inputClass}
              placeholder="Cari bendahara..."
              value={searchValue}
              onChange={(e) => {
                setSearchValue(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="max-h-72 overflow-auto custom-scrollbar">
            <button
              type="button"
              className={`w-full text-left px-3 py-2 text-xs ${
                isDarkMode
                  ? "text-slate-300 hover:bg-slate-800"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
              onClick={() => {
                onSelect("");
                setSelectedLabel(null);
                setOpen(false);
              }}
            >
              (Kosongkan)
            </button>

            {items.map((bendahara) => (
              <button
                key={bendahara.idbend}
                type="button"
                className={`w-full text-left px-3 py-2 text-xs ${
                  String(bendahara.idbend) === value.trim()
                    ? isDarkMode
                      ? "bg-blue-600/20 text-blue-200"
                      : "bg-blue-50 text-blue-700"
                    : isDarkMode
                      ? "text-slate-300 hover:bg-slate-800"
                      : "text-slate-700 hover:bg-slate-50"
                }`}
                onClick={() => {
                  onSelect(String(bendahara.idbend));
                  setSelectedLabel(toBendaharaLabel(bendahara));
                  setOpen(false);
                }}
              >
                {toBendaharaLabel(bendahara)}
              </button>
            ))}

            {loading ? (
              <div
                className={`px-3 py-2 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
              >
                Memuat...
              </div>
            ) : null}
            {error ? (
              <div className="px-3 py-2 text-xs text-rose-500">{error}</div>
            ) : null}
            {!loading && items.length === 0 ? (
              <div
                className={`px-3 py-2 text-xs ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}
              >
                Tidak ada data.
              </div>
            ) : null}
          </div>

          <div
            className={`border-t p-2 ${isDarkMode ? "border-slate-700" : "border-gray-200"}`}
          >
            <button
              type="button"
              className={`w-full px-3 py-2 rounded-md text-xs font-bold ${
                isDarkMode
                  ? "bg-slate-800 text-slate-200 hover:bg-slate-700"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              } disabled:opacity-50`}
              disabled={loading || !hasMore}
              onClick={() => void fetchPage(page + 1, "append")}
            >
              {hasMore ? "Muat lagi" : "Sudah semua"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export const FormPembayaran = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const params = useParams();

  const idpenetapan = useMemo(() => {
    const raw = params.idpenetapan ?? "";
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) ? parsed : null;
  }, [params.idpenetapan]);

  const [detail, setDetail] = useState<PembayaranDetailDTO | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [isFormInitialized, setIsFormInitialized] = useState(false);

  const [tglBayar, setTglBayar] = useState(todayIso());
  const [bayarPokok, setBayarPokok] = useState<string>("");
  const [bayarDenda, setBayarDenda] = useState<string>("");
  const [nomorSeri, setNomorSeri] = useState<string>("");
  const [bendaharaId, setBendaharaId] = useState<string>("");
  const [namaPenyetor, setNamaPenyetor] = useState<string>("");
  const [hitungSemuaSkp, setHitungSemuaSkp] = useState(false);

  const [dialog, setDialog] = useState<null | {
    title: string;
    message: string;
    variant: "info" | "success" | "warning" | "error";
    showCancel?: boolean;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: (() => void) | null;
  }>(null);

  const closeDialog = () => setDialog(null);

  const smallInputClass = `w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
    isDarkMode
      ? "bg-slate-900 border-slate-700 text-white"
      : "bg-white border-gray-200 text-gray-700"
  }`;

  const detailAbortRef = useRef<AbortController | null>(null);

  const fetchDetail = async (options?: {
    isCalculateAllSkp?: boolean;
    preserveDetailOnError?: boolean;
  }) => {
    if (!idpenetapan) {
      setDetail(null);
      setError("ID penetapan tidak valid.");
      return;
    }

    detailAbortRef.current?.abort();
    const controller = new AbortController();
    detailAbortRef.current = controller;

    const auth = getStoredAuth() ?? undefined;

    setIsLoading(true);
    setError(null);
    try {
      const result = await pembayaranApi.detail(idpenetapan, {
        auth,
        signal: controller.signal,
        params:
          options?.isCalculateAllSkp === undefined
            ? undefined
            : { is_calculate_all_skp: options.isCalculateAllSkp },
      });

      if (controller.signal.aborted) return;

      if (
        String(result.status ?? "").toLowerCase() !== "success" ||
        !result.data
      ) {
        if (!options?.preserveDetailOnError) setDetail(null);
        setError(result.message ?? "Gagal memuat detail pembayaran.");
        return;
      }

      setDetail(result.data);
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return;
      console.error("[API Error] gagal memuat detail pembayaran:", err);
      if (!options?.preserveDetailOnError) setDetail(null);
      setError("Gagal memuat detail pembayaran. Coba refresh.");
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  };

  useEffect(() => {
    setHitungSemuaSkp(false);
    void fetchDetail({ isCalculateAllSkp: false });
    return () => {
      detailAbortRef.current?.abort();
    };
  }, [idpenetapan, refreshToken]);

  const detailRecord = useMemo(
    () => (detail ?? {}) as unknown as Record<string, unknown>,
    [detail],
  );
  const pajakPokok = useMemo(
    () => (detail?.pajakpokok ?? null) as Record<string, unknown> | null,
    [detail?.pajakpokok],
  );
  const pajakProvinsi = useMemo(
    () => (detail?.pajakprovinsi ?? null) as Record<string, unknown> | null,
    [detail?.pajakprovinsi],
  );
  const denda = useMemo(
    () => (detail?.denda ?? null) as Record<string, unknown> | null,
    [detail?.denda],
  );

  const provinsiPkb = useMemo(
    () => readAmount(pajakProvinsi, ["pkb"]),
    [pajakProvinsi],
  );
  const provinsiBbnkb = useMemo(
    () => readAmount(pajakProvinsi, ["bbnkb", "bbn_kb"]),
    [pajakProvinsi],
  );
  const opsenPkb = useMemo(
    () => readAmount(pajakProvinsi, ["opsenpkb", "opsen_pkb"]),
    [pajakProvinsi],
  );
  const opsenBbnkb = useMemo(
    () => readAmount(pajakProvinsi, ["opsenbbnkb", "opsen_bbnkb"]),
    [pajakProvinsi],
  );
  const totalProvinsi = useMemo(() => {
    const raw = readAmount(pajakProvinsi, ["totalprovinsi", "total_provinsi"]);
    return raw || provinsiPkb + provinsiBbnkb;
  }, [pajakProvinsi, provinsiBbnkb, provinsiPkb]);
  const totalOpsen = useMemo(() => {
    const raw = readAmount(pajakProvinsi, ["totalopsen", "total_opsen"]);
    return raw || opsenPkb + opsenBbnkb;
  }, [opsenBbnkb, opsenPkb, pajakProvinsi]);
  const grandTotalOpsen = useMemo(() => {
    const raw = readAmount(pajakProvinsi, ["grandtotal", "grand_total"]);
    const fallback = totalProvinsi + totalOpsen;
    return raw || fallback;
  }, [pajakProvinsi, totalOpsen, totalProvinsi]);

  const pokokPkb = useMemo(
    () => readAmount(pajakPokok, ["pokok_pkb", "pokokpkb", "pkb_pokok", "pkb"]),
    [pajakPokok],
  );
  const pokokBbnkb = useMemo(
    () =>
      readAmount(pajakPokok, [
        "pokok_bbnkb",
        "pokokbbnkb",
        "bbnkb_pokok",
        "bbnkb",
      ]),
    [pajakPokok],
  );
  const pokokSwdkllj = useMemo(
    () =>
      readAmount(pajakPokok, [
        "pokok_swdkllj",
        "pokokswdkllj",
        "swdkllj_pokok",
        "swdkllj",
      ]),
    [pajakPokok],
  );
  const pokokPndb = useMemo(
    () =>
      readAmount(pajakPokok, [
        "pokok_pnbp",
        "pokokpndb",
        "pokokpndp",
        "pokokpnbp",
        "pndb",
        "pndp",
        "pnbp",
      ]),
    [pajakPokok],
  );
  const jumlahPokok = useMemo(
    () => pokokPkb + pokokBbnkb + pokokSwdkllj + pokokPndb,
    [pokokPkb, pokokBbnkb, pokokSwdkllj, pokokPndb],
  );

  const dendaPkb = useMemo(
    () => readAmount(denda, ["dendapkb", "denda_pkb", "pkb"]),
    [denda],
  );
  const dendaBbnkb = useMemo(
    () => readAmount(denda, ["dendabbnkb", "denda_bbnkb", "bbnkb"]),
    [denda],
  );
  const dendaSwdkllj = useMemo(
    () => readAmount(denda, ["dendaswdkllj", "denda_swdkllj", "swdkllj"]),
    [denda],
  );
  const dendaPndp = useMemo(
    () =>
      readAmount(denda, [
        "dendapndp",
        "dendapndb",
        "denda_pndp",
        "denda_pndb",
        "pndp",
        "pndb",
        "pnbp",
      ]),
    [denda],
  );
  const jumlahDenda = useMemo(
    () => dendaPkb + dendaBbnkb + dendaSwdkllj + dendaPndp,
    [dendaPkb, dendaBbnkb, dendaSwdkllj, dendaPndp],
  );

  useEffect(() => {
    if (!detail) return;
    setBayarPokok(jumlahPokok ? String(jumlahPokok) : "");
    setBayarDenda(jumlahDenda ? String(jumlahDenda) : "");
  }, [detail, jumlahPokok, jumlahDenda]);

  const nomorSkp = useMemo(() => {
    return asText(detail?.idkohir) || "-";
  }, [detail?.idkohir]);

  const kodeBayar = useMemo(
    () => readText(detailRecord, ["kodebayar", "kode_bayar", "kdbayar"]),
    [detailRecord],
  );
  const kodeNtpd = useMemo(
    () => readText(detailRecord, ["kodentpd", "kode_ntpd", "ntpd"]),
    [detailRecord],
  );

  const isKb = useMemo(() => {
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
    return normalized.startsWith("kb");
  }, [detailRecord]);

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

  const showSavedTables = Boolean(detail && (isKb || isNtpd));
  const pajakDetailRows = useMemo(
    () => detail?.pajakdetail ?? [],
    [detail?.pajakdetail],
  );
  const tglBayarDisplay = useMemo(() => {
    const fromDetail = asText(detailRecord.tglbayar);
    if (fromDetail) return formatDateDisplay(fromDetail);
    const fallback = normalizeIsoDate(tglBayar) || tglBayar;
    return formatDateDisplay(fallback);
  }, [detailRecord, tglBayar]);

  const handleCetak = async () => {
    const kode = asText(kodeBayar);
    if (!kode || !isKb || isLoading || saving || printing) return;

    const popup = window.open("", "_blank");
    if (!popup) {
      setDialog({
        title: "Popup diblokir",
        message: "Browser memblokir tab baru. Izinkan pop-up lalu coba lagi.",
        variant: "warning",
        onConfirm: closeDialog,
      });
      return;
    }

    try {
      popup.opener = null;
    } catch {
      // ignore
    }

    setPrinting(true);
    try {
      const auth = getStoredAuth() ?? undefined;
      const res = await pembayaranApi.cetak({ kodebayar: kode }, { auth });

      if (String(res.status ?? "").toLowerCase() !== "success" || !res.data) {
        popup.close();
        setDialog({
          title: "Gagal cetak",
          message: res.message ?? "Gagal memuat data cetak pembayaran.",
          variant: "error",
          onConfirm: closeDialog,
        });
        return;
      }

      const data = res.data;
      const record = data as unknown as Record<string, unknown>;

      const toAmount = (value: unknown) => {
        if (typeof value === "number")
          return Number.isFinite(value) ? value : 0;
        if (typeof value === "string") {
          const cleaned = value.replace(/[^\d.-]/g, "");
          const parsed = Number(cleaned);
          return Number.isFinite(parsed) ? parsed : 0;
        }
        return 0;
      };

      const formatAmount = (value: unknown) => {
        const numeric = toAmount(value);
        return new Intl.NumberFormat("id-ID", {
          maximumFractionDigits: 0,
        }).format(Math.round(numeric));
      };

      const readAmountSafe = (obj: Record<string, unknown>, keys: string[]) =>
        readAmount(obj, keys) || 0;

      const formatDateUpper = (value: unknown) => {
        const iso = normalizeIsoDate(value);
        if (!iso) return "";
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
        if (!match) return iso;
        const [, year, month, day] = match;
        const months = [
          "JANUARI",
          "FEBRUARI",
          "MARET",
          "APRIL",
          "MEI",
          "JUNI",
          "JULI",
          "AGUSTUS",
          "SEPTEMBER",
          "OKTOBER",
          "NOVEMBER",
          "DESEMBER",
        ];
        const idx = Number.parseInt(month, 10) - 1;
        const monthLabel = months[idx] ?? month;
        return `${Number.parseInt(day, 10)} ${monthLabel} ${year}`;
      };

      const pajakProvinsi = (data.pajakprovinsi ?? {}) as Record<
        string,
        unknown
      >;
      const pajakPokok = (data.pajakpokok ?? {}) as Record<string, unknown>;
      const denda = (data.denda ?? {}) as Record<string, unknown>;

      const bbnkb = readAmountSafe(pajakProvinsi, ["bbnkb", "bbn_kb"]);
      const opsenBbnkb = readAmountSafe(pajakProvinsi, [
        "opsen_bbnkb",
        "opsenbbnkb",
      ]);
      const dendaBbnkb = readAmountSafe(denda, ["denda_bbnkb", "dendabbnkb"]);
      const dendaOpsenBbnkb = readAmountSafe(denda, [
        "denda_opsen_bbnkb",
        "dendaopsenbbnkb",
      ]);

      const pkb = readAmountSafe(pajakProvinsi, ["pkb"]);
      const opsenPkb = readAmountSafe(pajakProvinsi, ["opsen_pkb", "opsenpkb"]);
      const dendaPkb = readAmountSafe(denda, ["denda_pkb", "dendapkb"]);
      const dendaOpsenPkb = readAmountSafe(denda, [
        "denda_opsen_pkb",
        "dendaopsenpkb",
      ]);

      const subtotalPkbBbnkb =
        bbnkb +
        opsenBbnkb +
        dendaBbnkb +
        dendaOpsenBbnkb +
        pkb +
        opsenPkb +
        dendaPkb +
        dendaOpsenPkb;

      const swdkllj = readAmountSafe(pajakPokok, [
        "pokok_swdkllj",
        "swdkllj",
        "pokokswdkllj",
      ]);
      const dendaSwdkllj = readAmountSafe(denda, [
        "denda_swdkllj",
        "dendaswdkllj",
      ]);
      const subtotalSwdkllj = swdkllj + dendaSwdkllj;

      const totalBayarRaw =
        (record.total_bayar as unknown) ??
        (record.totalbayar as unknown) ??
        data.total_bayar;
      const totalBayar =
        toAmount(totalBayarRaw) || subtotalPkbBbnkb + subtotalSwdkllj;

      const alamat = readText(record, [
        "alamat",
        "alamat_pemilik",
        "alamatpemilik",
      ]);
      const tglBerlaku =
        readText(record, ["tglkodebayar", "tgl_kodebayar", "tglkode"]) ||
        todayIso();

      const loadLogo = (path: string) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`Gagal memuat logo: ${path}`));
          img.src = `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;
        });

      const [logoPolantas, logoMalut, logoJasaRaharja] = await Promise.all([
        loadLogo("logo-polantas.png").catch(() => null),
        loadLogo("logo-malut.png").catch(() => null),
        loadLogo("logo-jasaraharja.png").catch(() => null),
      ]);

      const doc = new jsPDF({ unit: "mm", format: [80, 210] });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const marginX = 6;
      const contentW = pageW - marginX * 2;
      const labelW = 18;
      let y = 8;

      const ensureSpace = (needed: number) => {
        if (y + needed <= pageH - 6) return;
        doc.addPage();
        y = 8;
      };

      const hr = () => {
        ensureSpace(4);
        doc.setDrawColor(0);
        doc.setLineWidth(0.2);
        doc.line(marginX, y, pageW - marginX, y);
        y += 3;
      };

      const writeCentered = (text: string, fontSize: number, bold = false) => {
        ensureSpace(6);
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(fontSize);
        doc.text(text, pageW / 2, y, { align: "center" });
        y += Math.max(3.2, fontSize * 0.55);
      };

      const writeKeyValue = (
        label: string,
        value: string,
        valueBold = false,
      ) => {
        ensureSpace(6);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7);
        doc.text(label, marginX, y);
        doc.setFont("helvetica", valueBold ? "bold" : "normal");
        const lines = doc.splitTextToSize(
          value || "-",
          contentW - labelW,
        ) as string[];
        for (let idx = 0; idx < lines.length; idx++) {
          if (idx > 0) {
            ensureSpace(4);
            y += 3.6;
          }
          doc.text(lines[idx]!, pageW - marginX, y, { align: "right" });
        }
        y += 4.2;
      };

      const writeAmountRow = (label: string, amount: number, bold = false) => {
        ensureSpace(5);
        doc.setFont("helvetica", bold ? "bold" : "normal");
        doc.setFontSize(7);
        doc.text(label, marginX, y);
        doc.text(formatAmount(amount), pageW - marginX, y, { align: "right" });
        y += 4.2;
      };

      const drawLogos = () => {
        ensureSpace(14);
        const top = y;
        const boxH = 12;
        const colW = contentW / 3;
        const boxW = Math.min(18, colW * 0.9);
        const xLeft = marginX + colW * 0 + (colW - boxW) / 2;
        const xMid = marginX + colW * 1 + (colW - boxW) / 2;
        const xRight = marginX + colW * 2 + (colW - boxW) / 2;

        const drawFitImage = (
          img: HTMLImageElement,
          x: number,
          y: number,
          w: number,
          h: number,
        ) => {
          const imgW = img.naturalWidth || 1;
          const imgH = img.naturalHeight || 1;
          const boxRatio = w / h;
          const imgRatio = imgW / imgH;

          let drawW = w;
          let drawH = h;
          if (imgRatio > boxRatio) {
            drawW = w;
            drawH = w / imgRatio;
          } else {
            drawH = h;
            drawW = h * imgRatio;
          }

          const dx = x + (w - drawW) / 2;
          const dy = y + (h - drawH) / 2;
          doc.addImage(img, "PNG", dx, dy, drawW, drawH);
        };

        const drawFallback = (x: number, y: number, w: number, h: number) => {
          doc.setDrawColor(0);
          doc.setLineWidth(0.2);
          const r = Math.min(w, h) / 2;
          doc.circle(x + w / 2, y + h / 2, r);
        };

        if (logoPolantas) drawFitImage(logoPolantas, xLeft, top, boxW, boxH);
        else drawFallback(xLeft, top, boxW, boxH);

        if (logoMalut) drawFitImage(logoMalut, xMid, top, boxW, boxH);
        else drawFallback(xMid, top, boxW, boxH);

        if (logoJasaRaharja)
          drawFitImage(logoJasaRaharja, xRight, top, boxW, boxH);
        else drawFallback(xRight, top, boxW, boxH);

        y = top + boxH + 3;
      };

      drawLogos();
      writeCentered("Kantor Bersama SAMSAT Maluku Utara", 8.5, true);
      y += 1;
      writeCentered("Kode Bayar", 8, true);
      writeCentered(kode, 9.5, true);
      hr();

      writeKeyValue("NOPOL", asText(data.nopol) || "-", true);
      writeKeyValue("PEMILIK", asText(data.pemilik) || "-", true);
      writeKeyValue("ALAMAT", alamat || "-", false);
      hr();

      writeAmountRow("BBN-KB", bbnkb, false);
      writeAmountRow("Denda BBN-KB", dendaBbnkb, false);
      writeAmountRow("PKB", pkb + opsenPkb, false);
      writeAmountRow("Denda PKB", dendaPkb + dendaOpsenPkb, false);
      writeAmountRow("Jumlah PKB & BBN-KB", subtotalPkbBbnkb, true);
      y += 1;

      writeCentered("Rincian PKB & BBN-KB", 7.5, true);
      writeAmountRow("BBN-KB", bbnkb, false);
      writeAmountRow("Opsen BBN-KB", opsenBbnkb, false);
      writeAmountRow("Denda BBN-KB", dendaBbnkb, false);
      writeAmountRow("Denda Opsen BBN-KB", dendaOpsenBbnkb, false);
      doc.setDrawColor(120);
      doc.setLineWidth(0.2);
      doc.line(marginX, y, pageW - marginX, y);
      y += 3;
      doc.setDrawColor(0);
      writeAmountRow("PKB", pkb, false);
      writeAmountRow("Opsen PKB", opsenPkb, false);
      writeAmountRow("Denda PKB", dendaPkb, false);
      writeAmountRow("Denda Opsen PKB", dendaOpsenPkb, false);
      writeAmountRow("Jumlah PKB & BBN-KB", subtotalPkbBbnkb, true);
      y += 1;

      writeAmountRow("SWDKLLJ / IWKB", swdkllj, false);
      writeAmountRow("Denda SWDKLLJ / IWKB", dendaSwdkllj, false);
      writeAmountRow("Jumlah SWDKLLJ / IWKB", subtotalSwdkllj, true);
      y += 2;

      writeCentered("JUMLAH TOTAL", 8.5, true);
      writeCentered(formatAmount(totalBayar), 10.5, true);
      y += 2;

      writeCentered("PEMBAYARAN TAGIHAN", 7.5, true);
      const footerLines = doc.splitTextToSize(
        "KE BANK MALUKU-MALUKU UTARA MENGGUNAKAN KODE BAYAR INI YANG HANYA BERLAKU PADA TANGGAL",
        contentW,
      ) as string[];
      for (const line of footerLines) {
        writeCentered(line, 6.8, true);
      }
      writeCentered(
        formatDateUpper(tglBerlaku) || formatDateUpper(todayIso()),
        7.2,
        true,
      );

      const blobUrl = doc.output("bloburl") as unknown;
      popup.location.href =
        typeof blobUrl === "string" ? blobUrl : String(blobUrl);
    } catch (err: unknown) {
      popup.close();
      setDialog({
        title: "Gagal cetak",
        message:
          err instanceof Error
            ? err.message
            : "Gagal mencetak pembayaran. Coba lagi.",
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setPrinting(false);
    }
  };

  const jumlahTagihan = useMemo(() => {
    const fromDetail = readAmount(detailRecord, [
      "jumlah_tagihan",
      "jmltagihan",
      "total_tagihan",
      "total_bayar",
      "total",
    ]);
    if (fromDetail) return fromDetail;
    return jumlahPokok + jumlahDenda;
  }, [detailRecord, jumlahPokok, jumlahDenda]);

  const sudahDibayar = useMemo(
    () =>
      readAmount(detailRecord, [
        "sudah_dibayar",
        "jmlbayar",
        "jumlah_bayar",
        "dibayar",
        "paid_amount",
      ]),
    [detailRecord],
  );

  const belumDibayar = useMemo(() => {
    if (!Number.isFinite(jumlahTagihan) || jumlahTagihan <= 0) return 0;
    const remain =
      jumlahTagihan - (Number.isFinite(sudahDibayar) ? sudahDibayar : 0);
    return remain < 0 ? 0 : remain;
  }, [jumlahTagihan, sudahDibayar]);

  useEffect(() => {
    if (!detail || isFormInitialized) return;
    setTglBayar(
      normalizeIsoDate((detailRecord.tglbayar as string | undefined) ?? "") ||
        todayIso(),
    );

    const defaultPokok =
      jumlahPokok ||
      readAmount(pajakPokok, ["totalpokok", "total_pokok", "pokok", "total"]);
    const defaultDenda =
      jumlahDenda ||
      readAmount(denda, ["totaldenda", "total_denda", "denda", "total"]);

    setBayarPokok(defaultPokok ? String(defaultPokok) : "");
    setBayarDenda(defaultDenda ? String(defaultDenda) : "");
    setNomorSeri(readText(detailRecord, ["noseri", "no_seri", "nomor_seri"]));
    setNamaPenyetor(asText(detail.pemilik));
    setIsFormInitialized(true);
  }, [
    detail,
    detailRecord,
    denda,
    isFormInitialized,
    jumlahDenda,
    jumlahPokok,
    pajakPokok,
  ]);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    return "Terjadi kesalahan.";
  };

  const handleSimpan = async () => {
    if (!detail) return;

    const normalizedTglBayar = normalizeIsoDate(tglBayar) || todayIso();
    const jmlbayar = jumlahPokok + jumlahDenda;
    const normalizedNoSeri = nomorSeri.trim();
    const parsedBendaharaId = Number.parseInt(bendaharaId.trim(), 10);
    const normalizedBendaharaId = Number.isFinite(parsedBendaharaId)
      ? parsedBendaharaId
      : undefined;
    if (!Number.isFinite(jmlbayar) || jmlbayar <= 0) {
      setDialog({
        title: "Data belum lengkap",
        message: "Jumlah bayar tidak valid (JUMLAH POKOK + JUMLAH DENDA).",
        variant: "warning",
        onConfirm: closeDialog,
      });
      return;
    }

    setSaving(true);
    setError(null);
    const auth = getStoredAuth() ?? undefined;

    try {
      const payload = {
        idpenetapan: detail.idpenetapan,
        idkohir: detail.idkohir,
        tglbayar: normalizedTglBayar,
        jmlbayar,
        is_calculate_all_skp: hitungSemuaSkp,
        ...(normalizedNoSeri ? { noseri: normalizedNoSeri } : {}),
        ...(normalizedBendaharaId !== undefined
          ? { idbendahara: normalizedBendaharaId }
          : {}),
      };

      const res = await pembayaranApi.process(payload, { auth });

      if (String(res.status ?? "").toLowerCase() !== "success") {
        setDialog({
          title: "Gagal menyimpan",
          message: res.message ?? "Gagal menyimpan pembayaran.",
          variant: "error",
          onConfirm: closeDialog,
        });
        return;
      }

      const kode = asText(res.data?.kodebayar) || kodeBayar || "-";
      setIsFormInitialized(false);
      await fetchDetail({
        isCalculateAllSkp: hitungSemuaSkp,
        preserveDetailOnError: true,
      });
      setDialog({
        title: "Berhasil disimpan",
        message: `Kode bayar: ${kode}`,
        variant: "success",
        onConfirm: closeDialog,
      });
    } catch (err: unknown) {
      setDialog({
        title: "Gagal menyimpan",
        message: getErrorMessage(err),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setSaving(false);
    }
  };

  const InfoRow = ({
    label,
    value,
    mono,
  }: {
    label: string;
    value: ReactNode;
    mono?: boolean;
  }) => (
    <div className="flex justify-between gap-4">
      <span className={isDarkMode ? "text-slate-400" : "text-slate-500"}>
        {label}
      </span>
      <span
        className={`${isDarkMode ? "text-slate-100" : "text-slate-900"} ${mono ? "font-mono" : ""}`}
      >
        {value}
      </span>
    </div>
  );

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
    if (!kode || isLoading || saving || printing) return;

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
      doc.text("PEMERINTAH PROVINSI MALUKU UTARA", 105, 15, {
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
    if (!kode || isLoading || saving || printing) return;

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

  return (
    <div className="space-y-6">
      <SavingOverlay
        open={saving || printing}
        isDarkMode={isDarkMode}
        label={printing ? "Menyiapkan PDF..." : "Menyimpan pembayaran..."}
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
        onClose={closeDialog}
        onConfirm={() => {
          const handler = dialog?.onConfirm;
          if (handler) handler();
          else closeDialog();
        }}
      />

      <SectionCard
        title="Form Pembayaran"
        subtitle={
          <div className="text-xs">
            {idpenetapan ? (
              <div className="font-mono">ID Penetapan: {idpenetapan}</div>
            ) : null}
          </div>
        }
        action={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className={`px-3 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-gray-100 hover:bg-slate-800"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
              }`}
            >
              <ChevronLeft size={14} />
              Kembali
            </button>
            <button
              type="button"
              onClick={() => setRefreshToken((v) => v + 1)}
              disabled={isLoading || saving}
              className={`px-3 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-700 text-gray-100 hover:bg-slate-800"
                  : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
              } disabled:opacity-50`}
              title="Refresh"
            >
              <RefreshCcw size={14} />
              Refresh
            </button>

            {/* Tombol Cetak Dropdown - Muncul hanya jika status NTPD */}
            {isNtpd && (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setShowPrintDropdown(!showPrintDropdown)}
                  disabled={isLoading || saving || printing}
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
          </div>
        }
        isDarkMode={isDarkMode}
      >
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
            {error}
          </div>
        ) : null}

        {isLoading ? (
          <div
            className={`h-16 w-full rounded ${isDarkMode ? "bg-slate-700/70" : "bg-slate-200"} animate-pulse`}
          />
        ) : null}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard
          title="Identitas Kendaraan & Pemilik"
          isDarkMode={isDarkMode}
        >
          {!detail ? (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
            >
              Tidak ada data.
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <InfoRow
                label="No. Polisi"
                value={asText(detail.nopol) || "-"}
                mono
              />
              <InfoRow
                label="Data Kendaraan"
                value={buildVehicleLabel(detail.data_kendaraan)}
              />
              <InfoRow
                label="Rangka | Mesin"
                value={`${asText(detail.norangka) || "-"} | ${asText(detail.nomesin) || "-"}`}
                mono
              />
              <InfoRow
                label="BPKB | STNK"
                value={`${asText(detail.nobpkb) || "-"} | ${asText(detail.nostnk) || "-"}`}
                mono
              />
              <InfoRow
                label="Nama Pemilik"
                value={asText(detail.pemilik) || "-"}
              />
              <InfoRow
                label="Alamat Pemilik"
                value={asText(detail.alamat) || "-"}
              />
            </div>
          )}
        </SectionCard>

        <SectionCard title="Penetapan" isDarkMode={isDarkMode}>
          {!detail ? (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
            >
              Tidak ada data.
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <InfoRow label="Nomor SKP" value={nomorSkp} mono />
              <InfoRow
                label="Masa Pajak"
                value={`${formatDateDisplay(detail.masaawal)} s.d. ${formatDateDisplay(detail.masaakhir)}`}
              />
              <InfoRow
                label="Tanggal Penetapan"
                value={formatDateDisplay(detail.tglpenetapan)}
              />
              <InfoRow
                label="Jatuh Tempo"
                value={formatDateDisplay(detail.tgljatuhtempo)}
              />
              <InfoRow
                label="Kode Bayar | NTPD"
                value={
                  <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-blue-600 dark:text-blue-400 font-mono text-[13px]">
                        {kodeBayar || "-"}
                      </span>
                      {isKb ? (
                        <button
                          type="button"
                          onClick={() => void handleCetak()}
                          disabled={
                            !kodeBayar || isLoading || saving || printing
                          }
                          className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider font-bold inline-flex items-center gap-1 border shadow-sm transition-colors ${
                            isDarkMode
                              ? "bg-slate-800 border-slate-600 text-gray-200 hover:bg-slate-700"
                              : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                          } disabled:opacity-50`}
                          title="Cetak Kode Bayar"
                        >
                          <Printer size={12} />
                          Cetak
                        </button>
                      ) : null}
                    </div>
                    <span className="hidden sm:inline text-gray-300 dark:text-slate-600">
                      |
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-[13px]">
                      {kodeNtpd || "-"}
                    </span>
                  </div>
                }
              />
              <InfoRow
                label="Penetapan oleh"
                value={
                  readText(detailRecord, [
                    "penetapan_oleh",
                    "penetapanoleh",
                    "nmflow",
                    "kdflow",
                  ]) || "-"
                }
              />
              <InfoRow
                label="Pembayaran di"
                value={asText(detail.pembayaran_di) || "-"}
              />
              <InfoRow
                label="Status Bayar"
                value={asText(detail.statbayar) || "-"}
              />
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Rincian Pokok" isDarkMode={isDarkMode}>
          {!detail ? (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
            >
              Tidak ada data.
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <InfoRow label="- Pokok PKB" value={formatIdr(pokokPkb)} />
              <InfoRow label="- Pokok BBN-KB" value={formatIdr(pokokBbnkb)} />
              <InfoRow
                label="- Pokok SWDKLLJ"
                value={formatIdr(pokokSwdkllj)}
              />
              <InfoRow label="- Pokok PNDB" value={formatIdr(pokokPndb)} />
              <div
                className={`mt-3 flex justify-between gap-4 rounded-md border px-3 py-2 ${
                  isDarkMode
                    ? "border-slate-700 bg-slate-900/30"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <span className="font-bold">JUMLAH POKOK</span>
                <span className="font-bold">{formatIdr(jumlahPokok)}</span>
              </div>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Rincian Denda" isDarkMode={isDarkMode}>
          {!detail ? (
            <div
              className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
            >
              Tidak ada data.
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <InfoRow label="- Denda PKB" value={formatIdr(dendaPkb)} />
              <InfoRow label="- Denda BBN-KB" value={formatIdr(dendaBbnkb)} />
              <InfoRow
                label="- Denda SWDKLLJ"
                value={formatIdr(dendaSwdkllj)}
              />
              <InfoRow label="- Denda PNDP" value={formatIdr(dendaPndp)} />
              <div
                className={`mt-3 flex justify-between gap-4 rounded-md border px-3 py-2 ${
                  isDarkMode
                    ? "border-slate-700 bg-slate-900/30"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <span className="font-bold">JUMLAH DENDA</span>
                <span className="font-bold">{formatIdr(jumlahDenda)}</span>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Pembayaran" isDarkMode={isDarkMode}>
        {!detail ? (
          <div
            className={`text-sm ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
          >
            Tidak ada data.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-2 text-sm">
              <InfoRow
                label="Jumlah Tagihan"
                value={formatIdr(jumlahTagihan)}
              />
              <InfoRow label="Sudah Dibayar" value={formatIdr(sudahDibayar)} />
              <InfoRow label="BELUM DIBAYAR" value={formatIdr(belumDibayar)} />

              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    Tanggal Bayar
                  </span>
                  <input
                    style={{ colorScheme: isDarkMode ? "dark" : "light" }}
                    type="date"
                    value={normalizeIsoDate(tglBayar) || todayIso()}
                    onChange={(e) => setTglBayar(e.target.value)}
                    className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    - Bayar Pokok
                  </span>
                  <input
                    type="text"
                    value={formatIdr(bayarPokok)}
                    disabled
                    className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-gray-200 text-gray-700"
                    } text-right`}
                    placeholder="Rp 0"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    - Bayar Denda
                  </span>
                  <input
                    type="text"
                    value={formatIdr(bayarDenda)}
                    disabled
                    className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-gray-200 text-gray-700"
                    } text-right`}
                    placeholder="Rp 0"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    Nomor Seri
                  </span>
                  <input
                    value={nomorSeri}
                    onChange={(e) => setNomorSeri(e.target.value)}
                    className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                    placeholder="No seri"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <InfoRow
                label="- Total Bayar"
                value={formatIdr(jumlahPokok + jumlahDenda)}
              />
              <div className="pt-2 space-y-2">
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    Bendahara
                  </span>
                  <BendaharaSelect
                    value={bendaharaId}
                    onSelect={setBendaharaId}
                    disabled={!detail || isLoading || saving}
                    isDarkMode={isDarkMode}
                    inputClass={smallInputClass}
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={isDarkMode ? "text-slate-400" : "text-slate-500"}
                  >
                    Nama Penyetor
                  </span>
                  <input
                    value={namaPenyetor}
                    onChange={(e) => setNamaPenyetor(e.target.value)}
                    className={`w-44 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                      isDarkMode
                        ? "bg-slate-900 border-slate-700 text-white"
                        : "bg-white border-gray-200 text-gray-700"
                    }`}
                    placeholder="Nama penyetor"
                    readOnly
                  />
                </div>
              </div>

              <div
                className={`mt-4 pt-4 border-t ${isDarkMode ? "border-slate-700" : "border-gray-100"} flex justify-end`}
              >
                <label
                  className={`mr-auto inline-flex items-center gap-2 text-xs font-semibold select-none ${
                    isDarkMode ? "text-slate-200" : "text-gray-700"
                  } ${!detail || isLoading || saving ? "opacity-60" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={hitungSemuaSkp}
                    disabled={!detail || isLoading || saving}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setHitungSemuaSkp(next);
                      void fetchDetail({
                        isCalculateAllSkp: next,
                        preserveDetailOnError: true,
                      });
                    }}
                    className="h-4 w-4 accent-blue-600"
                  />
                  Hitung Semua SKP
                </label>
                <button
                  type="button"
                  onClick={() => void handleSimpan()}
                  disabled={!detail || isLoading || saving}
                  className="px-3 py-2 rounded-md text-xs font-bold inline-flex items-center gap-2 border bg-blue-600 border-blue-600 text-white hover:bg-blue-500 disabled:opacity-50"
                  title="Simpan"
                >
                  <Save size={14} />
                  Simpan
                </button>
              </div>
            </div>
          </div>
        )}
      </SectionCard>

      {showSavedTables ? (
        <SectionCard
          title="Rincian Pembayaran"
          isDarkMode={isDarkMode}
          noPadding
        >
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
                  <th className="px-6 py-3">Tanggal</th>
                  <th className="px-6 py-3">TBP</th>
                  <th className="px-6 py-3">Jenis</th>
                  <th className="px-6 py-3 text-right">Pokok</th>
                  <th className="px-6 py-3 text-right">Denda</th>
                  <th className="px-6 py-3 text-center">Cetak</th>
                  <th className="px-6 py-3 text-center">No. Seri</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
              >
                {pajakDetailRows.length ? (
                  pajakDetailRows.map((row, idx) => (
                    <tr key={idx}>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {formatDateDisplay(
                          asText(row.tanggal) || tglBayarDisplay,
                        ) || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs font-mono ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {asText(row.tbp) || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {asText(row.jenis) || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs text-right font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {formatIdr(toNumber(row.pokok))}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs text-right font-bold ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {formatIdr(toNumber(row.denda))}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {isNtpd ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                `/transaksi/transaksi-pembayaran/cetak-bukti-bayar/${idpenetapan}`,
                              )
                            }
                            disabled={
                              !kodeBayar || isLoading || saving || printing
                            }
                            className={`inline-flex items-center justify-center rounded-md border p-1.5 text-[11px] font-bold ${
                              isDarkMode
                                ? "bg-slate-900 border-slate-700 text-gray-100 hover:bg-slate-800"
                                : "bg-white border-gray-300 text-gray-700 hover:bg-gray-50"
                            } disabled:opacity-50`}
                            title="Cetak"
                          >
                            <Printer size={14} />
                          </button>
                        ) : (
                          <span
                            className={
                              isDarkMode ? "text-slate-500" : "text-gray-400"
                            }
                          >
                            -
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs font-mono ${isDarkMode ? "text-gray-200" : "text-gray-800"}`}
                      >
                        {asText(row.noseri) || "-"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={7}
                      className={`px-6 py-4 text-xs ${isDarkMode ? "text-slate-300" : "text-slate-600"}`}
                    >
                      Tidak ada data.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}

      {showSavedTables ? (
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
                  <th className="px-6 py-3">Komponen Provinsi</th>
                  <th className="px-6 py-3 text-right">Nilai</th>
                  <th
                    className={`w-px p-0 ${isDarkMode ? "bg-slate-600" : "bg-gray-200"}`}
                  ></th>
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
                    leftVal: provinsiPkb,
                    rightLab: "Opsen PKB",
                    rightVal: opsenPkb,
                  },
                  {
                    leftLab: "BBN-KB Provinsi",
                    leftVal: provinsiBbnkb,
                    rightLab: "Opsen BBN-KB",
                    rightVal: opsenBbnkb,
                  },
                  {
                    leftLab: "Provinsi (Total)",
                    leftVal: totalProvinsi,
                    rightLab: "Opsen (Total)",
                    rightVal: totalOpsen,
                  },
                ].map((row, idx) => (
                  <tr key={idx}>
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
                    <td
                      className={`w-px p-0 ${isDarkMode ? "bg-slate-700" : "bg-gray-100"}`}
                    ></td>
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
                    {formatIdr(grandTotalOpsen)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
};
