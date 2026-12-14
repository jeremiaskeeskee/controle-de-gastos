import { useMemo } from 'react'
import { Area, AreaChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDownRight, ArrowUpRight, Clock } from 'lucide-react'
import type { Transaction } from '../lib/types'
import { currentMonth, daysInMonth, money, monthLabel, pct, today } from '../lib/format'
import { totals } from '../lib/selectors'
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

      <div className="relative grid gap-5 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @4xl:items-end">
        <div className="@container">
          <div className="text-sm text-white/75">Saldo livre de {monthLabel(month).toLowerCase()}</div>
          <div className="tnum mt-1 text-[38px] leading-none font-extrabold tracking-tight sm:text-[46px]">{money(balance)}</div>
          <div className="mt-2 text-sm text-white/80">{t.income <= 0 ? 'Lance suas receitas para ver quanto sobra' : t.balance >= 0 ? `Sobrou ${pct(t.balance, t.income)}% da renda` : `Saiu ${pct(-t.balance, t.income)}% a mais do que entrou`}</div>
          {/* O dinheiro guardado fica à parte: não é gasto, mas também não está livre */}
          {t.saved !== 0 && (
            <div className="mt-3 inline-flex flex-wrap items-center gap-x-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-sm">
              <span aria-hidden="true">🌱</span>
              <span className="font-semibold">{t.saved > 0 ? `${money(t.saved)} guardados em metas` : `${money(-t.saved)} retirados das metas`}</span>
              <span className="text-white/75">{t.saved > 0 ? '· já separados, fora do saldo livre' : '· voltaram para o saldo livre'}</span>
            </div>
          )}


          <dl className="mt-5 grid gap-2 @md:grid-cols-3">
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
    <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl bg-white/12 px-3 py-2 backdrop-blur-sm @md:block @md:py-2.5">
      <dt className="flex items-center gap-1 text-xs text-white/75">
        {icon}
        {label}
      </dt>
      <dd className="tnum mt-0.5 truncate text-[15px] font-bold @md:text-base">{value}</dd>
      {hint && <dd className="mt-0.5 hidden truncate text-[11px] text-white/70 @md:block">{hint}</dd>}
    </div>
  )
}
