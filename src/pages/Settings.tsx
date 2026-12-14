import { useState, useRef, type ReactNode } from 'react'
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useStore } from '../lib/store'
import { useAuth } from '../lib/auth'
import { sanitizeState } from '../lib/sanitize'
import { useFeedback } from '../components/feedback'
import { emptyState, sampleState } from '../lib/seed'
import { InlineText, PageHeader, SectionTitle, Callout } from '../components/ui'
import { AmountInput } from '../components/properties'
import { hourValue } from '../lib/insights'
import { money } from '../lib/format'
import { askNotificationPermission, notificationsSupported } from '../lib/notify'
import { cx } from '../lib/cx'

const download = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cx('relative h-6 w-10 shrink-0 rounded-full transition', on ? 'bg-accent' : 'bg-line-2')}>
      <span className={cx('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', on ? 'left-[18px]' : 'left-0.5')} />
    </button>
  )
}

function Row({ title, desc, children }: { title: string; desc: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-3.5">
      <div>
        <div className="text-sm font-medium">{title}</div>
        <div className="text-xs text-ink-2">{desc}</div>
      </div>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

export function SettingsPage() {
  const { state, setSettings, replace, catById, accById } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const { confirm, toast } = useFeedback()
  const { user } = useAuth()
  const [permission, setPermission] = useState(() => (notificationsSupported() ? Notification.permission : 'unsupported'))
  const perHour = hourValue(state.settings)

  const toggleReminders = async (on: boolean) => {
    if (!on) return setSettings({ reminders: false })
    const ok = await askNotificationPermission()
    setPermission(notificationsSupported() ? Notification.permission : 'unsupported')
    setSettings({ reminders: true })
    toast(ok ? 'Pronto! Você vai ser avisado das contas que vencem hoje e amanhã.' : 'O navegador bloqueou as notificações. Os avisos continuam aparecendo na Visão geral.')
  }

  const exportJSON = () => download(`caderno-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json')

  const exportCSV = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
    const lines = [
      ['Data', 'Descrição', 'Tipo', 'Categoria', 'Valor', 'Pagamento', 'Conta', 'Pago', 'Notas'].join(';'),
      ...[...state.transactions]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) =>
          [t.date, esc(t.description), t.type === 'income' ? 'Receita' : 'Despesa', esc(t.categoryId ? catById.get(t.categoryId)?.name ?? '' : ''), t.amount.toFixed(2).replace('.', ','), t.method, esc(t.accountId ? accById.get(t.accountId)?.name ?? '' : ''), t.paid ? 'Sim' : 'Não', esc(t.notes)].join(';'),
        ),
    ]
    download(`caderno-transacoes.csv`, '﻿' + lines.join('\n'), 'text/csv;charset=utf-8')
  }

  const importJSON = async (f: File) => {
    let data: ReturnType<typeof sanitizeState> = null
    try {
      data = sanitizeState(JSON.parse(await f.text()))
    } catch {
      /* JSON inválido */
    }
    if (fileRef.current) fileRef.current.value = ''
    if (!data) return toast('Arquivo inválido. Use um backup exportado pelo Caderno.')
    const ok = await confirm({
      title: 'Substituir seus dados por este backup?',
      message: `O backup tem ${data.transactions.length} transações, ${data.categories.length} categorias e ${data.goals.length} metas. Os dados atuais serão trocados por ele.`,
      confirmLabel: 'Importar',
    })
    if (!ok) return
    replace({ ...data, settings: { ...data.settings, demo: false } })
    toast('Backup importado com sucesso.', { tone: 'success' })
  }

  const restoreSample = async () => {
    const ok = await confirm({ title: 'Trocar seus dados pelos dados de exemplo?', message: 'Tudo o que você lançou será substituído. Exporte um backup antes, se quiser guardar.', confirmLabel: 'Usar exemplo', danger: true })
    if (!ok) return
    const sample = sampleState()
    replace({ ...sample, settings: { ...state.settings, demo: true } })
    toast('Dados de exemplo carregados.')
  }

  const wipe = async () => {
    const ok = await confirm({
      title: 'Apagar tudo e começar do zero?',
      message: 'Transações, contas fixas e metas serão apagadas e não dá para desfazer. As categorias padrão continuam.',
      confirmLabel: 'Apagar tudo',
      danger: true,
    })
    if (!ok) return
    replace(emptyState(state.settings))
    toast('Pronto! Seu caderno está em branco.', { tone: 'success' })
  }

  const btn = 'flex h-8 items-center gap-1.5 rounded-md border border-line-2 px-3 text-sm hover:bg-hover'

  return (
    <>
      <PageHeader icon="⚙️" title="Configurações" description="Personalize seu caderno e gerencie seus dados." />
      <div className="mx-auto mt-8 w-full max-w-[760px] space-y-10 px-5 md:px-0">
        <section>
          <SectionTitle>Perfil</SectionTitle>
          <Row title="Seu nome" desc="Usado na saudação e no nome do caderno.">
            <div className="w-56 rounded-md border border-line-2 px-2 py-1.5 text-sm">
              <InlineText value={state.settings.name} onCommit={(v) => setSettings({ name: v.trim() })} placeholder="Como quer ser chamado?" />
            </div>
          </Row>
        </section>

        <section>
          <SectionTitle>Renda e trabalho</SectionTitle>
          <Row title="Renda mensal" desc="O que cai na sua conta por mês, já com descontos. Usada para mostrar o preço dos gastos em horas de trabalho.">
            <div className="w-40 rounded-md border border-line-2">
              <AmountInput value={state.settings.income} type="expense" onCommit={(n) => setSettings({ income: n })} />
            </div>
          </Row>
          <Row title="Horas trabalhadas por mês" desc="Em média 176 (8 horas × 22 dias). Serve para calcular quanto vale sua hora.">
            <input
              type="number"
              min={1}
              max={744}
              inputMode="numeric"
              key={state.settings.workHours}
              defaultValue={state.settings.workHours}
              onBlur={(e) => {
                const n = Math.round(Number(e.target.value))
                if (n >= 1 && n <= 744) setSettings({ workHours: n })
                else e.target.value = String(state.settings.workHours)
              }}
              className="ghost-input tnum w-24 rounded-md border border-line-2 px-2 py-1.5 text-right text-sm"
              aria-label="Horas trabalhadas por mês"
            />
          </Row>
          <Row
            title="Mostrar o preço em horas de trabalho"
            desc={perHour ? <>Sua hora vale cerca de {money(perHour)}. Ex.: um gasto de R$ 100 custa {(100 / perHour).toFixed(1).replace('.', ',')} horas do seu trabalho.</> : 'Informe a renda para ver quantas horas de trabalho cada gasto custa.'}
          >
            <Switch on={state.settings.showWorkHours} onChange={(v) => setSettings({ showWorkHours: v })} label="Mostrar o preço em horas de trabalho" />
          </Row>
        </section>

        <section>
          <SectionTitle>Lembretes</SectionTitle>
          <Row
            title="Avisar quando uma conta vencer"
            desc={
              permission === 'unsupported'
                ? 'Este navegador não tem notificações. Os avisos aparecem na Visão geral.'
                : permission === 'denied'
                  ? 'As notificações estão bloqueadas no navegador. Libere nas configurações do site para receber avisos.'
                  : 'Notificação no dia do vencimento e na véspera, enquanto o Caderno estiver aberto (dica: instale o app na tela inicial).'
            }
          >
            <Switch on={state.settings.reminders && permission === 'granted'} onChange={toggleReminders} label="Avisar quando uma conta vencer" />
          </Row>
        </section>

        <section>
          <SectionTitle>Seus dados</SectionTitle>
          <Callout icon="🔒">
            {user ? (
              <>
                Seu caderno fica salvo na sua conta{user.email ? <> (<strong className="font-medium">{user.email}</strong>)</> : null} e só você tem acesso. Mesmo assim, baixar um backup de vez em quando é uma boa ideia.
              </>
            ) : (
              'Modo demonstração: nada do que você fizer aqui é salvo. Crie uma conta para guardar seus dados.'
            )}
          </Callout>
          <Row title="Exportar backup" desc="Baixe todos os dados em um arquivo JSON.">
            <button onClick={exportJSON} className={btn}>
              <Download size={15} /> JSON
            </button>
          </Row>
          <Row title="Exportar planilha" desc="Transações em CSV, compatível com Excel e Google Sheets.">
            <button onClick={exportCSV} className={btn}>
              <FileSpreadsheet size={15} /> CSV
            </button>
          </Row>
          <Row title="Importar backup" desc="Substitui os dados atuais por um backup JSON.">
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importJSON(e.target.files[0])} />
            <button onClick={() => fileRef.current?.click()} className={btn}>
              <Upload size={15} /> Importar
            </button>
          </Row>
        </section>

        <section>
          <SectionTitle>Zona de perigo</SectionTitle>
          <Row title="Restaurar dados de exemplo" desc="Útil para explorar o app. Substitui seus dados atuais.">
            <button onClick={restoreSample} className={btn}>
              <RotateCcw size={15} /> Exemplo
            </button>
          </Row>
          <Row title="Começar do zero" desc="Apaga transações, contas fixas e metas, mantendo as categorias padrão.">
            <button onClick={wipe} className={`${btn} text-neg`}>
              <Trash2 size={15} /> Apagar tudo
            </button>
          </Row>
        </section>

        <p className="text-center text-xs text-ink-3">
          Atalhos: <kbd className="rounded border border-line-2 px-1">N</kbd> nova transação · <kbd className="rounded border border-line-2 px-1">Ctrl</kbd>+<kbd className="rounded border border-line-2 px-1">\</kbd> barra lateral · <kbd className="rounded border border-line-2 px-1">Esc</kbd> fechar
        </p>
      </div>
    </>
  )
}
