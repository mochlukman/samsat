import {
  CalendarDays,
  Check,
  CircleAlert,
  LoaderCircle,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  Tag,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  taxReliefApi,
  type TaxReliefChargeType,
  type TaxReliefComponent,
  type TaxReliefProgram,
  type TaxReliefProgramCreate,
  type TaxReliefRule,
  type TaxReliefRuleCreate,
  type TaxReliefType,
} from '../../../Api/taxrelief'
import type { MainLayoutOutletContext } from '../../layouts/MainLayout'

type ProgramForm = {
  code: string
  name: string
  description: string
  start_date: string
  end_date: string
  active: boolean
  priority: string
  allow_stacking: boolean
}

type RuleForm = {
  component_code: TaxReliefComponent
  charge_type: TaxReliefChargeType
  relief_type: TaxReliefType
  relief_value: string
  priority: string
  active: boolean
}

type DialogProps = {
  title: string
  isDarkMode: boolean
  onClose: () => void
  children: React.ReactNode
}

const todayIso = () => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const emptyProgramForm = (): ProgramForm => ({
  code: '',
  name: '',
  description: '',
  start_date: todayIso(),
  end_date: todayIso(),
  active: true,
  priority: '100',
  allow_stacking: false,
})

const emptyRuleForm = (): RuleForm => ({
  component_code: 'PKB',
  charge_type: 'PENALTY',
  relief_type: 'DISCOUNT_PERCENT',
  relief_value: '50',
  priority: '100',
  active: true,
})

const formatDate = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value
}

const formatRupiah = (value: number | string) => {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '-'
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount)
}

const programStatus = (program: TaxReliefProgram) => {
  if (!program.active) return { label: 'Nonaktif', tone: 'muted' }
  const today = todayIso()
  if (today < program.start_date) return { label: 'Akan datang', tone: 'blue' }
  if (today > program.end_date) return { label: 'Kedaluwarsa', tone: 'amber' }
  return { label: 'Berjalan', tone: 'green' }
}

const statusClass = (tone: string, isDarkMode: boolean) => {
  if (tone === 'green') {
    return isDarkMode
      ? 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/20'
      : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
  }
  if (tone === 'blue') {
    return isDarkMode
      ? 'bg-blue-400/10 text-blue-300 ring-blue-400/20'
      : 'bg-blue-50 text-blue-700 ring-blue-200'
  }
  if (tone === 'amber') {
    return isDarkMode
      ? 'bg-amber-400/10 text-amber-300 ring-amber-400/20'
      : 'bg-amber-50 text-amber-700 ring-amber-200'
  }
  return isDarkMode
    ? 'bg-slate-700 text-slate-300 ring-slate-600'
    : 'bg-slate-100 text-slate-600 ring-slate-200'
}

const dialogSurface = (isDarkMode: boolean) =>
  isDarkMode
    ? 'border-slate-700 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900'

const fieldClass = (isDarkMode: boolean) =>
  `mt-1 block w-full rounded-md border px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 ${
    isDarkMode
      ? 'border-slate-600 bg-slate-800 text-slate-100 placeholder:text-slate-500'
      : 'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400'
  }`

const secondaryButtonClass = (isDarkMode: boolean) =>
  `inline-flex min-h-9 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
    isDarkMode
      ? 'border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
  }`

const primaryButtonClass =
  'inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50'

const Dialog = ({ title, isDarkMode, onClose, children }: DialogProps) => (
  <div
    className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/55 p-4 backdrop-blur-[2px]"
    role="presentation"
    onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}
  >
    <section
      aria-modal="true"
      className={`my-auto w-full max-w-2xl rounded-lg border shadow-2xl ${dialogSurface(isDarkMode)}`}
      role="dialog"
      aria-label={title}
    >
      <header className={`flex items-center justify-between border-b px-5 py-4 ${isDarkMode ? 'border-slate-700' : 'border-slate-200'}`}>
        <h2 className="text-base font-bold">{title}</h2>
        <button
          type="button"
          aria-label="Tutup dialog"
          className={secondaryButtonClass(isDarkMode)}
          onClick={onClose}
        >
          <X size={16} />
        </button>
      </header>
      <div className="p-5">{children}</div>
    </section>
  </div>
)

