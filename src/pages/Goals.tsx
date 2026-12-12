import { useState } from 'react'
import { MoreHorizontal, Palette, Plus, Trash2, PiggyBank } from 'lucide-react'
import { useStore } from '../lib/store'
import type { Goal } from '../lib/types'
import { dayLabel, money, parseMoney, pct, today } from '../lib/format'
import { AmountInput } from '../components/properties'
import { Callout, ColorList, EmojiButton, InlineText, MenuItem, MenuSep, PageHeader, Popover, Progress, Tag } from '../components/ui'

export function Goals() {
  const { state, addGoal } = useStore()
  const total = state.goals.reduce((s, g) => s + g.saved, 0)
  const target = state.goals.reduce((s, g) => s + g.target, 0)
  return (
    <>
      <PageHeader icon="🌱" title="Metas" description="Objetivos para os quais você está guardando dinheiro." />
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
          <button onClick={() => addGoal({})} className="flex min-h-[220px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-line-2 text-sm text-ink-3 hover:bg-hover hover:text-ink-2">
            <Plus size={16} /> Nova meta
          </button>
        </div>
      </div>
    </>
  )
}

function GoalCard({ g, delay }: { g: Goal; delay: number }) {
  const { updateGoal, deleteGoal } = useStore()
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [menu, setMenu] = useState<'none' | 'main' | 'color'>('none')
  const [depAnchor, setDepAnchor] = useState<HTMLButtonElement | null>(null)
  const [depOpen, setDepOpen] = useState(false)
  const [dep, setDep] = useState('')
  const p = pct(g.saved, g.target)
  const done = g.saved >= g.target
  const daysLeft = g.deadline ? Math.ceil((new Date(g.deadline).getTime() - new Date(today()).getTime()) / 86400000) : null
  const monthsLeft = daysLeft !== null ? Math.max(1, Math.round(daysLeft / 30)) : null

  const deposit = (sign: 1 | -1) => {
    const v = parseMoney(dep)
    if (v > 0) updateGoal(g.id, { saved: Math.max(0, Math.round((g.saved + v * sign) * 100) / 100) })
    setDep('')
    setDepOpen(false)
  }

  return (
    <div className="anim-rise group flex flex-col rounded-lg border border-line bg-card p-4 transition hover:shadow-[0_2px_10px_var(--line)]" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between">
        <EmojiButton value={g.emoji} onChange={(e) => updateGoal(g.id, { emoji: e })} size="lg" />
        <div className="flex items-center gap-1">
          {done && <Tag color="green">Concluída 🎉</Tag>}
          <button ref={setAnchor} onClick={() => setMenu(menu === 'none' ? 'main' : 'none')} className="rounded p-1 text-ink-3 opacity-0 group-hover:opacity-100 hover:bg-hover hover:text-ink focus:opacity-100" aria-label="Opções">
            <MoreHorizontal size={16} />
          </button>
        </div>
      </div>
      <InlineText value={g.name} onCommit={(v) => updateGoal(g.id, { name: v || 'Sem nome' })} className="mt-2 text-[17px] font-semibold" />

      <div className="mt-4 flex items-baseline justify-between">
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

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3 text-sm">
        <label className="relative flex items-center gap-1 rounded px-1 py-0.5 text-xs text-ink-2 hover:bg-hover">
          📅 {g.deadline ? dayLabel(g.deadline) : 'Sem prazo'}
          <input type="date" value={g.deadline ?? ''} onChange={(e) => updateGoal(g.id, { deadline: e.target.value || null })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Prazo" />
        </label>
        <button ref={setDepAnchor} onClick={() => setDepOpen((o) => !o)} className="flex items-center gap-1.5 rounded-md border border-line-2 px-2 py-1 text-xs font-medium hover:bg-hover">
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
              onClick={() => {
                if (confirm(`Excluir a meta "${g.name}"?`)) deleteGoal(g.id)
                setMenu('none')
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
