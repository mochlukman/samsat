import { vehicleAllowed, type VehicleAction } from "../../shared/auth/vehicle";
import type { ComponentType, ReactNode } from "react";
import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, matchPath, useLocation, useNavigate } from "react-router-dom";
import { Truck } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { menuConfig } from "../../app/menuConfig";
import type { MenuConfig } from "../mappers/menuMapper";
import { useThemeMode } from "../../shared/hooks/useThemeMode";
import { appUserMe, clearStoredAuth, getStoredAuth } from "../../Api/appuser";
import { appGroupUserApi } from "../../Api/appgroupuser";
import { appOtorApi } from "../../Api/appotor";
import { appRoleApi, type AppRoleRead } from "../../Api/approle";
import {
  getStoredAccess,
  isAdminGroup,
  normalizeGroupCode,
  normalizeMenuPath,
  storeAccess,
  clearStoredAccess,
} from "../../shared/auth/access";
import { MENUS_CHANGED_EVENT } from "../../shared/events/menuEvents";
import {
  AppHeader,
  AppSidebar,
  MainLayoutFrame,
  PageHeader,
  SidebarOverlay,
} from "../components";

const USER_STORAGE_KEY = "samsat-user";

const normalizePath = (path: string) =>
  path.length > 1 ? path.replace(/\/$/, "") : path;

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");

const flattenMenus = (menus: MenuConfig[]) => {
  const entries: Array<{ module: MenuConfig; item: MenuConfig }> = [];

  const walk = (module: MenuConfig, item: MenuConfig) => {
    entries.push({ module, item });
    item.children?.forEach((child) => walk(module, child));
  };

  menus.forEach((module) => module.children?.forEach((item) => walk(module, item)));
  return entries;
};

const normalizeNullableString = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

type PageHeaderOverride = {
  moduleLabel: string;
  pageTitle: string;
};

