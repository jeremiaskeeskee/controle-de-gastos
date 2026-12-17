import { Download, LogOut } from 'lucide-react'
import { useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { useUI } from '../lib/ui-context'
import { DIAS_GRATIS } from '../lib/acesso'
import { EscolhaPlanos } from '../components/EscolhaPlanos'

/**
 * Aparece no lugar do app quando o teste grátis acabou e a conta não tem plano.
 * Nada é apagado: a pessoa vê os planos e ainda pode baixar tudo o que lançou.
 */
export function AcessoEncerrado() {
  const { state } = useStore()
  const { signOut } = useAuth()
  const ui = useUI()
  const nome = state.settings.name.trim().split(' ')[0]
  const n = state.transactions.length

  const baixar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `caderno-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-10">
      <div className="anim-rise mx-auto w-full max-w-[860px]">
        <div className="flex items-center justify-center gap-2 font-bold">
          <span className="bg-brand flex size-7 items-center justify-center rounded-md text-sm text-white">C</span> Caderno
        </div>
        <div className="mx-auto mt-8 max-w-[580px] text-center">
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight md:text-[34px]">Seus {DIAS_GRATIS} dias grátis terminaram</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
            {nome ? `${nome}, seu` : 'Seu'} caderno continua aqui do jeito que você deixou: {n} {n === 1 ? 'transação' : 'transações'} e {state.goals.length}{' '}
            {state.goals.length === 1 ? 'meta' : 'metas'}. Escolha um plano para voltar a usar.
          </p>
          <p className="mt-2 text-sm text-ink-3">O pagamento pelo app abre em breve. Enquanto isso, você pode baixar seus dados aqui embaixo.</p>
        </div>

        <div className="mt-8">
          <EscolhaPlanos />
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-sm">
          <button type="button" onClick={baixar} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line-2 px-4 font-medium hover:bg-hover">
            <Download size={16} /> Baixar meus dados
          </button>
          <button type="button" onClick={() => void signOut()} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-ink-2 hover:bg-hover hover:text-ink">
            <LogOut size={16} /> Sair
          </button>
        </div>
        <p className="mt-4 text-center text-xs text-ink-3">
          Dúvidas? Veja a{' '}
          <button type="button" onClick={() => ui.go('help')} className="underline hover:text-ink">
            Ajuda
          </button>
          .
        </p>
      </div>
    </div>
  )
}
