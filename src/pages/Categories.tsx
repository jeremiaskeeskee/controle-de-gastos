import { useMemo, useState } from 'react'
import { MoreHorizontal, Palette, Plus, Trash2, ArrowRight } from 'lucide-react'
import { useStore } from '../lib/store'
import { useUI } from '../lib/ui-context'
import { useFeedback } from '../components/feedback'
import type { Category, TxType } from '../lib/types'
import { currentMonth, money } from '../lib/format'
import { inMonth } from '../lib/selectors'
import { ColorList, EmojiButton, InlineText, MenuItem, MenuSep, PageHeader, Popover, SectionTitle } from '../components/ui'

export function Categories() {
  const { state, addCat } = useStore()
  const month = currentMonth()
  const stats = useMemo(() => {
    const m = new Map<string, { month: number; count: number }>()
    const cur = inMonth(state.transactions, month)
    for (const t of state.transactions) {
      if (!t.categoryId) continue
      const s = m.get(t.categoryId) ?? { month: 0, count: 0 }
      s.count++
      m.set(t.categoryId, s)
    }
    for (const t of cur) if (t.categoryId) m.get(t.categoryId)!.month += t.amount
    return m
  }, [state.transactions, month])

  const section = (type: TxType, title: string) => (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {state.categories
          .filter((c) => c.type === type)
          .map((c, i) => (
            <CatCard key={c.id} c={c} stat={stats.get(c.id)} delay={i * 25} />
          ))}
        <button onClick={() => addCat({ type })} className="flex min-h-[132px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2">
          <Plus size={16} /> Nova categoria
        </button>
      </div>
    </section>
  )

  return (
    <>
      <PageHeader icon="🏷️" title="Categorias" description="Organize seus gastos do seu jeito. Clique no ícone, no nome ou no menu ··· para personalizar." />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        {section('expense', 'Despesas')}
        {section('income', 'Receitas')}
      </div>
    </>
  )
}

function CatCard({ c, stat, delay }: { c: Category; stat?: { month: number; count: number }; delay: number }) {
  const { state, updateCat, deleteCat } = useStore()
  const { confirm, toast } = useFeedback()
  const ui = useUI()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [menu, setMenu] = useState<'none' | 'main' | 'color'>('none')

  return (
    <div className="anim-rise group overflow-hidden rounded-lg border border-line bg-card transition hover:shadow-[0_2px_10px_var(--line)]" style={{ animationDelay: `${delay}ms` }}>
      <div className="h-12" style={{ background: `var(--tag-${c.color}-bg)` }} />
      <div className="px-4 pb-4">
        <div className="-mt-6 flex items-end justify-between">
          <EmojiButton value={c.emoji} onChange={(e) => updateCat(c.id, { emoji: e })} size="lg" />
          <button ref={setAnchor} onClick={() => setMenu(menu === 'none' ? 'main' : 'none')} className="rounded p-1 text-ink-3 opacity-0 group-hover:opacity-100 hover:bg-hover hover:text-ink focus:opacity-100" aria-label="Opções">
            <MoreHorizontal size={16} />
          </button>
        </div>
        <InlineText value={c.name} onCommit={(v) => updateCat(c.id, { name: v || 'Sem nome' })} className="mt-1 font-semibold" />
        <div className="mt-2 flex items-center justify-between text-sm text-ink-2">
          <span className="tnum">{money(stat?.month ?? 0)} <span className="text-ink-3">este mês</span></span>
          <button onClick={() => ui.go('transactions', { category: c.id })} className="flex items-center gap-1 text-xs text-ink-3 hover:text-ink">
            {stat?.count ?? 0} {(stat?.count ?? 0) === 1 ? 'item' : 'itens'} <ArrowRight size={12} />
          </button>
        </div>
      </div>
      <Popover anchor={anchor} open={menu !== 'none'} onClose={() => setMenu('none')} width={220} align="end">
        {menu === 'main' ? (
          <div className="p-1">
            <MenuItem icon={<Palette size={15} />} onClick={() => setMenu('color')}>
              Mudar cor
            </MenuItem>
            <MenuItem icon={<ArrowRight size={15} />} onClick={() => ui.go('transactions', { category: c.id })}>
              Ver transações
            </MenuItem>
            <MenuSep />
            <MenuItem
              danger
              icon={<Trash2 size={15} />}
              onClick={async () => {
                setMenu('none')
                const used = state.transactions.filter((t) => t.categoryId === c.id).length
                const ok = await confirm({
                  title: `Excluir a categoria “${c.name}”?`,
                  message: used ? `${used} ${used === 1 ? 'transação ficará' : 'transações ficarão'} sem categoria. Nenhuma transação é apagada.` : 'Nenhuma transação usa esta categoria.',
                  confirmLabel: 'Excluir',
                  danger: true,
                })
                if (!ok) return
                deleteCat(c.id)
                toast('Categoria excluída.')
              }}
            >
              Excluir categoria
            </MenuItem>
          </div>
        ) : (
          <ColorList
            value={c.color}
            onChange={(col) => {
              updateCat(c.id, { color: col })
              setMenu('none')
            }}
          />
        )}
      </Popover>
    </div>
  )
}
