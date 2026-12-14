import { useMemo, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Calendar as CalIcon, CircleCheck, CreditCard, Hash, Kanban, Maximize2, Plus, Search, Table2, Tag as TagIcon, Trash2, Type, CalendarDays, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import type { Transaction, TxType } from '../lib/types'
import { currentMonth, dayLabel, daysInMonth, money, monthLabel, relativeDay, today } from '../lib/format'
import { inMonth, isGoalMove, totals } from '../lib/selectors'
import { AmountInput, CategorySelect, MethodSelect } from '../components/properties'
import { Checkbox, InlineText, PageHeader, Tag } from '../components/ui'
import { cx, dotColor, openPicker } from '../lib/cx'
import { useDeleteTx } from '../components/useDeleteTx'
import { useMediaQuery } from '../lib/hooks'

type View = 'table' | 'board' | 'calendar'
type SortKey = 'date' | 'amount' | 'description'

export function Transactions() {
  const { state, addTx, catById } = useStore()
  const ui = useUI()
  const [view, setView] = useState<View>(() => (localStorage.getItem('caderno:view') as View) || 'table')
  const [typeFilter, setTypeFilter] = useState<'all' | TxType>('all')
  const [q, setQ] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'date', dir: -1 })
  const [focusId, setFocusId] = useState<string | null>(null)
  const cat = ui.categoryFilter ? catById.get(ui.categoryFilter) : null
  const acc = ui.accountFilter ? state.accounts.find((a) => a.id === ui.accountFilter) : null

  const changeView = (v: View) => {
    setView(v)
    localStorage.setItem('caderno:view', v)
  }

  const rows = useMemo(() => {
    let r = inMonth(state.transactions, ui.month)
    if (ui.categoryFilter) r = r.filter((t) => t.categoryId === ui.categoryFilter)
    if (ui.accountFilter) r = r.filter((t) => t.accountId === ui.accountFilter)
    // Despesas e Receitas mostram só gastos e entradas de verdade; o que foi guardado em metas aparece em Todas
    if (typeFilter !== 'all') r = r.filter((t) => t.type === typeFilter && !isGoalMove(t))
    if (q.trim()) {
      const s = q.trim().toLowerCase()
      r = r.filter((t) => t.description.toLowerCase().includes(s) || t.notes.toLowerCase().includes(s) || (t.categoryId && catById.get(t.categoryId)?.name.toLowerCase().includes(s)))
    }
    const { key, dir } = sort
    return [...r].sort((a, b) => {
      const v = key === 'amount' ? a.amount - b.amount : key === 'description' ? a.description.localeCompare(b.description) : a.date.localeCompare(b.date) || a.createdAt - b.createdAt
      return v * dir
    })
  }, [state.transactions, ui.month, ui.categoryFilter, ui.accountFilter, typeFilter, q, sort, catById])

  const t = totals(rows)
  // No celular a tabela larga vira uma lista de cartões
  const isPhone = useMediaQuery('(max-width: 640px)')

  const newRow = (extra?: Partial<Transaction>) => {
    const date = ui.month === currentMonth() ? today() : `${ui.month}-01`
    const id = addTx({ date, categoryId: ui.categoryFilter, ...(ui.accountFilter ? { accountId: ui.accountFilter } : {}), type: cat?.type ?? 'expense', ...extra })
    setFocusId(id)
    return id
  }

  return (
    <>
      <PageHeader
        icon={cat ? cat.emoji : acc ? acc.emoji : '🧾'}
        title={cat ? cat.name : acc ? acc.name : 'Transações'}
        description={
          cat
            ? `Todas as movimentações de ${cat.name.toLowerCase()} em ${monthLabel(ui.month).toLowerCase()}.`
            : acc
              ? `Entradas e saídas da conta ${acc.name} em ${monthLabel(ui.month).toLowerCase()}.`
              : 'Seu banco de dados de gastos e receitas. Clique em qualquer célula para editar.'
        }
        help="transactions"
      />

      <div className="mx-auto mt-6 w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
        {/* Abas de visualização + barra de ferramentas */}
        <div className="flex flex-wrap items-center gap-y-2 border-b border-line">
          <div data-tour="tx-views" className="flex gap-0.5">
            <ViewTab active={view === 'table'} onClick={() => changeView('table')} icon={<Table2 size={15} />}>
              Tabela
            </ViewTab>
            <ViewTab active={view === 'board'} onClick={() => changeView('board')} icon={<Kanban size={15} />}>
              Quadro
            </ViewTab>
            <ViewTab active={view === 'calendar'} onClick={() => changeView('calendar')} icon={<CalendarDays size={15} />}>
              Calendário
            </ViewTab>
          </div>

          <div className="ml-auto flex items-center gap-1 pb-1.5">
            <div data-tour="tx-filters" className="flex items-center gap-1">
            <div className="flex rounded-md bg-hover p-0.5 text-xs">
              {(['all', 'expense', 'income'] as const).map((k) => (
                <button key={k} onClick={() => setTypeFilter(k)} className={cx('rounded px-2 py-1', typeFilter === k ? 'bg-page text-ink shadow-sm' : 'text-ink-2 hover:text-ink')}>
                  {k === 'all' ? 'Todas' : k === 'expense' ? 'Despesas' : 'Receitas'}
                </button>
              ))}
            </div>
            <div className={cx('flex items-center gap-1 rounded-md px-1.5 transition-all', searchOpen ? 'w-44 bg-hover' : 'w-8')}>
              <button onClick={() => setSearchOpen(true)} className="py-1.5 text-ink-2" aria-label="Buscar">
                <Search size={15} />
              </button>
              {searchOpen && (
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onBlur={() => !q && setSearchOpen(false)}
                  placeholder="Buscar…"
                  className="ghost-input text-sm"
                />
              )}
            </div>
            </div>
            <button data-tour="tx-new" onClick={() => ui.quickAdd({ categoryId: ui.categoryFilter ?? undefined, accountId: ui.accountFilter ?? undefined, type: cat?.type })} className="flex h-7 items-center gap-1 rounded-md bg-accent pr-2.5 pl-2 text-sm font-medium text-white hover:brightness-110">
              <Plus size={15} strokeWidth={2.5} /> Nova
            </button>
          </div>
        </div>

        {(cat || acc) && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            {cat && (
              <span className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft py-0.5 pr-1 pl-2.5 text-accent">
                Categoria: {cat.name}
                <button onClick={() => ui.go('transactions', { account: ui.accountFilter })} className="rounded-full p-0.5 hover:bg-accent/20" aria-label="Remover filtro de categoria">
                  <X size={12} />
                </button>
              </span>
            )}
            {acc && (
              <span className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent-soft py-0.5 pr-1 pl-2.5 text-accent">
                Conta: {acc.emoji} {acc.name}
                <button onClick={() => ui.go('transactions', { category: ui.categoryFilter })} className="rounded-full p-0.5 hover:bg-accent/20" aria-label="Remover filtro de conta">
                  <X size={12} />
                </button>
              </span>
            )}
          </div>
        )}

        <div data-tour="tx-list" className="mt-2">
          {view === 'table' && isPhone && <MobileList rows={rows} onNew={() => ui.quickAdd({ categoryId: ui.categoryFilter ?? undefined, accountId: ui.accountFilter ?? undefined, type: cat?.type })} />}
          {view === 'table' && !isPhone && <TableView rows={rows} sort={sort} setSort={setSort} focusId={focusId} onNew={() => newRow()} />}
          {view === 'board' && <BoardView rows={rows} onNew={(categoryId) => newRow({ categoryId })} />}
          {view === 'calendar' && <CalendarView rows={rows} />}
        </div>

        {/* Rodapé de cálculo */}
        <div data-tour="tx-totals" className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-ink-2">
          <span>
            <span className="text-ink-3">Contagem</span> <span className="tnum text-ink">{rows.length}</span>
          </span>
          {typeFilter !== 'income' && (
            <span>
              <span className="text-ink-3">Despesas</span> <span className="tnum text-ink">{money(t.expense)}</span>
            </span>
          )}
          {typeFilter !== 'expense' && (
            <span>
              <span className="text-ink-3">Receitas</span> <span className="tnum text-pos">{money(t.income)}</span>
            </span>
          )}
          {typeFilter === 'all' && t.saved !== 0 && (
            <span>
              <span className="text-ink-3">🌱 {t.saved > 0 ? 'Guardado em metas' : 'Retirado das metas'}</span> <span className="tnum text-ink">{money(Math.abs(t.saved))}</span>
            </span>
          )}
          {typeFilter === 'all' && (
            <span>
              <span className="text-ink-3">Saldo livre</span> <span className={cx('tnum font-medium', t.balance >= 0 ? 'text-pos' : 'text-neg')}>{money(t.balance)}</span>
            </span>
          )}
        </div>
      </div>
    </>
  )
}

