import { useState } from 'react'
import { ArrowRight, Sparkles, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/cloud'
import { emptyState } from '../lib/seed'
import { useFeedback } from './feedback'
import { cx } from '../lib/cx'

/** Primeira visita: a pessoa escolhe começar do zero ou explorar com dados de exemplo */
export function Welcome() {
  const { state, finishOnboarding } = useStore()
  // Já vem preenchido com o nome da conta Google (dá para trocar)
  const [name, setName] = useState(state.settings.name)
  const [choice, setChoice] = useState<'empty' | 'demo'>('empty')

  const features = [
    ['🧾', 'Transações em tabela, quadro e calendário'],
    ['🔁', 'Contas fixas e compras parceladas automáticas'],
    ['🎯', 'Orçamento por categoria e metas de economia'],
    ['☁️', 'Tudo salvo na sua conta, em qualquer aparelho'],
  ]

  return (
    <div className="flex min-h-full items-center justify-center overflow-y-auto px-5 py-12" style={{ background: 'var(--cover)' }}>
      <div className="anim-rise w-full max-w-lg rounded-2xl bg-pop p-7 shadow-pop sm:p-9">
        <div className="flex items-center gap-3">
          <img src="./favicon.svg" alt="" className="size-11" />
          <div>
            <div className="text-xs font-medium tracking-wide text-ink-3 uppercase">Bem-vindo ao</div>
            <h1 className="text-2xl font-bold tracking-tight">Caderno</h1>
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-ink-2">Um jeito organizado e bonito de acompanhar para onde vai o seu dinheiro.</p>

        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {features.map(([icon, text]) => (
            <li key={text} className="flex items-start gap-2 rounded-lg bg-hover px-3 py-2 text-sm">
              <span>{icon}</span>
              <span className="text-ink-2">{text}</span>
            </li>
          ))}
        </ul>

        <form
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault()
            finishOnboarding(choice, name)
          }}
        >
          <label className="block text-sm font-medium" htmlFor="welcome-name">
            Como podemos te chamar?
          </label>
          <input
            id="welcome-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Seu nome (opcional)"
            className="ghost-input mt-1.5 rounded-lg border border-line-2 px-3 py-2 text-[15px] focus:border-accent"
          />

          <fieldset className="mt-5">
            <legend className="text-sm font-medium">Como quer começar?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <Choice active={choice === 'empty'} onClick={() => setChoice('empty')} icon="✨" title="Começar do zero" desc="Caderno em branco, com categorias prontas." />
              <Choice active={choice === 'demo'} onClick={() => setChoice('demo')} icon="👀" title="Ver um exemplo" desc="Dados fictícios para explorar. Dá para limpar depois." />
            </div>
          </fieldset>

          <button type="submit" className="mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-accent text-sm font-medium text-white hover:brightness-110">
            {choice === 'empty' ? 'Criar meu caderno' : 'Explorar o exemplo'} <ArrowRight size={16} />
          </button>
        </form>
      </div>
    </div>
  )
}

function Choice({ active, onClick, icon, title, desc }: { active: boolean; onClick: () => void; icon: string; title: string; desc: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cx('rounded-lg border p-3 text-left transition', active ? 'border-accent bg-accent-soft ring-1 ring-accent' : 'border-line-2 hover:bg-hover')}
    >
      <div className="text-lg">{icon}</div>
      <div className="mt-1 text-sm font-medium">{title}</div>
      <div className="mt-0.5 text-xs text-ink-2">{desc}</div>
    </button>
  )
}

/** Faixa no topo enquanto o app mostra dados de exemplo */
export function DemoBanner() {
  const { state, replace, setSettings } = useStore()
  const { confirm, toast } = useFeedback()
  const { guest, exitGuest } = useAuth()

  if (guest || !supabase)
    return (
      <div className="flex items-center gap-2 border-b border-line bg-accent-soft px-4 py-1.5 text-[13px] print:hidden">
        <Sparkles size={14} className="shrink-0 text-accent" />
        <span className="min-w-0 flex-1 truncate text-ink-2">
          <strong className="font-medium text-ink">Modo demonstração</strong> · dados de exemplo, nada é salvo.
        </span>
        {supabase && (
          <button onClick={exitGuest} className="shrink-0 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:brightness-110">
            Criar minha conta
          </button>
        )}
      </div>
    )

  const clear = async () => {
    const ok = await confirm({
      title: 'Começar com o caderno em branco?',
      message: 'Os dados de exemplo serão apagados. Suas categorias padrão continuam.',
      confirmLabel: 'Começar do zero',
    })
    if (!ok) return
    replace(emptyState(state.settings))
    toast('Pronto! Seu caderno está em branco.', { tone: 'success' })
  }

  return (
    <div className="flex items-center gap-2 border-b border-line bg-accent-soft px-4 py-1.5 text-[13px] print:hidden">
      <Sparkles size={14} className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1 truncate text-ink-2">
        Você está vendo <strong className="font-medium text-ink">dados de exemplo</strong>.
      </span>
      <button onClick={clear} className="shrink-0 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-white hover:brightness-110">
        Começar do zero
      </button>
      <button onClick={() => setSettings({ demo: false })} className="shrink-0 rounded p-1 text-ink-3 hover:bg-hover hover:text-ink" aria-label="Manter os dados de exemplo e esconder o aviso" title="Esconder aviso">
        <X size={14} />
      </button>
    </div>
  )
}
