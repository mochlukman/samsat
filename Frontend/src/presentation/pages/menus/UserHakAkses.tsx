import { Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { UserAccessMatrix } from './UserAccessMatrix'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import type { AppGroupUserRead } from '../../../Api/appgroupuser'
import { appGroupUserApi } from '../../../Api/appgroupuser'
import type { AppOtorRead } from '../../../Api/appotor'
import { appOtorApi } from '../../../Api/appotor'
import type { AppRoleRead } from '../../../Api/approle'
import { appRoleApi } from '../../../Api/approle'
import { getStoredAuth } from '../../../Api/appuser'
import { getStoredAccess } from '../../../shared/auth/access'
import { emitMenusChanged } from '../../../shared/events/menuEvents'
import { AppDialog, SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type GroupRow = {
  groupId: string
  namaGroup: string
  raw: AppGroupUserRead
}

type RoleRow = {
  roleId: string
  namaMenu: string
  raw: AppRoleRead
}

const toString = (value: unknown) => String(value ?? '').trim()

const normalizeGroupCode = (value: unknown) =>
  typeof value === 'string' ? value.trim().toUpperCase() : ''

const toGroupId = (item: AppGroupUserRead) =>
  toString(item.kdgroup ?? item.idgroup ?? (item as unknown as { id?: unknown }).id)
const toGroupName = (item: AppGroupUserRead) =>
  toString(item.nmgroup ?? (item as unknown as { nama?: unknown }).nama)

const toRoleId = (item: AppRoleRead) => toString(item.roleid)
const toRoleName = (item: AppRoleRead) => toString(item.role)

export const UserHakAkses = () => {
  const [params] = useSearchParams()
  return params.get('view') === 'matrix' ? <UserAccessMatrix /> : <AccessEditor />
}

const AccessEditor = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const GROUPS_PER_PAGE = 10

  const [groups, setGroups] = useState<GroupRow[]>([])
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [mappings, setMappings] = useState<AppOtorRead[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [currentGroupPage, setCurrentGroupPage] = useState(1)
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null)

  const [addOpen, setAddOpen] = useState(false)
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([])
  const [confirmDelete, setConfirmDelete] = useState<{ kdgroup: string; roleid: string } | null>(null)

  const loadAll = async (nextGroupId?: string | null) => {
    const auth = getStoredAuth()
    if (!auth) {
      setGroups([])
      setRoles([])
      setMappings([])
      return
    }

    setLoading(true)
    setError(null)
    try {
      const [groupData, roleData] = await Promise.all([appGroupUserApi.list(auth), appRoleApi.list(auth)])

      const groupRows = groupData
        .map((g) => ({ groupId: toGroupId(g), namaGroup: toGroupName(g), raw: g }))
        .filter((g) => g.groupId !== '' || g.namaGroup !== '')

      const roleRows = roleData
        .map((r) => ({ roleId: toRoleId(r), namaMenu: toRoleName(r), raw: r }))
        .filter((r) => r.roleId !== '' || r.namaMenu !== '')

      const effectiveGroupId =
        nextGroupId ?? selectedGroupId ?? (groupRows.length > 0 ? groupRows[0].groupId : null)

      const mapData =
        effectiveGroupId
          ? await appOtorApi.list(auth, {
              search_key: 'kdgroup',
              search_value: normalizeGroupCode(effectiveGroupId),
              is_match: false,
            })
          : []

      setGroups(groupRows)
      setRoles(roleRows)
      setMappings(mapData)

      if (effectiveGroupId && effectiveGroupId !== selectedGroupId) setSelectedGroupId(effectiveGroupId)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return groups
    return groups.filter((g) => g.groupId.toLowerCase().includes(q) || g.namaGroup.toLowerCase().includes(q))
  }, [groups, searchQuery])

  const totalGroupPages = useMemo(
    () => Math.max(1, Math.ceil(filteredGroups.length / GROUPS_PER_PAGE)),
    [GROUPS_PER_PAGE, filteredGroups.length],
  )

  useEffect(() => {
    setCurrentGroupPage(1)
  }, [searchQuery])

  useEffect(() => {
    setCurrentGroupPage((p) => Math.min(Math.max(p, 1), totalGroupPages))
  }, [totalGroupPages])

  const paginatedGroups = useMemo(() => {
    const start = (currentGroupPage - 1) * GROUPS_PER_PAGE
    return filteredGroups.slice(start, start + GROUPS_PER_PAGE)
  }, [GROUPS_PER_PAGE, currentGroupPage, filteredGroups])

  const selectedGroup = useMemo(
    () => groups.find((g) => g.groupId === selectedGroupId) ?? null,
    [groups, selectedGroupId],
  )

  const selectedMappings = useMemo(() => {
    if (!selectedGroupId) return []

    const byRoleId = new Map<string, RoleRow>()
    roles.forEach((r) => {
      if (r.roleId) byRoleId.set(r.roleId, r)
    })

    return mappings
      .filter((m) => normalizeGroupCode(m.kdgroup) === normalizeGroupCode(selectedGroupId))
      .map((m) => {
        const roleId = toString(m.roleid)
        const role = byRoleId.get(roleId)
        return {
          kdgroup: normalizeGroupCode(selectedGroupId),
          roleid: roleId,
          namaMenu: role?.namaMenu ?? toString(m.role?.role) ?? roleId,
        }
      })
      .filter((m) => m.roleid !== '')
      .sort((a, b) => a.roleid.localeCompare(b.roleid, 'id-ID', { numeric: true }))
  }, [mappings, roles, selectedGroupId])

  const availableRolesForAdd = useMemo(() => {
    if (!selectedGroupId) return []
    const existing = new Set(selectedMappings.map((m) => m.roleid))
    return roles.filter((r) => r.roleId && !existing.has(r.roleId))
  }, [roles, selectedMappings, selectedGroupId])

  const orderedAvailableRolesForAdd = useMemo(() => {
    if (availableRolesForAdd.length === 0) return []

    const availableSet = new Set(availableRolesForAdd.map((r) => r.roleId))

    const ROOT = '__ROOT__'
    const children = new Map<string, RoleRow[]>()
    const seenRoleIds = new Set<string>()

    roles.forEach((r) => {
      if (!r.roleId) return
      const pid = toString(r.raw.parentid).trim()
      const key = !pid || pid.toUpperCase() === 'NULL' ? ROOT : pid
      const bucket = children.get(key)
      if (bucket) bucket.push(r)
      else children.set(key, [r])
    })

    const toLevel = (row: RoleRow) => {
      const v = row.raw.kdlevel
      if (v == null) return null
      const n = typeof v === 'number' ? v : Number(v)
      return Number.isFinite(n) ? n : null
    }

    const sortBucket = (bucket: RoleRow[]) =>
      bucket.sort((a, b) => {
        const la = toLevel(a)
        const lb = toLevel(b)
        if (la != null && lb != null && la !== lb) return la - lb
        return a.roleId.localeCompare(b.roleId, 'id-ID', { numeric: true })
      })

    children.forEach(sortBucket)

    const orderedAll: RoleRow[] = []
    const walk = (parentMenuId: string) => {
      const bucket = children.get(parentMenuId)
      if (!bucket) return
      for (const child of bucket) {
        if (seenRoleIds.has(child.roleId)) continue
        seenRoleIds.add(child.roleId)
        orderedAll.push(child)

        const menuid = toString(child.raw.menuid).trim()
        if (menuid) walk(menuid)
      }
    }

    walk(ROOT)

    roles.forEach((r) => {
      if (!r.roleId) return
      if (seenRoleIds.has(r.roleId)) return
      seenRoleIds.add(r.roleId)
      orderedAll.push(r)
    })

    return orderedAll.filter((r) => availableSet.has(r.roleId))
  }, [availableRolesForAdd, roles])

  const getRoleIndentPrefix = (r: RoleRow) => {
    const v = r.raw.kdlevel
    const n = v == null ? NaN : typeof v === 'number' ? v : Number(v)
    const level = Number.isFinite(n) ? n : 1
    const depth = Math.max(0, level - 1)
    const indentSpaces = ' '.repeat(depth * 2)
    const branch = depth > 0 ? '\u2514\u2500 ' : ''
    return `${indentSpaces}${branch}`
  }

  const selectedRoleIdSet = useMemo(() => new Set(selectedRoleIds), [selectedRoleIds])

  const allRoleIdsForAdd = useMemo(
    () => orderedAvailableRolesForAdd.map((r) => r.roleId),
    [orderedAvailableRolesForAdd],
  )

  const isAllSelectedForAdd = useMemo(
    () => allRoleIdsForAdd.length > 0 && allRoleIdsForAdd.every((rid) => selectedRoleIdSet.has(rid)),
    [allRoleIdsForAdd, selectedRoleIdSet],
  )

  useEffect(() => {
    if (!addOpen) {
      setSelectedRoleIds([])
      return
    }

    const availableSet = new Set(orderedAvailableRolesForAdd.map((r) => r.roleId))
    setSelectedRoleIds((prev) => prev.filter((rid) => availableSet.has(rid)))
  }, [addOpen, orderedAvailableRolesForAdd])

  const handleAddMapping = async () => {
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      return
    }
    if (!selectedGroupId) return
    if (selectedRoleIds.length === 0) {
      setError('Centang minimal 1 menu terlebih dahulu.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const existingRoleIds = new Set(selectedMappings.map((m) => m.roleid))

      const byMenuId = new Map<string, AppRoleRead>()
      roles.forEach((r) => {
        const menuid = toString(r.raw.menuid)
        if (menuid) byMenuId.set(menuid, r.raw)
      })

      const getPathToRoot = (start: AppRoleRead) => {
        const path: string[] = []
        const visitedMenuIds = new Set<string>()
        let current: AppRoleRead | null = start
        while (current) {
          const rid = toString(current.roleid)
          if (rid) path.push(rid)

          const pid = toString(current.parentid)
          if (!pid || pid.toUpperCase() === 'NULL') break
          if (visitedMenuIds.has(pid)) break
          visitedMenuIds.add(pid)

          current = byMenuId.get(pid) ?? null
        }
        return path.reverse()
      }

      const roleIdsToEnsureOrdered: string[] = []
      const ensureSet = new Set<string>()

      for (const roleId of selectedRoleIds) {
        const startRole = roles.find((r) => r.roleId === roleId)?.raw ?? null
        if (!startRole) continue

        const path = getPathToRoot(startRole)
        for (const rid of path) {
          if (!rid) continue
          if (ensureSet.has(rid)) continue
          ensureSet.add(rid)
          roleIdsToEnsureOrdered.push(rid)
        }
      }

      if (roleIdsToEnsureOrdered.length === 0) {
        setError('Data menu tidak ditemukan.')
        return
      }

      for (const rid of roleIdsToEnsureOrdered) {
        if (existingRoleIds.has(rid)) continue
        await appOtorApi.create(auth, { kdgroup: normalizeGroupCode(selectedGroupId), roleid: rid })
      }

      await loadAll()
      const access = getStoredAccess()
      if (access?.kdgroup && normalizeGroupCode(access.kdgroup) === normalizeGroupCode(selectedGroupId)) {
        emitMenusChanged()
      }
      setAddOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menambah hak akses.')
    } finally {
      setLoading(false)
    }
  }

  const handleRemove = async (kdgroup: string, roleid: string) => {
    const auth = getStoredAuth()
    if (!auth) {
      setError('Belum login (token tidak ditemukan).')
      return
    }

    setLoading(true)
    setError(null)
    try {
      await appOtorApi.remove(auth, { kdgroup: normalizeGroupCode(kdgroup), roleid })
      await loadAll()
      const access = getStoredAccess()
      if (access?.kdgroup && normalizeGroupCode(access.kdgroup) === normalizeGroupCode(kdgroup)) {
        emitMenusChanged()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menghapus hak akses.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <AppDialog
        open={confirmDelete !== null}
        isDarkMode={isDarkMode}
        title="Konfirmasi Hapus"
        message="Hapus mapping hak akses ini?"
        variant="warning"
        confirmText="Hapus"
        cancelText="Batal"
        showCancel
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void handleRemove(confirmDelete.kdgroup, confirmDelete.roleid)
          setConfirmDelete(null)
        }}
      />

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      ) : null}

      <SectionCard
        title="Hak Akses"
        subtitle="Mapping antara Group User dengan Daftar Menu"
        isDarkMode={isDarkMode}
      >
        <Link to="?view=matrix" className="mb-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          Lihat matriks akses
        </Link>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="text-xs font-bold text-gray-500 uppercase">Daftar Group</div>
              <div className="relative w-64 max-w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
            aria-label="Cari grup"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari group..."
                  className={`pl-10 pr-4 py-2 w-full border rounded-md text-sm outline-none focus:ring-2 focus:ring-blue-500 ${
                    isDarkMode ? 'bg-slate-900 border-slate-600 text-white' : 'bg-gray-50 border-gray-300'
                  }`}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead
                  className={`text-xs uppercase font-bold ${
                    isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
                  } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
                >
                  <tr>
                    <th className="px-4 py-3">Group ID</th>
                    <th className="px-4 py-3">Nama Group User</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
                  {paginatedGroups.map((g) => (
                    <tr
                      key={g.groupId}
                      className={`transition-colors ${
                        g.groupId === selectedGroupId
                          ? isDarkMode
                            ? 'bg-slate-700'
                            : 'bg-blue-50'
                          : `hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'}`
                      }`}
                    >
                      <td className={`px-4 py-3 text-xs font-mono ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                        {g.groupId}
                      </td>
                      <td className={`px-4 py-3 text-xs ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                        {g.namaGroup}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void loadAll(g.groupId)}
                          className="px-3 py-1.5 rounded-md text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                          disabled={loading}
                        >
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredGroups.length === 0 ? (
                    <tr>
                      <td colSpan={3} className={`px-4 py-8 text-center text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {loading ? 'Memuat...' : 'Tidak ada data group.'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className={`text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                {filteredGroups.length === 0
                  ? '0 data'
                  : `10 / halaman • ${(currentGroupPage - 1) * GROUPS_PER_PAGE + 1}-${Math.min(
                      currentGroupPage * GROUPS_PER_PAGE,
                      filteredGroups.length,
                    )} dari ${filteredGroups.length}`}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentGroupPage((p) => Math.max(1, p - 1))}
                  disabled={currentGroupPage <= 1}
                  className={`px-3 py-1.5 rounded-md border text-xs font-bold disabled:opacity-60 ${
                    isDarkMode
                      ? 'border-slate-600 text-gray-200 hover:bg-slate-800'
                      : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Sebelumnya
                </button>
                <div className={`text-xs ${isDarkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                  Hal {currentGroupPage} / {totalGroupPages}
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentGroupPage((p) => Math.min(totalGroupPages, p + 1))}
                  disabled={currentGroupPage >= totalGroupPages}
                  className={`px-3 py-1.5 rounded-md border text-xs font-bold disabled:opacity-60 ${
                    isDarkMode
                      ? 'border-slate-600 text-gray-200 hover:bg-slate-800'
                      : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <div className="text-xs font-bold text-gray-500 uppercase">Hak Akses Group</div>
                <div className={`text-xs mt-1 ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  {selectedGroup ? (
                    <>
                      <span className="font-mono">{selectedGroup.groupId}</span> - {selectedGroup.namaGroup}
                    </>
                  ) : (
                    'Pilih group untuk melihat hak akses.'
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="px-3 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60"
                disabled={loading || !selectedGroupId}
              >
                <Plus size={16} /> Tambah
              </button>
            </div>

            <div className="max-h-[500px] overflow-y-auto overflow-x-auto">
              <table className="w-full text-left">
                <thead
                  className={`sticky top-0 z-10 text-xs uppercase font-bold ${
                    isDarkMode ? 'bg-slate-700 text-gray-300' : 'bg-gray-50 text-gray-500'
                  } border-b ${isDarkMode ? 'border-slate-600' : 'border-gray-200'}`}
                >
                  <tr>
                    <th className="px-4 py-3">Role ID</th>
                    <th className="px-4 py-3">Nama Menu</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-100'}`}>
                  {selectedMappings.map((m) => (
                    <tr
                      key={`${m.kdgroup}:${m.roleid}`}
                      className={`hover:${isDarkMode ? 'bg-slate-700' : 'bg-gray-50'} transition-colors`}
                    >
                      <td className={`px-4 py-3 text-xs font-mono ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                        {m.roleid}
                      </td>
                      <td className={`px-4 py-3 text-xs ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                        {m.namaMenu}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ kdgroup: m.kdgroup, roleid: m.roleid })}
                          className={`p-2 rounded-lg transition-all duration-200 group ${
                          isDarkMode
                            ? "text-red-400 hover:bg-red-400/10"
                            : "text-red-600 hover:bg-red-50"
                        }`}
                          disabled={loading}
                          title="Hapus"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {selectedGroupId && selectedMappings.length === 0 ? (
                    <tr>
                      <td colSpan={3} className={`px-4 py-8 text-center text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        {loading ? 'Memuat...' : 'Belum ada mapping menu untuk group ini.'}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </SectionCard>

      {addOpen ? (
        <div className="fixed inset-0 z-[999] flex items-center justify-center px-4 backdrop-blur-sm">
          <div className={`absolute inset-0 ${isDarkMode ? 'bg-black/70' : 'bg-slate-900/40'}`} onClick={() => setAddOpen(false)} />
          <div className={`relative w-full max-w-lg rounded-2xl border ${isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'} p-6`}>
            <div className="text-sm font-bold">Tambah Hak Akses</div>
            <div className={`mt-1 text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Pilih menu yang boleh diakses oleh group.
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between gap-3">
                <label className={`block text-xs font-bold ${isDarkMode ? 'text-gray-300' : 'text-gray-700'}`}>Menu</label>
                <button
                  type="button"
                  onClick={() => setSelectedRoleIds(isAllSelectedForAdd ? [] : allRoleIdsForAdd)}
                  disabled={loading || orderedAvailableRolesForAdd.length === 0}
                  className={`px-3 py-1.5 rounded-md border text-xs font-bold disabled:opacity-60 ${
                    isDarkMode
                      ? 'border-slate-600 text-gray-200 hover:bg-slate-800'
                      : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {isAllSelectedForAdd ? 'Batalkan Semua' : 'Pilih Semua'}
                </button>
              </div>

              <div
                className={`mt-2 max-h-80 overflow-y-auto rounded-md border ${
                  isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-gray-50 border-gray-300'
                }`}
              >
                {orderedAvailableRolesForAdd.length === 0 ? (
                  <div className={`px-3 py-3 text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    (Tidak ada menu tersisa)
                  </div>
                ) : (
                  <div className={`divide-y ${isDarkMode ? 'divide-slate-700' : 'divide-gray-200'}`}>
                    {orderedAvailableRolesForAdd.map((r) => (
                      <label
                        key={r.roleId}
                        className={`flex items-start gap-3 px-3 py-2 cursor-pointer transition-colors ${
                          isDarkMode ? 'hover:bg-slate-700' : 'hover:bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedRoleIdSet.has(r.roleId)}
                          onChange={() =>
                            setSelectedRoleIds((prev) =>
                              prev.includes(r.roleId) ? prev.filter((id) => id !== r.roleId) : [...prev, r.roleId],
                            )
                          }
                          className="mt-0.5 h-4 w-4 accent-blue-600"
                          disabled={loading}
                        />
                        <div className="min-w-0">
                          <div className={`text-xs font-mono ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                            {r.roleId}
                          </div>
                          <div className={`text-xs whitespace-pre ${isDarkMode ? 'text-gray-200' : 'text-gray-700'}`}>
                            {getRoleIndentPrefix(r)}
                            {r.namaMenu}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div className={`mt-2 text-xs ${isDarkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                {selectedRoleIds.length} dipilih
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className={`px-4 py-2 rounded-md border text-xs font-bold ${
                  isDarkMode ? 'border-slate-600 text-gray-300 hover:bg-slate-800' : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                }`}
                disabled={loading}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleAddMapping()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md font-bold text-xs hover:bg-blue-700 disabled:opacity-60"
                disabled={loading || orderedAvailableRolesForAdd.length === 0 || selectedRoleIds.length === 0}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