const getPageHeaderOverride = (pathname: string): PageHeaderOverride | null => {
  const path = normalizePath(pathname);
  const rules: Array<{
    pattern: string;
    moduleLabel: string;
    pageTitle: string;
  }> = [
    {
      pattern: "/manajemen-user/daftar-user/tambah",
      moduleLabel: "Manajemen User",
      pageTitle: "Tambah User",
    },
    {
      pattern: "/manajemen-user/daftar-user/edit/:userid",
      moduleLabel: "Manajemen User",
      pageTitle: "Edit User",
    },
    {
      pattern: "/manajemen-user/daftar-menu/tambah",
      moduleLabel: "Manajemen User",
      pageTitle: "Tambah Menu",
    },
    {
      pattern: "/manajemen-user/daftar-menu/edit/:roleid",
      moduleLabel: "Manajemen User",
      pageTitle: "Edit Menu",
    },
    {
      pattern: "/manajemen-user/group-user/tambah",
      moduleLabel: "Manajemen User",
      pageTitle: "Tambah Group User",
    },
    {
      pattern: "/manajemen-user/group-user/edit/:kdgroup",
      moduleLabel: "Manajemen User",
      pageTitle: "Edit Group User",
    },
    {
      pattern: "/kendaraan/kendaraan-master/tambah",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Master Kendaraan",
    },
    {
      pattern: "/kendaraan/kendaraan-master/detail/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Detail Master Kendaraan",
    },
    {
      pattern: "/kendaraan/kendaraan-master/edit/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Edit Master Kendaraan",
    },
    {
      pattern: "/kendaraan/hapus-data/edit/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Hapus Data Kendaraan",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-keluar/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Edit Mutasi Keluar / Validasi Data Kendaraan",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-keluar-kepolisian/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Edit Mutasi Keluar - Kepolisian",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-masuk/tambah-dalam-prov",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Mutasi Masuk Dalam Provinsi",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-masuk/tambah-dalam-prov/edit",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Edit Mutasi Masuk Dalam Provinsi",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-masuk/tambah",
      moduleLabel: "Kendaraan",
      pageTitle: "Form Mutasi Masuk Luar Provinsi",
    },
    {
      pattern: "/kendaraan/kendaraan-mutasi-masuk/edit/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Edit Mutasi Masuk",
    },
    {
      pattern: "/kendaraan/kendaraan-blokir/edit/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Edit Blokir Kendaraan",
    },
    {
      pattern: "/transaksi/transaksi-pendataan/proses/:idwp",
      moduleLabel: "Transaksi",
      pageTitle: "Form Pendataan",
    },
    {
      pattern: "/transaksi/transaksi-penetapan/proses",
      moduleLabel: "Transaksi",
      pageTitle: "Form Penetapan",
    },
    {
      pattern: "/transaksi/transaksi-ketetapan/edit/:idwp",
      moduleLabel: "Transaksi",
      pageTitle: "Form Ketetapan",
    },
    {
      pattern: "/transaksi/transaksi-pembayaran/proses/:idpenetapan",
      moduleLabel: "Transaksi",
      pageTitle: "Form Pembayaran",
    },
    {
      pattern: "/transaksi/transaksi-hitung/proses/:idwp",
      moduleLabel: "Transaksi",
      pageTitle: "Form Hitung",
    },
    {
      pattern: "/transaksi/transaksi-surat-tagihan/detail-baru/:idwp",
      moduleLabel: "Transaksi",
      pageTitle: "Detail Surat Tagihan Baru",
    },
    {
      pattern: "/transaksi/transaksi-surat-tagihan/detail-baru/:idwp/form",
      moduleLabel: "Transaksi",
      pageTitle: "Detail Surat Tagihan Baru Form",
    },
    {
      pattern: "/transaksi/transaksi-penagihan/laporan-bulanan",
      moduleLabel: "Transaksi",
      pageTitle: "Laporan Bulanan Penagihan",
    },
    {
      pattern: "/transaksi/transaksi-surat-tagihan/cetak-laporan",
      moduleLabel: "Transaksi",
      pageTitle: "Cetak Daftar Surat Tagihan",
    },
    {
      pattern: "/kendaraan/kendaraan-nopol/edit/:idwp",
      moduleLabel: "Kendaraan",
      pageTitle: "Edit Perubahan Nopol ",
    },
    {
      pattern: "/setoran/setoran-pajak/tambah",
      moduleLabel: "Setoran Pajak",
      pageTitle: "Form Tambah Setoran Pajak (STS)",
    },
    {
      pattern: "/setoran/setoran-pajak/form-setoran-pajak-edit/:idsetoran",
      moduleLabel: "Setoran Pajak",
      pageTitle: "Form Edit Setoran Pajak (STS)",
    },
    {
      pattern: "/setoran/setoran-pajak/detail-setoran-pajak/:idsetoran",
      moduleLabel: "Setoran Pajak",
      pageTitle: "Detail Setoran Pajak (STS)",
    },
    {
      pattern: "/setoran/setoran-pajak/form-setoran-pajak-tambah-detail/:idsetoran",
      moduleLabel: "Setoran Pajak",
      pageTitle: "Form Detail Setoran Pajak (STS)",
    },
    {
      pattern: "/setoran/setoran-pajak/form-cetak-setoran-pajak/:idsetoran",
      moduleLabel: "Setoran Pajak",
      pageTitle: "Form Cetak Setoran Pajak (STS)",
    },
  ];

  for (const rule of rules) {
    if (
      matchPath({ path: normalizePath(rule.pattern), end: true }, path) !== null
    ) {
      return { moduleLabel: rule.moduleLabel, pageTitle: rule.pageTitle };
    }
  }
  return null;
};

const isTruthyShow = (value: unknown) => {
  if (value === true) return true;
  if (value === false) return false;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") return value.trim() === "1";
  return true;
};

const EXCLUDED_LUCIDE_EXPORTS = new Set([
  "createLucideIcon",
  "Icon",
  "LucideIcon",
  "LucideProps",
  "icons",
  "default",
]);

