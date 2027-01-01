import {
  BadgeCheck,
  Ban,
  CheckCircle2,
  CreditCard,
  Filter,
  RefreshCcw,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import { getStoredAuth } from "../../../Api/appuser";
import {
  pembayaranApi,
  type PembayaranListItemDTO,
  type PembayaranListParams,
} from "../../../Api/pembayaran";
import { getErrorMessage } from "../../../shared/helpers";
import { AppDialog, SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import { getStoredAccess, normalizeGroupCode } from "../../../shared/auth/access";

type SearchField =
  | "nopol"
  | "nomorLama"
  | "namaPemilik"
  | "alamatPemilik"
  | "nomorSkp"
  | "tanggalSkp"
  | "jatuhTempo"
  | "tglProses"
  | "tglBayar"
  | "noSeri"
  | "kodeBayar"
  | "kodeNtpd"
  | "kbAktif"
  | "kbExpired";

type SortKey =
  | "nopol"
  | "pemilik"
  | "jenis"
  | "jtTempo"
  | "skp"
  | "status"
  | "validjr"
  | "validpol"
  | "lokasi"
  | "noseri"
  | "hitung"
  | "bank";

const title = "Pembayaran";

const formatDateCell = (value: string | null | undefined) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  return trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
};

const formatDateDisplay = (value: unknown) => {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";

  const iso = trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }

  const dmyMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})/.exec(trimmed);
  if (dmyMatch) {
    const [, day, month, year] = dmyMatch;
    return `${day}/${month}/${year}`;
  }

  return iso;
};

const normalizeDateValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : "";

const toLocalIsoDate = (date: Date) => {
  const offsetMinutes = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offsetMinutes * 60_000);
  return local.toISOString().slice(0, 10);
};

const isAbortError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: unknown }).name === "AbortError";

const isTruthyFlag = (value: unknown) => {
  if (value === true) return true;
  if (typeof value === "number") return value === 1;
  const text = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!text) return false;
  return ["1", "y", "yes", "true", "valid", "validated", "ok"].includes(text);
};

const readStatusLabel = (item: PembayaranListItemDTO) => {
  const raw = String(item.status ?? "").trim();
  return raw || "-";
};

const readSkpLabel = (item: PembayaranListItemDTO) => {
  const raw = String(item.idkohir ?? item.skp ?? "").trim();
  return raw || "-";
};

const readBankCodes = (item: PembayaranListItemDTO) => ({
  kodebayar: item.kodebayar?.trim(),
  ntpd: item.ntpd?.trim() || item.kodentpd?.trim(),
});

const readHitungLabel = (item: PembayaranListItemDTO) =>
  item.allow_calculate ? "Hitung" : "-";

