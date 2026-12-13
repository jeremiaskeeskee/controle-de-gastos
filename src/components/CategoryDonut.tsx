import { useReducedMotion } from '../lib/hooks'
import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import type { Category, Transaction, TxType } from '../lib/types'
import { byCategory } from '../lib/selectors'
import { money, pct } from '../lib/format'
import { cx, dotColor } from '../lib/cx'

const MAX_SLICES = 5
const whole = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

interface Slice {
  id: string
  name: string
  emoji: string
  color: string
  value: number
  catId: string | null
}

/** Rosca de "Receita/Despesa por categoria": total no centro, legenda com valor e % */
export function CategoryDonut({ type, txs, categories, onPick }: { type: TxType; txs: Transaction[]; categories: Category[]; onPick: (catId: string) => void }) {
  const reduced = useReducedMotion()
  const [active, setActive] = useState<number | null>(null)

  const groups = byCategory(txs, categories, type)
  const total = groups.reduce((s, g) => s + g.value, 0)

  // As maiores categorias ganham fatia própria; o resto vira "Outras"
  const top = groups.slice(0, groups.length > MAX_SLICES + 1 ? MAX_SLICES : groups.length)
  const rest = groups.slice(top.length)
  const slices: Slice[] = top.map((g) => ({
    id: g.id,
    name: g.cat?.name ?? 'Sem categoria',
    emoji: g.cat?.emoji ?? '❔',
    color: g.cat ? dotColor(g.cat.color) : 'var(--ink-3)',
    value: g.value,
    catId: g.cat?.id ?? null,
  }))
  if (rest.length) slices.push({ id: '__rest', name: `Outras (${rest.length})`, emoji: '⋯', color: 'var(--ink-3)', value: rest.reduce((s, g) => s + g.value, 0), catId: null })

  const isIncome = type === 'income'
  const focus = active !== null ? slices[active] : null

  return (
    <div className="flex h-full flex-col rounded-xl border border-line bg-card p-4">
      <div className="flex items-center justify-between">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium"
          style={{ background: `var(--tag-${isIncome ? 'green' : 'red'}-bg)`, color: `var(--tag-${isIncome ? 'green' : 'red'}-fg)` }}
        >
          {isIncome ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
          {isIncome ? 'Receita por categoria' : 'Despesa por categoria'}
        </span>
        <span className="text-xs text-ink-3">{slices.length ? `${groups.length} ${groups.length === 1 ? 'categoria' : 'categorias'}` : ''}</span>
      </div>

      {total === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-14 text-sm text-ink-3">
          <span className="mb-2 text-3xl opacity-60">{isIncome ? '💰' : '🧾'}</span>
          Nenhuma {isIncome ? 'receita' : 'despesa'} neste mês.
        </div>
      ) : (
        <>
          <div className="relative mx-auto mt-2 aspect-square w-full max-w-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="72%"
                  outerRadius="98%"
                  paddingAngle={slices.length > 1 ? 1.5 : 0}
                  cornerRadius={4}
                  stroke="var(--card)"
                  strokeWidth={slices.length > 1 ? 2 : 0}
                  startAngle={90}
                  endAngle={-270}
                  onMouseEnter={(_, i) => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onClick={(_, i) => slices[i]?.catId && onPick(slices[i].catId!)}
                  isAnimationActive={!reduced}
                  animationDuration={600}
                >
                  {slices.map((s, i) => (
                    <Cell key={s.id} fill={s.color} opacity={active === null || active === i ? 1 : 0.3} style={{ cursor: s.catId ? 'pointer' : 'default', outline: 'none', transition: 'opacity .15s' }} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            {/* Centro */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {focus ? (
                <>
                  <span className="text-lg leading-none">{focus.emoji}</span>
                  <span className="tnum mt-1 text-[22px] font-bold tracking-tight">{whole.format(focus.value)}</span>
                  <span className="max-w-[60%] truncate text-xs text-ink-2">
                    {focus.name} · {pct(focus.value, total)}%
                  </span>
                </>
              ) : (
                <>
                  <span className={cx('tnum text-[26px] font-bold tracking-tight', isIncome && 'text-pos')}>{whole.format(total)}</span>
                  <span className="text-xs text-ink-3">Total do mês</span>
                </>
              )}
            </div>
          </div>

          {/* Legenda com valores: a identidade nunca depende só da cor */}
          <ul className="mt-4 space-y-0.5">
            {slices.map((s, i) => (
              <li key={s.id}>
                <button
                  disabled={!s.catId}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  onClick={() => s.catId && onPick(s.catId)}
                  className={cx('flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm transition-colors enabled:hover:bg-hover', active === i && 'bg-hover')}
                >
                  <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="w-5 shrink-0 text-center">{s.emoji}</span>
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="w-9 text-right text-xs text-ink-3">{pct(s.value, total)}%</span>
                  <span className="tnum w-24 text-right font-medium">{money(s.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
