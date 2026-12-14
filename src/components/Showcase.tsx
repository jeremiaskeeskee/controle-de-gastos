import { useEffect, useState } from 'react'
import { CreditCard, PenLine, Target } from 'lucide-react'
import { cx } from '../lib/cx'

/*
 * Apresentação do Caderno na tela de entrada: o que o app faz, com uma prévia
 * das telas de verdade (valores de exemplo). Tudo aqui é só ilustração, sem dados reais.
 */

// Frases que a prévia "digita" e o que o Caderno entende de cada uma
const PHRASES = [
  { text: 'mercado 45 pix ontem', chips: ['− R$ 45,00', '🛒 Mercado', 'Ontem', 'Pix'] },
  { text: 'uber 23,50 crédito', chips: ['− R$ 23,50', '🚗 Transporte', 'Hoje', 'Cartão de crédito'] },
  { text: 'tênis 600 em 3x', chips: ['3x de R$ 200,00', '👟 Compras', 'Hoje', 'Parcelado'] },
  { text: '+ salário 4.200', chips: ['+ R$ 4.200,00', '💼 Salário', 'Hoje', 'Receita'] },
]

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Digita uma frase por vez e mostra o que o app entendeu dela */
function useTyping() {
  const [index, setIndex] = useState(0)
  const [typed, setTyped] = useState(() => (reducedMotion() ? PHRASES[0].text.length : 0))
  const phrase = PHRASES[index]
  const done = typed >= phrase.text.length

  useEffect(() => {
    const still = reducedMotion()
    const id = setTimeout(
      () => {
        if (!done) setTyped((n) => n + 1)
        else {
          setIndex((i) => (i + 1) % PHRASES.length)
          setTyped(still ? 99 : 0)
        }
      },
      done ? 2600 : 70,
    )
    return () => clearTimeout(id)
  }, [done, typed])

  return { phrase, text: phrase.text.slice(0, typed), done }
}

function PhraseDemo() {
  const { phrase, text, done } = useTyping()
  return (
    <div className="rounded-xl border border-line bg-card p-3.5 shadow-pop">
      <div className="flex items-center gap-2 rounded-lg border border-accent/50 bg-page px-3 py-2 text-[15px]">
        <PenLine size={15} className="shrink-0 text-accent" />
        <span className="min-w-0 truncate">
          {text}
          <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 animate-pulse bg-accent motion-reduce:hidden" />
        </span>
      </div>
      <div className="mt-2.5 flex min-h-[26px] flex-wrap gap-1.5" aria-hidden="true">
        {done &&
          phrase.chips.map((c, i) => (
            <span
              key={phrase.text + c}
              className={cx('anim-rise rounded-md px-2 py-0.5 text-xs font-medium', i === 0 ? (c.startsWith('+') ? 'text-pos' : 'text-ink') : 'text-ink-2')}
              style={{ background: i === 0 ? 'var(--accent-soft)' : 'var(--hover)', animationDelay: `${i * 70}ms` }}
            >
              {c}
            </span>
          ))}
      </div>
    </div>
  )
}

/** Mini "para onde foi o dinheiro": barras finas, rótulos em texto normal */
const SPENDING = [
  { emoji: '🏠', name: 'Moradia', pct: 48, color: 'orange' },
  { emoji: '🛒', name: 'Mercado', pct: 21, color: 'green' },
  { emoji: '🎬', name: 'Lazer', pct: 9, color: 'purple' },
]

