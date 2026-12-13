-- Caderno · estrutura do banco no Supabase
-- Rode este arquivo inteiro no SQL Editor do projeto (pode rodar de novo sem problema).
--
-- Cada pessoa tem UMA linha com o caderno inteiro em JSON. As regras de segurança (RLS)
-- garantem que ninguém lê ou altera o caderno de outra pessoa, mesmo com a chave pública do app.

create table if not exists public.cadernos (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  updated_at timestamptz not null default now(),
  -- trava de segurança contra envios gigantes (5 MB dá para dezenas de milhares de transações)
  constraint cadernos_tamanho check (octet_length(data::text) < 5000000)
);

alter table public.cadernos enable row level security;

drop policy if exists cadernos_ler      on public.cadernos;
drop policy if exists cadernos_criar    on public.cadernos;
drop policy if exists cadernos_alterar  on public.cadernos;
drop policy if exists cadernos_excluir  on public.cadernos;

create policy cadernos_ler on public.cadernos
  for select to authenticated using ((select auth.uid()) = user_id);

create policy cadernos_criar on public.cadernos
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy cadernos_alterar on public.cadernos
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy cadernos_excluir on public.cadernos
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Visitantes sem login não têm acesso nenhum
revoke all on public.cadernos from anon;
