import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, Check, X } from 'lucide-react'
import { cx } from '../lib/cx'

/* Avisos rápidos (toasts) com "Desfazer" e janelas de confirmação no visual do app,
   no lugar das caixas nativas do navegador (alert/confirm). */

interface ToastOpts {
  undo?: () => void
  tone?: 'default' | 'success'
}
interface ConfirmOpts {
  title: string
  message?: ReactNode
  confirmLabel?: string
  danger?: boolean
}
interface Feedback {
  toast: (message: string, opts?: ToastOpts) => void
  confirm: (opts: ConfirmOpts) => Promise<boolean>
}

const Ctx = createContext<Feedback | null>(null)

interface ToastItem extends ToastOpts {
  id: number
  message: string
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [dialog, setDialog] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null)
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const value = useMemo<Feedback>(
    () => ({
      toast: (message, opts) => {
        const id = nextId.current++
        setToasts((t) => [...t.slice(-2), { id, message, ...opts }])
      },
      confirm: (opts) => new Promise<boolean>((resolve) => setDialog({ ...opts, resolve })),
    }),
    [],
  )

  const close = useCallback(
    (v: boolean) => {
      setDialog((d) => {
        d?.resolve(v)
        return null
      })
    },
    [],
  )

  return (
    <Ctx.Provider value={value}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite">
          {toasts.map((t) => (
            <Toast key={t.id} item={t} onDone={dismiss} />
          ))}
        </div>,
        document.body,
      )}
      {dialog && <ConfirmDialog opts={dialog} onClose={close} />}
    </Ctx.Provider>
  )
}

function Toast({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  // Some sozinho; com "Desfazer" fica um pouco mais na tela
  useEffect(() => {
    const t = setTimeout(() => onDone(item.id), item.undo ? 6000 : 3200)
    return () => clearTimeout(t)
  }, [item.id, item.undo, onDone])

  return (
    <div className="anim-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-lg bg-[#2b2a26] py-2.5 pr-2 pl-4 text-sm text-white shadow-pop dark:bg-[#3a3a40]" role="status">
      {item.tone === 'success' && <Check size={15} className="shrink-0 text-[#7ee2a4]" />}
      <span className="flex-1">{item.message}</span>
      {item.undo && (
        <button
          onClick={() => {
            item.undo?.()
            onDone(item.id)
          }}
          className="rounded px-2 py-1 font-medium text-[#b9b3ff] hover:bg-white/10"
        >
          Desfazer
        </button>
      )}
      <button onClick={() => onDone(item.id)} className="rounded p-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Fechar aviso">
        <X size={14} />
      </button>
    </div>
  )
}

function ConfirmDialog({ opts, onClose }: { opts: ConfirmOpts; onClose: (v: boolean) => void }) {
  const confirmRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    confirmRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose(false)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  return createPortal(
    <div className="anim-fade fixed inset-0 z-[80] flex items-center justify-center bg-black/35 px-4 dark:bg-black/55" onMouseDown={() => onClose(false)}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="anim-pop w-full max-w-sm rounded-xl bg-pop p-5 shadow-pop" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex gap-3">
          {opts.danger && (
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full" style={{ background: 'var(--tag-red-bg)', color: 'var(--neg)' }}>
              <AlertTriangle size={18} />
            </span>
          )}
          <div>
            <h2 id="confirm-title" className="font-semibold">
              {opts.title}
            </h2>
            {opts.message && <div className="mt-1 text-sm text-ink-2">{opts.message}</div>}
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={() => onClose(false)} className="h-8 rounded-md px-3 text-sm text-ink-2 hover:bg-hover">
            Cancelar
          </button>
          <button ref={confirmRef} onClick={() => onClose(true)} className={cx('h-8 rounded-md px-4 text-sm font-medium text-white', opts.danger ? 'bg-neg hover:brightness-110' : 'bg-accent hover:brightness-110')}>
            {opts.confirmLabel ?? 'Confirmar'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// oxlint-disable-next-line react/only-export-components
export function useFeedback() {
  const f = useContext(Ctx)
  if (!f) throw new Error('useFeedback fora do FeedbackProvider')
  return f
}
