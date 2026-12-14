import { useMemo } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Clock } from 'lucide-react'
import type { Transaction } from '../lib/types'
import { currentMonth, daysInMonth, money, monthLabel, monthShort, pct, shiftMonth, today } from '../lib/format'
import { inMonth, totals } from '../lib/selectors'
import { useCountUp, useReducedMotion } from '../lib/hooks'

/* ================= Destaque do mês (saldo + linha do saldo dia a dia) ================= */

/** Saldo acumulado dia a dia: receitas − despesas lançadas até cada dia do mês */
function dailyBalance(txs: Transaction[], month: string) {
  const byDay = new Map<number, number>()
  for (const t of txs) {
    const d = Number(t.date.slice(8, 10))
    byDay.set(d, (byDay.get(d) ?? 0) + (t.type === 'income' ? t.amount : -t.amount))
  }
  let run = 0
  return Array.from({ length: daysInMonth(month) }, (_, i) => {
    run += byDay.get(i + 1) ?? 0
    return { day: i + 1, balance: Math.round(run * 100) / 100 }
  })
}

export function MonthHero({ month, txs, prevTxs }: { month: string; txs: Transaction[]; prevTxs: Transaction[] }) {
  const reduced = useReducedMotion()
  const t = totals(txs)
  const p = totals(prevTxs)
  const balance = useCountUp(t.balance)
  const data = useMemo(() => dailyBalance(txs, month), [txs, month])
  const isCurrent = month === currentMonth()
  const todayDay = Number(today().slice(8, 10))
  const delta = p.expense > 0 ? Math.round(((t.expense - p.expense) / p.expense) * 100) : null

  return (
    <section data-tour="month-stats" className="bg-brand relative overflow-hidden rounded-2xl p-5 text-white shadow-[0_12px_40px_-12px_rgba(90,79,207,0.55)] sm:p-6">
      {/* Brilho decorativo */}
      <div className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-white/10 blur-2xl" aria-hidden="true" />

      <div className="relative grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @3xl:items-end">
        <div>
          <div className="text-sm text-white/75">Saldo de {monthLabel(month).toLowerCase()}</div>
          <div className="tnum mt-1 text-[38px] leading-none font-extrabold tracking-tight sm:text-[46px]">{money(balance)}</div>
          <div className="mt-2 text-sm text-white/80">{t.income > 0 ? `${pct(t.balance, t.income)}% da renda guardada` : 'Lance suas receitas para ver quanto sobra'}</div>


          <dl className="mt-5 grid gap-2 sm:grid-cols-3">
            <Metric icon={<ArrowUpRight size={14} />} label="Receitas" value={money(t.income)} />
            <Metric icon={<ArrowDownRight size={14} />} label="Despesas" value={money(t.expense)} hint={delta === null ? undefined : `${delta > 0 ? '↑' : '↓'} ${Math.abs(delta)}% vs. mês anterior`} />
            <Metric icon={<Clock size={14} />} label="A pagar" value={money(t.pending)} />
          </dl>
        </div>

        {/* Linha do saldo ao longo do mês: uma série só, sem legenda; passe o mouse para ver cada dia */}
        <figure className="min-w-0" aria-label={`Saldo ao longo de ${monthLabel(month).toLowerCase()}`}>
          <div className="mb-1 flex items-center justify-between text-xs text-white/70">
            <figcaption>Saldo dia a dia</figcaption>
            {isCurrent && <span>linha tracejada = hoje</span>}
          </div>
          <div className="h-[130px] sm:h-[150px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
                <defs>
                  <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#fff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" hide />
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <ReferenceLine y={0} stroke="rgba(255,255,255,0.35)" strokeDasharray="2 4" />
                {isCurrent && <ReferenceLine x={todayDay} stroke="rgba(255,255,255,0.6)" strokeDasharray="3 3" />}
                <Tooltip
                  cursor={{ stroke: 'rgba(255,255,255,0.6)', strokeWidth: 1 }}
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-lg bg-pop px-2.5 py-1.5 text-xs text-ink shadow-pop">
                        <div className="text-ink-2">Dia {payload[0].payload.day}</div>
                        <div className="tnum font-semibold">{money(payload[0].payload.balance)}</div>
                      </div>
                    ) : null
                  }
                />
                <Area type="monotone" dataKey="balance" stroke="#fff" strokeWidth={2} fill="url(#heroFill)" isAnimationActive={!reduced} activeDot={{ r: 4, fill: '#fff', stroke: 'rgba(90,79,207,1)', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </figure>
      </div>
    </section>
  )
}

