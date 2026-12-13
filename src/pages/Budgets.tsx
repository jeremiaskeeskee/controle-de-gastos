import { useMemo } from 'react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { currentMonth, daysInMonth, money, monthLabel, pct, today } from '../lib/format'
import { byCategory, inMonth } from '../lib/selectors'
import { AmountInput } from '../components/properties'
import { Callout, PageHeader, Progress, SectionTitle, Tag } from '../components/ui'
import { cx } from '../lib/cx'

export function Budgets() {
  const { state, updateCat } = useStore()
  const ui = useUI()
  const txs = useMemo(() => inMonth(state.transactions, ui.month), [state.transactions, ui.month])
  const spentBy = new Map(byCategory(txs, state.categories).map((x) => [x.id, x.value]))
  const expenseCats = state.categories.filter((c) => c.type === 'expense')
  const withBudget = expenseCats.filter((c) => c.budget > 0)
  const without = expenseCats.filter((c) => c.budget <= 0)

  const totalBudget = withBudget.reduce((s, c) => s + c.budget, 0)
  const totalSpent = withBudget.reduce((s, c) => s + (spentBy.get(c.id) ?? 0), 0)

  // Quanto do mês já passou
  const dim = daysInMonth(ui.month)
  const elapsed = ui.month === currentMonth() ? Number(today().slice(8, 10)) / dim : ui.month < currentMonth() ? 1 : 0
  const remainingDays = ui.month === currentMonth() ? dim - Number(today().slice(8, 10)) + 1 : 0
  const left = totalBudget - totalSpent

  return (
    <>
      <PageHeader icon="🎯" title="Orçamentos" description="Defina um limite mensal por categoria e acompanhe quanto ainda pode gastar." />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-8 px-5 sm:px-10 xl:px-24">
        <div className="anim-rise rounded-lg border border-line p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-xs text-ink-2">Orçamento total · {monthLabel(ui.month)}</div>
              <div className="tnum mt-1 text-[28px] font-semibold tracking-tight">
                {money(totalSpent)} <span className="text-base font-normal text-ink-3">de {money(totalBudget)}</span>
              </div>
            </div>
            <div className="text-right text-sm">
              <div className={cx('tnum font-medium', left >= 0 ? 'text-pos' : 'text-neg')}>{left >= 0 ? `${money(left)} disponíveis` : `${money(-left)} acima`}</div>
              {remainingDays > 0 && left > 0 && <div className="text-xs text-ink-3">≈ {money(left / remainingDays)} por dia até o fim do mês</div>}
            </div>
          </div>
          <div className="relative mt-4">
            <Progress value={pct(totalSpent, totalBudget)} color="blue" height={10} />
            {elapsed > 0 && elapsed < 1 && (
              <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-ink" style={{ left: `${elapsed * 100}%` }} title="Hoje">
                <span className="absolute top-4 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3">hoje</span>
              </div>
            )}
          </div>
        </div>

        <section>
          <SectionTitle>Por categoria</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            {withBudget.map((c, i) => {
              const spent = spentBy.get(c.id) ?? 0
              const p = pct(spent, c.budget)
              const status = p > 100 ? { t: 'Estourou', c: 'red' as const } : p === 100 ? { t: 'No limite', c: 'yellow' as const } : p >= elapsed * 100 + 10 && p >= 70 ? { t: 'Atenção', c: 'orange' as const } : { t: 'No ritmo', c: 'green' as const }
              return (
                <div key={c.id} className="anim-rise group rounded-lg border border-line p-4 transition hover:shadow-[0_2px_8px_var(--line)]" style={{ animationDelay: `${i * 30}ms` }}>
                  <div className="flex items-center gap-2">
                    <button onClick={() => ui.go('transactions', { category: c.id })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                      <span className="text-xl">{c.emoji}</span>
                      <span className="truncate font-medium hover:underline">{c.name}</span>
                    </button>
                    <Tag color={status.c}>{status.t}</Tag>
                  </div>
                  <div className="mt-3 mb-2 flex items-baseline justify-between text-sm">
                    <span className="tnum font-medium">{money(spent)}</span>
                    <span className="flex items-center gap-1 text-ink-3">
                      de
                      <span className="w-28">
                        <AmountInput value={c.budget} type="expense" onCommit={(n) => updateCat(c.id, { budget: n })} className="!min-h-[24px] text-ink-2" />
                      </span>
                    </span>
                  </div>
                  <Progress value={p} color={c.color} />
                  <div className="mt-1.5 flex justify-between text-xs text-ink-3">
                    <span>{p}% usado</span>
                    <span>{spent <= c.budget ? `Restam ${money(c.budget - spent)}` : `${money(spent - c.budget)} acima`}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        {without.length > 0 && (
          <section>
            <SectionTitle>Sem orçamento definido</SectionTitle>
            <Callout icon="💡">Clique no valor para definir um limite mensal. Categorias sem orçamento ainda aparecem nos relatórios.</Callout>
            <div className="mt-3">
              {without.map((c) => (
                <div key={c.id} className="flex items-center gap-3 border-b border-line py-1 text-sm">
                  <span className="w-6 text-center">{c.emoji}</span>
                  <span className="flex-1">{c.name}</span>
                  <span className="text-xs text-ink-3">gasto: {money(spentBy.get(c.id) ?? 0)}</span>
                  <span className="w-32">
                    <AmountInput value={c.budget} type="expense" onCommit={(n) => updateCat(c.id, { budget: n })} />
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  )
}
