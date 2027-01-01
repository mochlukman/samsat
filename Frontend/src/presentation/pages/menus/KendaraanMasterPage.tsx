import { getStoredAccess, normalizeGroupCode } from "../../../shared/auth/access";
import { vehicleAllowed } from "../../../shared/auth/vehicle";
import { Calendar, Edit, Eye, Filter, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router-dom";
import { appUserMe, getStoredAuth } from "../../../Api/appuser";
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
  canView,
  type AppGroupUserRead,
} from "../../../Api/appgroupuser";

type TimeOrder = "newest" | "oldest";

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

type SearchScanState = {
  key: string;
  nextPage: number;
  matches: MasterWp[];
  reachedEnd: boolean;
  seenIds: Set<string>;
  lastBatchFirstId?: string;
  lastBatchLastId?: string;
};

type ListLike = {
  data: MasterWp[];
  total: number | null;
  __hasMore?: boolean;
};

const title = "Master Kendaraan";

const useDummy = false;
const scanBatchSize = 200;

const columns: ModuleColumn[] = [
  { key: "nopol", label: "Nopol" },
  { key: "tnk", label: "TNK", align: "center" },
  { key: "pemilik", label: "Pemilik" },
  { key: "wilayah", label: "Wilayah" },
  { key: "noLama", label: "No.Lama", align: "center" },
  { key: "jenis", label: "Jenis" },
  { key: "ke", label: "Ke", align: "center" },
];

