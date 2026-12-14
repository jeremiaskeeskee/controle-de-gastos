import { useMemo } from 'react'
import { ChevronRight, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { greeting, money, monthLabel, pct, relativeDay, shiftMonth } from '../lib/format'
import { byCategory, inMonth, totals } from '../lib/selectors'
import { Callout, Progress, SectionTitle, Tag } from '../components/ui'
import { HelpButton } from '../components/Tour'
import { MonthHero } from '../components/HomeCharts'
import { cx } from '../lib/cx'
import { CategoryDonut } from '../components/CategoryDonut'
import { QuickPhrase } from '../components/QuickPhrase'
import { Bills } from '../components/Bills'


export function Home() {
  const { state, catById } = useStore()
  const ui = useUI()
  const { month } = ui

  const txs = useMemo(() => inMonth(state.transactions, month), [state.transactions, month])
  const prevTxs = useMemo(() => inMonth(state.transactions, shiftMonth(month, -1)), [state.transactions, month])
  const t = totals(txs)
  const cats = byCategory(txs, state.categories)
  const name = state.settings.name.trim()

  const recent = [...txs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 7)
  const overBudget = state.categories.filter((c) => c.type === 'expense' && c.budget > 0).map((c) => ({ c, spent: cats.find((x) => x.id === c.id)?.value ?? 0 })).filter((x) => x.spent > x.c.budget)

  return (
    <>
      <div className="@container mx-auto mt-6 w-full max-w-[1100px] space-y-8 px-5 sm:px-10 md:mt-10 xl:px-24">
        {/* Saudação */}
        <div className="anim-rise flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-ink-3">{monthLabel(month)}</p>
            <h1 className="mt-0.5 text-[28px] leading-tight font-extrabold tracking-tight md:text-[34px]">
              {greeting()}
              {name ? `, ${name}` : ''}
            </h1>
          </div>
          <HelpButton id="home" />
        </div>

        {/* O mês em um olhar: saldo grande, receitas, despesas e a linha do saldo */}
        <div className="anim-rise" style={{ animationDelay: '40ms' }}>
          <MonthHero month={month} txs={txs} prevTxs={prevTxs} />
          {/* A comparação entre meses fica no Relatório anual */}
          <div className="mt-2 flex justify-end">
            <button onClick={() => ui.go('report')} className="flex items-center gap-0.5 rounded px-1.5 py-1 text-sm text-ink-2 hover:bg-hover hover:text-ink">
              Comparar com outros meses <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* O dia de hoje: contas a vencer e lançar rápido */}
        <div className="anim-rise space-y-3" style={{ animationDelay: '80ms' }}>
          <Bills />
          <QuickPhrase />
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

        {/* Receita × despesa por categoria */}
        <section data-tour="where-money" className="anim-rise" style={{ animationDelay: '120ms' }}>
          <SectionTitle
            right={
              <button onClick={() => ui.go('budgets')} className="flex items-center text-xs text-ink-2 hover:text-ink">
                Orçamentos <ChevronRight size={14} />
              </button>
            }
          >
            Para onde foi o dinheiro
          </SectionTitle>
          <div className="mt-3 grid gap-4 @2xl:grid-cols-2">
            <CategoryDonut type="income" txs={txs} categories={state.categories} onPick={(id) => ui.go('transactions', { category: id })} />
            <CategoryDonut type="expense" txs={txs} categories={state.categories} onPick={(id) => ui.go('transactions', { category: id })} />
          </div>
        </section>

        {/* Recentes */}
        <section className="anim-rise" style={{ animationDelay: '180ms' }}>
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
              {/* As 3 mais adiantadas (as com dinheiro guardado aparecem primeiro) */}
              {[...state.goals].sort((a, b) => (b.target ? b.saved / b.target : 0) - (a.target ? a.saved / a.target : 0)).slice(0, 3).map((g) => (
                <div key={g.id} className="rounded-xl border border-line bg-card p-4 shadow-card">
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

