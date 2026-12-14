import { useState, type ReactNode } from 'react'
import { Check, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { METHODS, METHOD_COLOR, type Method, type TxType } from '../lib/types'
import { money, parseMoney, toMoneyInput } from '../lib/format'
import { MenuItem, MenuLabel, MenuSep, Popover, Tag } from './ui'
import { cx } from '../lib/cx'

/** Célula/prop clicável que abre um popover */
function PopCell({ children, menu, width = 240, className }: { children: ReactNode; menu: (close: () => void) => ReactNode; width?: number; className?: string }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button ref={setAnchor} onClick={() => setOpen((o) => !o)} className={cx('flex min-h-[30px] w-full min-w-0 items-center rounded px-2 text-left hover:bg-hover', className)}>
        {children}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={width}>
        {menu(() => setOpen(false))}
      </Popover>
    </>
  )
}

export function CategoryTag({ id }: { id: string | null }) {
  const { catById } = useStore()
  const c = id ? catById.get(id) : null
  if (!c) return <span className="text-ink-3">Vazio</span>
  return (
    <Tag color={c.color}>
      {c.emoji} {c.name}
    </Tag>
  )
}

export function CategorySelect({ value, type, onChange, className }: { value: string | null; type: TxType; onChange: (id: string | null) => void; className?: string }) {
  const { state, addCat } = useStore()
  const [q, setQ] = useState('')
  const list = state.categories.filter((c) => c.type === type && c.name.toLowerCase().includes(q.toLowerCase()))
  const exact = state.categories.some((c) => c.type === type && c.name.toLowerCase() === q.trim().toLowerCase())
  return (
    <PopCell
      className={className}
      width={260}
      menu={(close) => (
        <div>
          <div className="border-b border-line bg-hover px-2 py-1.5">
            <input
              autoFocus
              className="ghost-input text-sm"
              placeholder="Buscar ou criar categoria…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (list[0]) onChange(list[0].id)
                  else if (q.trim()) onChange(addCat({ name: q.trim(), type }))
                  setQ('')
                  close()
                }
              }}
            />
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            <MenuLabel>Selecione uma opção ou crie uma</MenuLabel>
            {list.map((c) => (
              <MenuItem
                key={c.id}
                onClick={() => {
                  onChange(c.id)
                  setQ('')
                  close()
                }}
                right={value === c.id ? <Check size={14} /> : null}
              >
                <Tag color={c.color}>
                  {c.emoji} {c.name}
                </Tag>
              </MenuItem>
            ))}
            {q.trim() && !exact && (
              <MenuItem
                icon={<Plus size={14} />}
                onClick={() => {
                  onChange(addCat({ name: q.trim(), type }))
                  setQ('')
                  close()
                }}
              >
                Criar <Tag>{q.trim()}</Tag>
              </MenuItem>
            )}
            {value && (
              <>
                <MenuSep />
                <MenuItem
                  onClick={() => {
                    onChange(null)
                    close()
                  }}
                >
                  <span className="text-ink-2">Remover categoria</span>
                </MenuItem>
              </>
            )}
          </div>
        </div>
      )}
    >
      <CategoryTag id={value} />
    </PopCell>
  )
}

export function MethodSelect({ value, onChange, className }: { value: Method; onChange: (m: Method) => void; className?: string }) {
  return (
    <PopCell
      className={className}
      width={220}
      menu={(close) => (
        <div className="p-1">
          <MenuLabel>Forma de pagamento</MenuLabel>
          {METHODS.map((m) => (
            <MenuItem
              key={m}
              onClick={() => {
                onChange(m)
                close()
              }}
              right={value === m ? <Check size={14} /> : null}
            >
              <Tag color={METHOD_COLOR[m]}>{m}</Tag>
            </MenuItem>
          ))}
        </div>
      )}
    >
      <Tag color={METHOD_COLOR[value]}>{value}</Tag>
    </PopCell>
  )
}

export function TypeSelect({ value, onChange, className }: { value: TxType; onChange: (t: TxType) => void; className?: string }) {
  return (
    <PopCell
      className={className}
      width={200}
      menu={(close) => (
        <div className="p-1">
          <MenuLabel>Tipo</MenuLabel>
          {(['expense', 'income'] as TxType[]).map((t) => (
            <MenuItem
              key={t}
              onClick={() => {
                onChange(t)
                close()
              }}
              right={value === t ? <Check size={14} /> : null}
            >
              <TypeTag type={t} />
            </MenuItem>
          ))}
        </div>
      )}
    >
      <TypeTag type={value} />
    </PopCell>
  )
}

export const TypeTag = ({ type }: { type: TxType }) => (type === 'income' ? <Tag color="green">↗ Receita</Tag> : <Tag color="red">↘ Despesa</Tag>)

/** Valor monetário editável */
export function AmountInput({ value, type, onCommit, className, autoFocus }: { value: number; type: TxType; onCommit: (n: number) => void; className?: string; autoFocus?: boolean }) {
  const toRaw = (n: number) => (n ? toMoneyInput(n) : '')
  const [editing, setEditing] = useState(!!autoFocus)
  const [raw, setRaw] = useState(() => toRaw(value))
  const startEdit = () => {
    setRaw(toRaw(value))
    setEditing(true)
  }

  if (!editing)
    return (
      <button onClick={startEdit} onFocus={startEdit} className={cx('tnum flex min-h-[30px] w-full items-center justify-end rounded px-2 hover:bg-hover', type === 'income' ? 'text-pos' : 'text-ink', className)}>
        {value ? (type === 'income' ? '+ ' : '') + money(value) : <span className="text-ink-3">R$ 0,00</span>}
      </button>
    )
  return (
    <input
      autoFocus
      inputMode="decimal"
      value={raw}
      onChange={(e) => setRaw(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => {
        onCommit(parseMoney(raw))
        setEditing(false)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') setEditing(false)
      }}
      placeholder="0,00"
      aria-label="Valor"
      className={cx('tnum min-h-[30px] w-full rounded bg-page px-2 text-right outline-2 outline-accent', className)}
    />
  )
}

export function AccountTag({ id }: { id: string | null | undefined }) {
  const { accById } = useStore()
  const a = id ? accById.get(id) : null
  if (!a) return <span className="text-ink-3">Nenhuma</span>
  return (
    <Tag color={a.color}>
      {a.emoji} {a.name}
    </Tag>
  )
}

export function AccountSelect({ value, onChange, className }: { value: string | null | undefined; onChange: (id: string | null) => void; className?: string }) {
  const { state } = useStore()
  return (
    <PopCell
      className={className}
      width={230}
      menu={(close) => (
        <div className="p-1">
          <MenuLabel>Conta</MenuLabel>
          {state.accounts.map((a) => (
            <MenuItem
              key={a.id}
              onClick={() => {
                onChange(a.id)
                close()
              }}
              right={value === a.id ? <Check size={14} /> : null}
            >
              <Tag color={a.color}>
                {a.emoji} {a.name}
              </Tag>
            </MenuItem>
          ))}
          {state.accounts.length === 0 && <p className="px-2 py-1.5 text-xs text-ink-3">Crie contas na página Contas.</p>}
          {value && (
            <>
              <MenuSep />
              <MenuItem
                onClick={() => {
                  onChange(null)
                  close()
                }}
              >
                <span className="text-ink-2">Sem conta</span>
              </MenuItem>
            </>
          )}
        </div>
      )}
    >
      <AccountTag id={value} />
    </PopCell>
  )
}