export const TransaksiPembayaranPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialPage = Math.max(
    1,
    Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
  );

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "jtTempo",
    direction: "asc",
  });
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchField, setSearchField] = useState<SearchField>("nopol");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [tglProsesAwal, setTglProsesAwal] = useState(() =>
    toLocalIsoDate(new Date()),
  );
  const [tglProsesAkhir, setTglProsesAkhir] = useState(() =>
    toLocalIsoDate(new Date()),
  );
  const [matchExact, setMatchExact] = useState(false);

  const [hitungDenda, setHitungDenda] = useState(false);
  const [skpLokal, setSkpLokal] = useState(false);

  const [items, setItems] = useState<PembayaranListItemDTO[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [actionId, setActionId] = useState<number | null>(null);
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

  const searchFieldOptions = useMemo(
    () => [
      { label: "Nomor Polisi", key: "nopol" },
      { label: "Nomor Lama", key: "nomorLama" },
      { label: "Nama Pemilik", key: "namaPemilik" },
      { label: "Alamat Pemilik", key: "alamatPemilik" },
      { label: "Nomor SKP", key: "nomorSkp" },
      { label: "Tanggal SKP", key: "tanggalSkp" },
      { label: "Jatuh Tempo", key: "jatuhTempo" },
      { label: "Tgl Proses", key: "tglProses" },
      { label: "Tgl Bayar", key: "tglBayar" },
      { label: "No seri", key: "noSeri" },
      { label: "Kode bayar", key: "kodeBayar" },
      { label: "Kode NTPD", key: "kodeNtpd" },
      { label: "KB aktif", key: "kbAktif" },
      { label: "KB Expired", key: "kbExpired" },
    ],
    [],
  );

  const isRangeSearch = searchField === "tglProses";
  const isDateSearch =
    searchField === "tanggalSkp" ||
    searchField === "jatuhTempo" ||
    searchField === "tglBayar";
  const isBooleanSearch =
    searchField === "kbAktif" || searchField === "kbExpired";

  const setPageInUrl = (page: number) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(page));
    setSearchParams(next, { replace: true });
  };

  const goToPage = (page: number) => {
    const nextPage = Math.max(1, page);
    setCurrentPage(nextPage);
    setPageInUrl(nextPage);
  };

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      if (currentPage !== 1) goToPage(1);
    }, 450);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, searchField]);

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const load = async () => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const auth = getStoredAuth();
        const authPayload = auth ?? undefined;

        const params: PembayaranListParams = {
          page: currentPage,
          limit: itemsPerPage,
          is_match: matchExact,
        };

        if (isRangeSearch) {
          params.tglproses_awal = normalizeDateValue(tglProsesAwal);
          params.tglproses_akhir = normalizeDateValue(tglProsesAkhir);
        } else if (isBooleanSearch) {
          if (searchField === "kbAktif") params.kb_aktif = true;
          if (searchField === "kbExpired") params.kb_expired = true;
        } else {
          const effectiveQuery = isDateSearch
            ? normalizeDateValue(searchQuery)
            : debouncedSearchQuery.trim();

          if (effectiveQuery) {
            if (searchField === "nopol") {
              params.nopol = effectiveQuery.replace(/\s+/g, "").toUpperCase();
            } else if (searchField === "nomorLama") {
              params.nomor_lama = effectiveQuery;
            } else if (searchField === "namaPemilik") {
              params.nama_pemilik = effectiveQuery;
            } else if (searchField === "alamatPemilik") {
              params.alamat_pemilik = effectiveQuery;
            } else if (searchField === "nomorSkp") {
              params.nokohir = effectiveQuery;
            } else if (searchField === "tanggalSkp") {
              params.tglpenetapan = effectiveQuery;
            } else if (searchField === "jatuhTempo") {
              params.tgljatuhtempo = effectiveQuery;
            } else if (searchField === "tglBayar") {
              params.tglbayar = effectiveQuery;
            } else if (searchField === "noSeri") {
              params.noseri = effectiveQuery;
            } else if (searchField === "kodeBayar") {
              params.kodebayar = effectiveQuery;
            } else if (searchField === "kodeNtpd") {
              params.kode_ntpd = effectiveQuery;
            }
          }
        }

        const result = await pembayaranApi.list(params, {
          auth: authPayload,
          signal: controller.signal,
        });

        if (!isMounted) return;

        if (String(result.status ?? "").toLowerCase() !== "success") {
          setLoadError(result.message ?? "Gagal memuat data pembayaran.");
          setTotalCount(0);
          setItems([]);
          return;
        }

        const pageData = result.data ?? {
          total: 0,
          items: [],
          page: 1,
          limit: itemsPerPage,
        };

        setTotalCount(typeof pageData.total === "number" ? pageData.total : 0);
        setItems(Array.isArray(pageData.items) ? pageData.items : []);
      } catch (error) {
        if (!isMounted || controller.signal.aborted || isAbortError(error))
          return;
        console.error(
          "[API Error] Terjadi kesalahan saat mengambil data pembayaran:",
          error,
        );
        setLoadError(
          "Gagal memuat data dari server. Coba refresh atau periksa koneksi/API.",
        );
        setTotalCount(null);
        setItems([]);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void load();
    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [
    currentPage,
    itemsPerPage,
    searchField,
    isRangeSearch,
    isDateSearch,
    isBooleanSearch,
    searchQuery,
    debouncedSearchQuery,
    tglProsesAwal,
    tglProsesAkhir,
    matchExact,
    refreshToken,
  ]);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const sortedItems = useMemo(() => {
    const next = [...items];
    const key = String(sortConfig.key ?? "") as SortKey;
    if (!key) return next;

    const readKey = (item: PembayaranListItemDTO): string => {
      switch (key) {
        case "nopol":
          return String(item.nopol ?? "");
        case "pemilik":
          return String(item.pemilik ?? "");
        case "jenis":
          return String(item.jenis ?? "");
        case "jtTempo":
          return formatDateCell(item.tgljatuhtempo);
        case "skp":
          return readSkpLabel(item);
        case "status":
          return readStatusLabel(item);
        case "validjr":
          return String(item.validjr ?? "");
        case "validpol":
          return String(item.validpol ?? "");
        case "lokasi":
          return String(item.lokasi ?? "");
        case "noseri":
          return String(item.noseri ?? "");
        case "hitung":
          return readHitungLabel(item);
        case "bank": {
          const { kodebayar, ntpd } = readBankCodes(item);
          return [kodebayar, ntpd].filter(Boolean).join("\n") || "-";
        }
        default:
          return "";
      }
    };

    next.sort((a, b) => {
      const left = readKey(a);
      const right = readKey(b);
      if (left === right) return 0;
      return left < right
        ? sortConfig.direction === "asc"
          ? -1
          : 1
        : sortConfig.direction === "asc"
          ? 1
          : -1;
    });
    return next;
  }, [items, sortConfig]);

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;

  const totalPages = useMemo(() => {
    const total = totalCount ?? 0;
    return Math.max(1, Math.ceil(total / itemsPerPage));
  }, [itemsPerPage, totalCount]);

  const visiblePages = useMemo(() => {
    const maxVisible = 3;
    if (totalPages <= maxVisible) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const start = Math.min(
      Math.max(1, currentPage - 1),
      totalPages - (maxVisible - 1),
    );
    return Array.from({ length: maxVisible }, (_, idx) => start + idx);
  }, [currentPage, totalPages]);

  const handleBayar = async (item: PembayaranListItemDTO) => {
    const idpenetapan = item.idpenetapan;
    if (!Number.isFinite(idpenetapan)) return;

    setActionId(idpenetapan);
    try {
      const auth = getStoredAuth() ?? undefined;

      const detail = await pembayaranApi.detail(idpenetapan, { auth });
      if (String(detail.status ?? "").toLowerCase() !== "success" || !detail.data) {
        setDialog({
          title: "Gagal memuat detail",
          message: detail.message ?? "Gagal memuat detail pembayaran.",
          variant: "error",
          onConfirm: closeDialog,
        });
        return;
      }
    } catch (error) {
      console.error("[API Error] detail pembayaran gagal:", error);
      setDialog({
        title: "Gagal memuat detail",
        message: "Gagal memuat detail pembayaran. Coba lagi.",
        variant: "error",
        onConfirm: closeDialog,
      });
      return;
    } finally {
      setActionId((prev) => (prev === idpenetapan ? null : prev));
    }

    navigate(`/transaksi/transaksi-pembayaran/proses/${idpenetapan}`);
  };

  const doBatal = async (idpenetapan: number) => {
    if (!Number.isFinite(idpenetapan)) return;
    setActionId(idpenetapan);
    try {
      const auth = getStoredAuth() ?? undefined;
      const result = await pembayaranApi.batal(idpenetapan, { auth });
      if (String(result.status ?? "").toLowerCase() !== "success") {
        setDialog({
          title: "Gagal membatalkan",
          message: result.message ?? "Gagal membatalkan pembayaran.",
          variant: "error",
          onConfirm: closeDialog,
        });
        return;
      }
      setRefreshToken((v) => v + 1);
      setDialog({
        title: "Berhasil",
        message: "Pembayaran berhasil dibatalkan.",
        variant: "success",
        onConfirm: closeDialog,
      });
    } catch (error) {
      console.error("[API Error] batal pembayaran gagal:", error);
      setDialog({
        title: "Gagal membatalkan",
        message: getErrorMessage(error, "Gagal membatalkan pembayaran. Coba lagi."),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setActionId((prev) => (prev === idpenetapan ? null : prev));
    }
  };

  const handleBatal = (idpenetapan: number) => {
    if (!Number.isFinite(idpenetapan)) return;
    setDialog({
      title: "Konfirmasi",
      message: "Batalkan pembayaran ini?",
      variant: "warning",
      showCancel: true,
      confirmText: "Ya, Batalkan",
      cancelText: "Batal",
      onConfirm: () => {
        closeDialog();
        void doBatal(idpenetapan);
      },
    });
  };

  const handleValidasi = async (idpenetapan: number, mode: "jr" | "polisi", cancel = false) => {
    if (!Number.isFinite(idpenetapan)) return;
    setActionId(idpenetapan);
    try {
      const auth = getStoredAuth() ?? undefined;
      const result =
        mode === "jr"
          ? await pembayaranApi.validasiJr(idpenetapan, { auth, cancel })
          : await pembayaranApi.validasiPolisi(idpenetapan, { auth, cancel });

      if (String(result.status ?? "").toLowerCase() !== "success" ||
          result.data?.field !== (mode === "jr" ? "validjr" : "validpol") ||
          result.data?.value !== (cancel ? "0" : "1")) {
        setDialog({
          title: "Validasi gagal",
          message: result.message ?? "Validasi gagal.",
          variant: "error",
          onConfirm: closeDialog,
        });
        return;
      }
      setRefreshToken((v) => v + 1);
      setDialog({
        title: "Berhasil",
        message: `Validasi ${mode === "jr" ? "JR" : "Polisi"} ${cancel ? "dibatalkan" : "berhasil"}.`,
        variant: "success",
        onConfirm: closeDialog,
      });
    } catch (error) {
      console.error("[API Error] validasi gagal:", error);
      setDialog({
        title: "Validasi gagal",
        message: getErrorMessage(error, "Validasi gagal. Coba lagi."),
        variant: "error",
        onConfirm: closeDialog,
      });
    } finally {
      setActionId((prev) => (prev === idpenetapan ? null : prev));
    }
  };

  const confirmRevoke = (id: number, mode: "jr" | "polisi") => {
    setDialog({
      title: "Batalkan validasi",
      message: "Batalkan validasi " + (mode === "jr" ? "JR" : "Polisi") + " untuk SKP ini?",
      variant: "warning",
      showCancel: true,
      confirmText: "Ya, Batalkan",
      cancelText: "Kembali",
      onConfirm: () => {
        closeDialog();
        void handleValidasi(id, mode, true);
      },
    });
  };

  const currentRole = normalizeGroupCode(getStoredAccess()?.kdgroup);
  const canReceivePayment = ["PENERIMAAN", "ADMINUPT", "ADMINISTRATOR"].includes(currentRole);
  const canValidateJr = currentRole === "JR" || currentRole === "ADMINJR";
  const canValidatePolisi = currentRole === "POLISI" || currentRole === "ADMINPOL";

  const subtitleContent = (
    <div className="flex flex-wrap items-center gap-3">
      <span>{`Manajemen data ${title} aktif`}</span>
      <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
        <input
          type="checkbox"
          checked={hitungDenda}
          onChange={(event) => setHitungDenda(event.target.checked)}
          className="w-4 h-4 accent-blue-600"
        />
        Hitung Denda
      </label>
      <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
        <input
          type="checkbox"
          checked={skpLokal}
          onChange={(event) => setSkpLokal(event.target.checked)}
          className="w-4 h-4 accent-blue-600"
        />
        SKP Lokal
      </label>
    </div>
  );

  const currentItems = sortedItems;
  const indexOfLastItem = indexOfFirstItem + currentItems.length;

  return (
    <div className="space-y-6">
      <div
        className={`p-4 rounded-lg border flex flex-col sm:flex-row justify-between items-center gap-4 ${
          isDarkMode
            ? "bg-slate-800 border-slate-700"
            : "bg-white border-gray-200"
        }`}
      >
        <div className="flex gap-2 w-full sm:w-auto">
          <select
            aria-label="Kolom pencarian"
            value={searchField}
            onChange={(event) => {
              const nextField = event.target.value as SearchField;
              setSearchField(nextField);
              setSearchQuery("");
              setDebouncedSearchQuery("");
              if (currentPage !== 1) goToPage(1);
            }}
            className={`search-param-select px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            {searchFieldOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>

          {isRangeSearch ? (
            <div className="flex gap-2 w-full sm:w-auto">
              <input
                type="date"
                value={tglProsesAwal}
                onChange={(event) => setTglProsesAwal(event.target.value)}
                className={`px-3 py-2 w-full sm:w-44 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
              />
              <input
                type="date"
                value={tglProsesAkhir}
                onChange={(event) => setTglProsesAkhir(event.target.value)}
                className={`px-3 py-2 w-full sm:w-44 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300 text-gray-700"
                }`}
              />
            </div>
          ) : isBooleanSearch ? (
            <div
              className={`px-3 py-2 rounded-md text-sm font-semibold border ${
                isDarkMode
                  ? "bg-slate-900 border-slate-600 text-white"
                  : "bg-gray-50 border-gray-300 text-gray-700"
              }`}
            >
              Filter aktif
            </div>
          ) : (
            <div className="relative w-full sm:w-64">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type={isDateSearch ? "date" : "text"}
              aria-label={`Cari ${title}`}
              placeholder={`Cari ${title}...`}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                  isDarkMode
                    ? "bg-slate-900 border-slate-600 text-white"
                    : "bg-gray-50 border-gray-300"
                }`}
              />
            </div>
          )}

          <button
            type="button"
            className={`p-2 border rounded-md ${
              isDarkMode ? "border-slate-600" : "border-gray-300"
            }`}
            title="Filter"
          >
            <Filter size={18} />
          </button>

          <label
            className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
              isDarkMode ? "text-slate-300" : "text-gray-500"
            }`}
          >
            <input
              type="checkbox"
              checked={matchExact}
              onChange={(event) => {
                setMatchExact(event.target.checked);
                if (currentPage !== 1) goToPage(1);
              }}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>

        <button
          type="button"
          onClick={() => setRefreshToken((v) => v + 1)}
          disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <RefreshCcw size={16} /> Refresh
        </button>
      </div>

      <SectionCard
        title={`Daftar ${title}`}
        subtitle={subtitleContent}
        noPadding
        isDarkMode={isDarkMode}
        action={
          <div
            className={`flex items-center gap-2 text-xs font-bold ${
              isDarkMode ? "text-gray-400" : "text-gray-500"
            }`}
          >
            <span>Tampilkan</span>
            <select
              aria-label="Jumlah baris per halaman"
              value={itemsPerPage}
              onChange={(event) => {
                setItemsPerPage(Number(event.target.value));
                goToPage(1);
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? "bg-slate-700 border-slate-600 text-white"
                  : "bg-white border-gray-300 text-gray-700"
              }`}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
            </select>
            <span>entri</span>
          </div>
        }
      >
        {loadError ? (
          <div className="px-6 py-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {loadError}
            </div>
          </div>
        ) : null}

        <div className="overflow-auto max-h-[65vh] table-scroll">
          <table className="w-full text-left min-w-[1200px]">
            <thead
              className={`text-xs uppercase font-bold sticky top-0 z-10 ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                <SortableHeader
                  label="Nopol"
                  sortKey="nopol"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Pemilik"
                  sortKey="pemilik"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="Jenis"
                  sortKey="jenis"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="J.Tempo"
                  sortKey="jtTempo"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="SKP"
                  sortKey="skp"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="Status"
                  sortKey="status"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <th className="px-6 py-3 text-center">Batal</th>
                <th className="px-6 py-3 text-center">Bayar</th>
                <SortableHeader
                  label="JR"
                  sortKey="validjr"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="Polisi"
                  sortKey="validpol"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="Lokasi"
                  sortKey="lokasi"
                  currentSort={sortConfig}
                  onSort={handleSort}
                />
                <SortableHeader
                  label="No. Seri"
                  sortKey="noseri"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="Hitung"
                  sortKey="hitung"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
                <SortableHeader
                  label="Bank"
                  sortKey="bank"
                  currentSort={sortConfig}
                  onSort={handleSort}
                  className="text-center"
                />
              </tr>
            </thead>
            <tbody
              className={`divide-y ${
                isDarkMode ? "divide-slate-700" : "divide-gray-100"
              }`}
            >
              {isLoading ? (
                <tr>
                  <td
                    colSpan={14}
                    className={`px-6 py-6 text-center text-xs ${
                      isDarkMode ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    Memuat data...
                  </td>
                </tr>
              ) : currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={14}
                    className={`px-6 py-6 text-center text-xs ${
                      isDarkMode ? "text-gray-300" : "text-gray-600"
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : (
                currentItems.map((item, idx) => {
                  const id = item.idpenetapan;
                  const statusLabel = readStatusLabel(item);
                  const skpLabel = readSkpLabel(item);
                  const { kodebayar, ntpd } = readBankCodes(item);
                  const jtTempoLabel =
                    formatDateDisplay(item.tgljatuhtempo) || "-";
                  const isValidJr = isTruthyFlag(item.validjr);
                  const isValidPol = isTruthyFlag(item.validpol);
                  const isBusy = actionId === id;
                  const billed = Boolean(item.kodebayar?.trim() || item.ntpd?.trim() || item.kodentpd?.trim());

                  return (
                    <tr
                      key={`${id}-${idx}`}
                      className={`hover:${
                        isDarkMode ? "bg-slate-700" : "bg-gray-50"
                      } transition-colors`}
                    >
                      <td
                        className={`px-6 py-4 text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span className="font-mono text-blue-600">
                          {String(item.nopol ?? "").trim() || "-"}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-4 text-[11px] leading-tight ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                          {String(item.pemilik ?? "").trim() || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {String(item.jenis ?? "").trim() || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {jtTempoLabel}
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span className="font-mono text-blue-600">
                          {skpLabel}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-[11px] leading-tight ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span
                          className={`px-2 py-1 rounded-full font-bold text-[11px] leading-tight ${
                            statusLabel.toLowerCase().includes("kb")
                              ? "bg-green-100 text-green-700" // Hijau jika ada 'kb'
                              : statusLabel.toLowerCase().includes("skp")
                                ? "bg-orange-100 text-orange-700" // Orange jika ada 'skp'
                                : "bg-gray-100 text-gray-700" // Warna default jika tidak ada keduanya
                          }`}
                        >
                          {statusLabel}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleBatal(id)}
                          disabled={isBusy || isLoading || !canReceivePayment || !billed || Boolean(item.ntpd)}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? "text-red-400 hover:bg-red-400/10"
                              : "text-red-600 hover:bg-red-50"
                          } disabled:opacity-50`}
                          title="Batal"
                        >
                          <Ban
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button
                          type="button"
                          onClick={() => void handleBayar(item)}
                          disabled={isBusy || isLoading || !canReceivePayment || !isValidJr || !isValidPol}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? "text-blue-400 hover:bg-blue-400/10"
                              : "text-blue-600 hover:bg-blue-50"
                          } disabled:opacity-50`}
                          title="Bayar"
                        >
                          <CreditCard
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      </td>
                      <td className="px-6 py-4 text-center text-[11px] leading-tight">
                        {isValidJr && canValidateJr && !billed ? (
                          <button type="button" disabled={isBusy || isLoading}
                            className="text-green-700 underline disabled:opacity-50"
                            onClick={() => confirmRevoke(id, "jr")}>
                            Valid · Batalkan
                          </button>
                        ) : isValidJr ? (
                          <span className="px-2 py-1 rounded-full font-bold text-[11px] leading-tight bg-green-100 text-green-700">
                            Valid
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleValidasi(id, "jr")}
                            disabled={isBusy || isLoading || billed || !canValidateJr}
                            title={canValidateJr ? "Validasi JR" : "Hanya JR atau ADMINJR yang dapat memvalidasi"}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-blue-400 hover:bg-blue-400/10"
                                : "text-blue-600 hover:bg-blue-50"
                            } disabled:opacity-50`}
                          >
                            <CheckCircle2
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center text-[11px] leading-tight">
                        {isValidPol && item.police_approved && canValidatePolisi && !billed ? (
                          <button type="button" disabled={isBusy || isLoading}
                            className="text-green-700 underline disabled:opacity-50"
                            onClick={() => confirmRevoke(id, "polisi")}>
                            Valid · Batalkan
                          </button>
                        ) : isValidPol ? (
                          <span className="px-2 py-1 rounded-full font-bold text-[11px] leading-tight bg-green-100 text-green-700">
                            Valid
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleValidasi(id, "polisi")}
                            disabled={isBusy || isLoading || billed || !canValidatePolisi}
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-blue-400 hover:bg-blue-400/10"
                                : "text-blue-600 hover:bg-blue-50"
                            } disabled:opacity-50`}
                            title={canValidatePolisi ? "Validasi Polisi" : "Hanya POLISI atau ADMINPOL yang dapat memvalidasi"}
                          >
                            <BadgeCheck
                              size={18}
                              className="group-hover:scale-110 transition-transform"
                            />
                          </button>
                        )}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        {String(item.lokasi ?? "").trim() || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span className="font-mono text-blue-600">
                          {String(item.noseri ?? "").trim() || "-"}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span className="font-mono text-blue-600">
                          {readHitungLabel(item)}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-4 text-center text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-600"
                        }`}
                      >
                        <span className="whitespace-nowrap font-mono">
                          {kodebayar && (
                            <span className={isDarkMode ? "text-blue-300" : "text-blue-600"}>
                              {kodebayar}
                            </span>
                          )}
                          {kodebayar && ntpd && " | "}
                          {ntpd && (
                            <span className={isDarkMode ? "text-emerald-300" : "text-emerald-700"}>
                              {ntpd}
                            </span>
                          )}
                          {!kodebayar && !ntpd && "-"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
            {Math.min(indexOfLastItem, totalCount ?? indexOfLastItem)} dari{" "}
            {totalCount ?? 0} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => goToPage(Math.max(1, currentPage - 1))}
              disabled={isLoading || currentPage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            {visiblePages.map((page) => (
              <button
                key={page}
                onClick={() => goToPage(page)}
                disabled={isLoading}
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                } disabled:opacity-50`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => goToPage(Math.min(totalPages, currentPage + 1))}
              disabled={isLoading || currentPage === totalPages}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Berikutnya
            </button>
          </div>
        </div>
      </SectionCard>

      <AppDialog
        open={dialog !== null}
        isDarkMode={isDarkMode}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        variant={dialog?.variant ?? "info"}
        showCancel={dialog?.showCancel ?? false}
        confirmText={dialog?.confirmText}
        cancelText={dialog?.cancelText}
        onClose={closeDialog}
        onConfirm={() => {
          const handler = dialog?.onConfirm;
          if (handler) {
            handler();
          }
        }}
      />
    </div>
  );
};
