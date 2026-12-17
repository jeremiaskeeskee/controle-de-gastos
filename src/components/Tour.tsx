import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleHelp, X } from 'lucide-react'
import { TOURS, markTourSeen, takeRequestedTour, tourSeen, type TourId } from '../lib/tours'
import { cx } from '../lib/cx'

/** Acha o elemento marcado com data-tour que está de fato visível na tela */
function findTarget(name: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)) {
    const r = el.getBoundingClientRect()
    // Largura zero = escondido; fora da tela na horizontal = menu lateral fechado no celular
    if (r.width > 0 && r.height > 0 && r.right > 0 && r.left < window.innerWidth) return el
  }
  return null
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const GAP = 12 // distância entre o elemento iluminado e o balão
const PAD = 6 // folga da "luz" em volta do elemento

/**
 * Passeio guiado: escurece a tela, ilumina um elemento por vez e mostra um balão com a dica.
 * Teclado: → e ← trocam de passo, Esc fecha.
 */
export function Tour({ id, onClose }: { id: TourId; onClose: () => void }) {
  // Só os passos cujo elemento existe agora (ex.: sem cartão, o passo do cartão some)
  const steps = useMemo(() => TOURS[id].filter((s) => !s.target || findTarget(s.target)), [id])
  const [i, setI] = useState(0)
  // Posição do elemento iluminado, guardada junto com o nome dele (passo sem elemento = balão no meio)
  const [hit, setHit] = useState<{ target: string; rect: DOMRect } | null>(null)
  const [boxH, setBoxH] = useState(160)
  // Quem tinha o foco antes de abrir (o botão "Como usar"), guardado antes do passeio mexer no foco
  const [before] = useState(() => document.activeElement as HTMLElement | null)
  const box = useRef<HTMLDivElement>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)
  const step = steps[i]
  const last = i === steps.length - 1
  const rect = hit && step?.target === hit.target ? hit.rect : null
  const centered = rect === null

  // Rola até o elemento do passo e acompanha a posição dele (rolagem, tamanho da janela)
  useLayoutEffect(() => {
    const target = step?.target
    const el = target ? findTarget(target) : null
    if (!target || !el) return
    el.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' })
    const update = () => setHit({ target, rect: el.getBoundingClientRect() })
    update()
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
      ro.disconnect()
    }
  }, [step])

  // Mede o balão para saber se cabe embaixo ou em cima do elemento
  useLayoutEffect(() => {
    if (box.current) setBoxH(box.current.offsetHeight)
  }, [i, centered])

  // Foco no botão "Próximo" a cada passo; ao fechar, volta para onde estava (o botão "Como usar")
  useEffect(() => {
    nextBtn.current?.focus({ preventScroll: true })
  }, [i])
  useEffect(() => () => before?.focus({ preventScroll: true }), [before])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Fecha só o passeio, não painéis que estejam por trás
        e.stopPropagation()
        onClose()
      } else if (e.key === 'ArrowRight') setI((n) => Math.min(n + 1, steps.length - 1))
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(n - 1, 0))
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose, steps.length])

  if (!step) return null

  // Posição do balão: embaixo do elemento; se não couber, em cima; se nada couber, no rodapé da tela
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(340, vw - 24)
  let pos: React.CSSProperties
  if (rect) {
    const below = rect.bottom + PAD + GAP
    const above = rect.top - PAD - GAP - boxH
    const top = below + boxH <= vh - 12 ? below : above >= 12 ? above : vh - boxH - 12
    const left = Math.min(Math.max(12, rect.left + rect.width / 2 - width / 2), vw - width - 12)
    pos = { top, left, width }
  } else {
    pos = { top: Math.max(12, (vh - boxH) / 2), left: (vw - width) / 2, width }
  }

  return createPortal(
    <div className="fixed inset-0 z-[90]">
      {/* Fundo escuro: bloqueia cliques na página enquanto o passeio está aberto */}
      <div className={cx('absolute inset-0', centered && 'anim-fade bg-black/55')} />
      {rect && (
        <div
          className="pointer-events-none absolute rounded-lg ring-2 ring-accent transition-all duration-200 motion-reduce:transition-none"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
          }}
        />
      )}

      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className="anim-rise absolute rounded-lg border border-line bg-pop p-4 shadow-pop transition-[top,left] duration-200 motion-reduce:transition-none"
        style={pos}
      >
        <div className="flex items-start gap-2">
          <h2 id="tour-title" className="flex-1 font-semibold">
            {step.title}
          </h2>
          <button onClick={onClose} className="-mt-1 -mr-1 rounded p-1 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Fechar ajuda">
            <X size={15} />
          </button>
        </div>
        <p id="tour-text" className="mt-1 text-sm leading-relaxed text-ink-2" aria-live="polite">
          {step.text}
        </p>

        <div className="mt-4 flex items-center gap-2">
          {/* Bolinhas de progresso */}
          <div className="flex flex-1 items-center gap-1" aria-label={`Passo ${i + 1} de ${steps.length}`}>
            {steps.map((s, n) => (
              <span key={s.title} className={cx('h-1.5 rounded-full transition-all', n === i ? 'w-4 bg-accent' : 'w-1.5 bg-line-2')} />
            ))}
          </div>
          {i > 0 ? (
            <button onClick={() => setI(i - 1)} className="rounded-md px-2.5 py-1.5 text-sm text-ink-2 hover:bg-hover hover:text-ink">
              Voltar
            </button>
          ) : (
            <button onClick={onClose} className="rounded-md px-2.5 py-1.5 text-sm text-ink-2 hover:bg-hover hover:text-ink">
              Pular
            </button>
          )}
          <button ref={nextBtn} onClick={() => (last ? onClose() : setI(i + 1))} className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white hover:brightness-110">
            {last ? 'Entendi' : 'Próximo'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** Botão "Como usar" do cabeçalho. A bolinha avisa que a página tem ajuda que a pessoa ainda não viu. */
export function HelpButton({ id }: { id: TourId }) {
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(() => tourSeen(id))
  // Veio da página Ajuda pedindo este passeio: começa sozinho, depois que a página terminar de aparecer
  useEffect(() => {
    // Sem limpar o tempo de propósito: no modo de desenvolvimento o React roda o efeito duas vezes,
    // e o pedido só pode ser lido uma vez
    if (takeRequestedTour(id)) window.setTimeout(() => setOpen(true), 450)
  }, [id])
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative inline-flex h-7 items-center gap-1.5 rounded-md border border-line-2 px-2 text-sm text-ink-2 hover:bg-hover hover:text-ink"
        title="Ver como esta página funciona"
      >
        <CircleHelp size={15} /> Como usar
        {!seen && <span className="absolute -top-1 -right-1 size-2.5 rounded-full bg-accent ring-2 ring-page" aria-hidden="true" />}
      </button>
      {open && (
        <Tour
          id={id}
          onClose={() => {
            setOpen(false)
            markTourSeen(id)
            setSeen(true)
          }}
        />
      )}
    </>
  )
}
