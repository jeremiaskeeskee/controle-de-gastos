# 📓 Caderno — Controle de Gastos

Um app de finanças pessoais com identidade própria, inspirado na organização de ferramentas de notas como o Notion: páginas com ícone, tabelas editáveis, quadros, calendário e propriedades coloridas.

> Projeto independente, sem qualquer vínculo com a Notion Labs, Inc.

## Funcionalidades

- **Visão geral** — saldo, receitas, despesas, contas a pagar, ritmo de gastos (mês atual × anterior), gastos por categoria e histórico de 6 meses.
- **Transações** — banco de dados com três visualizações:
  - **Tabela** com edição direto na célula, ordenação e busca
  - **Quadro** por categoria (arraste cartões para recategorizar)
  - **Calendário** mensal
- **Painel lateral** ("abrir como página") com todas as propriedades e anotações.
- **Orçamentos** por categoria com status (no ritmo / atenção / estourou) e marcador de "hoje".
- **Categorias** personalizáveis (emoji, cor, nome).
- **Metas** de economia com depósitos e retiradas.
- **Tema claro/escuro/sistema**, responsivo, atalhos de teclado (`N` nova transação, `Ctrl+\` barra lateral).
- **Backup** em JSON, exportação CSV e importação.

Os dados ficam salvos no navegador (localStorage).

## Stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · Recharts · Lucide

## Rodando localmente

```bash
npm install
npm run dev
```
