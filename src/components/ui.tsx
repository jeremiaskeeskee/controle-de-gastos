import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Check, Search, X } from 'lucide-react'
import { EMOJI_GROUPS, extractEmojis, searchEmojis } from '../lib/emojis'
import { COLOR_LABEL, TAG_COLORS, type TagColor } from '../lib/types'
import { HelpButton } from './Tour'
import type { TourId } from '../lib/tours'
import { cx, dotColor } from '../lib/cx'


/* ---------- Tag: etiqueta colorida (categorias, status) ---------- */
export function Tag({ color = 'default', children, onRemove, className }: { color?: TagColor; children: ReactNode; onRemove?: () => void; className?: string }) {
  return (
    <span
      className={cx('inline-flex max-w-full items-center gap-1 truncate rounded-[3px] px-1.5 text-[13px] leading-[20px] whitespace-nowrap', className)}
      style={{ background: `var(--tag-${color}-bg)`, color: `var(--tag-${color}-fg)` }}
    >
      <span className="truncate">{children}</span>
      {onRemove && (
        <button onClick={onRemove} className="-mr-0.5 opacity-50 hover:opacity-100" aria-label="Remover">
          <X size={12} />
        </button>
      )}
    </span>
  )
}


/* ---------- Popover ancorado (portal, posição fixa) ---------- */
export function Popover({
  anchor,
  open,
  onClose,
  children,
  width = 260,
  align = 'start',
}: {
  anchor: HTMLElement | null
  open: boolean
  onClose: () => void
  children: ReactNode
  width?: number
  align?: 'start' | 'end'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)

  useLayoutEffect(() => {
    if (!open || !anchor) return
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const h = ref.current?.offsetHeight ?? 300
      let top = r.bottom + 4
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 4)
      let left = align === 'end' ? r.right - width : r.left
      left = Math.min(Math.max(8, left), window.innerWidth - width - 8)
      setPos({ top, left })
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open, anchor, width, align])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || anchor?.contains(t)) return
      onClose()
    }
    // Esc fecha só o menu, não o painel ou a janela que está por trás dele
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    document.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open, onClose, anchor])

  if (!open) return null
  return createPortal(
    <div
      ref={ref}
      className="anim-pop fixed z-[60] overflow-hidden rounded-md bg-pop text-ink shadow-pop"
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}
    >
      {children}
    </div>,
    document.body,
  )
}

export function MenuItem({ icon, children, onClick, danger, active, right }: { icon?: ReactNode; children: ReactNode; onClick?: () => void; danger?: boolean; active?: boolean; right?: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'flex w-full items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-hover',
        danger && 'hover:text-neg',
        active && 'bg-hover',
      )}
    >
      {icon && <span className="flex w-5 shrink-0 justify-center text-ink-2">{icon}</span>}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {right}
    </button>
  )
}

export const MenuLabel = ({ children }: { children: ReactNode }) => <div className="px-2 pt-2 pb-1 text-xs font-medium text-ink-3">{children}</div>
export const MenuSep = () => <div className="my-1 h-px bg-line" />

/* ---------- Checkbox ---------- */
export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={cx(
        'flex size-4 shrink-0 items-center justify-center rounded-[3px] transition-colors',
        checked ? 'bg-accent text-white' : 'border-[1.5px] border-ink-3 hover:bg-hover',
      )}
    >
      {checked && <Check size={12} strokeWidth={3} />}
    </button>
  )
}

