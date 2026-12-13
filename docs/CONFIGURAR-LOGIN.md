# Configurar login e nuvem (Supabase + Google)

O código já está pronto. Falta ligar ele ao **seu** projeto Supabase. São 4 etapas, cerca de 15 minutos.

## 1. Criar o projeto no Supabase

1. Entre em <https://supabase.com/dashboard> (a mesma conta do SK Móveis serve).
2. **New project** → nome `caderno` → crie uma senha de banco (guarde-a, mas o app não usa) → região **South America (São Paulo)**.
   - O plano grátis permite 2 projetos ativos. Se já tiver 2, pause um que não esteja usando.
3. Quando terminar de criar, vá em **SQL Editor** → **New query**, cole todo o conteúdo de [`supabase/schema.sql`](../supabase/schema.sql) e clique em **Run**. Deve aparecer "Success".

## 2. Colocar as chaves no projeto

1. No Supabase: **Project Settings → API** (ou **Data API / API Keys**).
2. Copie a **Project URL** e a chave **anon / publishable**. **Nunca** use a `service_role` / `secret`.
3. Na pasta do projeto, copie `.env.example` para `.env.local` e preencha:

   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon
   ```

4. Reinicie o `npm run dev`. A tela de login já aparece, e o login por **e-mail e senha** já funciona.

> As duas chaves são públicas por natureza: vão junto com o site para o navegador. Quem protege os dados são as regras do banco (cada pessoa só lê e altera o próprio caderno). O `.env.local` fica fora do Git mesmo assim.

## 3. Ativar "Continuar com Google"

**No Google Cloud** (<https://console.cloud.google.com>):

1. Crie um projeto (ex.: `Caderno`).
2. **APIs e serviços → Tela de consentimento OAuth**: tipo **Externo**, nome do app `Caderno`, seu e-mail de suporte. Salve e **publique** o app (senão só e-mails de teste conseguem entrar).
3. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**
   - **URIs de redirecionamento autorizados**: `https://SEU-PROJETO.supabase.co/auth/v1/callback`. Esse endereço exato aparece no Supabase, na tela do passo seguinte.
4. Copie o **ID do cliente** e a **Chave secreta do cliente**.

**No Supabase:**

5. **Authentication → Sign In / Providers → Google** → ative, cole o ID e a chave secreta → **Save**.

## 4. Endereços permitidos (para o login voltar para o app)

No Supabase, **Authentication → URL Configuration**:

- **Site URL**: o endereço do site publicado (`https://jeremiaskeeskee.github.io/controle-de-gastos/`). Enquanto não publicar, use `http://localhost:5173`.
- **Redirect URLs**: adicione todos os endereços onde você abre o app:
  - `http://localhost:5173/**`
  - `http://127.0.0.1:5500/**` (Live Server)
  - `https://jeremiaskeeskee.github.io/controle-de-gastos/**` (site publicado)

### Opcional
- **Authentication → Emails**: traduza os textos dos e-mails de confirmação e de "esqueci a senha" para português.
- **Authentication → Sign In / Providers → Email**: se desligar "Confirm email", a conta entra direto após o cadastro (mais prático, menos seguro).

---

## Como funciona por dentro

- Cada pessoa tem **uma linha** na tabela `cadernos`, com o caderno inteiro em JSON.
- As **regras de segurança (RLS)** do banco só permitem ler e alterar a linha cujo `user_id` é o da pessoa logada.
- Cada alteração é gravada **na hora** neste navegador e enviada à nuvem cerca de 1 segundo depois. Sem internet, o app continua funcionando e envia quando a conexão voltar. O status aparece na barra lateral ("Salvo na nuvem").
- Ao voltar para a aba, o app confere se outro aparelho salvou algo mais novo e atualiza a tela.
- Ao **sair da conta**, a cópia local é apagada (bom para computador compartilhado).
- Quem usava a versão antiga (sem login) tem os dados **levados para a conta** automaticamente no primeiro login.
- Botão **"Só quero ver uma demonstração"**: abre os dados de exemplo sem conta, sem salvar nada. O link `…/?demo` abre direto nesse modo, o que é útil para o portfólio.

## Ligar o login no site publicado (GitHub Pages)

No repositório do GitHub: **Settings → Secrets and variables → Actions → aba Variables → New repository variable**. Crie as duas abaixo com os mesmos valores do `.env.local`:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Depois vá em **Actions → Publicar no GitHub Pages → Run workflow**. O site passa a pedir login em vez de abrir a demonstração.
