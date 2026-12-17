import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ExternalLink, Loader2, RefreshCw, Search } from 'lucide-react'
import { definirAcesso, LIMITES, listarContas, obterUso, PAINEL_VERCEL, painelSupabase, useIsAdmin, type ContaAdmin, type UsoAdmin } from '../lib/admin'
import { DIAS_GRATIS, nomePlano, PLANOS, situacaoAcesso, type Acesso, type PlanoId } from '../lib/acesso'
import { money } from '../lib/format'
import { cx } from '../lib/cx'
import { Modal, PageHeader } from '../components/ui'
import { useFeedback } from '../components/feedback'

/*
 * Painel do admin: quanto o app fatura, quem criou conta e até quando cada um pode usar.
 * Mostra só dados da conta e quantidades: os gastos de cada pessoa continuam privados.
 */

/** "Sem prazo" é guardado como uma data bem distante */
const SEM_PRAZO = '2099-12-31'
const DIA = 86_400_000

type Filtro = 'todas' | 'teste' | 'liberadas' | 'encerradas'
type CorSelo = 'blue' | 'green' | 'purple' | 'red' | 'gray'

/** Cor de cada plano nos gráficos (a mesma no claro e no escuro) */
const COR_PLANO: Record<PlanoId, string> = { basico: 'var(--tag-blue-dot)', completo: 'var(--accent)' }

const situacao = (c: ContaAdmin, agora: Date): Acesso =>
  situacaoAcesso({ inicio_teste: c.inicio_teste ?? c.criada_em.slice(0, 10), pago_ate: c.pago_ate, plano: c.plano }, agora)

const grupo = (a: Acesso): Filtro => (a.tipo === 'pago' ? 'liberadas' : a.tipo === 'encerrado' ? 'encerradas' : 'teste')

const dataCurta = (d: Date | string) => new Date(d).toLocaleDateString('pt-BR')

/** 'AAAA-MM-DD' de uma data, no horário local */
const paraData = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function seloDaConta(c: ContaAdmin, a: Acesso): [CorSelo, string] {
  if (a.tipo === 'pago') {
    const ate = c.pago_ate === SEM_PRAZO ? 'sem prazo' : `até ${dataCurta(a.ate)}`
    return c.cortesia ? ['green', `Liberado ${ate}`] : ['purple', `Pagando ${ate}`]
  }
  if (a.tipo === 'encerrado') return ['red', 'Teste encerrado']
  if (a.tipo === 'teste') return ['blue', a.diasRestantes <= 1 ? 'Teste: último dia' : `Teste: faltam ${a.diasRestantes} dias`]
  return ['gray', 'Sem informação']
}

