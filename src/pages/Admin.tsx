import { useEffect, useState } from 'react'
import { Loader2, Lock, RefreshCw, Search } from 'lucide-react'
import { loadAdminData, useIsAdmin, type AdminConta } from '../lib/admin'
import { cx } from '../lib/cx'
import { PageHeader } from '../components/ui'

// Limites do plano grátis do Supabase, para comparar com o uso real
const LIMITE_BANCO = 500 * 1024 * 1024
const LIMITE_ATIVOS_MES = 50_000
const DIA = 86_400_000

type Filtro = 'todas' | 'ativas' | 'paradas'
const FILTROS: { id: Filtro; nome: string }[] = [
  { id: 'todas', nome: 'Todas' },
  { id: 'ativas', nome: 'Usaram nos últimos 7 dias' },
  { id: 'paradas', nome: 'Sem uso há 30 dias' },
]

const tamanho = (bytes: number | null) => {
  if (!bytes) return '—'
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

/** "Hoje", "Ontem", "Há 5 dias" ou a data, para quando foi o último uso */
const quando = (iso: string | null) => {
  if (!iso) return 'Nunca'
  const dias = Math.floor((startOfToday() - startOfDay(iso)) / DIA)
  if (dias <= 0) return 'Hoje'
  if (dias === 1) return 'Ontem'
  if (dias < 30) return `Há ${dias} dias`
  return data(iso)
}
const startOfDay = (iso: string) => new Date(new Date(iso).toDateString()).getTime()
const startOfToday = () => new Date(new Date().toDateString()).getTime()

/** O último sinal de vida da conta: o último login ou a última alteração no caderno */
const ultimoSinal = (c: AdminConta) => {
  const datas = [c.ultimo_login, c.ultimo_uso].filter((d): d is string => !!d).map((d) => new Date(d).getTime())
  return datas.length ? Math.max(...datas) : null
}

export function Admin() {
  const admin = useIsAdmin()
  const [estado, setEstado] = useState<
    { tipo: 'carregando' } | { tipo: 'erro'; mensagem: string } | { tipo: 'ok'; contas: AdminConta[]; bancoBytes: number; em: number }
  >({ tipo: 'carregando' })
  const [recarregar, setRecarregar] = useState(0)
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [busca, setBusca] = useState('')

  useEffect(() => {
    if (!admin) return
    let ativo = true
    loadAdminData()
      .then((r) => ativo && setEstado({ tipo: 'ok', ...r, em: Date.now() }))
      .catch((e: { message?: string }) => ativo && setEstado({ tipo: 'erro', mensagem: e?.message ?? 'Erro desconhecido' }))
    return () => {
      ativo = false
    }
  }, [admin, recarregar])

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

  const atualizar = () => {
    setEstado({ tipo: 'carregando' })
    setRecarregar((n) => n + 1)
  }

  return (
    <>
      <PageHeader
        icon="🛡️"
        title="Painel do admin"
        description="Quem usa o Caderno e quanto do plano grátis do Supabase já foi usado. Só você vê esta página."
        actions={
          <button
            type="button"
            onClick={atualizar}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line-2 px-2 text-sm text-ink-2 hover:bg-hover hover:text-ink"
          >
            <RefreshCw size={14} /> Atualizar
          </button>
        }
      />
      <div className="mx-auto mt-8 w-full max-w-[1100px] space-y-10 px-5 sm:px-10 xl:px-24">
        {estado.tipo === 'carregando' && (
          <p className="flex items-center gap-2 text-sm text-ink-2">
            <Loader2 size={16} className="animate-spin" /> Carregando as contas…
          </p>
        )}

        {estado.tipo === 'erro' && (
          <div className="rounded-lg px-4 py-3.5 text-[15px]" style={{ background: 'var(--tag-red-bg)', color: 'var(--tag-red-fg)' }}>
            <strong>Não deu para carregar o painel.</strong> Confira se a parte “Painel do admin” do arquivo <code>supabase/schema.sql</code> já foi rodada no SQL Editor do Supabase.
            <div className="mt-1 text-sm opacity-80">Detalhe: {estado.mensagem}</div>
          </div>
        )}

        {estado.tipo === 'ok' && <Painel contas={estado.contas} bancoBytes={estado.bancoBytes} filtro={filtro} setFiltro={setFiltro} busca={busca} setBusca={setBusca} />}

        <section className="flex items-start gap-3 rounded-lg border border-line bg-accent-soft px-5 py-4">
          <Lock size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <div className="font-semibold">Os gastos de cada pessoa continuam privados</div>
            <div className="mt-0.5 text-sm leading-relaxed text-ink-2">
              O painel mostra só o e-mail, as datas e o tamanho do caderno. Nem o admin consegue abrir as transações, contas ou metas de alguém. Planos e assinaturas
              aparecem aqui quando o pagamento for aberto.
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

function Painel({
  contas,
  bancoBytes,
  filtro,
  setFiltro,
  busca,
  setBusca,
}: {
  contas: AdminConta[]
  bancoBytes: number
  filtro: Filtro
  setFiltro: (f: Filtro) => void
  busca: string
  setBusca: (s: string) => void
}) {
  const [agora] = useState(() => Date.now())
  const ativa = (c: AdminConta) => {
    const s = ultimoSinal(c)
    return s !== null && agora - s <= 7 * DIA
  }
  const parada = (c: AdminConta) => {
    const s = ultimoSinal(c)
    return s === null || agora - s > 30 * DIA
  }
  const inicioMes = new Date(new Date(agora).getFullYear(), new Date(agora).getMonth(), 1).getTime()

  const novas = contas.filter((c) => agora - new Date(c.criada_em).getTime() <= 7 * DIA).length
  const ativas = contas.filter(ativa).length
  const noMes = contas.filter((c) => c.ultimo_login && new Date(c.ultimo_login).getTime() >= inicioMes).length
  const pctBanco = (bancoBytes / LIMITE_BANCO) * 100

  const qtd: Record<Filtro, number> = { todas: contas.length, ativas, paradas: contas.filter(parada).length }
  const termo = busca.trim().toLowerCase()
  const lista = contas.filter((c) => (filtro === 'todas' || (filtro === 'ativas' ? ativa(c) : parada(c))) && (!termo || c.email.toLowerCase().includes(termo)))

  const numeros = [
    { rotulo: 'Contas criadas', valor: contas.length, detalhe: novas ? `+${novas} nos últimos 7 dias` : 'Nenhuma nos últimos 7 dias' },
    { rotulo: 'Usaram nos últimos 7 dias', valor: ativas, detalhe: contas.length ? `${Math.round((ativas / contas.length) * 100)}% das contas` : '—' },
    { rotulo: 'Entraram neste mês', valor: noMes, detalhe: `de ${LIMITE_ATIVOS_MES.toLocaleString('pt-BR')} no plano grátis` },
  ]

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {numeros.map((n) => (
          <div key={n.rotulo} className="rounded-lg border border-line bg-card p-4 shadow-card">
            <div className="text-sm text-ink-2">{n.rotulo}</div>
            <div className="tnum mt-1 text-[30px] leading-tight font-extrabold tracking-tight">{n.valor.toLocaleString('pt-BR')}</div>
            <div className="mt-0.5 text-sm text-ink-3">{n.detalhe}</div>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-line bg-card p-4 shadow-card">
        <div className="flex flex-wrap justify-between gap-2 text-sm">
          <span className="font-semibold">Banco de dados (Supabase)</span>
          <span className="text-ink-2">
            {tamanho(bancoBytes)} de 500 MB · {pctBanco.toFixed(1).replace('.', ',')}%
          </span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-hover" role="img" aria-label={`${pctBanco.toFixed(0)}% do limite do banco usado`}>
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.min(100, Math.max(pctBanco, 1.5))}%`, background: pctBanco >= 80 ? 'var(--neg)' : pctBanco >= 60 ? 'var(--tag-orange-dot)' : 'var(--tag-blue-dot)' }}
          />
        </div>
        <div className="mt-2 text-xs text-ink-3">O tráfego do mês aparece no painel do Supabase, em Organization → Usage, e o da Vercel em Usage.</div>
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold tracking-tight">Contas</h2>
          <label className="flex h-10 w-full max-w-[320px] items-center gap-2 rounded-lg border border-line-2 bg-card px-3 focus-within:border-accent">
            <Search size={16} className="shrink-0 text-ink-3" aria-hidden="true" />
            <span className="sr-only">Procurar conta</span>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Procurar por e-mail" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-ink-3" />
          </label>
        </div>
        <div role="group" aria-label="Filtrar contas" className="mb-3 flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filtro === f.id}
              onClick={() => setFiltro(f.id)}
              className={cx('min-h-9 rounded-full border px-3.5 text-[13px] font-semibold', filtro === f.id ? 'border-accent bg-accent-soft text-accent' : 'border-line-2 text-ink-2 hover:bg-hover')}
            >
              {f.nome} · {qtd[f.id]}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-lg border border-line bg-card shadow-card">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-ink-3">
                <th scope="col" className="px-4 py-3 font-medium">
                  E-mail
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Criada em
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Último login
                </th>
                <th scope="col" className="px-3 py-3 font-medium">
                  Última alteração
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Caderno
                </th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.email + c.criada_em} className="border-t border-line">
                  <th scope="row" className="max-w-[280px] truncate px-4 py-2.5 text-left font-medium">
                    {c.email}
                  </th>
                  <td className="px-3 py-2.5 text-ink-2">{data(c.criada_em)}</td>
                  <td className="px-3 py-2.5 text-ink-2">{quando(c.ultimo_login)}</td>
                  <td className="px-3 py-2.5 text-ink-2">{quando(c.ultimo_uso)}</td>
                  <td className="tnum px-4 py-2.5 text-right text-ink-2">{tamanho(c.tamanho_bytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {lista.length === 0 && <p className="border-t border-line px-4 py-5 text-sm text-ink-2">Nenhuma conta encontrada.</p>}
        </div>
      </section>
    </>
  )
}
