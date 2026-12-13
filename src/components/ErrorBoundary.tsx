import { Component, type ErrorInfo, type ReactNode } from 'react'

/** Se algo quebrar na tela, mostra uma página amigável em vez de deixar tudo em branco,
 *  com a opção de baixar os dados antes de qualquer outra tentativa. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na interface do Caderno:', error, info.componentStack)
  }

  downloadBackup = () => {
    // Junta todas as cópias do caderno guardadas neste navegador
    const all: Record<string, unknown> = {}
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith('caderno:') && k !== 'caderno:tema') {
        try {
          all[k] = JSON.parse(localStorage.getItem(k) ?? 'null')
        } catch {
          /* ignora o que não é JSON */
        }
      }
    }
    const raw = JSON.stringify(all, null, 2)
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `caderno-backup-emergencia-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-full items-center justify-center bg-page px-6 py-16 text-ink">
        <div className="max-w-md text-center">
          <div className="text-6xl">📓</div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Algo deu errado por aqui</h1>
          <p className="mt-2 text-sm text-ink-2">
            Seus dados continuam salvos neste navegador. Tente recarregar a página; se o problema continuar, baixe um backup por segurança.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button onClick={() => location.reload()} className="h-9 rounded-md bg-accent px-4 text-sm font-medium text-white hover:brightness-110">
              Recarregar
            </button>
            <button onClick={this.downloadBackup} className="h-9 rounded-md border border-line-2 px-4 text-sm hover:bg-hover">
              Baixar backup dos dados
            </button>
          </div>
          <details className="mt-6 text-left text-xs text-ink-3">
            <summary className="cursor-pointer">Detalhes técnicos</summary>
            <pre className="mt-2 overflow-auto rounded-md bg-hover p-3 whitespace-pre-wrap">{String(this.state.error?.message ?? this.state.error)}</pre>
          </details>
        </div>
      </div>
    )
  }
}
