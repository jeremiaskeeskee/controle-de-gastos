import { useRef, useState, type ReactNode } from 'react'
import { Download, FileSpreadsheet, RotateCcw, Trash2, Upload } from 'lucide-react'
import { isValidState, useStore } from '../lib/store'
import { emptyState, sampleState } from '../lib/seed'
import { InlineText, PageHeader, SectionTitle, Callout } from '../components/ui'

const download = (name: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function Row({ title, desc, children }: { title: string; desc: string; children: ReactNode }) {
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
  const { state, setSettings, replace, catById } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const flash = (m: string) => {
    setMsg(m)
    setTimeout(() => setMsg(null), 3000)
  }

  const exportJSON = () => download(`caderno-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(state, null, 2), 'application/json')

  const exportCSV = () => {
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
    const lines = [
      ['Data', 'Descrição', 'Tipo', 'Categoria', 'Valor', 'Pagamento', 'Pago', 'Notas'].join(';'),
      ...[...state.transactions]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) =>
          [t.date, esc(t.description), t.type === 'income' ? 'Receita' : 'Despesa', esc(t.categoryId ? catById.get(t.categoryId)?.name ?? '' : ''), t.amount.toFixed(2).replace('.', ','), t.method, t.paid ? 'Sim' : 'Não', esc(t.notes)].join(';'),
        ),
    ]
    download(`caderno-transacoes.csv`, '﻿' + lines.join('\n'), 'text/csv;charset=utf-8')
  }

  const importJSON = async (f: File) => {
    try {
      const data = JSON.parse(await f.text())
      if (!isValidState(data)) throw new Error()
      replace(data)
      flash('Backup importado com sucesso ✅')
    } catch {
      flash('Arquivo inválido. Use um backup exportado pelo Caderno.')
    }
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
          <SectionTitle>Seus dados</SectionTitle>
          <Callout icon="🔒">Tudo fica salvo apenas neste navegador (localStorage). Nada é enviado para servidores. Faça backups de vez em quando!</Callout>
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
          {msg && <p className="anim-fade mt-3 text-sm text-ink-2">{msg}</p>}
        </section>

        <section>
          <SectionTitle>Zona de perigo</SectionTitle>
          <Row title="Restaurar dados de exemplo" desc="Útil para explorar o app. Substitui seus dados atuais.">
            <button onClick={() => confirm('Substituir seus dados pelos dados de exemplo?') && replace({ ...sampleState(), settings: state.settings })} className={btn}>
              <RotateCcw size={15} /> Exemplo
            </button>
          </Row>
          <Row title="Começar do zero" desc="Apaga transações e metas, mantendo as categorias padrão.">
            <button onClick={() => confirm('Apagar todas as transações e metas? Essa ação não pode ser desfeita.') && replace(emptyState(state.settings))} className={`${btn} text-neg`}>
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
