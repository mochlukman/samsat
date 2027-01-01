import { Check, Minus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { appGroupUserApi } from '../../../Api/appgroupuser'
import { appOtorApi } from '../../../Api/appotor'
import { appRoleApi } from '../../../Api/approle'
import { getStoredAuth } from '../../../Api/appuser'
import { isAdminGroup, normalizeGroupCode } from '../../../shared/auth/access'
import { SectionCard } from '../../../shared/ui'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

const loadMatrix = async (signal: AbortSignal) => {
  const auth = getStoredAuth()
  if (!auth) throw new Error('Silakan masuk kembali.')
  const [groups, roles, assignments] = await Promise.all([
    appGroupUserApi.list(auth, undefined, { signal }),
    appRoleApi.list(auth, undefined, { signal }),
    appOtorApi.list(auth, undefined, { signal }),
  ])

  const grants = new Map<string, Set<string>>()
  for (const assignment of assignments) {
    const id = assignment.roleid?.trim().toUpperCase()
    const code = normalizeGroupCode(assignment.kdgroup)
    if (!id || !code) continue
    if (!grants.has(id)) grants.set(id, new Set())
    grants.get(id)?.add(code)
  }

  const columns = groups.map(group => ({
    code: normalizeGroupCode(group.kdgroup ?? String(group.idgroup ?? '')),
    name: group.nmgroup?.trim(),
  })).filter(group => group.code).sort((a, b) => a.code.localeCompare(b.code))

  const rows = roles.map(role => {
    const id = role.roleid?.trim().toUpperCase() ?? ''
    return { id, name: role.role?.trim() || id, link: role.link?.trim(), groups: grants.get(id) }
  }).filter(row => row.id).sort((a, b) => a.id.localeCompare(b.id, 'id-ID', { numeric: true }))

  return { columns, rows }
}

export const UserAccessMatrix = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [data, setData] = useState<Awaited<ReturnType<typeof loadMatrix>>>()
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    loadMatrix(signal).then(result => {
      if (!signal.aborted) setData(result)
    }).catch(err => {
      if (!signal.aborted) setError(err instanceof Error ? err.message : 'Gagal memuat matriks.')
    })
    return () => controller.abort()
  }, [revision])

  const filter = query.trim().toLowerCase()
  const rows = data?.rows.filter(row =>
    [row.id, row.name, row.link].some(value => value?.toLowerCase().includes(filter)),
  ) ?? []
  const header = isDarkMode ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-800'
  const surface = isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-gray-200 text-gray-800'

  return (
    <SectionCard title="Matriks akses menu" subtitle="Hak akses langsung per grup • Hanya baca" isDarkMode={isDarkMode}>
      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
        <Link to="." className="font-semibold text-blue-500 hover:underline">← Hak Akses</Link>
        <input
          className={`rounded-md border px-3 py-2 sm:ml-auto ${surface}`}
          aria-label="Cari menu, kode, atau tautan"
          placeholder="Cari menu, kode, atau tautan"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
        <button type="button" disabled={!data && !error} className="rounded-md bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          onClick={() => {
            setData(undefined)
            setError('')
            setRevision(value => value + 1)
          }}>
          Muat ulang
        </button>
      </div>
      <p className="mb-3 text-xs leading-5 opacity-80">
        ✓ Diberikan langsung · − Tidak diberikan langsung. Grup bertanda * memiliki akses admin.
        Aturan khusus halaman dan visibilitas menu dapat memengaruhi akses aktual.
      </p>
      {error ? <p role="alert" className="text-rose-500">{error}</p>
        : !data ? <p role="status">Memuat matriks…</p>
        : !data.columns.length ? <p>Belum ada grup.</p>
        : !rows.length ? <p>Menu tidak ditemukan.</p>
        : <>
          <p className="mb-2 text-xs font-semibold">{rows.length} dari {data.rows.length} menu · {data.columns.length} grup</p>
          <div className={`max-h-[65vh] overflow-auto rounded-lg border ${surface}`} tabIndex={0}>
            <table aria-label="Matriks akses menu per grup" className="w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr>
                  <th scope="col" className={`sticky left-0 top-0 z-30 p-3 text-left ${header}`}>Menu</th>
                  {data.columns.map(({ code, name }) => (
                    <th key={code} scope="col" className={`sticky top-0 z-20 min-w-28 p-3 ${header}`}>
                      {code}{isAdminGroup(code) && ' *'}
                      {name && name !== code && <span className="block font-normal opacity-75">{name}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.id} className="group hover:bg-blue-500/10">
                    <th scope="row" className={`sticky left-0 z-10 w-64 border-t p-3 text-left ${surface}`}>
                      <div className="min-w-36 max-w-64 break-words">
                        {row.name}
                        <span className="block break-all font-normal opacity-70">{row.id} {row.link}</span>
                      </div>
                    </th>
                    {data.columns.map(({ code }) => {
                      const granted = row.groups?.has(code)
                      const label = granted ? 'Diberikan' : 'Tidak diberikan'
                      return (
                        <td key={code} title={`${row.name} · ${code} · ${label}`}
                          className={`border-t border-slate-400/20 p-2 ${granted ? 'bg-emerald-500/10' : ''}`}>
                          <span className="sr-only">{label}</span>
                          {granted ? <Check size={18} className="mx-auto text-emerald-600" /> : <Minus size={14} className="mx-auto opacity-40" />}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>}
    </SectionCard>
  )
}