/** "hoje", "ontem", "há 5 dias" */
function haQuanto(iso: string | null, agora: Date) {
  if (!iso) return 'nunca'
  const dias = Math.round((new Date(agora.toDateString()).getTime() - new Date(new Date(iso).toDateString()).getTime()) / DIA)
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`
}

/** 18 KB, 1,2 MB, 38 MB */
function tamanhoLegivel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  const mb = kb / 1024
  return `${mb.toLocaleString('pt-BR', { maximumFractionDigits: mb < 10 ? 1 : 0 })} MB`
}

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

interface LinhaPlano {
  plano: (typeof PLANOS)[number]
  mensais: number
  anuais: number
  /** quanto entra por mês: mensal cheio + anual dividido por 12 */
  porMes: number
}

/** Quem está pagando de verdade (não conta quem você liberou de graça), separado por plano */
function faturamento(itens: { conta: ContaAdmin; acesso: Acesso }[]): LinhaPlano[] {
  return PLANOS.map((plano) => {
    const pagantes = itens.filter(({ conta, acesso }) => acesso.tipo === 'pago' && !conta.cortesia && conta.plano === plano.id)
    const anuais = pagantes.filter(({ conta }) => conta.periodo === 'anual').length
    const mensais = pagantes.length - anuais
    return { plano, mensais, anuais, porMes: mensais * plano.mensal + (anuais * plano.anual) / 12 }
  })
}

/* ------------------------------------------------------------------ pecinhas visuais */

const Cartao = ({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) => (
  <div className={cx('rounded-xl border border-line bg-card p-4 shadow-card', className)} style={style}>
    {children}
  </div>
)

const Selo = ({ cor = 'gray', children }: { cor?: CorSelo; children: ReactNode }) => (
  <span className="inline-flex items-center rounded px-1.5 py-0.5 text-xs font-medium" style={{ background: `var(--tag-${cor}-bg)`, color: `var(--tag-${cor}-fg)` }}>
    {children}
  </span>
)

const TituloSecao = ({ children }: { children: ReactNode }) => <h2 className="mb-1 border-b border-line pb-1.5 text-[19px] font-semibold tracking-tight">{children}</h2>

const botaoSecundario = 'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-line-2 px-3 text-sm font-medium text-ink hover:bg-hover disabled:opacity-50'

/* ------------------------------------------------------------------ página */

export function Admin() {
  const admin = useIsAdmin()

  if (admin === null) {
    return (
      <>
        <PageHeader icon="🛡️" title="Painel do admin" />
        <p className="mx-auto mt-8 flex w-full max-w-[1100px] items-center gap-2 px-5 text-sm text-ink-2 sm:px-10 xl:px-24">
          <Loader2 size={16} className="animate-spin" /> Conferindo o acesso…
        </p>
      </>
    )
  }
  if (!admin) {
    return (
      <>
        <PageHeader icon="🛡️" title="Painel do admin" />
        <div className="mx-auto mt-8 w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
          <p className="rounded-lg bg-hover px-4 py-3.5 text-[15px] text-ink-2">Esta página é só para quem administra o Caderno.</p>
        </div>
      </>
    )
  }
  return <Painel />
}

function Painel() {
  const [contas, setContas] = useState<ContaAdmin[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [editando, setEditando] = useState<ContaAdmin | null>(null)
  const [uso, setUso] = useState<UsoAdmin | null>(null)
  // A hora de referência muda a cada carregamento da lista
  const [agora, setAgora] = useState(() => new Date())

  const carregar = useCallback(() => {
    listarContas()
      .then((lista) => {
        setErro(null)
        setAgora(new Date())
        setContas(lista)
      })
      .catch((e: Error) => setErro(e.message))
    void obterUso().then(setUso)
  }, [])
  useEffect(carregar, [carregar])

  const comSituacao = useMemo(() => (contas ?? []).map((c) => ({ conta: c, acesso: situacao(c, agora) })), [contas, agora])
  const contagem = useMemo(() => {
    const n = { todas: comSituacao.length, teste: 0, liberadas: 0, encerradas: 0 }
    for (const { acesso } of comSituacao) n[grupo(acesso)]++
    return n
  }, [comSituacao])

  const novas7d = comSituacao.filter(({ conta }) => agora.getTime() - new Date(conta.criada_em).getTime() < 7 * DIA).length
  const acabamNaSemana = comSituacao.filter(({ acesso }) => acesso.tipo === 'teste' && acesso.diasRestantes <= 7).length
  const fat = useMemo(() => faturamento(comSituacao), [comSituacao])
  const pagantes = fat.reduce((t, l) => t + l.mensais + l.anuais, 0)
  const totalMes = fat.reduce((t, l) => t + l.porMes, 0)
  const deGraca = comSituacao.filter(({ conta, acesso }) => acesso.tipo === 'pago' && conta.cortesia).length
  const detalhe: Record<Filtro, string | null> = {
    todas: novas7d ? `+${novas7d} nos últimos 7 dias` : null,
    teste: acabamNaSemana ? `${acabamNaSemana} ${acabamNaSemana === 1 ? 'termina' : 'terminam'} em até 7 dias` : null,
    liberadas: pagantes || deGraca ? `${pagantes} pagando · ${deGraca} de graça` : null,
    encerradas: null,
  }
  const mediaPorConta = contas?.length ? contas.reduce((t, c) => t + c.tamanho, 0) / contas.length : 0

  const termo = normalizar(busca)
  const visiveis = comSituacao.filter(
    ({ conta, acesso }) => (filtro === 'todas' || grupo(acesso) === filtro) && (!termo || normalizar(`${conta.nome ?? ''} ${conta.email}`).includes(termo)),
  )

  const quadros: [Filtro, string][] = [
    ['todas', 'Contas'],
    ['teste', 'Em teste'],
    ['liberadas', 'Com acesso'],
    ['encerradas', 'Teste encerrado'],
  ]

  return (
    <>
      <PageHeader
        icon="🛡️"
        title="Painel do admin"
        description="Quanto o app fatura, quem criou conta e até quando cada um pode usar. Os gastos de cada pessoa continuam visíveis só para ela: aqui aparecem apenas as quantidades."
        actions={
          <button type="button" onClick={carregar} className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line-2 px-2 text-sm text-ink-2 hover:bg-hover hover:text-ink">
            <RefreshCw size={14} /> Atualizar
          </button>
        }
      />
      <div className="mx-auto mt-8 w-full max-w-[1100px] px-5 sm:px-10 xl:px-24">
        {erro ? (
          <div className="rounded-lg px-4 py-3.5 text-[15px]" style={{ background: 'var(--tag-red-bg)', color: 'var(--tag-red-fg)' }}>
            <strong className="block">Não deu para carregar as contas</strong>
            <span className="text-sm">{erro}</span>
            <div className="mt-2">
              <button type="button" onClick={carregar} className={botaoSecundario}>
                Tentar de novo
              </button>
            </div>
          </div>
        ) : !contas ? (
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <Loader2 size={16} className="animate-spin" /> Carregando contas…
          </p>
        ) : (
          <>
            <section className="mb-8">
              <TituloSecao>Faturamento</TituloSecao>
              <p className="mb-3 text-sm text-ink-2">
                {pagantes
                  ? 'Quanto entra por mês com quem paga. O plano anual entra dividido por 12.'
                  : 'Ainda ninguém pagando: o pagamento ainda não está ligado. Quando estiver, os valores aparecem aqui sozinhos.'}
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                {fat.map((l) => (
                  <Cartao key={l.plano.id} className="flex flex-col gap-3">
                    <p className="flex items-center justify-between gap-2 text-sm font-semibold">
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 rounded-full" style={{ background: COR_PLANO[l.plano.id] }} aria-hidden="true" />
                        Plano {l.plano.nome}
                      </span>
                      <span className="text-xs font-normal text-ink-3">{l.plano.id === 'basico' ? 'o menor' : 'o maior'}</span>
                    </p>
                    <p>
                      <span className="tnum block text-[30px] leading-tight font-bold">{money(l.porMes)}</span>
                      <span className="text-[13px] text-ink-2">entram por mês</span>
                    </p>
                    <div className="space-y-1.5 border-t border-line pt-3 text-[13px] text-ink-2">
                      <p className="flex justify-between gap-2">
                        <span>
                          {l.mensais} mensal × {money(l.plano.mensal)}
                        </span>
                        <span className="tnum">{money(l.mensais * l.plano.mensal)}</span>
                      </p>
                      <p className="flex justify-between gap-2">
                        <span>{l.anuais} anual ÷ 12</span>
                        <span className="tnum">{money((l.anuais * l.plano.anual) / 12)}</span>
                      </p>
                      <p className="font-semibold text-ink">
                        {l.mensais + l.anuais} {l.mensais + l.anuais === 1 ? 'assinante' : 'assinantes'}
                      </p>
                    </div>
                  </Cartao>
                ))}
                <Cartao className="flex flex-col gap-3 bg-accent-soft" style={{ borderColor: 'var(--accent)' }}>
                  <p className="flex items-center justify-between gap-2 text-sm font-semibold">
                    Total
                    <span className="text-xs font-normal text-ink-2">
                      {pagantes} {pagantes === 1 ? 'assinante' : 'assinantes'}
                    </span>
                  </p>
                  <p>
                    <span className="tnum block text-[34px] leading-tight font-bold">{money(totalMes)}</span>
                    <span className="text-[13px] text-ink-2">por mês · cerca de {money(totalMes * 12)} em um ano</span>
                  </p>
                  {totalMes > 0 && (
                    <div>
                      <div
                        className="flex h-2.5 gap-0.5 overflow-hidden rounded-full"
                        role="img"
                        aria-label={fat.map((l) => `${l.plano.nome} ${Math.round((l.porMes / totalMes) * 100)}%`).join(', ')}
                      >
                        {fat.map((l) => (
                          <span key={l.plano.id} style={{ width: `${(l.porMes / totalMes) * 100}%`, background: COR_PLANO[l.plano.id] }} />
                        ))}
                      </div>
                      <div className="mt-1.5 flex justify-between gap-2 text-xs text-ink-2">
                        {fat.map((l) => (
                          <span key={l.plano.id} className="flex items-center gap-1.5">
                            <span className="size-2 rounded-full" style={{ background: COR_PLANO[l.plano.id] }} aria-hidden="true" />
                            {l.plano.nome} {Math.round((l.porMes / totalMes) * 100)}%
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {deGraca > 0 && (
                    <p className="mt-auto border-t border-line pt-3 text-xs text-ink-2">
                      {deGraca} {deGraca === 1 ? 'conta liberada' : 'contas liberadas'} de graça por você não {deGraca === 1 ? 'entra' : 'entram'} na conta.
                    </p>
                  )}
                </Cartao>
              </div>
            </section>

            <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
              {quadros.map(([id, nome]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filtro === id}
                  onClick={() => setFiltro(id)}
                  className={cx(
                    'flex flex-col items-start rounded-xl border bg-card p-4 text-left shadow-card transition hover:border-line-2',
                    filtro === id ? 'border-accent ring-2 ring-accent-soft' : 'border-line',
                  )}
                >
                  <span className="tnum block text-[28px] leading-none font-bold">{contagem[id]}</span>
                  <span className="mt-1.5 block text-[13px] text-ink-2">{nome}</span>
                  {detalhe[id] && (
                    <span className="mt-1 block text-xs" style={{ color: id === 'teste' ? 'var(--tag-orange-dot)' : 'var(--ink-3)' }}>
                      {detalhe[id]}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <section className="mb-8">
              <TituloSecao>Uso dos planos grátis</TituloSecao>
              <p className="mb-3 text-sm text-ink-2">Quanto do Supabase (banco e login) e da Vercel (site) já foi usado. Perto do limite, é hora de pensar no plano pago.</p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Uso
                  titulo="Banco de dados"
                  servico="Supabase"
                  valor={uso ? tamanhoLegivel(uso.banco_bytes) : '…'}
                  limite="500 MB"
                  fracao={uso ? uso.banco_bytes / LIMITES.bancoBytes : null}
                  rodape={mediaPorConta ? `Cada caderno ocupa em média ${tamanhoLegivel(Math.round(mediaPorConta))}.` : 'Inclui as tabelas do próprio Supabase.'}
                />
                <Uso
                  titulo="Pessoas ativas no mês"
                  servico="Supabase"
                  valor={uso ? uso.ativos_mes.toLocaleString('pt-BR') : '…'}
                  limite="50.000"
                  fracao={uso ? uso.ativos_mes / LIMITES.ativosMes : null}
                  rodape={uso ? `${uso.ativos_7d} ${uso.ativos_7d === 1 ? 'entrou' : 'entraram'} nos últimos 7 dias.` : ''}
                />
                <Uso titulo="Tráfego do banco" servico="Supabase" limite={`${LIMITES.trafegoBancoGb} GB por mês`} rodape="O número fica no painel do Supabase." link={painelSupabase()} />
                <Uso titulo="Transferência do site" servico="Vercel" limite={`${LIMITES.transferenciaSiteGb} GB por mês`} rodape="O número fica no painel da Vercel, em Usage." link={PAINEL_VERCEL} />
              </div>
            </section>

            <label className="relative mb-4 block max-w-md">
              <span className="sr-only">Buscar por nome ou e-mail</span>
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-3" aria-hidden="true" />
              <input
                className="h-11 w-full rounded-lg border border-line-2 bg-card pr-3 pl-9 text-sm outline-none placeholder:text-ink-3 focus:border-accent"
                placeholder="Buscar por nome ou e-mail"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
              />
            </label>

            {visiveis.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line-2 px-5 py-8 text-center">
                <p className="font-semibold">{contas.length === 0 ? 'Ainda não há contas' : 'Nenhuma conta aqui'}</p>
                <p className="mt-1 text-sm text-ink-2">{contas.length === 0 ? 'Quando alguém criar conta no app, aparece nesta lista.' : 'Mude o filtro ou a busca para ver outras contas.'}</p>
              </div>
            ) : (
              <div className="divide-y divide-line rounded-xl border border-line bg-card shadow-card">
                {visiveis.map(({ conta, acesso }) => {
                  const [cor, texto] = seloDaConta(conta, acesso)
                  return (
                    <div key={conta.user_id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="font-semibold">{conta.nome ?? 'Sem nome ainda'}</span>
                          <Selo cor={cor}>{texto}</Selo>
                          {acesso.tipo === 'pago' && conta.plano && (
                            <Selo>
                              {nomePlano(conta.plano)}
                              {!conta.cortesia && ` · ${conta.periodo === 'anual' ? 'anual' : 'mensal'}`}
                            </Selo>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-sm text-ink-2">{conta.email}</p>
                        <p className="mt-1 text-[13px] text-ink-3">
                          Conta criada em {dataCurta(conta.criada_em)}, com {conta.entrou_com === 'google' ? 'Google' : 'e-mail'}. Último acesso {haQuanto(conta.ultimo_acesso, agora)}.{' '}
                          {conta.transacoes} {conta.transacoes === 1 ? 'transação' : 'transações'}, {conta.metas} {conta.metas === 1 ? 'meta' : 'metas'}. Ocupa {tamanhoLegivel(conta.tamanho)}.
                          {conta.cortesia && acesso.tipo === 'pago' && ' De graça, não entra no faturamento.'}
                        </p>
                        {conta.nota && <p className="mt-1.5 text-[13px] text-ink-2 italic">“{conta.nota}”</p>}
                      </div>
                      <button type="button" className={cx(botaoSecundario, 'self-start sm:self-center')} onClick={() => setEditando(conta)}>
                        {acesso.tipo === 'pago' ? 'Mudar acesso' : 'Liberar acesso'}
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            <p className="mt-6 text-xs text-ink-3">
              Toda conta nova ganha {DIAS_GRATIS} dias grátis. Depois disso, só continua salvando quem tem plano ou foi liberado por você. Os dados nunca são apagados.
            </p>
          </>
        )}
      </div>

      {editando && (
        <LiberarAcesso
          conta={editando}
          onFechar={() => setEditando(null)}
          onSalvo={() => {
            setEditando(null)
            carregar()
          }}
        />
      )}
    </>
  )
}

/* ------------------------------------------------------------------ quadro de uso */

function Uso({ titulo, servico, valor, limite, fracao, rodape, link }: { titulo: string; servico: string; valor?: string; limite: string; fracao?: number | null; rodape: string; link?: string }) {
  const pct = fracao == null ? null : Math.min(1, Math.max(0, fracao))
  const cor = pct == null ? '' : pct >= 0.9 ? 'var(--neg)' : pct >= 0.7 ? 'var(--tag-orange-dot)' : 'var(--accent)'
  return (
    <Cartao className="flex flex-col">
      <p className="text-sm font-semibold">
        {titulo}
        <span className="block text-xs font-normal text-ink-3">{servico}</span>
      </p>
      <p className="mt-2 text-sm text-ink-2">
        {valor ? (
          <>
            <span className="tnum text-[22px] font-bold text-ink">{valor}</span> de {limite}
          </>
        ) : (
          <>Limite: {limite}</>
        )}
      </p>
      {pct != null && (
        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-label={`${titulo}: ${Math.round(pct * 100)}% do limite`}
          aria-valuenow={Math.round(pct * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full" style={{ width: `${Math.max(pct * 100, 2)}%`, background: cor }} />
        </div>
      )}
      <p className="mt-2.5 text-xs text-ink-3">{rodape}</p>
      {link && (
        <a href={link} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-1 pt-2 text-[13px] font-medium text-accent hover:underline">
          Ver no painel <ExternalLink size={14} aria-hidden="true" />
        </a>
      )}
    </Cartao>
  )
}

/* ------------------------------------------------------------------ janela de liberar acesso */

type Prazo = '1m' | '3m' | '1a' | 'sempre' | 'data'
const PRAZOS: [Prazo, string][] = [
  ['1m', '1 mês'],
  ['3m', '3 meses'],
  ['1a', '1 ano'],
  ['sempre', 'Sem prazo'],
  ['data', 'Até uma data'],
]

function dataDoPrazo(p: Prazo, escolhida: string) {
  const d = new Date()
  if (p === 'sempre') return SEM_PRAZO
  if (p === 'data') return escolhida
  if (p === '1m') d.setMonth(d.getMonth() + 1)
  if (p === '3m') d.setMonth(d.getMonth() + 3)
  if (p === '1a') d.setFullYear(d.getFullYear() + 1)
  return paraData(d)
}

function LiberarAcesso({ conta, onFechar, onSalvo }: { conta: ContaAdmin; onFechar: () => void; onSalvo: () => void }) {
  const { toast, confirm } = useFeedback()
  const [liberada] = useState(() => situacao(conta, new Date()).tipo === 'pago')
  const [hoje] = useState(() => paraData(new Date()))
  const [plano, setPlano] = useState<PlanoId>(conta.plano ?? 'completo')
  const [prazo, setPrazo] = useState<Prazo>(conta.pago_ate === SEM_PRAZO ? 'sempre' : liberada ? 'data' : '1m')
  const [data, setData] = useState(liberada && conta.pago_ate !== SEM_PRAZO ? (conta.pago_ate ?? '') : '')
  const [nota, setNota] = useState(conta.nota ?? '')
  const [salvando, setSalvando] = useState(false)

  const ate = dataDoPrazo(prazo, data)
  const dataInvalida = prazo === 'data' && (!data || data < hoje)
  const quem = conta.nome ?? conta.email

  const salvar = async (novaData: string | null) => {
    setSalvando(true)
    const erro = await definirAcesso(conta.user_id, novaData, novaData ? plano : null, nota)
    setSalvando(false)
    if (erro) return toast(erro)
    toast(novaData ? `Acesso de ${quem} liberado` : `Liberação de ${quem} retirada`, { tone: 'success' })
    onSalvo()
  }

  const tirar = async () => {
    const ok = await confirm({
      title: 'Tirar a liberação?',
      message: `${quem} volta a depender do teste grátis. Se os ${DIAS_GRATIS} dias já passaram, o caderno fica só para consulta até assinar. Nada é apagado.`,
      confirmLabel: 'Tirar liberação',
      danger: true,
    })
    if (ok) void salvar(null)
  }

  const opcao = (ativo: boolean) =>
    cx('min-h-10 rounded-lg border px-3 text-sm font-medium transition', ativo ? 'border-accent bg-accent-soft text-ink' : 'border-line-2 text-ink-2 hover:bg-hover')

  return (
    <Modal open onClose={onFechar}>
      <div className="p-5">
        <h2 className="text-lg font-bold">{liberada ? 'Mudar acesso' : 'Liberar acesso'}</h2>
        <p className="mt-1 mb-5 text-sm text-ink-2">
          <b className="text-ink">{quem}</b>
          {conta.nome && <> ({conta.email})</>} usa o app de graça, com tudo do plano escolhido, até a data abaixo.
        </p>

        <div className="space-y-5">
          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Plano</legend>
            <div className="grid grid-cols-2 gap-2">
              {PLANOS.map((p) => (
                <button key={p.id} type="button" aria-pressed={plano === p.id} onClick={() => setPlano(p.id)} className={cx(opcao(plano === p.id), 'min-h-11 font-semibold')}>
                  {p.nome}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-ink-2">Por quanto tempo</legend>
            <div className="flex flex-wrap gap-2">
              {PRAZOS.map(([id, nome]) => (
                <button key={id} type="button" aria-pressed={prazo === id} onClick={() => setPrazo(id)} className={opcao(prazo === id)}>
                  {nome}
                </button>
              ))}
            </div>
            {prazo === 'data' ? (
              <input
                type="date"
                className="mt-3 h-10 w-full max-w-[220px] rounded-lg border border-line-2 bg-card px-3 text-sm outline-none focus:border-accent"
                min={hoje}
                value={data}
                onChange={(e) => setData(e.target.value)}
                aria-label="Liberado até"
              />
            ) : (
              <p className="mt-2 text-[13px] text-ink-3">{prazo === 'sempre' ? 'Fica liberado até você tirar.' : `Liberado até ${dataCurta(ate + 'T12:00')}.`}</p>
            )}
          </fieldset>

          <label className="block">
            <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Anotação (só você vê)</span>
            <input
              className="h-10 w-full rounded-lg border border-line-2 bg-card px-3 text-sm outline-none focus:border-accent"
              maxLength={300}
              value={nota}
              onChange={(e) => setNota(e.target.value)}
            />
            <span className="mt-1 block text-xs text-ink-3">Ex.: amiga testando, parceria, pagou por Pix.</span>
          </label>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          {liberada ? (
            <button type="button" className={botaoSecundario} onClick={() => void tirar()} disabled={salvando}>
              Tirar liberação
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={botaoSecundario} onClick={onFechar}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void salvar(ate)}
              disabled={salvando || dataInvalida}
              className="bg-brand inline-flex min-h-9 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              {salvando && <Loader2 size={16} className="animate-spin" />}
              {liberada ? 'Salvar' : 'Liberar acesso'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
