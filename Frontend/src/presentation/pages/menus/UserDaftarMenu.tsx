import {
  ChevronDown,
  ChevronRight,
  Edit,
  Filter,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import type { AppRoleRead } from "../../../Api/approle";
import { appRoleApi } from "../../../Api/approle";
import { getStoredAuth } from "../../../Api/appuser";
import { emitMenusChanged } from "../../../shared/events/menuEvents";
import {
  AppDialog,
  SavingOverlay,
  SectionCard,
  SortableHeader,
} from "../../../shared/ui";
import type { SortConfig } from "../../../shared/ui";
import type { MainLayoutOutletContext } from "../../layouts/MainLayout";

type RoleRow = {
  roleid: string;
  menuid: string;
  parentid: string;
  role: string;
  raw: AppRoleRead;
};

const toString = (value: unknown) => String(value ?? "").trim();

const safeDecodeURIComponent = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

// For IIS compatibility we want the route URL to contain a "double-encoded" segment:
// "00." -> "00%252E" (so after one decode the param becomes "00%2E").
// The API client will decode and then send "00%2E" to the backend.
const encodeRoleIdForRoute = (value: string) => {
  const decoded = safeDecodeURIComponent(value);
  const encoded = encodeURIComponent(decoded).replace(/\./g, "%2E");
  return encodeURIComponent(encoded);
};

export const UserDaftarMenu = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>();
  const navigate = useNavigate();
  const searchAbortRef = useRef<AbortController | null>(null);

  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "roleid",
    direction: "asc",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchField, setSearchField] = useState<
    "all" | "menuid" | "roleid" | "role"
  >("all");

  const [rows, setRows] = useState<RoleRow[]>([]);
  const [expandedMenuIds, setExpandedMenuIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<RoleRow | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const skeletonClass = isDarkMode ? "bg-slate-700/70" : "bg-slate-200";

  const getSearchInput = () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return null;
    const effectiveField = searchField === "all" ? "role" : searchField;
    return { searchField: effectiveField, searchValue: trimmed } as const;
  };

  const loadData = async (input?: {
    searchField?: "menuid" | "roleid" | "role";
    searchValue?: string;
  }) => {
    const auth = getStoredAuth();
    if (!auth) {
      setRows([]);
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const trimmedValue = toString(input?.searchValue);
      const shouldSearch = Boolean(trimmedValue);
      const searchKey = input?.searchField ?? "role";

      const data = await appRoleApi.list(
        auth,
        shouldSearch
          ? {
              search_key: searchKey,
              search_value: trimmedValue,
              is_match: false,
            }
          : undefined,
        { signal: controller.signal },
      );
      const mapped: RoleRow[] = data
        .map((item) => ({
          roleid: toString(item.roleid),
          menuid: toString(item.menuid),
          parentid: toString(item.parentid),
          role: toString(item.role),
          raw: item,
        }))
        .filter(
          (row) =>
            row.roleid !== "" ||
            row.menuid !== "" ||
            row.parentid !== "" ||
            row.role !== "",
        );
      setRows(mapped);
    } catch (e) {
      if (
        typeof e === "object" &&
        e !== null &&
        "name" in e &&
        (e as { name?: unknown }).name === "AbortError"
      ) {
        return;
      }
      setRows([]);
      setError(e instanceof Error ? e.message : "Gagal memuat data menu.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    const effectiveField = searchField === "all" ? "role" : searchField;

    const handle = window.setTimeout(() => {
      void loadData(
        trimmed
          ? { searchField: effectiveField, searchValue: trimmed }
          : undefined,
      );
    }, 300);

    return () => window.clearTimeout(handle);
  }, [searchQuery, searchField]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const handleSort = (key: string) => {
    let direction: SortConfig["direction"] = "asc";
    if (sortConfig.key === key && sortConfig.direction === "asc") {
      direction = "desc";
    }
    setSortConfig({ key, direction });
  };

  const sortedRows = useMemo(() => {
    const sorted = [...rows].sort((a, b) => {
      const left =
        (a as unknown as Record<string, string>)[sortConfig.key] ?? "";
      const right =
        (b as unknown as Record<string, string>)[sortConfig.key] ?? "";
      const cmp = String(left).localeCompare(String(right), "id-ID", {
        numeric: true,
        sensitivity: "base",
      });
      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [rows, sortConfig]);

  const flattenedRows = useMemo(() => {
    type TreeMetaRow = {
      row: RoleRow;
      depth: number;
      hasChildren: boolean;
      isExpanded: boolean;
    };

    const menuIdSet = new Set(
      sortedRows.map((row) => row.menuid).filter((value) => value !== ""),
    );

    const childrenByParentId = new Map<string, RoleRow[]>();
    const pushChild = (parentId: string, row: RoleRow) => {
      const key = parentId || "";
      const existing = childrenByParentId.get(key);
      if (existing) existing.push(row);
      else childrenByParentId.set(key, [row]);
    };

    sortedRows.forEach((row) => {
      pushChild(row.parentid, row);
    });

    const roots = sortedRows.filter(
      (row) => row.parentid === "" || !menuIdSet.has(row.parentid),
    );

    const items: TreeMetaRow[] = [];
    const visited = new Set<string>();

    const walk = (list: RoleRow[], depth: number) => {
      list.forEach((row) => {
        const nodeId = row.menuid || `roleid:${row.roleid}`;
        if (visited.has(nodeId)) return;
        visited.add(nodeId);

        const children = row.menuid
          ? childrenByParentId.get(row.menuid) ?? []
          : [];
        const hasChildren = children.length > 0;
        const isExpanded = Boolean(row.menuid && expandedMenuIds.has(row.menuid));

        items.push({ row, depth, hasChildren, isExpanded });

        if (hasChildren && isExpanded) walk(children, depth + 1);
      });
    };

    walk(roots, 0);
    return items;
  }, [sortedRows, expandedMenuIds]);

  const totalPages = Math.max(
    1,
    Math.ceil(flattenedRows.length / itemsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = flattenedRows.slice(indexOfFirstItem, indexOfLastItem);

  useEffect(() => {
    setCurrentPage(1);
  }, [itemsPerPage, searchQuery, searchField]);

  useEffect(() => {
    const availableMenuIds = new Set(
      rows.map((row) => row.menuid).filter((value) => value !== ""),
    );
    setExpandedMenuIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<string>();
      prev.forEach((value) => {
        if (availableMenuIds.has(value)) next.add(value);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [rows]);

  const toggleExpanded = (menuId: string) => {
    if (!menuId) return;
    setExpandedMenuIds((prev) => {
      const next = new Set(prev);
      if (next.has(menuId)) next.delete(menuId);
      else next.add(menuId);
      return next;
    });
  };

  const handleDelete = async (row: RoleRow) => {
    const auth = getStoredAuth();
    if (!auth) {
      setError("Belum login (token tidak ditemukan).");
      setNotice({
        type: "error",
        message: "Belum login (token tidak ditemukan).",
      });
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await appRoleApi.remove(auth, row.roleid);
      emitMenusChanged();
      const searchInput = getSearchInput();
      await loadData(searchInput ? searchInput : undefined);
      setNotice({
        type: "success",
        message: `Menu "${row.role}" berhasil dihapus.`,
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Gagal menghapus data.";
      setError(message);
      setNotice({ type: "error", message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!notice) return;
    const handle = window.setTimeout(() => setNotice(null), 3000);
    return () => window.clearTimeout(handle);
  }, [notice]);

  const columns = [
    { key: "roleid", label: "Role ID" },
    { key: "role", label: "Nama Menu" },
  ];

  return (
    <div className="space-y-6">
      <SavingOverlay
        open={loading}
        isDarkMode={isDarkMode}
        label="Memproses..."
      />
      <AppDialog
        open={confirmDelete !== null}
        isDarkMode={isDarkMode}
        title="Konfirmasi Hapus"
        message={`Hapus menu "${confirmDelete?.role ?? ""}"?`}
        variant="warning"
        confirmText="Hapus"
        cancelText="Batal"
        showCancel
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void handleDelete(confirmDelete);
          setConfirmDelete(null);
        }}
      />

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
            onChange={(e) =>
              setSearchField(
                e.target.value as "all" | "menuid" | "roleid" | "role",
              )
            }
            className={`px-3 py-2 w-full sm:w-48 border rounded-md text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-500 ${
              isDarkMode
                ? "bg-slate-900 border-slate-600 text-white"
                : "bg-gray-50 border-gray-300 text-gray-700"
            }`}
          >
            <option value="all">Semua</option>
            <option value="menuid">Menu ID</option>
            <option value="roleid">Role ID</option>
            <option value="role">Nama Menu</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Cari menu..."
            aria-label="Cari menu"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                isDarkMode
                  ? "bg-slate-900 border-slate-600 text-white"
                  : "bg-gray-50 border-gray-300"
              }`}
            />
          </div>

          <button
            type="button"
            className={`p-2 border rounded-md ${
              isDarkMode ? "border-slate-600" : "border-gray-300"
            }`}
            title="Filter (coming soon)"
          >
            <Filter size={18} />
          </button>
        </div>

        <button
          onClick={() => navigate("/manajemen-user/daftar-menu/tambah")}
          className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-60"
          disabled={loading}
        >
          <Plus size={16} /> Tambah Menu
        </button>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div
          className={`rounded-md border px-4 py-3 text-xs ${
            notice.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {notice.message}
        </div>
      ) : null}

      <SectionCard
        title="Daftar Menu"
        subtitle="Struktur menu diambil dari database / API"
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
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className={`border rounded p-1 text-xs outline-none ${
                isDarkMode
                  ? "bg-slate-700 border-slate-600 text-white"
                  : "bg-white border-gray-300"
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
                {columns.map((col) => (
                  <SortableHeader
                    key={col.key}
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
              className={`divide-y ${
                isDarkMode ? "divide-slate-700" : "divide-gray-100"
              }`}
            >
              {loading
                ? Array.from({ length: Math.min(itemsPerPage, 10) }).map(
                    (_, idx) => (
                      <tr key={`skeleton-${idx}`} className="animate-pulse">
                        <td className="px-6 py-4">
                          <div
                            className={`h-3 w-16 rounded ${skeletonClass}`}
                          />
                        </td>
                        <td className="px-6 py-4">
                          <div
                            className={`h-3 w-48 rounded ${skeletonClass}`}
                          />
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <div
                              className={`h-8 w-8 rounded-lg ${skeletonClass}`}
                            />
                            <div
                              className={`h-8 w-8 rounded-lg ${skeletonClass}`}
                            />
                          </div>
                        </td>
                      </tr>
                    ),
                  )
                : null}
              {!loading
                ? currentItems.map((item) => (
                    <tr
                      key={`${item.row.roleid}:${item.row.menuid}:${item.row.role}:${item.depth}`}
                      className={`hover:${isDarkMode ? "bg-slate-700" : "bg-gray-50"} transition-colors`}
                    >
                      <td
                        className={`px-6 py-4 text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-700"
                        } font-mono`}
                      >
                        {item.row.roleid || "-"}
                      </td>
                      <td
                        className={`px-6 py-4 text-xs ${
                          isDarkMode ? "text-gray-300" : "text-gray-700"
                        }`}
                      >
                        <div
                          className={`flex items-center gap-1 ${
                            item.hasChildren ? "cursor-pointer select-none" : ""
                          }`}
                          style={{ paddingLeft: `${item.depth * 16}px` }}
                          onClick={() => {
                            if (item.hasChildren && item.row.menuid) {
                              toggleExpanded(item.row.menuid);
                            }
                          }}
                          role={item.hasChildren ? "button" : undefined}
                          tabIndex={item.hasChildren ? 0 : undefined}
                          onKeyDown={(e) => {
                            if (
                              e.key === "Enter" &&
                              item.hasChildren &&
                              item.row.menuid
                            ) {
                              toggleExpanded(item.row.menuid);
                            }
                          }}
                        >
                          {item.hasChildren ? (
                            <button
                              type="button"
                              className={`p-1 rounded transition-colors ${
                                isDarkMode
                                  ? "hover:bg-slate-600/60"
                                  : "hover:bg-gray-200/60"
                              }`}
                              title={
                                item.isExpanded ? "Sembunyikan" : "Tampilkan"
                              }
                              aria-label={
                                item.isExpanded
                                  ? "Sembunyikan anak menu"
                                  : "Tampilkan anak menu"
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.row.menuid) toggleExpanded(item.row.menuid);
                              }}
                            >
                              {item.isExpanded ? (
                                <ChevronDown size={14} />
                              ) : (
                                <ChevronRight size={14} />
                              )}
                            </button>
                          ) : (
                            <span className="inline-block w-6" />
                          )}
                          <span>{item.row.role || "-"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-amber-400 hover:bg-amber-400/10"
                                : "text-black-600 hover:bg-black-50"
                            }`}
                            title="Edit"
                            onClick={() =>
                              navigate(
                                `/manajemen-user/daftar-menu/edit/${encodeRoleIdForRoute(item.row.roleid)}`,
                              )
                            }
                            disabled={loading || !item.row.roleid}
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            type="button"
                            className={`p-2 rounded-lg transition-all duration-200 group ${
                              isDarkMode
                                ? "text-red-400 hover:bg-red-400/10"
                                : "text-red-600 hover:bg-red-50"
                            }`}
                            title="Hapus"
                            onClick={() => setConfirmDelete(item.row)}
                            disabled={loading || !item.row.roleid}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                : null}
              {!loading && currentItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className={`px-6 py-10 text-center text-xs ${
                      isDarkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  >
                    Tidak ada data.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div
          className={`px-6 py-4 border-t flex flex-col sm:flex-row justify-between items-center gap-2 ${
            isDarkMode ? "border-slate-700" : "border-gray-100"
          }`}
        >
          <span className="text-xs text-gray-500 font-medium">
            Menampilkan {currentItems.length > 0 ? indexOfFirstItem + 1 : 0} -{" "}
            {Math.min(indexOfLastItem, flattenedRows.length)} dari{" "}
            {flattenedRows.length} data
          </span>
          <div className="flex gap-1 items-center">
            <button
              onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
              disabled={safePage === 1}
              className={`px-3 py-1 text-xs font-bold rounded border ${
                isDarkMode
                  ? "border-slate-600 text-gray-400"
                  : "border-gray-300 text-gray-600"
              } disabled:opacity-50`}
            >
              Sebelumnya
            </button>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage === totalPages}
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
