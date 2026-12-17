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

-- ---------------------------------------------------------------------------
-- Painel do admin
--
-- A tabela "admins" diz quem é dono do app. Ninguém consegue se colocar nela
-- pelo site: não existe regra que deixe inserir. Para virar admin, rode no
-- SQL Editor (trocando o e-mail):
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'seu@email.com'
--   on conflict do nothing;
--
-- As funções abaixo entregam só dados da CONTA (e-mail, datas, tamanho do
-- caderno). Os gastos de cada pessoa continuam inacessíveis, até para o admin.
-- ---------------------------------------------------------------------------

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;

drop policy if exists admins_ver_proprio on public.admins;
create policy admins_ver_proprio on public.admins
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.admins from anon;

-- A pessoa logada é admin?
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Lista de contas para o painel (só funciona para admin)
create or replace function public.admin_contas()
returns table (
  email          text,
  criada_em      timestamptz,
  ultimo_login   timestamptz,
  ultimo_uso     timestamptz,
  tamanho_bytes  integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso só para admin' using errcode = '42501';
  end if;
  return query
    select u.email::text, u.created_at, u.last_sign_in_at, c.updated_at, octet_length(c.data::text)
    from auth.users u
    left join public.cadernos c on c.user_id = u.id
    order by u.created_at desc;
end;
$$;

-- Tamanho do banco, para comparar com o limite do plano grátis (só para admin)
create or replace function public.admin_tamanho_banco()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Acesso só para admin' using errcode = '42501';
  end if;
  return pg_catalog.pg_database_size(pg_catalog.current_database());
end;
$$;

revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_contas() from public, anon;
revoke all on function public.admin_tamanho_banco() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_contas() to authenticated;
grant execute on function public.admin_tamanho_banco() to authenticated;
