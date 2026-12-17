import { useMemo, useState } from 'react'
import { MoreHorizontal, Palette, Plus, Trash2, PiggyBank, ArrowDownLeft, ArrowUpRight, Sparkles, ChevronDown } from 'lucide-react'
import { useStore } from '../lib/store'
import type { Goal } from '../lib/types'
import { dayLabel, money, monthLabel, parseMoney, pct, relativeDay, shiftMonth, currentMonth, today } from '../lib/format'
import { categoryMonthlyAverage, goalMonthlyPace, monthsToGoal } from '../lib/insights'
import { AmountInput } from '../components/properties'
import { useFeedback } from '../components/feedback'
import { useUI } from '../lib/ui-context'
import { freeToSave, goalMoveDate } from '../lib/selectors'
import { cx, openPicker } from '../lib/cx'
import { Callout, ColorList, EmojiButton, InlineText, MenuItem, MenuSep, PageHeader, Popover, Progress, Tag } from '../components/ui'

export function Goals() {
  const { state, addGoal } = useStore()
  const total = state.goals.reduce((s, g) => s + g.saved, 0)
  const target = state.goals.reduce((s, g) => s + g.target, 0)
  return (
    <>
      <PageHeader icon="🌱" title="Metas" description="Objetivos para os quais você está guardando dinheiro." help="goals" />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-6 px-5 sm:px-10 xl:px-24">
        {state.goals.length > 0 && (
          <Callout icon="🪴">
            Você já guardou <strong className="tnum">{money(total)}</strong> de <span className="tnum">{money(target)}</span> — {pct(total, target)}% de todas as suas metas.
          </Callout>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {state.goals.map((g, i) => (
            <GoalCard key={g.id} g={g} delay={i * 40} />
          ))}
          <button data-tour="goal-new" onClick={() => addGoal({})} className="flex min-h-[220px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2">
            <Plus size={16} /> Nova meta
          </button>
        </div>
      </div>
    </>
  )
}

function GoalCard({ g, delay }: { g: Goal; delay: number }) {
  const { state, updateGoal, deleteGoal, moveGoal, deleteTx, restoreTx } = useStore()
  const { confirm, toast } = useFeedback()
  const history = useMemo(
    () => state.transactions.filter((t) => t.goalId === g.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    [state.transactions, g.id],
  )
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [menu, setMenu] = useState<'none' | 'main' | 'color'>('none')
  const [depAnchor, setDepAnchor] = useState<HTMLButtonElement | null>(null)
  const [depOpen, setDepOpen] = useState(false)
  const [dep, setDep] = useState('')
  const p = pct(g.saved, g.target)
  const done = g.saved >= g.target
  const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline).getTime() - new Date(today()).getTime()) / 86400000) : null
  const monthsLeft = daysLeft !== null ? Math.max(1, Math.round(daysLeft / 30)) : null

  // O dinheiro sai (ou volta) do saldo livre do mês escolhido no topo da página
  const { month } = useUI()
  const nomeMes = monthLabel(month).toLowerCase()
  const livre = useMemo(() => freeToSave(state.transactions, month), [state.transactions, month])

  const deposit = (sign: 1 | -1) => {
    const v = parseMoney(dep)
    if (v <= 0) return
    // Não deixa guardar um dinheiro que não está livre neste mês
    if (sign === 1 && v > livre + 0.001) {
      toast(livre > 0 ? `Você só tem ${money(livre)} livres em ${nomeMes}.` : `Não há saldo livre em ${nomeMes} para guardar. Lance suas receitas primeiro.`)
      return
    }
    if (sign === -1 && v > g.saved + 0.001) {
      toast(`Esta meta só tem ${money(g.saved)} guardados.`)
      return
    }
    // Cada guardar/retirar vira uma movimentação registrada em Transações, no mês escolhido
    moveGoal(g.id, v, sign === 1 ? 'save' : 'withdraw', goalMoveDate(month, today()))
    toast(sign === 1 ? `${money(v)} guardados. Saíram do saldo livre de ${nomeMes}.` : `${money(v)} retirados. Voltaram para o saldo livre de ${nomeMes}.`, { tone: 'success' })
    setDep('')
    setDepOpen(false)
  }

  return (
    <div data-tour="goal-card" className="anim-rise group flex flex-col rounded-lg border border-line bg-card p-4 transition hover:shadow-[0_2px_10px_var(--line)]" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between">
        <EmojiButton value={g.emoji} onChange={(e) => updateGoal(g.id, { emoji: e })} size="lg" />
        <div className="flex items-center gap-1">
          {done && <Tag color="green">Concluída 🎉</Tag>}
          <button ref={setAnchor} onClick={() => setMenu(menu === 'none' ? 'main' : 'none')} className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100" aria-label="Opções da meta">
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>
      <InlineText value={g.name} onCommit={(v) => updateGoal(g.id, { name: v || 'Sem nome' })} className="mt-2 text-[17px] font-semibold" />

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="tnum text-xl font-semibold tracking-tight">{money(g.saved)}</span>
        <span className="flex items-center gap-1 text-sm text-ink-3">
          de
          <span className="w-28">
            <AmountInput value={g.target} type="expense" onCommit={(n) => updateGoal(g.id, { target: n })} className="!min-h-[24px] text-ink-2" />
          </span>
        </span>
      </div>
      <div className="mt-2">
        <Progress value={p} color={g.color} height={8} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-ink-3">
        <span>{p}%</span>
        {!done && monthsLeft && daysLeft! > 0 && <span>≈ {money((g.target - g.saved) / monthsLeft)}/mês</span>}
      </div>

      {!done && <WhatIf goal={g} />}

      {/* Histórico de movimentações da meta */}
      <div className="mt-4 mb-3">
        <div className="mb-1 flex items-center justify-between text-xs text-ink-3">
          <span>Histórico</span>
          {history.length > 0 && <span>{history.length} {history.length === 1 ? 'registro' : 'registros'}</span>}
        </div>
        {history.length === 0 ? (
          <p className="py-1 text-xs text-ink-3">Nenhum valor guardado ainda. Use “Guardar” para registrar.</p>
        ) : (
          <ul className="max-h-36 overflow-y-auto">
            {history.slice(0, 20).map((t) => {
              const save = t.type === 'expense'
              return (
                <li key={t.id} className="group/h flex items-center gap-2 rounded px-1 py-1 text-xs hover:bg-hover">
                  <span className={cx('flex size-5 items-center justify-center rounded-full', save ? 'text-pos' : 'text-neg')} style={{ background: save ? 'var(--tag-green-bg)' : 'var(--tag-red-bg)' }}>
                    {save ? <ArrowDownLeft size={12} /> : <ArrowUpRight size={12} />}
                  </span>
                  <span className="flex-1 text-ink-2">
                    {save ? 'Guardado' : 'Retirado'} · {relativeDay(t.date)}
                  </span>
                  <span className={cx('tnum font-medium', save ? 'text-pos' : 'text-neg')}>
                    {save ? '+' : '−'} {money(t.amount)}
                  </span>
                  <button
                    onClick={() => {
                      const removed = deleteTx(t.id)
                      if (removed) toast(`Registro removido. ${money(removed.amount)} ${save ? 'saiu da' : 'voltou para a'} meta.`, { undo: () => restoreTx(removed) })
                    }}
                    className="rounded p-0.5 text-ink-3 hover:text-neg [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/h:opacity-100"
                    aria-label="Desfazer registro"
                    title="Desfazer"
                  >
                    <Trash2 size={12} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
        <label className="relative flex items-center gap-1 rounded px-1 py-0.5 text-xs text-ink-2 hover:bg-hover">
          📅 {g.deadline ? dayLabel(g.deadline) : 'Sem prazo'}
          <input type="date" value={g.deadline ?? ''} onChange={(e) => updateGoal(g.id, { deadline: e.target.value || null })} onClick={openPicker} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Prazo" />
        </label>
        <button data-tour="goal-save" ref={setDepAnchor} onClick={() => setDepOpen((o) => !o)} className="flex items-center gap-1.5 rounded-md border border-line-2 px-2 py-1 text-xs font-medium hover:bg-hover">
          <PiggyBank size={14} /> Guardar
        </button>
      </div>
      <Popover anchor={depAnchor} open={depOpen} onClose={() => setDepOpen(false)} width={240} align="end">
        <form
          className="p-3"
          onSubmit={(e) => {
            e.preventDefault()
            deposit(1)
          }}
        >
          <div className="mb-1.5 text-xs text-ink-3">Valor</div>
          <input autoFocus inputMode="decimal" value={dep} onChange={(e) => setDep(e.target.value)} placeholder="R$ 0,00" className="ghost-input tnum rounded-md border border-line-2 px-2 py-1.5 text-sm" />
          <p className="mt-2 text-xs text-ink-3">
            Livre em {nomeMes}:{' '}
            <button type="button" onClick={() => setDep(String(livre).replace('.', ','))} disabled={livre <= 0} className={cx('tnum font-semibold', livre > 0 ? 'text-ink hover:underline' : 'text-neg')}>
              {money(livre)}
            </button>
          </p>
          <p className="mt-0.5 text-xs text-ink-3">Para outro mês, troque o mês no topo da página.</p>
          <div className="mt-2 flex gap-1.5">
            <button type="submit" className="flex-1 rounded-md bg-accent py-1.5 text-xs font-medium text-white">
              + Guardar
            </button>
            <button type="button" onClick={() => deposit(-1)} className="flex-1 rounded-md border border-line-2 py-1.5 text-xs hover:bg-hover">
              − Retirar
            </button>
          </div>
        </form>
      </Popover>
      <Popover anchor={anchor} open={menu !== 'none'} onClose={() => setMenu('none')} width={220} align="end">
        {menu === 'main' ? (
          <div className="p-1">
            <MenuItem icon={<Palette size={15} />} onClick={() => setMenu('color')}>
              Mudar cor
            </MenuItem>
            <MenuSep />
            <MenuItem
              danger
              icon={<Trash2 size={15} />}
              onClick={async () => {
                setMenu('none')
                const ok = await confirm({
                  title: `Excluir a meta “${g.name}”?`,
                  message: 'O histórico de depósitos e retiradas continua nas suas transações.',
                  confirmLabel: 'Excluir',
                  danger: true,
                })
                if (ok) deleteGoal(g.id)
              }}
            >
              Excluir meta
            </MenuItem>
          </div>
        ) : (
          <ColorList
            value={g.color}
            onChange={(col) => {
              updateGoal(g.id, { color: col })
              setMenu('none')
            }}
          />
        )}
      </Popover>
    </div>
  )
}

/** Quando a meta chega: "em 9 meses (setembro de 2027)" */
const arrival = (months: number | null) => (months === null ? 'não chega nesse ritmo' : months === 0 ? 'já chegou' : `em ${months} ${months === 1 ? 'mês' : 'meses'} (${monthLabel(shiftMonth(currentMonth(), months)).toLowerCase()})`)

/**
 * Simulador "e se…": e se eu cortar parte de um gasto e guardar a diferença nesta meta?
 * Compara o ritmo atual com o ritmo novo, em meses.
 */
function WhatIf({ goal }: { goal: Goal }) {
  const { state } = useStore()
  const [open, setOpen] = useState(false)
  const todayISO = today()
  const pace = useMemo(() => goalMonthlyPace(state.transactions, goal.id, todayISO), [state.transactions, goal.id, todayISO])
  // Categorias de despesa com gasto nos últimos meses, da maior para a menor
  const options = useMemo(
    () =>
      state.categories
        .filter((c) => c.type === 'expense' && c.id !== 'c-metas')
        .map((c) => ({ c, avg: categoryMonthlyAverage(state.transactions, c.id, todayISO, 3, true) }))
        .filter((x) => x.avg > 0)
        .sort((a, b) => b.avg - a.avg),
    [state.categories, state.transactions, todayISO],
  )
  const [catId, setCatId] = useState<string>('')
  const [cut, setCut] = useState(30)
  const [base, setBase] = useState('')

  const chosen = options.find((o) => o.c.id === catId) ?? options[0]
  const remaining = Math.max(0, goal.target - goal.saved)
  const current = base ? parseMoney(base) : pace
  const extra = chosen ? Math.round(chosen.avg * cut) / 100 : 0
  const now = monthsToGoal(remaining, current)
  const after = monthsToGoal(remaining, current + extra)
  const gain = now !== null && after !== null ? now - after : null

  return (
    <div data-tour="goal-whatif" className="mt-3 rounded-md border border-line">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-1.5 px-2.5 py-2 text-left text-xs font-medium text-ink-2 hover:text-ink" aria-expanded={open}>
        <Sparkles size={13} className="text-accent" /> E se eu cortar um gasto?
        <ChevronDown size={13} className={cx('ml-auto transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="anim-fade space-y-2.5 border-t border-line px-2.5 pt-2 pb-3 text-xs">
          {options.length === 0 ? (
            <p className="text-ink-3">Lance alguns gastos para simular (usamos a média dos últimos meses).</p>
          ) : (
            <>
              <label className="block">
                <span className="text-ink-3">Cortar em</span>
                <select value={chosen?.c.id} onChange={(e) => setCatId(e.target.value)} className="mt-0.5 block w-full rounded border border-line-2 bg-pop px-1.5 py-1 text-sm">
                  {options.map(({ c, avg }) => (
                    <option key={c.id} value={c.id}>
                      {c.emoji} {c.name} · média {money(avg)}/mês
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-ink-3">Quanto cortar: </span>
                <span className="tnum font-medium text-ink">
                  {cut}% = {money(extra)}/mês
                </span>
                <input type="range" min={10} max={100} step={10} value={cut} onChange={(e) => setCut(Number(e.target.value))} className="mt-1 w-full accent-[var(--accent)]" aria-label="Porcentagem do corte" />
              </label>
              <label className="block">
                <span className="text-ink-3">Quanto já guarda por mês</span>
                <input inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} placeholder={money(pace)} className="ghost-input tnum mt-0.5 block w-full rounded border border-line-2 px-1.5 py-1" aria-label="Quanto já guarda por mês" />
              </label>

              <div className="space-y-2 rounded bg-hover p-2">
                <div>
                  <div className="text-ink-3">Hoje, guardando {money(current)}/mês</div>
                  <div>{arrival(now)}</div>
                </div>
                <div>
                  <div className="text-ink-3">Com o corte, {money(current + extra)}/mês</div>
                  <div className="font-medium text-pos">{arrival(after)}</div>
                </div>
              </div>
              {gain !== null && gain > 0 && (
                <p className="text-sm">
                  ✨ Você chega <strong>{gain} {gain === 1 ? 'mês' : 'meses'} antes</strong>
                  {chosen && (
                    <>
                      {' '}
                      cortando {cut}% de {chosen.c.name.toLowerCase()}.
                    </>
                  )}
                </p>
              )}
              {now === null && after !== null && <p className="text-sm">✨ Com esse corte a meta sai do papel: {arrival(after)}.</p>}
              {goal.deadline && after !== null && shiftMonth(currentMonth(), after) > goal.deadline.slice(0, 7) && <p className="text-ink-3">Ainda passa do prazo ({dayLabel(goal.deadline)}). Tente cortar mais ou guardar um pouco a mais.</p>}
            </>
          )}
        </div>
      )}
    </div>
  )
}
