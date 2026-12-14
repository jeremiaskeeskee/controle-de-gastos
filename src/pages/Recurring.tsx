import { useMemo, useState } from 'react'
import { Pause, Play, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import type { Recurring } from '../lib/types'
import { currentMonth, money, monthLabel, monthOf, today } from '../lib/format'
import { subscriptions, workTime } from '../lib/insights'
import { AccountSelect, AmountInput, CategorySelect, MethodSelect } from '../components/properties'
import { Callout, InlineText, PageHeader, SectionTitle, Tag } from '../components/ui'
import { cx } from '../lib/cx'
import { useFeedback } from '../components/feedback'

export function RecurringPage() {
  const { state, catById } = useStore()
  const ui = useUI()
  const active = state.recurring.filter((r) => r.active)
  const monthlyOut = active.filter((r) => r.type === 'expense').reduce((s, r) => s + r.amount, 0)
  const monthlyIn = active.filter((r) => r.type === 'income').reduce((s, r) => s + r.amount, 0)

  // Parcelamentos em andamento (agrupados pela compra)
  const installments = useMemo(() => {
    const groups = new Map<string, { name: string; total: number; count: number; paid: number; next: string | null; each: number; categoryId: string | null }>()
    for (const t of state.transactions) {
      if (!t.installment) continue
      const g = groups.get(t.installment.group) ?? { name: t.description.replace(/\s*\(\d+\/\d+\)$/, ''), total: 0, count: t.installment.total, paid: 0, next: null, each: t.amount, categoryId: t.categoryId }
      g.total += t.amount
      if (t.paid) g.paid++
      else if (!g.next || t.date < g.next) g.next = t.date
      groups.set(t.installment.group, g)
    }
    return [...groups.values()].filter((g) => g.paid < g.count).sort((a, b) => (a.next ?? '').localeCompare(b.next ?? ''))
  }, [state.transactions])

  const sorted = [...state.recurring].sort((a, b) => Number(b.active) - Number(a.active) || a.day - b.day)

  return (
    <>
      <PageHeader
        icon="🔁"
        title="Contas fixas"
        description="Aluguel, salário, assinaturas… Cadastre uma vez e o lançamento aparece sozinho todo mês."
        actions={
          <button onClick={() => ui.quickAdd({ repeat: 'monthly' })} className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-white hover:brightness-110">
            <Plus size={15} strokeWidth={2.5} /> Nova conta fixa
          </button>
        }
      />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Stat label="Saídas fixas por mês" value={money(monthlyOut)} />
          <Stat label="Entradas fixas por mês" value={money(monthlyIn)} tone="pos" />
          <Stat label="Sobra antes dos gastos variáveis" value={money(monthlyIn - monthlyOut)} tone={monthlyIn - monthlyOut >= 0 ? 'pos' : 'neg'} />
        </div>

        <SubscriptionXRay />

        <section>
          <SectionTitle>Regras mensais</SectionTitle>
          {sorted.length === 0 ? (
            <Callout icon="💡">
              Nenhuma conta fixa ainda. Ao adicionar uma transação, escolha <strong>“Todo mês”</strong> em “Repetir”, ou use o botão “Nova conta fixa”.
            </Callout>
          ) : (
            <div className="space-y-2">
              {sorted.map((r) => (
                <RuleRow key={r.id} r={r} />
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionTitle>Parcelamentos em andamento</SectionTitle>
          {installments.length === 0 ? (
            <p className="py-2 text-sm text-ink-3">Nenhuma compra parcelada em aberto. Ao adicionar uma transação, escolha “Parcelado” em “Repetir”.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {installments.map((g) => {
                const c = g.categoryId ? catById.get(g.categoryId) : null
                return (
                  <div key={g.name + g.next} className="rounded-lg border border-line p-4">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{c?.emoji ?? '💳'}</span>
                      <span className="flex-1 truncate font-medium">{g.name}</span>
                      <Tag color="purple">
                        {g.paid}/{g.count} pagas
                      </Tag>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-hover">
                      <div className="h-full rounded-full bg-accent" style={{ width: `${(g.paid / g.count) * 100}%` }} />
                    </div>
                    <div className="mt-2 flex justify-between text-xs text-ink-2">
                      <span className="tnum">
                        {g.count}x de {money(g.each)} · total {money(g.total)}
                      </span>
                      {g.next && <span>próxima: {monthLabel(monthOf(g.next)).toLowerCase()}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function RuleRow({ r }: { r: Recurring }) {
  const { updateRecurring, deleteRecurring } = useStore()
  const { confirm, toast } = useFeedback()
  const up = (patch: Partial<Recurring>) => updateRecurring(r.id, patch)
  const endsSoon = r.end && r.end >= currentMonth()

  const remove = async () => {
    const ok = await confirm({
      title: `Excluir a conta fixa “${r.description || 'Sem nome'}”?`,
      message: 'Os lançamentos já pagos continuam no histórico. Os deste mês em diante que ainda não foram pagos serão removidos.',
      confirmLabel: 'Excluir',
      danger: true,
    })
    if (!ok) return
    deleteRecurring(r.id, true)
    toast('Conta fixa excluída.')
  }

  return (
    <div className={cx('group rounded-lg border border-line p-2 transition', !r.active && 'opacity-55')}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="min-w-[180px] flex-1">
          <InlineText value={r.description} onCommit={(v) => up({ description: v })} placeholder="Sem nome" className="min-h-[30px] px-2 font-medium" />
        </div>
        <div className="w-32">
          <AmountInput value={r.amount} type={r.type} onCommit={(n) => up({ amount: n })} />
        </div>
        <label className="flex items-center gap-1 rounded px-2 text-sm text-ink-2 hover:bg-hover">
          dia
          <select value={r.day} onChange={(e) => up({ day: Number(e.target.value) })} className="ghost-input w-auto cursor-pointer bg-transparent py-1 text-ink" aria-label="Dia do mês">
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1} className="bg-pop">
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100">
          <button onClick={() => up({ active: !r.active })} className="rounded p-1.5 text-ink-2 hover:bg-hover" title={r.active ? 'Pausar' : 'Retomar'} aria-label={r.active ? 'Pausar conta fixa' : 'Retomar conta fixa'}>
            {r.active ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button onClick={remove} className="rounded p-1.5 text-ink-2 hover:bg-hover hover:text-neg" title="Excluir" aria-label="Excluir conta fixa">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm">
        <div className="w-44">
          <CategorySelect value={r.categoryId} type={r.type} onChange={(id) => up({ categoryId: id })} />
        </div>
        <div className="w-44">
          <MethodSelect value={r.method} onChange={(m) => up({ method: m })} />
        </div>
        <div className="w-44">
          <AccountSelect value={r.accountId} onChange={(id) => up({ accountId: id })} />
        </div>
        <label className="ml-auto flex items-center gap-1.5 rounded px-2 py-1 text-xs text-ink-3 hover:bg-hover">
          termina em
          <input type="month" value={r.end ?? ''} min={r.start} onChange={(e) => up({ end: e.target.value || null })} className="ghost-input w-auto text-ink-2" aria-label="Último mês" />
        </label>
        {!r.active && <Tag color="gray">Pausada</Tag>}
        {endsSoon && r.active && <Tag color="orange">Até {monthLabel(r.end!).toLowerCase()}</Tag>}
      </div>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'pos' | 'neg' }) {
  return (
    <div className="rounded-lg border border-line p-3.5">
      <div className="text-xs text-ink-2">{label}</div>
      <div className={cx('tnum mt-1 text-xl font-semibold tracking-tight', tone === 'pos' && 'text-pos', tone === 'neg' && 'text-neg')}>{value}</div>
    </div>
  )
}

/**
 * Raio-X: tudo que é cobrado todo mês (contas fixas + cobranças repetidas encontradas nos lançamentos),
 * com o custo por ano. Ver o valor anual é o que faz a gente rever uma assinatura.
 */
function SubscriptionXRay() {
  const { state, catById } = useStore()
  const ui = useUI()
  const list = useMemo(() => subscriptions(state, today()), [state])
  const [showAll, setShowAll] = useState(false)
  if (list.length === 0) return null

  const yearly = list.reduce((s, x) => s + x.yearly, 0)
  const monthly = list.reduce((s, x) => s + x.monthly, 0)
  const hours = workTime(yearly, state.settings)
  const detected = list.filter((x) => x.source === 'detectada').length
  const visible = showAll ? list : list.slice(0, 6)
  const max = list[0].yearly

  return (
    <section>
      <SectionTitle>Raio-X dos gastos de todo mês</SectionTitle>
      <div className="rounded-lg border border-line p-4">
        <p className="text-sm text-ink-2">Somando tudo que é cobrado todo mês, você gasta</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <span className="tnum text-[28px] font-bold tracking-tight">{money(yearly)}</span>
          <span className="text-sm text-ink-2">por ano ({money(monthly)}/mês)</span>
        </div>
        {hours && <p className="mt-0.5 text-sm text-ink-2">≈ {hours} do seu trabalho por ano.</p>}
        {detected > 0 && (
          <p className="mt-2 text-xs text-ink-3">
            🔎 {detected === 1 ? 'Encontramos 1 cobrança que se repete' : `Encontramos ${detected} cobranças que se repetem`} todo mês nos seus lançamentos e não está em Contas fixas.
          </p>
        )}

        <ul className="mt-4 space-y-2.5">
          {visible.map((x) => {
            const c = x.categoryId ? catById.get(x.categoryId) : null
            return (
              <li key={x.key}>
                <div className="flex items-center gap-2 text-sm">
                  <span className="w-5 text-center">{c?.emoji ?? '🔁'}</span>
                  <button onClick={() => (x.categoryId ? ui.go('transactions', { category: x.categoryId }) : ui.go('transactions'))} className="min-w-0 flex-1 truncate text-left hover:underline">
                    {x.name}
                  </button>
                  {x.source === 'detectada' && <Tag color="yellow">Detectada</Tag>}
                  <span className="tnum hidden w-24 text-right text-xs text-ink-3 sm:block">{money(x.monthly)}/mês</span>
                  <span className="tnum w-28 text-right font-medium">{money(x.yearly)}/ano</span>
                </div>
                <div className="mt-1 ml-7 h-1.5 overflow-hidden rounded-full bg-hover">
                  <div className="h-full rounded-full" style={{ width: `${(x.yearly / max) * 100}%`, background: c ? `var(--tag-${c.color}-dot, var(--accent))` : 'var(--accent)' }} />
                </div>
              </li>
            )
          })}
        </ul>
        {list.length > 6 && (
          <button onClick={() => setShowAll((v) => !v)} className="mt-3 text-xs text-ink-2 hover:text-ink">
            {showAll ? 'Mostrar menos' : `Mostrar todas (${list.length})`}
          </button>
        )}
      </div>
    </section>
  )
}