function Preview() {
  return (
    <div className="relative grid w-full max-w-[620px] grid-cols-2 gap-3" aria-hidden="true">
      <div className="col-span-2">
        <PhraseDemo />
      </div>

      <div className="rounded-xl border border-line p-3.5 shadow-pop" style={{ background: 'var(--tag-green-bg)' }}>
        <div className="text-xs text-ink-2">Hoje você ainda pode gastar</div>
        <div className="tnum mt-0.5 text-2xl font-bold tracking-tight text-pos">R$ 84,20</div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/10">
          <div className="h-full w-[62%] rounded-full bg-pos" />
        </div>
        <div className="mt-1.5 text-[11px] text-ink-3">Faltam 17 dias no mês</div>
      </div>

      <div className="rounded-xl border border-line bg-card p-3.5 shadow-pop">
        <div className="flex items-center gap-1.5 text-xs text-ink-2">
          <CreditCard size={13} /> Fatura de janeiro
        </div>
        <div className="tnum mt-0.5 text-2xl font-bold tracking-tight">R$ 712,70</div>
        <div className="mt-2 inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-medium" style={{ background: 'var(--tag-orange-bg)', color: 'var(--tag-orange-fg)' }}>
          Fecha dia 3 · vence dia 10
        </div>
      </div>

      <div className="rounded-xl border border-line bg-card p-3.5 shadow-pop">
        <div className="text-xs text-ink-2">Para onde foi o dinheiro</div>
        <ul className="mt-2 space-y-2">
          {SPENDING.map((s) => (
            <li key={s.name} className="text-xs">
              <div className="flex justify-between">
                <span>
                  {s.emoji} {s.name}
                </span>
                <span className="tnum text-ink-2">{s.pct}%</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-hover">
                <div className="h-full rounded-full" style={{ width: `${s.pct * 2}%`, background: `var(--tag-${s.color}-dot)` }} />
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-xl border border-line bg-card p-3.5 shadow-pop">
        <div className="flex items-center gap-1.5 text-xs text-ink-2">
          <Target size={13} /> Meta: viagem
        </div>
        <div className="mt-0.5 flex items-baseline gap-1.5">
          <span className="tnum text-2xl font-bold tracking-tight">39%</span>
          <span className="tnum text-xs text-ink-3">R$ 3.150 de R$ 8.000</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-hover">
          <div className="h-full w-[39%] rounded-full bg-accent" />
        </div>
        <div className="mt-1.5 text-[11px] text-pos">Cortando 30% do delivery: 4 meses antes</div>
      </div>
    </div>
  )
}

const FEATURES = [
  { icon: '✍️', title: 'Anote em segundos', text: 'Escreva “mercado 45 pix” e pronto.' },
  { icon: '📅', title: 'Saiba o limite do dia', text: 'Quanto ainda dá para gastar hoje.' },
  { icon: '💳', title: 'Cartão sob controle', text: 'Faturas, parcelas e vencimentos.' },
]

/** Lado esquerdo da tela de entrada (no celular, aparece em cima do formulário) */
export function Showcase() {
  return (
    <section className="min-w-0">
      <div className="flex items-center gap-2">
        <img src="./favicon.svg" alt="" className="size-8" />
        <span className="text-lg font-bold tracking-tight">Caderno</span>
        {/* No celular o formulário fica lá embaixo: atalho para quem já tem conta */}
        <a
          href="#entrar"
          onClick={(e) => {
            e.preventDefault()
            document.getElementById('entrar')?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' })
          }}
          className="ml-auto rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-white hover:brightness-110 lg:hidden"
        >
          Entrar
        </a>
      </div>

      <h1 className="mt-6 max-w-[620px] text-[30px] leading-[1.12] font-bold tracking-tight sm:text-[40px] lg:mt-5 lg:text-[42px]">
        Saiba para onde vai seu dinheiro e <span className="text-accent">quanto ainda pode gastar hoje</span>.
      </h1>
      <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-ink-2 sm:text-base">
        Um caderno de finanças simples: anote gastos escrevendo uma frase, acompanhe a fatura do cartão, crie orçamentos e veja suas metas avançarem.
      </p>

      <ul className="mt-6 grid max-w-[620px] gap-1.5 sm:grid-cols-3 sm:gap-2.5 lg:mt-5">
        {FEATURES.map((f) => (
          <li key={f.title} className="flex items-center gap-2.5 rounded-lg bg-pop/60 px-2.5 py-2 sm:block sm:p-3">
            <span className="text-lg leading-none sm:text-xl">{f.icon}</span>
            <span className="block">
              <span className="block text-sm font-semibold sm:mt-2">{f.title}</span>
              <span className="hidden text-xs leading-snug text-ink-2 sm:block">{f.text}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* No celular a prévia completa ficaria longa demais: só o exemplo da frase */}
      <div className="mt-6 sm:hidden" aria-hidden="true">
        <PhraseDemo />
      </div>
      <div className="mt-8 hidden sm:block lg:mt-6">
        <Preview />
      </div>
    </section>
  )
}