type IconComponent = ComponentType<{ size?: number; className?: string }>;

const LUCIDE_ICON_NAME_BY_LOWER = (() => {
  const map = new Map<string, string>();
  Object.keys(LucideIcons).forEach((key) => {
    if (!/^[A-Z]/.test(key)) return;
    if (EXCLUDED_LUCIDE_EXPORTS.has(key)) return;
    map.set(key.toLowerCase(), key);
  });
  return map;
})();

const normalizeIconName = (value: unknown) => {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  const direct = (LucideIcons as unknown as Record<string, unknown>)[raw];
  if (direct) return raw;
  const lowered = raw.toLowerCase();
  return LUCIDE_ICON_NAME_BY_LOWER.get(lowered) ?? "";
};

const renderLucideIcon = (
  name: unknown,
  options?: { size?: number; className?: string },
): ReactNode | undefined => {
  const key = normalizeIconName(name);
  if (!key) return undefined;
  const Icon = (LucideIcons as unknown as Record<string, unknown>)[key] as
    | IconComponent
    | undefined;
  if (!Icon) return undefined;
  return createElement(Icon, {
    size: options?.size ?? 16,
    className: options?.className,
  });
};

const buildModulesFromRoles = (
  roles: AppRoleRead[],
  access?: ReturnType<typeof getStoredAccess> | null,
): MenuConfig[] => {
  const apiIndexByRole = new Map<AppRoleRead, number>();
  roles.forEach((role, index) => apiIndexByRole.set(role, index));

  const visibleRoles = roles.filter((r) => isTruthyShow(r.is_show));

  const getRoleType = (r: AppRoleRead) =>
    normalizeNullableString(r.role_type).toUpperCase();
  const getRoleId = (r: AppRoleRead) => normalizeNullableString(r.roleid);
  const getMenuId = (r: AppRoleRead) => normalizeNullableString(r.menuid);
  const getParentId = (r: AppRoleRead) =>
    normalizeNullableString(r.parentid).toUpperCase();
  const getLabel = (r: AppRoleRead) =>
    normalizeNullableString(r.role) || getRoleId(r);
  const getLink = (r: AppRoleRead) => normalizeNullableString(r.link);
  const getIcon = (r: AppRoleRead) => normalizeNullableString(r.icon);
  const getPlaceholderRoute = (r: AppRoleRead) =>
    `/menu/placeholder/${encodeURIComponent(getRoleId(r) || getMenuId(r) || "unknown")}`;

  const toMenuOrderNumber = (value: string) => {
    const numeric = Number.parseInt(value, 10);
    return Number.isFinite(numeric) ? numeric : Number.POSITIVE_INFINITY;
  };

  const compareRolesByMenuOrder = (a: AppRoleRead, b: AppRoleRead) => {
    const diff =
      toMenuOrderNumber(getMenuId(a)) - toMenuOrderNumber(getMenuId(b));
    if (diff !== 0) return diff;

    const ai = apiIndexByRole.get(a) ?? Number.POSITIVE_INFINITY;
    const bi = apiIndexByRole.get(b) ?? Number.POSITIVE_INFINITY;
    if (ai !== bi) return ai - bi;

    return getLabel(a).localeCompare(getLabel(b), "id-ID");
  };

  const allowedRoleIds = new Set(
    (access?.allowedRoleIds ?? [])
      .map((v) => normalizeNullableString(v).toUpperCase())
      .filter(Boolean),
  );
  const allowedPaths = new Set(
    (access?.allowedPaths ?? [])
      .map((v) => normalizeNullableString(v))
      .filter(Boolean)
      .map(normalizePath),
  );

  const vehicleRoles: Record<string, VehicleAction> = {
    "03.02.": "history", "03.03.": "block", "03.04.": "police", "03.05.": "transferList",
    "03.06.": "transferList", "03.07.": "remove", "03.08.": "police", "03.09.": "police", "03.10.": "police",
  };
  const isAllowedDetailRole = (r: AppRoleRead) => {
    const action = vehicleRoles[getRoleId(r)];
    if (action && !vehicleAllowed(action)) return false;
    if (allowedRoleIds.size === 0 && allowedPaths.size === 0) return false;
    const rid = getRoleId(r);
    if (rid && allowedRoleIds.has(rid.toUpperCase())) return true;
    const link = getLink(r);
    if (link && allowedPaths.has(normalizePath(link))) return true;
    return false;
  };

  const buildLeafItem = (r: AppRoleRead, options?: { hasChildren?: boolean }) => {
    const link = getLink(r);
    const label = getLabel(r);
    const hasChildren = options?.hasChildren ?? false;
    const icon = renderLucideIcon(getIcon(r), {
      size: 16,
      className: "shrink-0",
    });
    return {
      id: getRoleId(r) || getMenuId(r) || label,
      label: link || hasChildren ? label : `${label} (belum tersedia)`,
      route: link || getPlaceholderRoute(r),
      icon,
    };
  };

  const headerRoles = visibleRoles
    .filter((r) => getRoleType(r).startsWith("H"))
    .sort(compareRolesByMenuOrder);
  const allowedDetailRoles = visibleRoles
    .filter((r) => getRoleType(r).startsWith("D"))
    .filter(isAllowedDetailRole)
    .sort(compareRolesByMenuOrder);

  const detailsByParent = new Map<string, AppRoleRead[]>();
  allowedDetailRoles.forEach((role) => {
    const pid = normalizeNullableString(role.parentid).toUpperCase();
    if (!pid || pid === "NULL") return;
    const items = detailsByParent.get(pid) ?? [];
    items.push(role);
    detailsByParent.set(pid, items);
  });

  const getRoleNodeKey = (role: AppRoleRead) => {
    const roleId = getRoleId(role).toUpperCase();
    const menuId = getMenuId(role).toUpperCase();
    const index = apiIndexByRole.get(role) ?? -1;
    return `${roleId}|${menuId}|${index}`;
  };

  const assignedRoleKeys = new Set<string>();

  const getLinkedChildren = (role: AppRoleRead) => {
    const parentKeys = [getRoleId(role), getMenuId(role)]
      .map((v) => normalizeNullableString(v).toUpperCase())
      .filter(Boolean);

    const dedup = new Map<string, AppRoleRead>();
    parentKeys.forEach((key) => {
      (detailsByParent.get(key) ?? []).forEach((child) => {
        dedup.set(getRoleNodeKey(child), child);
      });
    });

    return [...dedup.values()].sort(compareRolesByMenuOrder);
  };

  const buildDetailNode = (
    role: AppRoleRead,
    lineage = new Set<string>(),
  ): MenuConfig => {
    const roleKey = getRoleNodeKey(role);
    const nextLineage = new Set(lineage);
    nextLineage.add(roleKey);
    assignedRoleKeys.add(roleKey);

    const childRoles = getLinkedChildren(role)
      .filter((child) => !nextLineage.has(getRoleNodeKey(child)))
    const childNodes = childRoles.map((child) =>
      buildDetailNode(child, nextLineage),
    );
    const node = buildLeafItem(role, {
      hasChildren: childNodes.length > 0,
    }) as MenuConfig;

    if (childNodes.length > 0) node.children = childNodes;
    return node;
  };

  const buildForest = (roles: AppRoleRead[]) =>
    roles
      .sort(compareRolesByMenuOrder)
      .filter((role) => !assignedRoleKeys.has(getRoleNodeKey(role)))
      .map((role) => buildDetailNode(role));

  const rootDetailRoles = allowedDetailRoles.filter((role) => {
    const pid = getParentId(role);
    return pid === "" || pid === "NULL";
  });

  const headerModules = headerRoles
    .map((header) => {
      const headerChildren = getLinkedChildren(header)
        .filter((child) => !assignedRoleKeys.has(getRoleNodeKey(child)))
        .map((child) => buildDetailNode(child));
      const headerMenuId = getMenuId(header);

      return {
        id: getRoleId(header),
        label: getLabel(header),
        icon: renderLucideIcon(getIcon(header), {
          size: 18,
          className: "shrink-0",
        }),
        route: `/${toSlug(getLabel(header)) || headerMenuId || "module"}`,
        children: headerChildren,
      } satisfies MenuConfig;
    })
    .filter((module) => (module.children?.length ?? 0) > 0);

  const rootItems = buildForest(rootDetailRoles);

  const orphanItems = buildForest(
    allowedDetailRoles.filter(
      (role) => !assignedRoleKeys.has(getRoleNodeKey(role)),
    ),
  );

  const modules: MenuConfig[] = [];
  modules.push({
    id: "dashboard",
    label: "Dashboard",
    route: "/homepage/dashboard",
    icon: renderLucideIcon("Home", { size: 18, className: "shrink-0" }),
  });

  rootItems
    .filter((item) => normalizePath(item.route) !== "/homepage/dashboard")
    .forEach((item) => {
      modules.push({
        id: item.id,
        label: item.label,
        icon: item.icon,
        route: item.route,
      });
    });

  if (orphanItems.length > 0) {
    modules.push({
      label: "Menu Lainnya",
      route: "/menu-lainnya",
      children: orphanItems,
    });
  }
  modules.push(...headerModules);
  return modules;
};