/* ---------- Barra de progresso ---------- */
export function Progress({ value, color = 'blue', height = 6 }: { value: number; color?: TagColor; height?: number }) {
  const v = Math.max(0, Math.min(100, value))
  const over = value > 100
  return (
    <div className="w-full overflow-hidden rounded-full bg-hover" style={{ height }}>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${v}%`, background: over ? 'var(--neg)' : dotColor(color) }}
      />
    </div>
  )
}

/* ---------- Seletor de cor ---------- */
export function ColorList({ value, onChange }: { value: TagColor; onChange: (c: TagColor) => void }) {
  return (
    <div className="p-1">
      <MenuLabel>Cor</MenuLabel>
      {TAG_COLORS.map((c) => (
        <MenuItem
          key={c}
          onClick={() => onChange(c)}
          icon={<span className="size-4 rounded-[3px] border border-line" style={{ background: `var(--tag-${c}-bg)` }} />}
          right={value === c ? <Check size={14} /> : null}
        >
          {COLOR_LABEL[c]}
        </MenuItem>
      ))}
    </div>
  )
}

/* ---------- Seletor de emoji (com busca) ---------- */
export function EmojiGrid({ onPick }: { onPick: (e: string) => void }) {
  const [q, setQ] = useState('')
  const typed = extractEmojis(q)
  const results = searchEmojis(q)
  const searching = q.trim().length > 0
  const first = typed[0] ?? results[0]?.emoji

  const cell = (e: string, key: string, title?: string) => (
    <button key={key} title={title} onClick={() => onPick(e)} className="flex size-8 items-center justify-center rounded text-[20px] hover:bg-hover">
      {e}
    </button>
  )

  return (
    <div>
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Search size={14} className="shrink-0 text-ink-3" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && first) {
              e.preventDefault()
              onPick(first)
            }
          }}
          placeholder="Buscar ícone… (ex.: carro, pet, viagem)"
          className="ghost-input text-sm"
          aria-label="Buscar ícone"
        />
        {q && (
          <button onClick={() => setQ('')} className="text-ink-3 hover:text-ink" aria-label="Limpar busca">
            <X size={14} />
          </button>
        )}
      </div>

      <div className="max-h-72 overflow-y-auto p-2">
        {typed.length > 0 && (
          <>
            <MenuLabel>Usar o emoji digitado</MenuLabel>
            <div className="grid grid-cols-8 gap-0.5">{typed.map((e, i) => cell(e, 't' + i))}</div>
          </>
        )}

        {searching ? (
          results.length > 0 ? (
            <>
              <MenuLabel>Resultados</MenuLabel>
              <div className="grid grid-cols-8 gap-0.5">{results.map((r) => cell(r.emoji, r.group + r.emoji, r.keywords))}</div>
            </>
          ) : (
            typed.length === 0 && (
              <p className="px-2 py-4 text-center text-xs leading-relaxed text-ink-3">
                Nada encontrado para “{q}”.
                <br />
                Dica: aperte <kbd className="rounded border border-line-2 px-1">Win</kbd> + <kbd className="rounded border border-line-2 px-1">.</kbd> para abrir os emojis do Windows e colar aqui.
              </p>
            )
          )
        ) : (
          EMOJI_GROUPS.map((g) => (
            <div key={g}>
              <MenuLabel>{g}</MenuLabel>
              <div className="grid grid-cols-8 gap-0.5">
                {results.filter((r) => r.group === g).map((r) => cell(r.emoji, g + r.emoji, r.keywords))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export function EmojiButton({ value, onChange, size = 'md' }: { value: string; onChange: (e: string) => void; size?: 'md' | 'lg' | 'xl' }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)
  const s = size === 'xl' ? 'size-[78px] text-[64px]' : size === 'lg' ? 'size-10 text-[28px]' : 'size-7 text-lg'
  return (
    <>
      <button ref={setAnchor} onClick={() => setOpen((o) => !o)} className={cx('flex shrink-0 items-center justify-center rounded-md leading-none hover:bg-hover', s)} aria-label="Alterar ícone">
        {value}
      </button>
      <Popover anchor={anchor} open={open} onClose={() => setOpen(false)} width={300}>
        <EmojiGrid
          onPick={(e) => {
            onChange(e)
            setOpen(false)
          }}
        />
      </Popover>
    </>
  )
}

/* ---------- Campo de data ---------- */
/**
 * Campo de data que aceita digitar o dia, o mês e o ano aos poucos.
 * Enquanto a data está pela metade (ex.: só o dia), o navegador devolve um valor vazio:
 * guardamos o rascunho aqui e só avisamos (onChange) quando a data fica completa.
 * Sem isso, o React voltava o campo para a data antiga a cada tecla.
 */
export function DateInput({ value, onChange, className, ...rest }: { value: string; onChange: (iso: string) => void; className?: string; 'aria-label'?: string }) {
  const [draft, setDraft] = useState(value)
  // A data mudou por fora (ex.: o atalho preencheu): mostra a nova
  const [prev, setPrev] = useState(value)
  if (value !== prev) {
    setPrev(value)
    setDraft(value)
  }
  return (
    <input
      type="date"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value)
        if (e.target.value) onChange(e.target.value)
      }}
      // Saiu do campo com a data pela metade: volta para a última data completa
      onBlur={() => !draft && setDraft(value)}
      className={className}
      {...rest}
    />
  )
}

/* ---------- Modal ---------- */
export function Modal({ open, onClose, children, width = 520 }: { open: boolean; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="anim-fade fixed inset-0 z-50 flex items-start justify-center bg-black/30 px-4 pt-[12vh] dark:bg-black/50" onMouseDown={onClose}>
      <div className="anim-pop w-full rounded-lg bg-pop shadow-pop" style={{ maxWidth: width }} onMouseDown={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/* ---------- Cabeçalho de página: ícone, título, descrição e ações ---------- */
export function PageHeader({ icon, title, description, cover, actions, help }: { icon: string; title: string; description?: ReactNode; cover?: string; actions?: ReactNode; help?: TourId }) {
  return (
    <div className="anim-rise">
      {cover ? <div className="h-[22vh] max-h-56 min-h-32 w-full" style={{ background: cover }} /> : <div className="h-14 md:h-20" />}
      <div className="mx-auto w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
        <div className={cx('text-[64px] leading-none md:text-[78px]', cover && '-mt-10 md:-mt-12')}>{icon}</div>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-[32px] leading-tight font-bold tracking-tight md:text-[40px]">{title}</h1>
          {(actions || help) && (
            <div className="flex items-center gap-1.5 pb-1.5">
              {help && <HelpButton id={help} />}
              {actions}
            </div>
          )}
        </div>
        {description && <div className="mt-1.5 text-[15px] text-ink-2">{description}</div>}
      </div>
    </div>
  )
}

export function Callout({ icon, children, color = 'default' }: { icon: string; children: ReactNode; color?: TagColor }) {
  return (
    <div className="flex gap-3 rounded-md px-4 py-3.5 text-[15px]" style={{ background: color === 'default' ? 'var(--hover)' : `var(--tag-${color}-bg)` }}>
      <span className="text-xl leading-6">{icon}</span>
      <div className="min-w-0 flex-1 leading-6">{children}</div>
    </div>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between border-b border-line pb-1.5">
      <h2 className="text-[19px] font-semibold tracking-tight">{children}</h2>
      {right}
    </div>
  )
}

export function Button({ children, onClick, variant = 'ghost', icon, className }: { children?: ReactNode; onClick?: () => void; variant?: 'ghost' | 'primary' | 'outline'; icon?: ReactNode; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-sm whitespace-nowrap transition-colors',
        variant === 'primary' && 'bg-accent px-2.5 font-medium text-white hover:brightness-110',
        variant === 'ghost' && 'text-ink-2 hover:bg-hover hover:text-ink',
        variant === 'outline' && 'border border-line-2 text-ink hover:bg-hover',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}

/** Input que só confirma ao sair/Enter — evita re-render em cada tecla no estado global */
export function InlineText({ value, onCommit, placeholder, className, autoFocus }: { value: string; onCommit: (v: string) => void; placeholder?: string; className?: string; autoFocus?: boolean }) {
  const [v, setV] = useState(value)
  // Se o valor mudar por fora (ex.: desfazer), o campo acompanha — ajuste feito no render, sem efeito extra
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    setPrev(value)
    setV(value)
  }
  return (
    <input
      autoFocus={autoFocus}
      value={v}
      placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== value && onCommit(v)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') {
          setV(value)
          ;(e.target as HTMLInputElement).blur()
        }
      }}
      className={cx('ghost-input', className)}
    />
  )
}

