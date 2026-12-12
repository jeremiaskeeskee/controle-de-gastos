import { useMemo, type ReactNode } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, ChevronRight, Plus, Wallet, Clock } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { currentMonth, daysInMonth, greeting, money, moneyCompact, monthLabel, monthShort, pct, relativeDay, shiftMonth, today } from '../lib/format'
import { byCategory, inMonth, totals } from '../lib/selectors'
import { Callout, PageHeader, Progress, SectionTitle, Tag, cx, dotColor } from '../components/ui'

const COVER = 'linear-gradient(120deg, #f6d5c4 0%, #f3e3c3 30%, #d9e8d5 62%, #cfe0ee 100%)'
const COVER_DARK = 'linear-gradient(120deg, #4a3228 0%, #564328 30%, #243d30 62%, #143a4e 100%)'

export function Home() {
  const { state, catById } = useStore()
  const ui = useUI()
  const { month } = ui
  const isDark = document.documentElement.classList.contains('dark')

  const txs = useMemo(() => inMonth(state.transactions, month), [state.transactions, month])
  const prevTxs = useMemo(() => inMonth(state.transactions, shiftMonth(month, -1)), [state.transactions, month])
  const t = totals(txs)
  const p = totals(prevTxs)
  const cats = byCategory(txs, state.categories)
  const totalBudget = state.categories.filter((c) => c.type === 'expense').reduce((s, c) => s + c.budget, 0)
  const name = state.settings.name.trim()

  // Gasto acumulado por dia: mês atual × mês anterior
  const cumulative = useMemo(() => {
    const dim = Math.max(daysInMonth(month), daysInMonth(shiftMonth(month, -1)))
    const lastDay = month === currentMonth() ? Number(today().slice(8, 10)) : month < currentMonth() ? dim : 0
    const acc = (list: typeof txs) => {
      const arr = new Array(dim + 1).fill(0)
      for (const x of list) if (x.type === 'expense') arr[Number(x.date.slice(8, 10))] += x.amount
      for (let i = 1; i <= dim; i++) arr[i] += arr[i - 1]
      return arr
    }
    const a = acc(txs)
    const b = acc(prevTxs)
    return Array.from({ length: dim }, (_, i) => ({ day: i + 1, atual: i + 1 <= lastDay ? a[i + 1] : null, anterior: b[i + 1] }))
  }, [txs, prevTxs, month])

  // Últimos 6 meses
  const history = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const m = shiftMonth(month, i - 5)
        const tt = totals(inMonth(state.transactions, m))
        return { m, label: monthShort(m), Receitas: tt.income, Despesas: tt.expense }
      }),
    [state.transactions, month],
  )

  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 7)
  const overBudget = state.categories.filter((c) => c.type === 'expense' && c.budget > 0).map((c) => ({ c, spent: cats.find((x) => x.id === c.id)?.value ?? 0 })).filter((x) => x.spent > x.c.budget)
  const delta = p.expense > 0 ? Math.round(((t.expense - p.expense) / p.expense) * 100) : null

  return (
    <>
      <PageHeader
        cover={isDark ? COVER_DARK : COVER}
        icon="🏡"
        title={`${greeting()}${name ? `, ${name}` : ''}`}
        description={`Aqui está o resumo de ${monthLabel(month).toLowerCase()}.`}
      />

      <div className="@container mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        {/* Números principais */}
        <div className="anim-rise grid grid-cols-2 gap-3 @3xl:grid-cols-4" style={{ animationDelay: '60ms' }}>
          <Stat icon={<Wallet size={15} />} label="Saldo do mês" value={money(t.balance)} tone={t.balance >= 0 ? 'pos' : 'neg'} hint={t.income ? `${pct(t.balance, t.income)}% da renda guardada` : undefined} />
          <Stat icon={<ArrowUpRight size={15} />} label="Receitas" value={money(t.income)} hint={(() => { const n = txs.filter((x) => x.type === "income").length; return `${n} ${n === 1 ? "entrada" : "entradas"}` })()} />
          <Stat
            icon={<ArrowDownRight size={15} />}
            label="Despesas"
            value={money(t.expense)}
            hint={delta === null ? undefined : `${delta > 0 ? '↑' : '↓'} ${Math.abs(delta)}% vs. mês anterior`}
            hintTone={delta === null ? undefined : delta > 0 ? 'neg' : 'pos'}
          />
          <Stat icon={<Clock size={15} />} label="A pagar" value={money(t.pending)} hint={totalBudget ? `${pct(t.expense, totalBudget)}% do orçamento usado` : undefined} />
        </div>

        {overBudget.length > 0 ? (
          <Callout icon="⚠️" color="orange">
            <strong>Atenção:</strong> você passou do orçamento em {overBudget.map((x, i) => (
              <span key={x.c.id}>
                {i > 0 && (i === overBudget.length - 1 ? ' e ' : ', ')}
                <button onClick={() => ui.go('transactions', { category: x.c.id })} className="underline decoration-ink-3 underline-offset-2 hover:decoration-ink">
                  {x.c.emoji} {x.c.name}
                </button>{' '}
                (+{money(x.spent - x.c.budget)})
              </span>
            ))}
            .
          </Callout>
        ) : (
          t.expense > 0 && (
            <Callout icon="✅" color="green">
              Tudo dentro do orçamento este mês. Continue assim!
            </Callout>
          )
        )}

        {/* Ritmo de gastos */}
        <section className="anim-rise" style={{ animationDelay: '120ms' }}>
          <SectionTitle
            right={
              <div className="flex items-center gap-3 text-xs text-ink-2">
                <Legend swatch={<span className="h-0.5 w-4 rounded bg-accent" />} label={monthShort(month)} />
                <Legend swatch={<span className="w-4 border-t-2 border-dashed border-ink-3" />} label={monthShort(shiftMonth(month, -1))} />
              </div>
            }
          >
            Ritmo de gastos
          </SectionTitle>
          <p className="mb-3 text-sm text-ink-2">Gasto acumulado ao longo do mês, comparado com o mês anterior.</p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulative} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="fillAtual" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} interval={4} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} tickFormatter={(v) => moneyCompact(v).replace(',00', '')} width={72} />
                <Tooltip content={<ChartTip suffix={(d) => `Dia ${d}`} />} cursor={{ stroke: 'var(--line-2)' }} />
                <Line type="monotone" dataKey="anterior" name={monthShort(shiftMonth(month, -1))} stroke="var(--ink-3)" strokeWidth={2} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                <Area type="monotone" dataKey="atual" name={monthShort(month)} stroke="var(--accent)" strokeWidth={2} fill="url(#fillAtual)" dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--page)' }} connectNulls={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="grid gap-10 @3xl:grid-cols-2">
          {/* Por categoria */}
          <section className="anim-rise" style={{ animationDelay: '180ms' }}>
            <SectionTitle
              right={
                <button onClick={() => ui.go('budgets')} className="flex items-center text-xs text-ink-2 hover:text-ink">
                  Orçamentos <ChevronRight size={14} />
                </button>
              }
            >
              Para onde foi o dinheiro
            </SectionTitle>
            {cats.length === 0 && <p className="py-6 text-sm text-ink-3">Sem despesas neste mês.</p>}
            <div className="space-y-1">
              {cats.slice(0, 8).map(({ id, value, cat }) => (
                <button key={id} onClick={() => cat && ui.go('transactions', { category: cat.id })} className="group w-full rounded-md px-2 py-1.5 text-left hover:bg-hover">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-center">{cat?.emoji ?? '❔'}</span>
                    <span className="flex-1 truncate">{cat?.name ?? 'Sem categoria'}</span>
                    <span className="text-xs text-ink-3">{pct(value, t.expense)}%</span>
                    <span className="tnum w-24 text-right font-medium">{money(value)}</span>
                  </div>
                  <div className="mt-1.5 pl-7">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
                      <div className="h-full rounded-full" style={{ width: `${(value / (cats[0]?.value || 1)) * 100}%`, background: cat ? dotColor(cat.color) : 'var(--ink-3)' }} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Recentes */}
          <section className="anim-rise" style={{ animationDelay: '220ms' }}>
            <SectionTitle
              right={
                <button onClick={() => ui.go('transactions')} className="flex items-center text-xs text-ink-2 hover:text-ink">
                  Ver todas <ChevronRight size={14} />
                </button>
              }
            >
              Movimentações recentes
            </SectionTitle>
            <div>
              {recent.map((r) => {
                const c = r.categoryId ? catById.get(r.categoryId) : null
                return (
                  <button key={r.id} onClick={() => ui.openTx(r.id)} className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-hover">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md text-base" style={{ background: c ? `var(--tag-${c.color}-bg)` : 'var(--hover)' }}>
                      {c?.emoji ?? '🧾'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.description || 'Sem título'}</span>
                      <span className="block text-xs text-ink-3">
                        {relativeDay(r.date)} · {r.method}
                        {!r.paid && ' · pendente'}
                      </span>
                    </span>
                    <span className={cx('tnum text-sm font-medium', r.type === 'income' && 'text-pos')}>
                      {r.type === 'income' ? '+' : '−'} {money(r.amount)}
                    </span>
                  </button>
                )
              })}
              {recent.length === 0 && <p className="py-6 text-sm text-ink-3">Nada por aqui ainda.</p>}
              <button onClick={() => ui.quickAdd()} className="mt-1 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-ink-3 hover:bg-hover">
                <Plus size={15} /> Adicionar transação
              </button>
            </div>
          </section>
        </div>

        {/* Histórico */}
        <section className="anim-rise" style={{ animationDelay: '260ms' }}>
          <SectionTitle
            right={
              <div className="flex items-center gap-3 text-xs text-ink-2">
                <Legend swatch={<span className="size-2.5 rounded-sm bg-pos" />} label="Receitas" />
                <Legend swatch={<span className="size-2.5 rounded-sm bg-neg" />} label="Despesas" />
              </div>
            }
          >
            Últimos 6 meses
          </SectionTitle>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={history} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="var(--line)" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} tickFormatter={(v) => moneyCompact(v).replace(',00', '')} width={72} />
                <Tooltip content={<ChartTip />} cursor={{ fill: 'var(--hover)' }} />
                <Bar dataKey="Receitas" fill="var(--pos)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="Despesas" fill="var(--neg)" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {state.goals.length > 0 && (
          <section className="anim-rise" style={{ animationDelay: '300ms' }}>
            <SectionTitle
              right={
                <button onClick={() => ui.go('goals')} className="flex items-center text-xs text-ink-2 hover:text-ink">
                  Ver metas <ChevronRight size={14} />
                </button>
              }
            >
              Metas
            </SectionTitle>
            <div className="grid gap-3 sm:grid-cols-3">
              {state.goals.slice(0, 3).map((g) => (
                <div key={g.id} className="rounded-lg border border-line p-3.5">
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <span className="text-lg">{g.emoji}</span>
                    <span className="truncate">{g.name}</span>
                  </div>
                  <div className="mt-3 mb-1.5 flex items-baseline justify-between text-xs text-ink-2">
                    <span className="tnum">{money(g.saved)}</span>
                    <Tag color={g.color}>{pct(g.saved, g.target)}%</Tag>
                  </div>
                  <Progress value={pct(g.saved, g.target)} color={g.color} />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function Stat({ icon, label, value, hint, tone, hintTone }: { icon: ReactNode; label: string; value: string; hint?: string; tone?: 'pos' | 'neg'; hintTone?: 'pos' | 'neg' }) {
  return (
    <div className="rounded-lg border border-line p-3.5">
      <div className="flex items-center gap-1.5 text-xs text-ink-2">
        <span className="text-ink-3">{icon}</span>
        {label}
      </div>
      <div className={cx('tnum mt-1.5 truncate text-[22px] font-semibold tracking-tight', tone === 'pos' && 'text-pos', tone === 'neg' && 'text-neg')}>{value}</div>
      {hint && <div className={cx('mt-0.5 truncate text-xs', hintTone === 'pos' ? 'text-pos' : hintTone === 'neg' ? 'text-neg' : 'text-ink-3')}>{hint}</div>}
    </div>
  )
}

const Legend = ({ swatch, label }: { swatch: ReactNode; label: string }) => (
  <span className="flex items-center gap-1.5">
    {swatch}
    {label}
  </span>
)

type TipProps = { active?: boolean; payload?: { name: string; value: number | null; color: string; stroke?: string }[]; label?: string | number; suffix?: (l: string | number) => string }
function ChartTip({ active, payload, label, suffix }: TipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md bg-pop px-3 py-2 text-xs shadow-pop">
      <div className="mb-1 font-medium text-ink">{suffix ? suffix(label ?? '') : label}</div>
      {payload
        .filter((x) => x.value !== null && x.value !== undefined)
        .map((x) => (
          <div key={x.name} className="flex items-center gap-2 text-ink-2">
            <span className="size-2 rounded-full" style={{ background: x.stroke && x.stroke !== 'none' ? x.stroke : x.color }} />
            <span className="capitalize">{x.name}</span>
            <span className="tnum ml-auto pl-3 font-medium text-ink">{money(x.value ?? 0)}</span>
          </div>
        ))}
    </div>
  )
}
