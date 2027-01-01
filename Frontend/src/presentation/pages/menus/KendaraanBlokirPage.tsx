import { vehicleAllowed } from "../../../shared/auth/vehicle";
import { Calendar, Edit, Filter, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import { getStoredAuth } from "../../../Api/appuser";
import {
  masterWpApi,
  type MasterWp,
  type MasterWpListParams,
} from "../../../Api/masterwp";
import {
  formatNopol,
  masterWpDummyApi,
  parseNopol,
} from "../../../Api/masterwpDummy";
import { SectionCard, SortableHeader } from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";
import {
  appGroupUserApi,
  type AppGroupUserRead,
} from "../../../Api/appgroupuser";
import { getStoredAccess, normalizeGroupCode } from "../../../shared/auth/access";

type TimeOrder = "newest" | "oldest";
type BlokirScope = "all" | "pol" | "upt";

type ModuleColumn = {
  key: string;
  label: string;
  align?: "center";
  font?: "bold" | "mono";
};

type ModuleConfig = {
  columns: ModuleColumn[];
  data: Array<Record<string, string | number>>;
};

const title = "Blokir Kendaraan";

const useDummy = false;
const GROUP_PERM_CACHE_KEY = "samsat-group-perm-cache";

const columns: ModuleColumn[] = [
  { key: "nopol", label: "Nopol" },
  { key: "tnk", label: "TNK", align: "center" },
  { key: "pemilik", label: "Pemilik" },
  { key: "wilayah", label: "Wilayah" },
  { key: "noLama", label: "No.Lama", align: "center" },
  { key: "jenis", label: "Jenis" },
  { key: "blokir", label: "Blokir" },
  { key: "ke", label: "Ke", align: "center" },
];

const toRow = (wp: MasterWp): Record<string, string | number> => ({
  id: wp.idwp ?? "",
  nopol: formatNopol(wp),
  tnk: wp.kdplat ?? "",
  pemilik: wp.namabadan || wp.namapemilik || "",
  wilayah: wp.nmkabkota || wp.alamat || "",
  noLama: wp.nopollama ?? "",
  jenis: wp.jnskendid ?? "",
  blokir: wp.groupblokir ?? "",
  ke: wp.kendke ?? "",
  updatedAt: wp.updated_at ?? wp.created_at ?? "",
  nik: wp.nikpemilik || String(wp.idktp || ""),
  alamat: wp.alamat ?? "",
  kelurahan: String(wp.idkelurahan || ""),
  kecamatan: String(wp.idkecamatan || ""),
  noStnk: wp.nostnkb ?? "",
  noBpkb: wp.nobpkb ?? "",
  tglDaftar: wp.tgldaftar ?? "",
  noRangka: wp.norangka ?? "",
  noMesin: wp.nomesin ?? "",
  warna: wp.warna ?? "",
});

const toModuleConfig = (list: MasterWp[]): ModuleConfig => ({
  columns,
  data: list.map(toRow),
});

const dummyConfig: ModuleConfig = { columns, data: [] };

const toApiSearchParams = (input: {
  searchField: string;
  searchQuery: string;
  isMatch: boolean;
  currentPage: number;
  limit: number;
  ordering: string;
}): MasterWpListParams => {
  const trimmedQuery = input.searchQuery.trim();

  const params: MasterWpListParams = {
    page: input.currentPage,
    limit: input.limit,
    ordering: input.ordering,
    is_match: input.isMatch,
  };

  if (!trimmedQuery || input.searchField === "all") return params;

  if (input.searchField === "nopol") {
    params.objekbadanno = trimmedQuery.replace(/\s+/g, "").toUpperCase();
    return params;
  }

  const map: Record<string, keyof MasterWpListParams> = {
    noLama: "nopollama",
    pemilik: "namabadan",
    nik: "nikpemilik",
    alamat: "alamat",
    wilayah: "nmkabkota",
    kelurahan: "kelurahan",
    kecamatan: "kecamatan",
    noStnk: "nostnkb",
    noBpkb: "nobpkb",
    tglFaktur: "tgljualbeli",
    tglDaftar: "tgldaftar",
    noRangka: "norangka",
    noMesin: "nomesin",
    warna: "warna",
  };

  const apiKey = map[input.searchField];
  if (apiKey) {
    (params as Record<string, string>)[apiKey] = trimmedQuery;
  }

  return params;
};

const isAbortError = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "name" in error &&
  (error as { name?: unknown }).name === "AbortError";

const isDateSearchField = (field: string) =>
  field === "tglFaktur" || field === "tglDaftar";

const normalizeDateValue = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : "";

const normalizeGroupBlokir = (value: unknown) =>
  String(value ?? "").trim().toLowerCase();

const matchBlokirFilter = (
  wp: MasterWp,
  blockedOnly: boolean,
  scope: BlokirScope,
) => {
  const group = normalizeGroupBlokir(wp.groupblokir);
  const hasGroup = group.length > 0;

  if (blockedOnly && !hasGroup) return false;
  if (!blockedOnly && hasGroup) return false;
  if (!blockedOnly || scope === "all") return true;
  if (scope === "pol") return group.includes("pol");
  if (scope === "upt") return group.includes("upt");
  return true;
};

export const KendaraanBlokirPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialPage = Math.max(
    1,
    Number.parseInt(searchParams.get("page") ?? "1", 10) || 1,
  );

  const [timeOrder] = useState<TimeOrder>("newest");
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "updatedAt",
    direction: "desc",
  });
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(5);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [searchField, setSearchField] = useState("nopol");
  const [matchExact, setMatchExact] = useState(false);
  const [kendaraanLokalOnly, setKendaraanLokalOnly] = useState(true);
  const [blokirScope, setBlokirScope] = useState<BlokirScope>("all");
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Added state for group permissions
  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null);
  const canEdit = vehicleAllowed("editBlock") && groupPerm?.stupdate === "Y";

  const ordering = timeOrder === "oldest" ? "idwp" : "-idwp";

  useEffect(() => {
    setSortConfig({
      key: "id",
      direction: timeOrder === "oldest" ? "asc" : "desc",
    });
  }, [timeOrder]);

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

  const searchFieldOptions = useMemo(
    () => [
      { label: "Nomor Polisi", key: "nopol" },
      { label: "Nomor Lama", key: "noLama" },
      { label: "Nama Pemilik", key: "pemilik" },
      { label: "NIK/KTP", key: "nik" },
      { label: "Alamat", key: "alamat" },
      { label: "Kelurahan", key: "kelurahan" },
      { label: "Kecamatan", key: "kecamatan" },
      { label: "Wilayah", key: "wilayah" },
      { label: "Nomor STNK", key: "noStnk" },
      { label: "No BPKB", key: "noBpkb" },
      { label: "Tgl Faktur", key: "tglFaktur" },
      { label: "Tgl Daftar", key: "tglDaftar" },
      { label: "No Rangka", key: "noRangka" },
      { label: "No Mesin", key: "noMesin" },
      { label: "Warna", key: "warna" },
    ],
    [],
  );

  useEffect(() => {
    const auth = getStoredAuth();
    if (!auth) return;

    const controller = new AbortController();

    const loadGroupPerm = async () => {
      try {
        const access = getStoredAccess();
        const kdgroup = normalizeGroupCode(access?.kdgroup);
        if (!kdgroup) return;

        if (typeof window !== "undefined") {
          const cached = window.sessionStorage.getItem(
            `${GROUP_PERM_CACHE_KEY}:${kdgroup}`,
          );
          if (cached) {
            try {
              setGroupPerm(JSON.parse(cached) as AppGroupUserRead);
              return;
            } catch {
              // ignore malformed cache and fetch fresh value
            }
          }
        }

        const group = await appGroupUserApi.getById(auth, kdgroup);
        if (controller.signal.aborted) return;
        setGroupPerm(group);
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(
            `${GROUP_PERM_CACHE_KEY}:${kdgroup}`,
            JSON.stringify(group),
          );
        }
      } catch (err) {
        console.error("Gagal load user / group permission", err);
      }
    };

    void loadGroupPerm();
    return () => controller.abort();
  }, []);

  const isClientPaging = useDummy;
  const isServerPaging = !isClientPaging;

  useEffect(() => {
    const handle = setTimeout(() => setDebouncedSearchQuery(searchQuery), 300);
    return () => clearTimeout(handle);
  }, [searchQuery]);

  const effectiveQuery = debouncedSearchQuery.trim();

  const fetchKey = useMemo(() => {
    if (useDummy)
      return `dummy|lokal=${kendaraanLokalOnly}|scope=${blokirScope}`;
    return `server|page=${currentPage}|limit=${itemsPerPage}|order=${ordering}|field=${searchField}|q=${effectiveQuery}|exact=${matchExact ? 1 : 0}|lokal=${kendaraanLokalOnly ? 1 : 0}|scope=${blokirScope}`;
  }, [
    currentPage,
    itemsPerPage,
    ordering,
    searchField,
    effectiveQuery,
    matchExact,
    kendaraanLokalOnly,
    blokirScope,
  ]);

  const matchesWp = (wp: MasterWp, normalizedQuery: string) => {
    const query = normalizedQuery;
    if (!query) return true;

    const containsOrEquals = (value: unknown) => {
      const text = String(value ?? "").toLowerCase();
      if (!text) return false;
      return matchExact ? text === query : text.includes(query);
    };

    if (searchField === "nopol") {
      const normalized = query.replace(/\s+/g, "").toUpperCase();
      const text = formatNopol(wp).replace(/\s+/g, "").toUpperCase();
      if (!matchExact) return text.includes(normalized);
      const queryParts = parseNopol(normalized);
      const rowParts = parseNopol(text);
      if (!queryParts || !rowParts) return text === normalized;
      if (queryParts.objekbadanno !== rowParts.objekbadanno) return false;
      if (queryParts.kodepolisi !== rowParts.kodepolisi) return false;
      if (queryParts.kodelokasi !== rowParts.kodelokasi) return false;
      return true;
    }

    if (searchField === "all") {
      return (
        containsOrEquals(formatNopol(wp)) ||
        containsOrEquals(wp.nopollama) ||
        containsOrEquals(wp.namapemilik) ||
        containsOrEquals(wp.namabadan) ||
        containsOrEquals(wp.nikpemilik) ||
        containsOrEquals(wp.alamat) ||
        containsOrEquals(wp.nmkabkota) ||
        containsOrEquals(wp.nmkecamatan) ||
        containsOrEquals(wp.nmkelurahan) ||
        containsOrEquals(wp.nostnkb) ||
        containsOrEquals(wp.nobpkb) ||
        containsOrEquals(wp.tgljualbeli) ||
        containsOrEquals(wp.tgldaftar) ||
        containsOrEquals(wp.norangka) ||
        containsOrEquals(wp.nomesin) ||
        containsOrEquals(wp.warna)
      );
    }

    if (searchField === "pemilik") return containsOrEquals(wp.namabadan);
    if (searchField === "noLama") return containsOrEquals(wp.nopollama);
    if (searchField === "nik")
      return containsOrEquals(wp.nikpemilik) || containsOrEquals(wp.idktp);
    if (searchField === "alamat")
      return containsOrEquals(wp.alamat) || containsOrEquals(wp.nmkabkota);
    if (searchField === "wilayah") return containsOrEquals(wp.nmkabkota);
    if (searchField === "kelurahan")
      return (
        containsOrEquals(wp.nmkelurahan) || containsOrEquals(wp.idkelurahan)
      );
    if (searchField === "kecamatan")
      return (
        containsOrEquals(wp.nmkecamatan) || containsOrEquals(wp.idkecamatan)
      );
    if (searchField === "noStnk") return containsOrEquals(wp.nostnkb);
    if (searchField === "noBpkb") return containsOrEquals(wp.nobpkb);
    if (searchField === "tglFaktur") return containsOrEquals(wp.tgljualbeli);
    if (searchField === "tglDaftar") return containsOrEquals(wp.tgldaftar);
    if (searchField === "noRangka") return containsOrEquals(wp.norangka);
    if (searchField === "noMesin") return containsOrEquals(wp.nomesin);
    if (searchField === "warna") return containsOrEquals(wp.warna);

    return false;
  };

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    // Avoid fetching with stale debounced query when the user is typing (prevents "search not working" flicker).
    if (!useDummy && searchQuery.trim() !== debouncedSearchQuery.trim()) return;

    setModuleConfig(null);
    setTotalCount(null);
    setServerHasMore(false);
    setIsLoading(true);
    setLoadError(null);

    const load = async () => {
      try {
        if (useDummy) {
          try {
            const dummy = await masterWpDummyApi.list();
            if (!isMounted) return;

            const normalizedQuery = effectiveQuery.toLowerCase();
            const filtered = dummy.filter(
              (item) =>
                matchesWp(item, normalizedQuery) &&
                matchBlokirFilter(item, kendaraanLokalOnly, blokirScope),
            );
            const start = (currentPage - 1) * itemsPerPage;
            const end = start + itemsPerPage;
            setTotalCount(filtered.length);
            setServerHasMore(end < filtered.length);
            setModuleConfig(toModuleConfig(filtered.slice(start, end)));
          } catch (error) {
            console.error(
              "[Dummy Error] Terjadi kesalahan saat mengambil data dummy:",
              error,
            );
          }
          return;
        }

        const auth = getStoredAuth() ?? undefined;
        const authPayload = auth
          ? { token: auth.token, tokenType: auth.tokenType }
          : undefined;
        const params: MasterWpListParams = {
          ...toApiSearchParams({
            searchField,
            searchQuery: effectiveQuery,
            isMatch: matchExact,
            currentPage,
            limit: itemsPerPage,
            ordering,
          }),
          stblokir: kendaraanLokalOnly ? 1 : 0,
        };
        if (kendaraanLokalOnly && blokirScope !== "all") {
          params.groupblokir = blokirScope === "pol" ? "POL" : "UPT";
        }

        const result = await masterWpApi.list(params, {
          forBlock: true,
          auth: authPayload,
          signal: controller.signal,
        });
        if (!isMounted) return;

        setTotalCount(result.total);
        setServerHasMore(
          typeof result.total === "number"
            ? currentPage * itemsPerPage < result.total
            : result.data.length === itemsPerPage,
        );
        setModuleConfig(toModuleConfig(result.data));
      } catch (error) {
        if (!isMounted || controller.signal.aborted || isAbortError(error))
          return;
        console.error(
          "[API Error] Terjadi kesalahan saat mengambil data:",
          error,
        );

        // When `useDummy = false`, never silently fallback to dummy data.
        // It makes it look like "data not in database" appeared.
        if (!useDummy) {
          setLoadError(
            "Gagal memuat data dari server. Coba refresh atau periksa koneksi/API.",
          );
          setTotalCount(null);
          setServerHasMore(false);
          setModuleConfig(toModuleConfig([]));
          return;
        }

        const fallback = await masterWpDummyApi.list();
        if (!isMounted) return;

        console.warn("[Fallback] Menggunakan data dummy karena API gagal.");
        const normalizedQuery = effectiveQuery.toLowerCase();
        const filtered = fallback.filter(
          (item) =>
            matchesWp(item, normalizedQuery) &&
            matchBlokirFilter(item, kendaraanLokalOnly, blokirScope),
        );
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        setTotalCount(filtered.length);
        setServerHasMore(end < filtered.length);
        setModuleConfig(toModuleConfig(filtered.slice(start, end)));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void load();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [fetchKey]);

  const activeConfig = moduleConfig ?? dummyConfig;

  const [dataList, setDataList] = useState(activeConfig.data);

  useEffect(() => {
    setDataList(activeConfig.data);
  }, [activeConfig.data]);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const filteredData = useMemo(() => {
    const sortedItems = [...dataList];
    if (sortConfig.key) {
      sortedItems.sort((a, b) => {
        const sortKey = sortConfig.key;
        const left = a[sortKey];
        const right = b[sortKey];
        if (left === right) return 0;
        if (left === undefined) return 1;
        if (right === undefined) return -1;

        if (sortKey === "updatedAt") {
          const leftTime = typeof left === "string" ? Date.parse(left) : NaN;
          const rightTime = typeof right === "string" ? Date.parse(right) : NaN;
          if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) {
            if (leftTime === rightTime) {
              const leftId = Number(a.id);
              const rightId = Number(b.id);
              if (
                Number.isFinite(leftId) &&
                Number.isFinite(rightId) &&
                leftId !== rightId
              ) {
                return sortConfig.direction === "asc"
                  ? leftId - rightId
                  : rightId - leftId;
              }
              return 0;
            }
            return sortConfig.direction === "asc"
              ? leftTime - rightTime
              : rightTime - leftTime;
          }

          const leftId = Number(a.id);
          const rightId = Number(b.id);
          if (
            Number.isFinite(leftId) &&
            Number.isFinite(rightId) &&
            leftId !== rightId
          ) {
            return sortConfig.direction === "asc"
              ? leftId - rightId
              : rightId - leftId;
          }
        }

        if (sortKey === "id") {
          const leftId = Number(left);
          const rightId = Number(right);
          if (
            Number.isFinite(leftId) &&
            Number.isFinite(rightId) &&
            leftId !== rightId
          ) {
            return sortConfig.direction === "asc"
              ? leftId - rightId
              : rightId - leftId;
          }
        }

        return left < right
          ? sortConfig.direction === "asc"
            ? -1
            : 1
          : sortConfig.direction === "asc"
            ? 1
            : -1;
      });
    }

    if (isServerPaging) return sortedItems;

    const query = searchQuery.trim().toLowerCase();
    if (!query || searchField === "nopol") {
      if (searchField !== "nopol") return sortedItems;
      const normalizedQuery = searchQuery.replace(/\s+/g, "").toUpperCase();
      if (!normalizedQuery) return sortedItems;
      return sortedItems.filter((item) => {
        const text = String(item.nopol ?? "")
          .replace(/\s+/g, "")
          .toUpperCase();
        if (!matchExact) return text.includes(normalizedQuery);

        const queryParts = parseNopol(normalizedQuery);
        const rowParts = parseNopol(text);
        if (!queryParts || !rowParts) return text === normalizedQuery;
        if (queryParts.objekbadanno !== rowParts.objekbadanno) return false;
        if (queryParts.kodepolisi !== rowParts.kodepolisi) return false;
        if (queryParts.kodelokasi !== rowParts.kodelokasi) return false;
        return true;
      });
    }

    return sortedItems.filter((item) => {
      if (searchField !== "all") {
        const fieldValue = item[searchField];
        if (fieldValue === undefined || fieldValue === null) {
          return false;
        }
        const text = String(fieldValue).toLowerCase();
        return matchExact ? text === query : text.includes(query);
      }

      return Object.values(item).some((value) => {
        const text = String(value).toLowerCase();
        return matchExact ? text === query : text.includes(query);
      });
    });
  }, [
    dataList,
    sortConfig,
    searchQuery,
    searchField,
    matchExact,
    isServerPaging,
  ]);

  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;
  const indexOfLastItem = indexOfFirstItem + itemsPerPage;
  const displayTotalCount = isServerPaging ? totalCount : filteredData.length;
  const totalPages =
    displayTotalCount !== null
      ? Math.max(1, Math.ceil(displayTotalCount / itemsPerPage))
      : Math.max(1, currentPage + (isServerPaging && serverHasMore ? 1 : 0));
  const currentItems = isServerPaging
    ? filteredData
    : filteredData.slice(indexOfFirstItem, indexOfLastItem);
  const displayTotalText =
    displayTotalCount !== null
      ? String(displayTotalCount)
      : serverHasMore
        ? `${indexOfFirstItem + currentItems.length}+`
        : String(indexOfFirstItem + currentItems.length);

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

  const isDateSearch = isDateSearchField(searchField);

  const subtitleContent = (
    <div className="flex flex-wrap items-center gap-3">
      <span>{`Manajemen data ${title} aktif`}</span>
      <label className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
        <input
          type="checkbox"
          checked={kendaraanLokalOnly}
          onChange={(event) => {
            setKendaraanLokalOnly(event.target.checked);
            goToPage(1);
          }}
          className="w-4 h-4 accent-blue-600"
        />
        Blokir
      </label>
      <select
            aria-label="Cakupan blokir"
        value={blokirScope}
        onChange={(event) => {
          setBlokirScope(event.target.value as BlokirScope);
          goToPage(1);
        }}
        disabled={!kendaraanLokalOnly}
        className={`px-2 py-1 border rounded-md text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
          isDarkMode
            ? "bg-slate-900 border-slate-600 text-white"
            : "bg-white border-gray-300 text-gray-700"
        } disabled:opacity-50`}
      >
        <option value="all"></option>
        <option value="pol">Polisi</option>
        <option value="upt">UPTD</option>
      </select>
    </div>
  );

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
              const nextField = event.target.value;
              setSearchField(nextField);
              if (isDateSearchField(nextField)) {
                setSearchQuery((prev) => normalizeDateValue(prev));
              }
              goToPage(1);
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
          <div className="relative w-full sm:w-64">
            {isDateSearch ? (
              <Calendar
                className={`absolute left-3 top-1/2 -translate-y-1/2 ${
                  isDarkMode ? "text-white" : "text-black"
                }`}
                size={16}
              />
            ) : (
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
            )}
            <input
              type={isDateSearch ? "date" : "text"}
              placeholder={isDateSearch ? undefined : `Cari data ${title}...`}
              aria-label={
                isDateSearch ? "Cari berdasarkan tanggal" : `Cari data ${title}`
              }
              style={
                isDateSearch
                  ? { colorScheme: isDarkMode ? "dark" : "light" }
                  : undefined
              }
              value={
                isDateSearch ? normalizeDateValue(searchQuery) : searchQuery
              }
              onChange={(event) => {
                setSearchQuery(event.target.value);
                goToPage(1);
              }}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? "bg-slate-900 border-slate-600 text-white"
                  : "bg-gray-50 border-gray-300"
              }`}
            />
          </div>
          <button
            aria-label="Filter"
            className={`p-2 border rounded-md ${
              isDarkMode ? "border-slate-600" : "border-gray-300"
            }`}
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
                goToPage(1);
              }}
              className="w-4 h-4 accent-blue-600"
            />
            Match
          </label>
        </div>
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
            {/* <span className="ml-3">Urutkan</span>
            <select
              value={timeOrder}
              onChange={(event) => {
                setTimeOrder(event.target.value as TimeOrder)
                goToPage(1)
              }}
              className={`border rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 outline-none cursor-pointer ${
                isDarkMode
                  ? 'bg-slate-700 border-slate-600 text-white'
                  : 'bg-white border-gray-300 text-gray-700'
              }`}
            >
              <option value="newest">Terbaru</option>
              <option value="oldest">Terlama</option>
            </select> */}
          </div>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead
              className={`text-xs uppercase font-bold ${
                isDarkMode
                  ? "bg-slate-700 text-gray-300"
                  : "bg-gray-50 text-gray-500"
              } border-b ${isDarkMode ? "border-slate-600" : "border-gray-200"}`}
            >
              <tr>
                {activeConfig.columns.map((col) => (
                  <SortableHeader
                    key={col.key}
                    className={col.align === "center" ? "text-center" : ""}
                    label={col.label}
                    sortKey={col.key}
                    currentSort={sortConfig}
                    onSort={handleSort}
                  />
                ))}
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y ${isDarkMode ? "divide-slate-700" : "divide-gray-100"}`}
            >
              {isLoading && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                  >
                    Loading...
                  </td>
                </tr>
              ) : null}
              {!isLoading && loadError ? (
                <tr>
                  <td
                    colSpan={activeConfig.columns.length + 1}
                    className={`px-6 py-8 text-center text-sm ${isDarkMode ? "text-red-300" : "text-red-600"}`}
                  >
                    {loadError}
                  </td>
                </tr>
              ) : null}
              {currentItems.map((item, idx) => (
                <tr
                  key={String(item.id ?? `${item.nopol}-${idx}`)}
                  className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                >
                  {activeConfig.columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-6 py-4 ${
                        col.align === "center" ? "text-center" : ""
                      } text-xs ${isDarkMode ? "text-gray-300" : "text-gray-600"}`}
                    >
                      <span
                        className={
                          col.font === "bold"
                            ? "font-bold text-gray-800 dark:text-white"
                            : col.font === "mono"
                              ? "font-mono text-blue-600"
                              : ""
                        }
                      >
                        {String(item[col.key] ?? "")}
                      </span>
                    </td>
                  ))}

                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      {canEdit ? (
                        <button
                          onClick={() =>
                            navigate(
                              `edit/${String(item.id ?? "")}?page=${currentPage}`,
                            )
                          }
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                            isDarkMode
                              ? "text-amber-400 hover:bg-amber-400/10"
                              : "text-black-600 hover:bg-black-50"
                          }`}
                          title="Edit Data"
                        >
                          <Edit
                            size={18}
                            className="group-hover:scale-110 transition-transform"
                          />
                        </button>
                      ) : (
                        <span className="text-xs italic text-gray-400">
                          Aksi (tidak diizinkan)
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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
            {currentItems.length > 0
              ? indexOfFirstItem + currentItems.length
              : 0}{" "}
            dari {displayTotalText} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => goToPage(currentPage - 1)}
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
                className={`px-3 py-1 text-xs font-bold rounded border ${
                  page === currentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : isDarkMode
                      ? "border-slate-600 text-gray-300"
                      : "border-gray-300 text-gray-600"
                }`}
              >
                {page}
              </button>
            ))}
            <button
              onClick={() => goToPage(currentPage + 1)}
              disabled={
                isLoading ||
                (displayTotalCount !== null
                  ? currentPage === totalPages
                  : !serverHasMore)
              }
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
    </div>
  );
};