const describeRule = (rule: TaxReliefRule) => {
  if (rule.relief_type === 'WAIVE') return 'Pembebasan penuh'
  if (rule.relief_type === 'DISCOUNT_PERCENT') return `Diskon ${rule.relief_value}%`
  return `Potongan ${formatRupiah(rule.relief_value)}`
}

export const SetupPromoPajakPage = () => {
  const { isDarkMode } = useOutletContext<MainLayoutOutletContext>()
  const [programs, setPrograms] = useState<TaxReliefProgram[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [programDialog, setProgramDialog] = useState(false)
  const [editingProgram, setEditingProgram] = useState<TaxReliefProgram | null>(null)
  const [programForm, setProgramForm] = useState<ProgramForm>(emptyProgramForm)
  const [ruleDialog, setRuleDialog] = useState(false)
  const [editingRule, setEditingRule] = useState<TaxReliefRule | null>(null)
  const [ruleForm, setRuleForm] = useState<RuleForm>(emptyRuleForm)

  const loadPrograms = async (preferredId?: number | null, signal?: AbortSignal) => {
    setIsLoading(true)
    setError(null)
    try {
      const items = await taxReliefApi.list({ signal })
      setPrograms(items)
      setSelectedId((currentId) => {
        const candidate = preferredId ?? currentId
        if (candidate !== null && items.some((item) => item.id === candidate)) return candidate
        return items[0]?.id ?? null
      })
    } catch (loadError) {
      if (signal?.aborted) return
      setError(loadError instanceof Error ? loadError.message : 'Gagal memuat program pajak.')
    } finally {
      if (!signal?.aborted) setIsLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    void loadPrograms(undefined, controller.signal)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!programDialog && !ruleDialog) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || isSaving) return
      setProgramDialog(false)
      setRuleDialog(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [programDialog, ruleDialog, isSaving])

  const filteredPrograms = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id-ID')
    return programs.filter((program) => {
      if (statusFilter === 'active' && !program.active) return false
      if (statusFilter === 'inactive' && program.active) return false
      if (!query) return true
      return [program.code, program.name, program.description ?? '']
        .join(' ')
        .toLocaleLowerCase('id-ID')
        .includes(query)
    })
  }, [programs, search, statusFilter])

  const selectedProgram = programs.find((program) => program.id === selectedId) ?? null
  const activeCount = programs.filter((program) => program.active).length
  const runningCount = programs.filter((program) => programStatus(program).label === 'Berjalan').length

  const openCreateProgram = () => {
    setEditingProgram(null)
    setProgramForm(emptyProgramForm())
    setProgramDialog(true)
  }

  const openEditProgram = (program: TaxReliefProgram) => {
    setEditingProgram(program)
    setProgramForm({
      code: program.code,
      name: program.name,
      description: program.description ?? '',
      start_date: program.start_date,
      end_date: program.end_date,
      active: program.active,
      priority: String(program.priority),
      allow_stacking: program.allow_stacking,
    })
    setProgramDialog(true)
  }

  const submitProgram = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (programForm.start_date > programForm.end_date) {
      setError('Tanggal mulai tidak boleh melewati tanggal selesai.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      const payload: TaxReliefProgramCreate = {
        code: programForm.code.trim(),
        name: programForm.name.trim(),
        description: programForm.description.trim() || null,
        start_date: programForm.start_date,
        end_date: programForm.end_date,
        active: programForm.active,
        priority: Number(programForm.priority),
        allow_stacking: programForm.allow_stacking,
      }
      const saved = editingProgram
        ? await taxReliefApi.update(editingProgram.id, payload)
        : await taxReliefApi.create(payload)
      setProgramDialog(false)
      setNotice(editingProgram ? 'Program berhasil diperbarui.' : 'Program berhasil dibuat.')
      await loadPrograms(saved.id)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Gagal menyimpan program.')
    } finally {
      setIsSaving(false)
    }
  }

  const deactivateProgram = async (program: TaxReliefProgram) => {
    if (!window.confirm(`Nonaktifkan program ${program.name}?`)) return
    setIsSaving(true)
    setError(null)
    try {
      await taxReliefApi.deactivate(program.id)
      setNotice('Program berhasil dinonaktifkan.')
      await loadPrograms(program.id)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Gagal menonaktifkan program.')
    } finally {
      setIsSaving(false)
    }
  }

  const openCreateRule = () => {
    setEditingRule(null)
    setRuleForm(emptyRuleForm())
    setRuleDialog(true)
  }

  const openEditRule = (rule: TaxReliefRule) => {
    setEditingRule(rule)
    setRuleForm({
      component_code: rule.component_code,
      charge_type: rule.charge_type,
      relief_type: rule.relief_type,
      relief_value: String(rule.relief_value),
      priority: String(rule.priority),
      active: rule.active,
    })
    setRuleDialog(true)
  }

  const submitRule = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedProgram) return
    const reliefValue = ruleForm.relief_type === 'WAIVE' ? 100 : Number(ruleForm.relief_value)
    if (ruleForm.relief_type === 'DISCOUNT_PERCENT' && (reliefValue < 0 || reliefValue > 100)) {
      setError('Persentase diskon harus berada antara 0 dan 100.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      const payload: TaxReliefRuleCreate = {
        component_code: ruleForm.component_code,
        charge_type: ruleForm.charge_type,
        relief_type: ruleForm.relief_type,
        relief_value: reliefValue,
        priority: Number(ruleForm.priority),
        active: ruleForm.active,
      }
      if (editingRule) {
        await taxReliefApi.updateRule(editingRule.id, payload)
      } else {
        await taxReliefApi.createRule(selectedProgram.id, payload)
      }
      setRuleDialog(false)
      setNotice(editingRule ? 'Rule berhasil diperbarui.' : 'Rule berhasil ditambahkan.')
      await loadPrograms(selectedProgram.id)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Gagal menyimpan rule.')
    } finally {
      setIsSaving(false)
    }
  }

  const deactivateRule = async (rule: TaxReliefRule) => {
    if (!selectedProgram) return
    if (!window.confirm(`Nonaktifkan rule ${rule.component_code} ${rule.charge_type}?`)) return
    setIsSaving(true)
    setError(null)
    try {
      await taxReliefApi.deactivateRule(rule.id)
      setNotice('Rule berhasil dinonaktifkan.')
      await loadPrograms(selectedProgram.id)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Gagal menonaktifkan rule.')
    } finally {
      setIsSaving(false)
    }
  }

  const surfaceClass = isDarkMode
    ? 'border-slate-700 bg-slate-800 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900'
  const mutedClass = isDarkMode ? 'text-slate-400' : 'text-slate-500'
  const dividerClass = isDarkMode ? 'border-slate-700' : 'border-slate-200'

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className={`mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide ${mutedClass}`}>
            <Tag size={14} /> Modul Setup
          </div>
          <h2 className={`text-lg font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>Promo Pajak</h2>
          <p className={`mt-1 max-w-2xl text-sm ${mutedClass}`}>
            Kelola periode promo pajak dan rule relief per komponen.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={secondaryButtonClass(isDarkMode)}
            onClick={() => void loadPrograms(selectedId)}
            disabled={isLoading || isSaving}
            title="Muat ulang program"
          >
            <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
          <button type="button" className={primaryButtonClass} onClick={openCreateProgram}>
            <Plus size={16} /> Program Baru
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Semua Program', value: programs.length, color: 'text-slate-500' },
          { label: 'Aktif', value: activeCount, color: 'text-emerald-600' },
          { label: 'Sedang Berjalan', value: runningCount, color: 'text-blue-700' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-lg border px-4 py-3 ${surfaceClass}`}>
            <div className={`text-xs font-semibold ${mutedClass}`}>{stat.label}</div>
            <div className={`mt-1 text-xl font-bold ${stat.color}`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {error ? (
        <div className={`flex items-start gap-2 rounded-md border px-4 py-3 text-sm ${isDarkMode ? 'border-rose-400/20 bg-rose-400/10 text-rose-200' : 'border-rose-200 bg-rose-50 text-rose-700'}`} role="alert">
          <CircleAlert size={17} className="mt-0.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" aria-label="Tutup pesan error" onClick={() => setError(null)}><X size={16} /></button>
        </div>
      ) : null}
      {notice ? (
        <div className={`flex items-center gap-2 rounded-md border px-4 py-3 text-sm ${isDarkMode ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`} role="status">
          <Check size={16} /> <span className="flex-1">{notice}</span>
          <button type="button" aria-label="Tutup pesan" onClick={() => setNotice(null)}><X size={16} /></button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(340px,0.85fr)_minmax(0,1.5fr)]">
        <section className={`min-w-0 overflow-hidden rounded-lg border ${surfaceClass}`}>
          <div className={`space-y-3 border-b p-4 ${dividerClass}`}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold">Daftar program</h2>
                <p className={`mt-0.5 text-xs ${mutedClass}`}>{filteredPrograms.length} program</p>
              </div>
              <select
                aria-label="Filter status program"
                className={`${fieldClass(isDarkMode)} mt-0 w-auto min-w-32 py-1.5 text-xs`}
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              >
                <option value="all">Semua status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>
            <label className="relative block">
              <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${mutedClass}`} />
              <input
                className={`${fieldClass(isDarkMode)} mt-0 pl-9`}
                placeholder="Cari kode atau nama promo"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
          </div>

          <div className="max-h-[68vh] overflow-y-auto">
            {isLoading ? (
              <div className={`flex items-center justify-center gap-2 p-10 text-sm ${mutedClass}`}>
                <LoaderCircle size={17} className="animate-spin" /> Memuat program...
              </div>
            ) : filteredPrograms.length === 0 ? (
              <div className={`px-5 py-12 text-center ${mutedClass}`}>
                <Tag size={24} className="mx-auto mb-2 opacity-50" />
                <p className="text-sm font-semibold">Program tidak ditemukan</p>
                <p className="mt-1 text-xs">Buat program baru atau ubah pencarian.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {filteredPrograms.map((program) => {
                  const status = programStatus(program)
                  const selected = program.id === selectedId
                  return (
                    <li key={program.id}>
                      <button
                        type="button"
                        className={`w-full border-l-2 px-4 py-3.5 text-left transition ${
                          selected
                            ? isDarkMode
                              ? 'border-blue-400 bg-blue-400/10'
                              : 'border-blue-600 bg-blue-50'
                            : `border-transparent ${isDarkMode ? 'hover:bg-slate-700/60' : 'hover:bg-slate-50'}`
                        }`}
                        onClick={() => setSelectedId(program.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold">{program.name}</div>
                            <div className={`mt-1 truncate font-mono text-xs ${mutedClass}`}>{program.code}</div>
                          </div>
                          <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ring-1 ${statusClass(status.tone, isDarkMode)}`}>
                            {status.label}
                          </span>
                        </div>
                        <div className={`mt-2 flex items-center gap-1.5 text-xs ${mutedClass}`}>
                          <CalendarDays size={13} /> {formatDate(program.start_date)} – {formatDate(program.end_date)}
                          <span className="ml-auto">{program.rules.length} rule</span>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        <section className={`min-w-0 overflow-hidden rounded-lg border ${surfaceClass}`}>
          {selectedProgram ? (
            <>
              <div className={`flex flex-col justify-between gap-4 border-b p-5 sm:flex-row sm:items-start ${dividerClass}`}>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold">{selectedProgram.name}</h2>
                    {(() => {
                      const status = programStatus(selectedProgram)
                      return <span className={`rounded-full px-2 py-1 text-[10px] font-bold ring-1 ${statusClass(status.tone, isDarkMode)}`}>{status.label}</span>
                    })()}
                  </div>
                  <p className={`mt-1 font-mono text-xs ${mutedClass}`}>{selectedProgram.code}</p>
                  {selectedProgram.description ? <p className={`mt-3 max-w-2xl text-sm ${mutedClass}`}>{selectedProgram.description}</p> : null}
                  <div className={`mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs ${mutedClass}`}>
                    <span>Periode: {formatDate(selectedProgram.start_date)} – {formatDate(selectedProgram.end_date)}</span>
                    <span>Prioritas: {selectedProgram.priority}</span>
                    <span>Stacking: {selectedProgram.allow_stacking ? 'Diizinkan' : 'Tidak'}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button type="button" className={secondaryButtonClass(isDarkMode)} onClick={() => openEditProgram(selectedProgram)}>
                    <span className="sr-only">Ubah program</span>
                    <Pencil size={15} /> Ubah
                  </button>
                  {selectedProgram.active ? (
                    <button type="button" className={`${secondaryButtonClass(isDarkMode)} text-rose-600`} onClick={() => void deactivateProgram(selectedProgram)} disabled={isSaving} title="Nonaktifkan program">
                      <Power size={15} />
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold">Rules relief</h3>
                    <p className={`mt-0.5 text-xs ${mutedClass}`}>Atur komponen, nominal, dan jenis relief untuk program ini.</p>
                  </div>
                  <button type="button" className={primaryButtonClass} onClick={openCreateRule} disabled={!selectedProgram.active}>
                    <Plus size={15} /> Tambah rule
                  </button>
                </div>

                {selectedProgram.rules.length === 0 ? (
                  <div className={`rounded-md border border-dashed px-4 py-10 text-center ${dividerClass} ${mutedClass}`}>
                    <p className="text-sm font-semibold">Belum ada rule</p>
                    <p className="mt-1 text-xs">Tambahkan rule untuk menentukan komponen yang mendapat relief.</p>
                  </div>
                ) : (
                  <div className={`overflow-x-auto rounded-md border ${dividerClass}`}>
                    <table className="w-full min-w-[700px] text-left text-sm">
                      <thead className={isDarkMode ? 'bg-slate-900/60 text-slate-400' : 'bg-slate-50 text-slate-500'}>
                        <tr>
                          <th className="px-3 py-2.5 text-xs font-bold uppercase">Komponen</th>
                          <th className="px-3 py-2.5 text-xs font-bold uppercase">Charge</th>
                          <th className="px-3 py-2.5 text-xs font-bold uppercase">Relief</th>
                          <th className="px-3 py-2.5 text-xs font-bold uppercase">Prioritas</th>
                          <th className="px-3 py-2.5 text-xs font-bold uppercase">Status</th>
                          <th className="px-3 py-2.5 text-right text-xs font-bold uppercase">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${dividerClass}`}>
                        {[...selectedProgram.rules]
                          .sort((left, right) => left.priority - right.priority || left.id - right.id)
                          .map((rule) => (
                            <tr key={rule.id} className={isDarkMode ? 'hover:bg-slate-700/30' : 'hover:bg-slate-50'}>
                              <td className="px-3 py-3 font-semibold">{rule.component_code}</td>
                              <td className={`px-3 py-3 ${mutedClass}`}>{rule.charge_type === 'PENALTY' ? 'Denda' : 'Pokok'}</td>
                              <td className="px-3 py-3">{describeRule(rule)}</td>
                              <td className={`px-3 py-3 tabular-nums ${mutedClass}`}>{rule.priority}</td>
                              <td className="px-3 py-3">
                                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${rule.active ? (isDarkMode ? 'bg-emerald-400/10 text-emerald-300' : 'bg-emerald-50 text-emerald-700') : (isDarkMode ? 'bg-slate-700 text-slate-400' : 'bg-slate-100 text-slate-500')}`}>
                                  {rule.active ? 'Aktif' : 'Nonaktif'}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <div className="flex justify-end gap-2">
                                  <button type="button" className={secondaryButtonClass(isDarkMode)} onClick={() => openEditRule(rule)} aria-label={`Ubah rule ${rule.component_code}`}>
                                    <Pencil size={14} />
                                  </button>
                                  {rule.active ? (
                                    <button type="button" className={`${secondaryButtonClass(isDarkMode)} text-rose-600`} onClick={() => void deactivateRule(rule)} disabled={isSaving} aria-label={`Nonaktifkan rule ${rule.component_code}`}>
                                      <Power size={14} />
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className={`flex min-h-72 flex-col items-center justify-center px-6 text-center ${mutedClass}`}>
              <Tag size={30} className="mb-3 opacity-50" />
              <h2 className="text-sm font-bold">Pilih program pajak</h2>
              <p className="mt-1 max-w-sm text-xs">Pilih program di daftar atau buat program baru untuk mengelola rules.</p>
            </div>
          )}
        </section>
      </div>

      {programDialog ? (
        <Dialog
          title={editingProgram ? 'Ubah Program Pajak' : 'Program Pajak Baru'}
          isDarkMode={isDarkMode}
          onClose={() => setProgramDialog(false)}
        >
          <form onSubmit={(event) => void submitProgram(event)} className="space-y-4">
            {error ? <p className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{error}</p> : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">
                Kode program
                <input required maxLength={50} className={fieldClass(isDarkMode)} value={programForm.code} onChange={(event) => setProgramForm((current) => ({ ...current, code: event.target.value.toUpperCase() }))} />
              </label>
              <label className="text-xs font-semibold">
                Nama program
                <input required maxLength={150} className={fieldClass(isDarkMode)} value={programForm.name} onChange={(event) => setProgramForm((current) => ({ ...current, name: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold">
                Tanggal mulai
                <input required type="date" className={fieldClass(isDarkMode)} value={programForm.start_date} onChange={(event) => setProgramForm((current) => ({ ...current, start_date: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold">
                Tanggal selesai
                <input required type="date" min={programForm.start_date} className={fieldClass(isDarkMode)} value={programForm.end_date} onChange={(event) => setProgramForm((current) => ({ ...current, end_date: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold">
                Prioritas
                <input required type="number" min={0} step={1} className={fieldClass(isDarkMode)} value={programForm.priority} onChange={(event) => setProgramForm((current) => ({ ...current, priority: event.target.value }))} />
              </label>
              <label className="text-xs font-semibold sm:col-span-2">
                Deskripsi
                <textarea rows={3} className={fieldClass(isDarkMode)} value={programForm.description} onChange={(event) => setProgramForm((current) => ({ ...current, description: event.target.value }))} />
              </label>
            </div>
            <div className={`grid gap-3 border-t pt-4 sm:grid-cols-2 ${dividerClass}`}>
              <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${dividerClass}`}>
                <input type="checkbox" checked={programForm.active} onChange={(event) => setProgramForm((current) => ({ ...current, active: event.target.checked }))} />
                <span><span className="block font-semibold">Program aktif</span><span className={`text-xs ${mutedClass}`}>Program dapat dipilih untuk kalkulasi.</span></span>
              </label>
              <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${dividerClass}`}>
                <input type="checkbox" checked={programForm.allow_stacking} onChange={(event) => setProgramForm((current) => ({ ...current, allow_stacking: event.target.checked }))} />
                <span><span className="block font-semibold">Izinkan stacking</span><span className={`text-xs ${mutedClass}`}>Disimpan sebagai konfigurasi program.</span></span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={secondaryButtonClass(isDarkMode)} onClick={() => setProgramDialog(false)}>Batal</button>
              <button type="submit" className={primaryButtonClass} disabled={isSaving}>
                {isSaving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                Simpan program
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}

      {ruleDialog && selectedProgram ? (
        <Dialog
          title={editingRule ? 'Ubah Rule Relief' : 'Rule Relief Baru'}
          isDarkMode={isDarkMode}
          onClose={() => setRuleDialog(false)}
        >
          <form onSubmit={(event) => void submitRule(event)} className="space-y-4">
            {error ? <p className="rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{error}</p> : null}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-xs font-semibold">
                Komponen pajak
                <select className={fieldClass(isDarkMode)} value={ruleForm.component_code} onChange={(event) => setRuleForm((current) => ({ ...current, component_code: event.target.value as TaxReliefComponent }))}>
                  <option value="PKB">PKB</option>
                  <option value="BBNKB">BBNKB</option>
                  <option value="SWDKLLJ">SWDKLLJ</option>
                  <option value="STNK">STNK</option>
                  <option value="TNKB">TNKB</option>
                </select>
              </label>
              <label className="text-xs font-semibold">
                Jenis nominal
                <select className={fieldClass(isDarkMode)} value={ruleForm.charge_type} onChange={(event) => setRuleForm((current) => ({ ...current, charge_type: event.target.value as TaxReliefChargeType }))}>
                  <option value="PRINCIPAL">Pokok</option>
                  <option value="PENALTY">Denda</option>
                </select>
              </label>
              <label className="text-xs font-semibold">
                Jenis relief
                <select className={fieldClass(isDarkMode)} value={ruleForm.relief_type} onChange={(event) => setRuleForm((current) => ({ ...current, relief_type: event.target.value as TaxReliefType, relief_value: event.target.value === 'DISCOUNT_PERCENT' ? '50' : event.target.value === 'WAIVE' ? '100' : '' }))}>
                  <option value="DISCOUNT_PERCENT">Diskon persentase</option>
                  <option value="DISCOUNT_AMOUNT">Potongan nominal</option>
                  <option value="WAIVE">Pembebasan penuh</option>
                </select>
              </label>
              <label className="text-xs font-semibold">
                {ruleForm.relief_type === 'DISCOUNT_PERCENT' ? 'Persentase (%)' : 'Nominal (Rp)'}
                <input
                  required
                  type="number"
                  min={0}
                  max={ruleForm.relief_type === 'DISCOUNT_PERCENT' ? 100 : undefined}
                  step={ruleForm.relief_type === 'DISCOUNT_PERCENT' ? 0.01 : 1}
                  disabled={ruleForm.relief_type === 'WAIVE'}
                  className={`${fieldClass(isDarkMode)} disabled:opacity-60`}
                  value={ruleForm.relief_value}
                  onChange={(event) => setRuleForm((current) => ({ ...current, relief_value: event.target.value }))}
                />
              </label>
              <label className="text-xs font-semibold">
                Prioritas rule
                <input required type="number" min={0} step={1} className={fieldClass(isDarkMode)} value={ruleForm.priority} onChange={(event) => setRuleForm((current) => ({ ...current, priority: event.target.value }))} />
              </label>
            </div>
            <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${dividerClass}`}>
              <input type="checkbox" checked={ruleForm.active} onChange={(event) => setRuleForm((current) => ({ ...current, active: event.target.checked }))} />
              <span><span className="block font-semibold">Rule aktif</span><span className={`text-xs ${mutedClass}`}>Rule nonaktif tidak akan diterapkan.</span></span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className={secondaryButtonClass(isDarkMode)} onClick={() => setRuleDialog(false)}>Batal</button>
              <button type="submit" className={primaryButtonClass} disabled={isSaving}>
                {isSaving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}
                Simpan rule
              </button>
            </div>
          </form>
        </Dialog>
      ) : null}
    </div>
  )
}