function ViewTab({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button onClick={onClick} className={cx('-mb-px flex items-center gap-1.5 border-b-2 px-2 pt-1 pb-2 text-sm', active ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink')}>
      {icon}
      {children}
    </button>
  )
}

/* ================= TABELA ================= */

const COLS = 'grid-cols-[minmax(180px,2.2fr)_120px_minmax(130px,1.2fr)_100px_minmax(120px,1fr)_72px_36px]'

function TableView({
  rows,
  sort,
  setSort,
  focusId,
  onNew,
}: {
  rows: Transaction[]
  sort: { key: SortKey; dir: 1 | -1 }
  setSort: (s: { key: SortKey; dir: 1 | -1 }) => void
  focusId: string | null
  onNew: () => void
}) {
  const head = (key: SortKey | null, icon: ReactNode, label: string, right?: boolean) => (
    <button
      disabled={!key}
      onClick={() => key && setSort({ key, dir: sort.key === key ? ((sort.dir * -1) as 1 | -1) : -1 })}
      className={cx('flex h-[34px] items-center gap-1.5 px-2 text-ink-2', key && 'hover:bg-hover', right && 'justify-end')}
    >
      <span className="text-ink-3">{icon}</span>
      <span className="truncate">{label}</span>
      {key && sort.key === key && (sort.dir === 1 ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
    </button>
  )

  return (
    <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <div className="min-w-[760px] text-sm">
        <div className={cx('grid border-y border-line', COLS)}>
          {head('description', <Type size={14} />, 'Descrição')}
          {head('amount', <Hash size={14} />, 'Valor', true)}
          {head(null, <TagIcon size={14} />, 'Categoria')}
          {head('date', <CalIcon size={14} />, 'Data')}
          {head(null, <CreditCard size={14} />, 'Pagamento')}
          {head(null, <CircleCheck size={14} />, 'Pago')}
          <span />
        </div>
        {rows.map((t) => (
          <Row key={t.id} t={t} autoFocus={t.id === focusId} />
        ))}
        {rows.length === 0 && <div className="border-b border-line px-2 py-8 text-center text-ink-3">Nenhuma transação por aqui. Que tal adicionar a primeira? ✨</div>}
        <button onClick={onNew} className="flex h-[34px] w-full items-center gap-1.5 border-b border-line px-2 text-ink-3 hover:bg-hover">
          <Plus size={15} /> Nova linha
        </button>
      </div>
    </div>
  )
}

function Row({ t, autoFocus }: { t: Transaction; autoFocus: boolean }) {
  const { updateTx } = useStore()
  const remove = useDeleteTx()
  const { openTx } = useUI()
  const up = (p: Partial<Transaction>) => updateTx(t.id, p)
  return (
    <div className={cx('group grid items-center border-b border-line hover:bg-hover/50', COLS, !t.paid && 'text-ink-2')}>
      <div className="relative flex min-w-0 items-center pr-1">
        <InlineText autoFocus={autoFocus} value={t.description} onCommit={(v) => up({ description: v })} placeholder="Sem título" className="min-h-[34px] px-2 font-medium" />
        <button
          onClick={() => openTx(t.id)}
          className="absolute right-1 flex items-center gap-1 rounded border border-line-2 bg-page px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-ink-2 opacity-0 shadow-sm group-hover:opacity-100 hover:bg-hover focus:opacity-100"
        >
          <Maximize2 size={11} /> ABRIR
        </button>
      </div>
      <AmountInput value={t.amount} type={t.type} onCommit={(n) => up({ amount: n })} />
      <CategorySelect value={t.categoryId} type={t.type} onChange={(id) => up({ categoryId: id })} />
      <label className="relative flex min-h-[30px] cursor-pointer items-center rounded px-2 hover:bg-hover">
        <span className="tnum">{dayLabel(t.date)}</span>
        <input type="date" value={t.date} onChange={(e) => e.target.value && up({ date: e.target.value })} onClick={openPicker} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Data" />
      </label>
      <MethodSelect value={t.method} onChange={(m) => up({ method: m })} />
      <div className="flex justify-center">
        <Checkbox checked={t.paid} onChange={(v) => up({ paid: v })} label="Pago" />
      </div>
      <button onClick={() => remove(t.id)} className="flex justify-center rounded p-1 text-ink-3 opacity-0 group-hover:opacity-100 hover:text-neg focus:opacity-100" aria-label="Excluir transação" title="Excluir">
        <Trash2 size={14} />
      </button>
    </div>
  )
}

/* ================= LISTA (celular) ================= */

function MobileList({ rows, onNew }: { rows: Transaction[]; onNew: () => void }) {
  const { catById } = useStore()
  const { openTx } = useUI()
  // Agrupa por dia, como um extrato
  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const t of rows) m.set(t.date, [...(m.get(t.date) ?? []), t])
    return [...m.entries()]
  }, [rows])

  if (rows.length === 0)
    return (
      <div className="py-10 text-center text-sm text-ink-3">
        Nenhuma transação por aqui.
        <button onClick={onNew} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 py-3 text-ink-2">
          <Plus size={15} /> Adicionar a primeira
        </button>
      </div>
    )

  return (
    <div className="space-y-4 pt-2">
      {groups.map(([date, list]) => (
        <section key={date}>
          <h3 className="mb-1 px-1 text-xs font-medium text-ink-3">{relativeDay(date)}</h3>
          <ul className="overflow-hidden rounded-lg border border-line">
            {list.map((t) => {
              const c = t.categoryId ? catById.get(t.categoryId) : null
              return (
                <li key={t.id} className="border-b border-line last:border-b-0">
                  <button onClick={() => openTx(t.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left active:bg-hover">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-base" style={{ background: c ? `var(--tag-${c.color}-bg)` : 'var(--hover)' }}>
                      {c?.emoji ?? '❔'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cx('block truncate text-sm font-medium', !t.paid && 'text-ink-2')}>{t.description || 'Sem título'}</span>
                      <span className="block truncate text-xs text-ink-3">
                        {c?.name ?? 'Sem categoria'} · {t.method}
                        {!t.paid && ' · pendente'}
                      </span>
                    </span>
                    <span className={cx('tnum shrink-0 text-sm font-medium', t.type === 'income' ? 'text-pos' : 'text-ink')}>
                      {t.type === 'income' ? '+ ' : '− '}
                      {money(t.amount)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/* ================= QUADRO (kanban por categoria) ================= */

function BoardView({ rows, onNew }: { rows: Transaction[]; onNew: (categoryId: string | null) => void }) {
  const { state, updateTx } = useStore()
  const { openTx } = useUI()
  const [dragOver, setDragOver] = useState<string | null>(null)

  const groups = useMemo(() => {
    const used = new Set(rows.map((r) => r.categoryId ?? '__none'))
    const cols = state.categories.filter((c) => used.has(c.id) || (c.type === 'expense' && c.budget > 0))
    const list: { id: string; cat: (typeof cols)[number] | null; items: Transaction[] }[] = cols.map((c) => ({ id: c.id, cat: c, items: rows.filter((r) => r.categoryId === c.id) }))
    if (used.has('__none')) list.push({ id: '__none', cat: null, items: rows.filter((r) => !r.categoryId) })
    return list.sort((a, b) => b.items.reduce((s, x) => s + x.amount, 0) - a.items.reduce((s, x) => s + x.amount, 0))
  }, [rows, state.categories])

  return (
    <div className="-mx-5 overflow-x-auto px-5 pb-4 sm:-mx-10 xl:-mx-24 sm:px-10 xl:px-24">
      <div className="flex gap-3 pt-2">
        {groups.map((g) => {
          const sum = g.items.reduce((s, x) => s + x.amount, 0)
          return (
            <div
              key={g.id}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(g.id)
              }}
              onDragLeave={() => setDragOver(null)}
              onDrop={(e) => {
                const id = e.dataTransfer.getData('text/plain')
                if (id) updateTx(id, { categoryId: g.cat ? g.cat.id : null, ...(g.cat ? { type: g.cat.type } : {}) })
                setDragOver(null)
              }}
              className={cx('w-[260px] shrink-0 rounded-lg p-1.5 transition-colors', dragOver === g.id && 'ring-2 ring-accent/50')}
              style={{ background: g.cat && g.cat.color !== 'default' ? `color-mix(in srgb, var(--tag-${g.cat.color}-bg) 35%, transparent)` : 'var(--hover)' }}
            >
              <div className="flex items-center gap-2 px-1 pt-0.5 pb-2 text-sm">
                {g.cat ? <Tag color={g.cat.color}>{g.cat.emoji} {g.cat.name}</Tag> : <Tag>Sem categoria</Tag>}
                <span className="text-ink-3">{g.items.length}</span>
                <span className="tnum ml-auto text-xs text-ink-2">{money(sum)}</span>
              </div>
              <div className="space-y-1.5">
                {g.items.map((t) => (
                  <button
                    key={t.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', t.id)}
                    onClick={() => openTx(t.id)}
                    className="block w-full cursor-grab rounded-md bg-card p-2.5 text-left text-sm shadow-[0_0_0_1px_var(--line-2),0_2px_4px_var(--line)] transition hover:bg-hover active:cursor-grabbing"
                  >
                    <div className="truncate font-medium">{t.description || <span className="text-ink-3">Sem título</span>}</div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className={cx('tnum', t.type === 'income' ? 'text-pos' : '')}>{money(t.amount)}</span>
                      <span className="text-xs text-ink-3">{dayLabel(t.date)}</span>
                    </div>
                    {!t.paid && <div className="mt-1.5"><Tag color="orange">Pendente</Tag></div>}
                  </button>
                ))}
                <button onClick={() => onNew(g.cat?.id ?? null)} className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-3 hover:bg-hover">
                  <Plus size={14} /> Nova
                </button>
              </div>
            </div>
          )
        })}
        {groups.length === 0 && <div className="py-10 text-ink-3">Nada neste mês ainda.</div>}
      </div>
    </div>
  )
}

/* ================= CALENDÁRIO ================= */

const WEEK = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

function CalendarView({ rows }: { rows: Transaction[] }) {
  const { month, openTx } = useUI()
  const { catById } = useStore()
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1).getDay()
  const dim = daysInMonth(month)
  const cells = Array.from({ length: Math.ceil((first + dim) / 7) * 7 }, (_, i) => i - first + 1)
  const byDay = new Map<number, Transaction[]>()
  for (const r of rows) {
    const d = Number(r.date.slice(8, 10))
    byDay.set(d, [...(byDay.get(d) ?? []), r])
  }
  const now = today()
  // Dia aberto com todos os lançamentos (o "+2 mais")
  const [open, setOpen] = useState<number | null>(null)

  return (
    <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <div className="min-w-[760px] overflow-hidden rounded-md border border-line">
        <div className="grid grid-cols-7 border-b border-line text-xs text-ink-3">
          {WEEK.map((w) => (
            <div key={w} className="px-2 py-1.5 text-right">
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            const valid = d >= 1 && d <= dim
            const iso = valid ? `${month}-${String(d).padStart(2, '0')}` : ''
            const items = valid ? byDay.get(d) ?? [] : []
            // Saldo do dia: receitas − despesas
            const net = items.reduce((s, x) => s + (x.type === 'income' ? x.amount : -x.amount), 0)
            const shown = open === d ? items : items.slice(0, 3)
            return (
              <div key={i} className={cx('min-h-[112px] border-line p-1', i % 7 !== 6 && 'border-r', i < cells.length - 7 && 'border-b', !valid && 'bg-hover/40')}>
                {valid && (
                  <>
                    <div className="mb-1 flex items-center justify-between px-1">
                      <span className={cx('tnum text-[11px]', net > 0 ? 'text-pos' : 'text-ink-3')}>{items.length && net !== 0 ? (net > 0 ? '+' : '−') + money(Math.abs(net)).replace('R$', '').trim() : ''}</span>
                      <span className={cx('flex size-6 items-center justify-center rounded-full text-xs', iso === now ? 'bg-neg font-semibold text-white' : 'text-ink-2')}>{d}</span>
                    </div>
                    <div className="space-y-0.5">
                      {shown.map((t) => {
                        const c = t.categoryId ? catById.get(t.categoryId) : null
                        return (
                          <button key={t.id} onClick={() => openTx(t.id)} className="flex w-full items-center gap-1 rounded bg-card px-1.5 py-0.5 text-left text-xs shadow-[0_0_0_1px_var(--line-2)] hover:bg-hover">
                            <span className="size-1.5 shrink-0 rounded-full" style={{ background: c ? dotColor(c.color) : 'var(--ink-3)' }} />
                            <span className="min-w-0 flex-1 truncate">{t.description || 'Sem título'}</span>
                          </button>
                        )
                      })}
                      {items.length > 3 && (
                        <button onClick={() => setOpen(open === d ? null : d)} className="w-full rounded px-1.5 text-left text-[11px] text-ink-3 hover:bg-hover hover:text-ink" aria-expanded={open === d}>
                          {open === d ? 'Mostrar menos' : `+${items.length - 3} mais`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