const toRow = (wp: MasterWp): Record<string, string | number> => ({
  id: wp.idwp ?? "",
  nopol: formatNopol(wp),
  tnk: wp.plat?.trim() || wp.kdplat || "",
  pemilik: wp.namabadan || wp.namapemilik || "",
  wilayah: wp.nmkabkota || wp.alamat || "",
  noLama: wp.nopollama ?? "",
  jenis: wp.jnskend?.trim() || wp.jnskendid || "",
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
    is_master_kendaraan: true,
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

const normalizeWilayah = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const buildWilayahNeedles = (wilayah: string) => {
  const normalized = normalizeWilayah(wilayah);
  const withoutPrefix = normalized
    .replace(/^(kab|kabupaten|kota)\s+/, "")
    .trim();
  return Array.from(new Set([normalized, withoutPrefix].filter(Boolean)));
};

const filterByLocalWilayah = (items: MasterWp[], wilayah: string | null) => {
  if (!wilayah) return items;
  const needles = buildWilayahNeedles(wilayah);
  if (needles.length === 0) return items;

  return items.filter((wp) => {
    const kab = normalizeWilayah(wp.nmkabkota ?? "");
    const alamat = normalizeWilayah(wp.alamat ?? "");
    return needles.some(
      (needle) => kab.includes(needle) || alamat.includes(needle),
    );
  });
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

export const KendaraanMasterPage = () => {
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
  const [groupCode, setGroupCode] = useState(() =>
    normalizeGroupCode(getStoredAccess()?.kdgroup),
  );
  const localAvailable = Boolean(groupCode) &&
    !["ADMINISTRATOR", "BAPENDA", "DEALER"].includes(groupCode);
  const [localChecked, setLocalChecked] = useState(true);
  const kendaraanLokalOnly = localAvailable && localChecked;
  const [moduleConfig, setModuleConfig] = useState<ModuleConfig | null>(null);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userKabkota, setUserKabkota] = useState<string | null>(null);
  const scanRef = useRef<SearchScanState | null>(null);

  // Added state for group permissions
  const [groupPerm, setGroupPerm] = useState<AppGroupUserRead | null>(null);
  const canAdd = vehicleAllowed("create") && groupPerm?.stinsert === "Y";
  const readOnlyRole = !vehicleAllowed("edit");
  const canEdit = !readOnlyRole && vehicleAllowed("edit") && groupPerm?.stupdate === "Y";
  const canSeeDetail = (readOnlyRole || !canEdit) && canView(groupPerm);
  const canDelete = !useDummy && vehicleAllowed("edit") && groupPerm?.stdelete === "Y";
  const [deleting, setDeleting] = useState(false);
  const [revision, setRevision] = useState(0);

  async function deleteVehicle(id: string, plate: string) {
    if (!canDelete || deleting || !id || !window.confirm(`Hapus permanen kendaraan ${plate}? Tindakan ini tidak dapat dibatalkan.`)) return;
    setDeleting(true);
    try {
      await masterWpApi.remove(id);
      scanRef.current = null;
      setRevision(value => value + 1);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Gagal menghapus kendaraan.");
    } finally {
      setDeleting(false);
    }
  }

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

    const loadMe = async () => {
      try {
        const me = await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        });

        setGroupCode(normalizeGroupCode(me.kdgroup));
        if (typeof me.nmkabkota === "string" && me.nmkabkota.trim() !== "") {
          setUserKabkota(me.nmkabkota.trim());
        }

        // === TAMBAHAN: ambil hak akses group ===
        if (me.kdgroup) {
          const group = await appGroupUserApi.getById(auth, me.kdgroup);
          setGroupPerm(group); // state baru
        }
      } catch (err) {
        console.error("Gagal load user / group permission", err);
      }
    };

    void loadMe();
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
      return `dummy|lokal=${kendaraanLokalOnly}|kab=${userKabkota ?? ""}`;
    return `server|page=${currentPage}|limit=${itemsPerPage}|order=${ordering}|field=${searchField}|q=${effectiveQuery}|exact=${matchExact ? 1 : 0}|lokal=${kendaraanLokalOnly ? 1 : 0}|kab=${userKabkota ?? ""}`;
  }, [
    currentPage,
    itemsPerPage,
    ordering,
    searchField,
    effectiveQuery,
    matchExact,
    kendaraanLokalOnly,
    userKabkota,
  ]);

  const scanKey = useMemo(() => {
    return `scan|order=${ordering}|field=${searchField}|q=${effectiveQuery}|exact=${matchExact ? 1 : 0}|lokal=${kendaraanLokalOnly ? 1 : 0}|kab=${userKabkota ?? ""}|perPage=${itemsPerPage}`;
  }, [
    effectiveQuery,
    itemsPerPage,
    ordering,
    kendaraanLokalOnly,
    matchExact,
    searchField,
    userKabkota,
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

            const scoped = kendaraanLokalOnly
              ? filterByLocalWilayah(dummy, userKabkota)
              : dummy;
            setTotalCount(null);
            setServerHasMore(false);
            setModuleConfig(toModuleConfig(scoped));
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
        if (kendaraanLokalOnly && !authPayload) {
          setLoadError(
            'Ceklis "Kendaraan Lokal" membutuhkan login (token tidak ditemukan).',
          );
          setTotalCount(null);
          setServerHasMore(false);
          setModuleConfig(toModuleConfig([]));
          return;
        }
        const normalizedQuery = effectiveQuery.toLowerCase();
        const listLimit = itemsPerPage + 1;

        const baseParams = toApiSearchParams({
          searchField: "all",
          searchQuery: effectiveQuery,
          isMatch: matchExact,
          currentPage: 1,
          limit: scanBatchSize,
          ordering,
        });
        baseParams.is_local = kendaraanLokalOnly;

        const runScan = async (): Promise<ListLike> => {
          const targetCount = currentPage * itemsPerPage + 1;

          if (!scanRef.current || scanRef.current.key !== scanKey) {
            scanRef.current = {
              key: scanKey,
              nextPage: 1,
              matches: [],
              reachedEnd: false,
              seenIds: new Set(),
            };
          }

          const state = scanRef.current;
          while (state.matches.length < targetCount && !state.reachedEnd) {
            const page = state.nextPage;
            state.nextPage += 1;

            const batch = await masterWpApi.list(
              { ...baseParams, page, limit: scanBatchSize },
              { auth: authPayload, signal: controller.signal },
            );
            if (batch.data.length === 0) {
              state.reachedEnd = true;
              break;
            }

            const firstId = String(batch.data[0]?.idwp ?? "");
            const lastId = String(
              batch.data[batch.data.length - 1]?.idwp ?? "",
            );
            if (
              firstId &&
              lastId &&
              firstId === state.lastBatchFirstId &&
              lastId === state.lastBatchLastId
            ) {
              // Backend paging is repeating the same page; stop to avoid infinite loading.
              state.reachedEnd = true;
              break;
            }
            state.lastBatchFirstId = firstId;
            state.lastBatchLastId = lastId;

            let newIds = 0;
            for (const item of batch.data) {
              const idKey = String(
                item.idwp ??
                  `${item.objekbadanno ?? ""}|${item.norangka ?? ""}|${item.nopollama ?? ""}`,
              );
              if (state.seenIds.has(idKey)) continue;
              state.seenIds.add(idKey);
              newIds += 1;

              if (matchesWp(item, normalizedQuery)) state.matches.push(item);
              if (state.matches.length >= targetCount) break;
            }

            if (newIds === 0) {
              // No progress means the backend is likely repeating/looping.
              state.reachedEnd = true;
              break;
            }

            // Most APIs return fewer items on the last page.
            if (batch.data.length < scanBatchSize) {
              state.reachedEnd = true;
              break;
            }

            // If the API provides a total count, use it to stop scanning earlier.
            if (
              typeof batch.total === "number" &&
              Number.isFinite(batch.total)
            ) {
              const scanned = page * scanBatchSize;
              if (scanned >= batch.total) {
                state.reachedEnd = true;
                break;
              }
            }
          }

          const start = (currentPage - 1) * itemsPerPage;
          const end = start + itemsPerPage + 1;
          const slice = state.matches.slice(start, end);
          const hasMore =
            state.matches.length > start + itemsPerPage || !state.reachedEnd;
          return { data: slice, total: null, __hasMore: hasMore };
        };

        const shouldScan = searchField === "all";

        const result: ListLike = shouldScan
          ? await runScan()
          : await masterWpApi
              .list(
                {
                  ...toApiSearchParams({
                    searchField,
                    searchQuery: effectiveQuery,
                    isMatch: matchExact,
                    currentPage,
                    limit: Math.min(200, listLimit),
                    ordering,
                  }),
                  is_local: kendaraanLokalOnly,
                },
                { auth: authPayload, signal: controller.signal },
              )
              .then((apiResult) => ({
                ...apiResult,
                __hasMore: apiResult.data.length > itemsPerPage,
              }));

        if (!shouldScan) scanRef.current = null;

        let items = result.data;

        const hasMoreFromLimit = items.length > itemsPerPage;
        items = items.slice(0, itemsPerPage);
        setTotalCount(result.total);
        setServerHasMore(
          typeof result.total === "number"
            ? currentPage * itemsPerPage < result.total
            : Boolean(result.__hasMore) || hasMoreFromLimit,
        );
        setModuleConfig(toModuleConfig(items));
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
        const scoped = kendaraanLokalOnly
          ? filterByLocalWilayah(fallback, userKabkota)
          : fallback;
        setTotalCount(null);
        setServerHasMore(false);
        setModuleConfig(toModuleConfig(scoped));
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    void load();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [fetchKey, revision]);

  const activeConfig = moduleConfig ?? dummyConfig;

  const dataList = activeConfig.data;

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
          disabled={!localAvailable}
          checked={kendaraanLokalOnly}
          onChange={(event) => {
            setLocalChecked(event.target.checked);
            goToPage(1);
          }}
          className="w-4 h-4 accent-blue-600"
        />
        Kendaraan Lokal
      </label>
    </div>
  );

  return (
    <div className="-mb-6 -mt-3 flex min-h-0 flex-col gap-2">
      <div
        className={`shrink-0 rounded-lg border p-2 flex flex-col sm:flex-row justify-between items-center gap-2 ${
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
        {canAdd ? (
          <button
            onClick={() => navigate("tambah")}
            className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus size={16} /> Tambah Data
          </button>
        ) : (
          <div className="text-sm text-red-500 font-semibold">
            Tambah data (tidak diizinkan)
          </div>
        )}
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
        <div className="max-h-[calc(100vh-22rem)] min-h-[10rem] overflow-auto">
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
                      className={`px-6 py-2.5 ${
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

                  <td className="px-6 py-2.5 text-right">
                    <div className="flex justify-end gap-2">
                      {canDelete && item.id != null && (
                        <button type="button" title="Hapus kendaraan" disabled={deleting}
                          aria-label={`Hapus kendaraan ${item.nopol}`}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-500/10"
                          onClick={() => void deleteVehicle(String(item.id), String(item.nopol))}>
                          <Trash2 size={18} />
                        </button>
                      )}
                      {canSeeDetail ? (
                        <button
                          type="button"
                          title="Lihat Detail"
                          aria-label={`Lihat detail ${item.nopol}`}
                          className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-500/10 dark:text-blue-400"
                          onClick={() => navigate(`detail/${item.id}?page=${currentPage}`)}
                        >
                          <Eye size={18} />
                        </button>
                      ) : canEdit ? (
                        <button
                          onClick={() =>
                            navigate(
                              `edit/${String(item.id ?? "")}?page=${currentPage}`,
                            )
                          }
                          className={`p-1.5 rounded-lg transition-all duration-200 group ${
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
          className={`px-4 py-3 border-t flex justify-between items-center ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
            {currentItems.length > 0
              ? indexOfFirstItem + currentItems.length
              : 0}{" "}
            dari {displayTotalCount ?? indexOfFirstItem + currentItems.length}{" "}
            data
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
