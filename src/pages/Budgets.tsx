import { useMemo, useState } from 'react'
import { GOAL_SAVE_CAT } from '../lib/reducer'
import { ArrowRight, Check, MoreHorizontal, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import type { Category } from '../lib/types'
import { currentMonth, daysInMonth, money, monthLabel, parseMoney, pct, today } from '../lib/format'
import { byCategory, inMonth } from '../lib/selectors'
import { AmountInput } from '../components/properties'
import { Callout, MenuItem, MenuSep, Modal, PageHeader, Popover, Progress, SectionTitle, Tag } from '../components/ui'
import { useFeedback } from '../components/feedback'
import { cx } from '../lib/cx'

export function Budgets() {
  const { state, updateCat } = useStore()
  const ui = useUI()
  const { toast } = useFeedback()
  const [creating, setCreating] = useState(false)
  const txs = useMemo(() => inMonth(state.transactions, ui.month), [state.transactions, ui.month])
  const spentBy = new Map(byCategory(txs, state.categories).map((x) => [x.id, x.value]))
  const expenseCats = state.categories.filter((c) => c.type === 'expense' && c.id !== GOAL_SAVE_CAT.id)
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
      <PageHeader
        icon="🎯"
        title="Orçamentos"
        description="Defina um limite mensal por categoria e acompanhe quanto ainda pode gastar."
        actions={
          <button onClick={() => setCreating(true)} className="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-sm font-medium text-white hover:brightness-110">
            <Plus size={15} /> Novo orçamento
          </button>
        }
      />
      <NewBudget open={creating} onClose={() => setCreating(false)} spentBy={spentBy} />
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
          <SectionTitle
            right={
              <button onClick={() => setCreating(true)} className="flex items-center gap-1 rounded px-1.5 py-1 text-sm text-ink-2 hover:bg-hover hover:text-ink">
                <Plus size={14} /> Adicionar
              </button>
            }
          >
            Por categoria
          </SectionTitle>
          {withBudget.length === 0 && (
            <button onClick={() => setCreating(true)} className="flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-line-2 px-4 py-8 text-sm text-ink-2 hover:bg-hover hover:text-ink">
              <Plus size={18} />
              Crie seu primeiro orçamento
              <span className="text-xs text-ink-3">Escolha uma categoria e quanto quer gastar nela por mês</span>
            </button>
          )}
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
                    <BudgetMenu
                      cat={c}
                      onSeeTxs={() => ui.go('transactions', { category: c.id })}
                      onRemove={() => {
                        const before = c.budget
                        updateCat(c.id, { budget: 0 })
                        toast(`Orçamento de ${c.name} removido.`, { undo: () => updateCat(c.id, { budget: before }) })
                      }}
                    />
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
            <Callout icon="💡">Toque no valor para definir um limite mensal, ou use “Novo orçamento”. Categorias sem orçamento ainda aparecem nos relatórios.</Callout>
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

/** Menu "⋯" de cada cartão de orçamento */
function BudgetMenu({ cat, onSeeTxs, onRemove }: { cat: Category; onSeeTxs: () => void; onRemove: () => void }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        ref={setAnchor}
        onClick={() => setOpen((o) => !o)}
        className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
        aria-label={`Opções do orçamento de ${cat.name}`}
      >
        <MoreHorizontal size={16} />
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={220} align="end">
        <div className="p-1">
          <MenuItem
            icon={<ArrowRight size={15} />}
            onClick={() => {
              setOpen(false)
              onSeeTxs()
            }}
          >
            Ver transações
          </MenuItem>
          <MenuSep />
          <MenuItem
            danger
            icon={<Trash2 size={15} />}
            onClick={() => {
              setOpen(false)
              onRemove()
            }}
          >
            Remover orçamento
          </MenuItem>
        </div>
      </Popover>
    </>
  )
}

/** Janela para criar um orçamento: escolhe (ou cria) a categoria e define o limite do mês */
function NewBudget({ open, onClose, spentBy }: { open: boolean; onClose: () => void; spentBy: Map<string, number> }) {
  return <Modal open={open} onClose={onClose} width={440}>{open && <NewBudgetForm onClose={onClose} spentBy={spentBy} />}</Modal>
}

function NewBudgetForm({ onClose, spentBy }: { onClose: () => void; spentBy: Map<string, number> }) {
  const { state, addCat, updateCat } = useStore()
  const { toast } = useFeedback()
  const free = state.categories.filter((c) => c.type === 'expense' && c.id !== GOAL_SAVE_CAT.id && c.budget <= 0)
  const [catId, setCatId] = useState<string | null>(free[0]?.id ?? null)
  const [newName, setNewName] = useState('')
  const [raw, setRaw] = useState('')
  const creatingCat = catId === null
  const amount = parseMoney(raw)
  const valid = amount > 0 && (creatingCat ? newName.trim().length > 0 : true)

  const save = () => {
    if (!valid) return
    const name = creatingCat ? newName.trim() : (state.categories.find((c) => c.id === catId)?.name ?? '')
    if (creatingCat) addCat({ name, type: 'expense', budget: amount })
    else updateCat(catId, { budget: amount })
    toast(`Orçamento de ${name} criado: ${money(amount)} por mês.`)
    onClose()
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div className="px-5 pt-5">
        <h2 className="text-lg font-semibold">Novo orçamento</h2>
        <p className="mt-0.5 text-sm text-ink-2">Quanto você quer gastar, no máximo, por mês nessa categoria?</p>

        <div className="mt-4 mb-1 text-xs font-medium text-ink-3">Categoria</div>
        <div className="max-h-56 overflow-y-auto rounded-md border border-line-2 p-1" role="radiogroup" aria-label="Categoria">
          {free.map((c) => (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={catId === c.id}
              onClick={() => setCatId(c.id)}
              className={cx('flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-hover', catId === c.id && 'bg-active font-medium')}
            >
              <span className="w-5 text-center">{c.emoji}</span>
              <span className="flex-1 truncate">{c.name}</span>
              <span className="text-xs text-ink-3">gasto no mês: {money(spentBy.get(c.id) ?? 0)}</span>
              <span className="w-4">{catId === c.id && <Check size={14} />}</span>
            </button>
          ))}
          <button
            type="button"
            role="radio"
            aria-checked={creatingCat}
            onClick={() => setCatId(null)}
            className={cx('flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-ink-2 hover:bg-hover', creatingCat && 'bg-active font-medium text-ink')}
          >
            <Plus size={14} className="mx-[3px]" />
            <span className="flex-1">Criar nova categoria</span>
            <span className="w-4">{creatingCat && <Check size={14} />}</span>
          </button>
        </div>
        {free.length === 0 && <p className="mt-1.5 text-xs text-ink-3">Todas as suas categorias de despesa já têm orçamento.</p>}

        {creatingCat && (
          <label className="mt-3 block">
            <span className="mb-1 block text-xs font-medium text-ink-3">Nome da nova categoria</span>
            <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex.: Pets, Academia, Viagens…" className="ghost-input block h-9 w-full rounded-md border border-line-2 bg-pop px-2 text-sm" />
          </label>
        )}

        <label className="mt-3 block">
          <span className="mb-1 block text-xs font-medium text-ink-3">Limite por mês</span>
          <div className="flex h-10 items-center gap-1.5 rounded-md border border-line-2 bg-pop px-2.5 focus-within:border-accent">
            <span className="text-ink-3">R$</span>
            <input
              autoFocus={!creatingCat}
              inputMode="decimal"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              placeholder="0,00"
              className="ghost-input tnum flex-1 text-base"
              aria-label="Limite por mês em reais"
            />
          </div>
        </label>
      </div>

      <div className="mt-5 flex justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onClose} className="h-8 rounded-md px-3 text-sm text-ink-2 hover:bg-hover">
          Cancelar
        </button>
        <button type="submit" disabled={!valid} className="h-8 rounded-md bg-accent px-4 text-sm font-medium text-white disabled:opacity-40">
          Criar orçamento
        </button>
      </div>
    </form>
  )
}
