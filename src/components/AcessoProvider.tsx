import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import { useIsAdmin } from '../lib/admin'
import { buscarAssinatura, simulacaoDev, situacaoAcesso, type Acesso, type Assinatura } from '../lib/acesso'

interface AcessoCtx {
  /** teste grátis, plano, encerrado ou livre (demonstração / servidor ainda não respondeu) */
  acesso: Acesso
  /** true, false, ou null enquanto pergunta ao banco */
  admin: boolean | null
}

const Ctx = createContext<AcessoCtx>({ acesso: { tipo: 'livre' }, admin: false })

/** Busca uma vez a assinatura da conta logada e deixa a situação disponível para o app todo */
export function AcessoProvider({ children }: { children: ReactNode }) {
  const { user, guest } = useAuth()
  const admin = useIsAdmin()
  const userId = !guest && user ? user.id : null
  // O acesso só muda de um dia para o outro: a hora de abertura do app basta
  const [agora] = useState(() => new Date())
  const [lida, setLida] = useState<{ userId: string; assinatura: Assinatura | null } | null>(null)

  useEffect(() => {
    if (!userId) return
    let ativo = true
    void buscarAssinatura(userId).then((assinatura) => ativo && setLida({ userId, assinatura }))
    return () => {
      ativo = false
    }
  }, [userId])

  // Só no computador de quem programa a simulação vale também no modo demonstração
  const assinatura = simulacaoDev(agora) ?? (userId && lida?.userId === userId ? lida.assinatura : null)
  // Compara pelo conteúdo: a simulação cria um objeto novo a cada desenho da tela
  const chave = JSON.stringify(assinatura)
  const acesso = useMemo(() => situacaoAcesso(JSON.parse(chave) as Assinatura | null, agora), [chave, agora])
  const valor = useMemo(() => ({ acesso, admin }), [acesso, admin])
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

// oxlint-disable-next-line react/only-export-components
export const useAcesso = () => useContext(Ctx)