export type MainLayoutOutletContext = {
  isDarkMode: boolean;
};

export const MainLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDarkMode, toggleTheme } = useThemeMode();
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  useEffect(() => {
    if (window.innerWidth < 1024) closeSidebar();
  }, [location.pathname, closeSidebar]);
  const [modules, setModules] = useState<MenuConfig[]>([]);
  const [currentUser, setCurrentUser] = useState<string | null>(() =>
    typeof window === "undefined"
      ? null
      : window.sessionStorage.getItem(USER_STORAGE_KEY),
  );

  const menuEntries = useMemo(() => flattenMenus(modules), [modules]);
  const activeEntry = menuEntries.find(
    ({ item }) =>
      normalizePath(item.route) === normalizePath(location.pathname) ||
      matchPath(
        { path: normalizePath(item.route), end: true },
        normalizePath(location.pathname),
      ) !== null,
  );

  const [expandedModule, setExpandedModule] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const auth = getStoredAuth();
    if (!auth) return;

    const controller = new AbortController();
    const loadMenusAndAccess = async () => {
      try {
        const toNonEmptyString = (value: unknown) => {
          if (typeof value === "string") return value.trim();
          if (typeof value === "number") return String(value).trim();
          return "";
        };

        const me = (await appUserMe({
          token: auth.token,
          tokenType: auth.tokenType,
          signal: controller.signal,
        })) as unknown as { kdgroup?: unknown };

        const kdgroupRaw =
          typeof me.kdgroup === "string" ? me.kdgroup.trim() : "";
        const kdgroup = kdgroupRaw ? kdgroupRaw : null;
        const kdgroupCode = normalizeGroupCode(kdgroupRaw) || null;
        if (!kdgroup || !kdgroupCode) return;

        const groupMappings = await appOtorApi.bulkByKdgroup(auth, kdgroupCode);

        const allowedRoleIds = Array.from(
          new Set(
            groupMappings
              .map((m) => toNonEmptyString(m.roleid).toUpperCase())
              .filter(Boolean),
          ),
        );

        const allowedRoleIdSet = new Set(
          allowedRoleIds.map((v) => v.toUpperCase()),
        );
        const allRoles = await appRoleApi.list(auth);

        const allowedPathsRaw: string[] = [];
        groupMappings.forEach((m) => {
          const p = normalizeMenuPath(m.role?.link);
          if (p) allowedPathsRaw.push(p);
        });
        allRoles.forEach((r) => {
          const rid = toNonEmptyString(r.roleid).toUpperCase();
          if (!rid || !allowedRoleIdSet.has(rid)) return;
          const p = normalizeMenuPath(r.link);
          if (p) allowedPathsRaw.push(p);
        });

        const allowedPaths = Array.from(new Set(allowedPathsRaw));
        if (!allowedPaths.includes("/homepage/dashboard"))
          allowedPaths.push("/homepage/dashboard");

        let groupName: string | null = null;
        try {
          const group = await appGroupUserApi.getById(auth, kdgroupCode);
          groupName = typeof group.nmgroup === "string" ? group.nmgroup : null;
        } catch {
          // ignore
        }
        const isAdmin = isAdminGroup(kdgroupCode, groupName);

        storeAccess({
          kdgroup: kdgroupCode,
          isAdmin,
          allowedRoleIds,
          allowedPaths,
          fetchedAt: new Date().toISOString(),
        });

        setModules(buildModulesFromRoles(allRoles, getStoredAccess()));
      } catch {
        // ignore (fallback: keep sidebar empty)
      }
    };

    void loadMenusAndAccess();

    const handleMenusChanged = () => {
      void loadMenusAndAccess();
    };

    window.addEventListener(MENUS_CHANGED_EVENT, handleMenusChanged);
    return () => {
      window.removeEventListener(MENUS_CHANGED_EVENT, handleMenusChanged);
      controller.abort();
    };
  }, []);

  const activeModule = activeEntry?.module.label;
  useEffect(() => {
    if (activeModule) setExpandedModule(activeModule);
  }, [activeModule, location.pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const handleResize = () => setSidebarOpen(desktop.matches);
    desktop.addEventListener("change", handleResize);
    return () => desktop.removeEventListener("change", handleResize);
  }, []);

  const handleLogout = () => {
    clearStoredAuth();
    clearStoredAccess();
    setCurrentUser(null);
    navigate("/");
  };

  const handleModuleToggle = (label: string) => {
    setSidebarOpen(true);
    setExpandedModule((current) => sidebarOpen && current === label ? null : label);
  };

  const headerOverride = getPageHeaderOverride(location.pathname);
  const tabTitle = headerOverride?.pageTitle ?? activeEntry?.item.label ??
    menuConfig.flatMap(group => group.children ?? [group])
      .find(item => matchPath(item.route, location.pathname))?.label ??
    location.pathname.split("/").filter(part => !/^\d+$/.test(part)).at(-1)?.replaceAll("-", " ");
  useEffect(() => {
    document.title = [tabTitle, "e-SAMSAT"].filter(Boolean).join(" | ");
  }, [tabTitle]);
  const currentModuleLabel =
    headerOverride?.moduleLabel ??
    (activeEntry?.module.label
      ? activeEntry.module.label.replace(/^Modul\s+/i, "")
      : "Dashboard");
  const currentPageTitle =
    headerOverride?.pageTitle ?? activeEntry?.item.label ?? "Dashboard";
  const dateLabel = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <MainLayoutFrame
      isDarkMode={isDarkMode}
      sidebar={
        <AppSidebar
          isDarkMode={isDarkMode}
          isOpen={sidebarOpen}
          modules={modules}
          expandedModule={expandedModule}
          onToggleModule={handleModuleToggle}
          currentUser={currentUser}
          onLogout={handleLogout}
          brandTitle="e-SAMSAT.35"
          brandIcon={<Truck size={24} className="text-blue-400" />}
        />
      }
      header={
        <AppHeader
          sidebarOpen={sidebarOpen}
          isDarkMode={isDarkMode}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onToggleTheme={toggleTheme}
        />
      }
      pageHeader={
        <PageHeader
          moduleLabel={currentModuleLabel}
          pageTitle={currentPageTitle}
          dateLabel={dateLabel}
          isDarkMode={isDarkMode}
        />
      }
      overlay={
        <SidebarOverlay
          isVisible={sidebarOpen}
          onClose={closeSidebar}
        />
      }
    >
      <Outlet context={{ isDarkMode }} />
    </MainLayoutFrame>
  );
};
