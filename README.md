# 📓 Caderno — Controle de Gastos

Um app de finanças pessoais organizado como um caderno: páginas com ícone, tabelas editáveis, quadros, calendário e etiquetas coloridas. Bonito, simples e privado: cada pessoa entra com **Google** ou e-mail e o caderno fica salvo na própria conta, sincronizado entre aparelhos.

<!-- Quando publicar, coloque o link aqui: **[▶ Abrir o app](https://seu-endereco)** · [Ver com dados de exemplo](https://seu-endereco/?demo) -->

![Visão geral do Caderno](docs/screenshots/visao-geral.png)

## Funcionalidades

**Dia a dia**
- **Transações** em três visualizações: **Tabela** (edição direto na célula, ordenação e busca), **Quadro** por categoria (arraste para recategorizar) e **Calendário**. No celular, a tabela vira uma lista estilo extrato.
- **Nova transação** rápida (tecla `N`) mostrando, enquanto você digita, quanto do orçamento da categoria já foi usado e quanto falta.
- **Contas fixas**: aluguel, salário e assinaturas são lançados sozinhos todo mês. Dá para pausar, definir o mês final ou pular um mês.
- **Compras parceladas**: informe o total e o número de parcelas; os centavos são distribuídos para a soma bater exatamente.
- **Excluir com "Desfazer"**, sem caixas de confirmação a cada clique.

**Planejamento**
- **Orçamentos** por categoria com status (no ritmo / atenção / no limite / estourou) e marcador de "hoje".
- **Metas** de economia; cada depósito e retirada vira uma transação, com histórico.
- **Contas** (corrente, poupança, carteira…) com saldo calculado a partir do saldo inicial.
- **Relatório anual** com gráfico mês a mês, tabela e maiores gastos. Exporta em **PDF** pela impressão do navegador.

**Conta e nuvem**
- Login com **Google** ou e-mail e senha (com "esqueci minha senha"), via Supabase.
- Salvamento automático na nuvem, funciona offline e sincroniza entre celular e computador.
- Regras de segurança no banco (RLS): ninguém acessa o caderno de outra pessoa.
- **Modo demonstração** sem conta (botão na tela de login ou link `?demo`).

**Cuidado com os dados**
- Tela de boas-vindas: começar do zero ou explorar com **dados de exemplo**.
- **Backup** em JSON, planilha CSV e importação **validada** (arquivos estranhos ou corrompidos são recusados ou corrigidos).
- Tela amigável em caso de erro, com botão para baixar um backup de emergência.
- **Instalável** como app (PWA) e abre mesmo sem internet.
- Tema claro, escuro ou do sistema; respeita "reduzir movimento"; atalhos de teclado (`N` nova transação, `Ctrl+\` barra lateral, `Esc` fechar).

| Transações | Contas fixas |
| --- | --- |
| ![Tabela de transações](docs/screenshots/transacoes.png) | ![Contas fixas e parcelamentos](docs/screenshots/contas-fixas.png) |
| **Relatório anual** | **Modo escuro** |
| ![Relatório anual](docs/screenshots/relatorio.png) | ![Modo escuro](docs/screenshots/modo-escuro.png) |

## Stack

React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · Supabase (Auth + Postgres) · Recharts · Lucide · Vitest · oxlint

**Decisões técnicas**
- Estado global com `useReducer` + Context; o reducer é uma função pura em [`src/lib/reducer.ts`](src/lib/reducer.ts), coberta por testes.
- Tudo o que vem do `localStorage` ou de um backup passa por [`sanitizeState`](src/lib/sanitize.ts) antes de entrar no app.
- Nuvem *local-first*: cópia no navegador para abrir rápido e funcionar offline, envio com debounce e reenvio automático ([`cloud.ts`](src/lib/cloud.ts)); a decisão "qual versão abrir" é uma função pura testada.
- Contas fixas são *regras*; os lançamentos de cada mês são gerados de forma idempotente em [`recurring.ts`](src/lib/recurring.ts).
- As páginas com gráficos são carregadas sob demanda (`React.lazy`), o que deixa o carregamento inicial menor.
- Paleta de categorias validada para daltonismo e contraste nos dois temas.

## Rodando localmente

Configure o login antes: veja [docs/CONFIGURAR-LOGIN.md](docs/CONFIGURAR-LOGIN.md) (Supabase + Google, ~15 min). Sem isso, o app abre só no modo demonstração.

```bash
npm install
cp .env.example .env.local   # e preencha com as chaves do Supabase
npm run dev        # servidor de desenvolvimento
npm test           # testes (Vitest)
npm run lint       # oxlint
npm run build      # checagem de tipos + build de produção em dist/
```

Para abrir pelo **Live Server** do VS Code, rode `npm run live` (gera `dist/` e atualiza a cada alteração) e clique em **Go Live**. A pasta `dist/` já está configurada como raiz.

A cada push, o GitHub Actions roda lint, testes e build ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

---

> Inspirado na organização de ferramentas de notas como o Notion. Projeto independente, sem qualquer vínculo com a Notion Labs, Inc.