function Metric({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-white/12 px-3 py-2 backdrop-blur-sm sm:block sm:py-2.5">
      <dt className="flex items-center gap-1 text-xs text-white/75">
        {icon}
        {label}
      </dt>
      <dd className="tnum mt-0.5 truncate text-[15px] font-bold sm:text-base">{value}</dd>
      {hint && <dd className="mt-0.5 hidden truncate text-[11px] text-white/70 sm:block">{hint}</dd>}
    </div>
  )
}

/* ================= Receitas × despesas dos últimos 6 meses ================= */

const short = (n: number) => (Math.abs(n) >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(Math.round(n)))

export function SixMonths({ month, all, onPick }: { month: string; all: Transaction[]; onPick: (month: string) => void }) {
  const reduced = useReducedMotion()
  const data = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const m = shiftMonth(month, i - 5)
        const t = totals(inMonth(all, m))
        return { month: m, label: monthShort(m), income: t.income, expense: t.expense }
      }),
    [all, month],
  )
  const withData = data.filter((d) => d.income || d.expense)
  const avgExpense = withData.length ? withData.reduce((s, d) => s + d.expense, 0) / withData.length : 0
  const best = [...withData].sort((a, b) => b.income - b.expense - (a.income - a.expense))[0]

  return (
    <div className="rounded-xl border border-line bg-card p-4 shadow-card sm:p-5">
      {/* Legenda: duas séries, cada uma com cor e nome */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: 'var(--chart-in)' }} /> Receitas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: 'var(--chart-out)' }} /> Despesas
        </span>
        <span className="ml-auto text-ink-3">Clique num mês para abrir</span>
      </div>

      <div className="mt-3 h-[200px]" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }} onClick={(e) => e?.activeLabel && onPick(data.find((d) => d.label === e.activeLabel)!.month)}>
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--ink-2)', fontSize: 12 }} />
            <YAxis tickLine={false} axisLine={false} width={44} tick={{ fill: 'var(--ink-3)', fontSize: 11 }} tickFormatter={short} />
            <Tooltip
              cursor={{ fill: 'var(--hover)' }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload as (typeof data)[number]
                return (
                  <div className="rounded-lg bg-pop px-3 py-2 text-xs shadow-pop">
                    <div className="mb-1 font-semibold">{monthLabel(d.month)}</div>
                    <div className="flex items-center gap-1.5">
                      <span className="size-2 rounded-sm" style={{ background: 'var(--chart-in)' }} /> Receitas <span className="tnum ml-auto pl-3 font-medium">{money(d.income)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="size-2 rounded-sm" style={{ background: 'var(--chart-out)' }} /> Despesas <span className="tnum ml-auto pl-3 font-medium">{money(d.expense)}</span>
                    </div>
                    <div className="mt-1 border-t border-line pt-1 text-ink-2">
                      Sobrou <span className="tnum font-medium text-ink">{money(d.income - d.expense)}</span>
                    </div>
                  </div>
                )
              }}
            />
            <Bar dataKey="income" name="Receitas" fill="var(--chart-in)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!reduced} className="cursor-pointer" />
            <Bar dataKey="expense" name="Despesas" fill="var(--chart-out)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={!reduced} className="cursor-pointer" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {withData.length > 0 && (
        <p className="mt-3 text-sm text-ink-2">
          Você gasta em média <strong className="tnum text-ink">{money(avgExpense)}</strong> por mês
          {best && best.income - best.expense > 0 && (
            <>
              {' '}
              e o mês em que mais sobrou foi <strong className="text-ink">{monthLabel(best.month).toLowerCase()}</strong> ({money(best.income - best.expense)}).
            </>
          )}
          {!(best && best.income - best.expense > 0) && '.'}
        </p>
      )}

      {/* Versão em tabela para leitores de tela */}
      <table className="sr-only">
        <caption>Receitas e despesas dos últimos 6 meses</caption>
        <thead>
          <tr>
            <th>Mês</th>
            <th>Receitas</th>
            <th>Despesas</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{monthLabel(d.month)}</td>
              <td>{money(d.income)}</td>
              <td>{money(d.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
