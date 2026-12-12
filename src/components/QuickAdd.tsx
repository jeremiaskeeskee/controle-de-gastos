import { useState } from 'react'
import { useStore } from '../lib/store'
import { METHODS, METHOD_COLOR, type Method, type TxType } from '../lib/types'
import { parseMoney, today } from '../lib/format'
import { Modal, Tag, cx } from './ui'

export function QuickAdd({ open, onClose, preset }: { open: boolean; onClose: () => void; preset?: { type?: TxType; categoryId?: string } }) {
  return (
    <Modal open={open} onClose={onClose} width={540}>
      {open && <Form onClose={onClose} preset={preset} />}
    </Modal>
  )
}

function Form({ onClose, preset }: { onClose: () => void; preset?: { type?: TxType; categoryId?: string } }) {
  const { state, addTx } = useStore()
  const [type, setType] = useState<TxType>(preset?.type ?? 'expense')
  const [desc, setDesc] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(today())
  const [cat, setCat] = useState<string | null>(preset?.categoryId ?? null)
  const [method, setMethod] = useState<Method>('Pix')
  const cats = state.categories.filter((c) => c.type === type)
  const value = parseMoney(amount)
  const valid = value > 0

  const submit = () => {
    if (!valid) return
    addTx({ description: desc.trim() || (cats.find((c) => c.id === cat)?.name ?? 'Sem título'), amount: value, type, date, categoryId: cat, method, paid: date <= today() })
    onClose()
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <div className="flex gap-1 border-b border-line px-4 pt-3">
        {(['expense', 'income'] as TxType[]).map((t) => (
          <button
            type="button"
            key={t}
            onClick={() => {
              setType(t)
              setCat(null)
            }}
            className={cx('-mb-px border-b-2 px-2 pb-2 text-sm', type === t ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-2 hover:text-ink')}
          >
            {t === 'expense' ? '↘ Despesa' : '↗ Receita'}
          </button>
        ))}
      </div>

      <div className="px-5 pt-4">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-ink-3">R$</span>
          <input
            autoFocus
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0,00"
            className={cx('ghost-input tnum text-[40px] font-bold tracking-tight', type === 'income' && 'text-pos')}
            aria-label="Valor"
          />
        </div>
        <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descrição (ex.: Almoço, Uber, Salário…)" className="ghost-input mt-1 text-[17px]" aria-label="Descrição" />

        <div className="mt-4 mb-1 text-xs font-medium text-ink-3">Categoria</div>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setCat(cat === c.id ? null : c.id)}
              className={cx('rounded-[4px] ring-offset-1 ring-offset-pop transition', cat === c.id ? 'ring-2 ring-accent' : 'opacity-80 hover:opacity-100')}
            >
              <Tag color={c.color}>
                {c.emoji} {c.name}
              </Tag>
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-3">Data</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="ghost-input rounded-md border border-line-2 px-2 py-1.5 text-sm" />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-ink-3">Pagamento</span>
            <select value={method} onChange={(e) => setMethod(e.target.value as Method)} className="ghost-input rounded-md border border-line-2 bg-pop px-2 py-1.5 text-sm">
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2">
          <Tag color={METHOD_COLOR[method]}>{method}</Tag>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-line px-4 py-3">
        <span className="hidden text-xs text-ink-3 sm:block">
          <kbd className="rounded border border-line-2 px-1">Enter</kbd> para salvar · <kbd className="rounded border border-line-2 px-1">Esc</kbd> para fechar
        </span>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={onClose} className="h-8 rounded-md px-3 text-sm text-ink-2 hover:bg-hover">
            Cancelar
          </button>
          <button type="submit" disabled={!valid} className="h-8 rounded-md bg-accent px-4 text-sm font-medium text-white disabled:opacity-40">
            Adicionar
          </button>
        </div>
      </div>
    </form>
  )
}
