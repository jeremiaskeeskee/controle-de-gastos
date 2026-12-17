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

-- ===========================================================================
-- Teste grátis, planos e painel do admin
-- (pode rodar esta parte de novo sem problema)
-- ===========================================================================

-- ---------------------------------------------------------------- assinaturas
-- Teste grátis e plano de cada conta. Só o servidor muda esta tabela (o admin pelo painel e, no
-- futuro, o pagamento). A pessoa logada só consegue LER a própria linha: ninguém aumenta o
-- próprio teste pelo navegador.
create table if not exists public.assinaturas (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  inicio_teste date not null default current_date,
  pago_ate     date,
  plano        text check (plano in ('basico', 'completo')),
  -- acesso liberado pelo admin, sem pagamento
  cortesia     boolean not null default false,
  -- lembrete só para o admin
  nota         text check (char_length(nota) <= 300),
  -- como paga: 'mensal' ou 'anual' (quem marca é o pagamento; vazio conta como mensal)
  periodo      text check (periodo in ('mensal', 'anual')),
  criado_em    timestamptz not null default now()
);
alter table public.assinaturas enable row level security;
drop policy if exists assinaturas_ler_propria on public.assinaturas;
create policy assinaturas_ler_propria on public.assinaturas
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.assinaturas from anon;

-- Toda conta nova ganha a linha, com o teste começando no dia do cadastro
create or replace function public.criar_assinatura() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.assinaturas (user_id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists ao_criar_conta on auth.users;
create trigger ao_criar_conta after insert on auth.users for each row execute function public.criar_assinatura();
-- Contas que já existiam ganham a linha também (o teste delas começa hoje)
insert into public.assinaturas (user_id) select id from auth.users on conflict do nothing;

-- ---------------------------------------------------------------- admins
-- Quem é dono do app. Ninguém consegue se colocar aqui pelo site: não há regra que deixe inserir.
-- Para virar admin, rode no SQL Editor (trocando o e-mail):
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'seu@email.com'
--   on conflict do nothing;
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
drop policy if exists admins_ver_proprio on public.admins;
create policy admins_ver_proprio on public.admins
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.admins from anon;

-- A pessoa logada é admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------- painel do admin
-- Lista de contas. Mostra só dados da CONTA e quantidades: as transações, contas e metas de
-- cada pessoa continuam visíveis apenas para ela. Quem não é admin recebe a lista vazia.
drop function if exists public.admin_contas();
drop function if exists public.admin_tamanho_banco();
create function public.admin_contas()
returns table (
  user_id uuid, email text, nome text, criada_em timestamptz, ultimo_acesso timestamptz,
  entrou_com text, inicio_teste date, pago_ate date, plano text, cortesia boolean, nota text,
  periodo text, transacoes integer, metas integer, tamanho bigint, ultima_alteracao timestamptz
)
language sql stable security definer set search_path = '' as $$
  select u.id, u.email::text, nullif(c.data -> 'settings' ->> 'name', ''), u.created_at, u.last_sign_in_at,
         coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
         a.inicio_teste, a.pago_ate, a.plano, coalesce(a.cortesia, false), a.nota, a.periodo,
         coalesce(jsonb_array_length(c.data -> 'transactions'), 0),
         coalesce(jsonb_array_length(c.data -> 'goals'), 0),
         coalesce(octet_length(c.data::text), 0)::bigint,
         c.updated_at
  from auth.users u
  left join public.cadernos c on c.user_id = u.id
  left join public.assinaturas a on a.user_id = u.id
  where public.is_admin()
  order by u.created_at desc
$$;
revoke all on function public.admin_contas() from public, anon;
grant execute on function public.admin_contas() to authenticated;

-- Números gerais do quadro "Uso dos planos grátis": tamanho do banco e quantas pessoas entraram.
-- (O limite do Supabase conta "usuários ativos no mês"; aqui é quem fez login no mês, um valor aproximado.)
create or replace function public.admin_uso()
returns table (banco_bytes bigint, ativos_mes bigint, ativos_7d bigint, novas_7d bigint)
language sql stable security definer set search_path = '' as $$
  select pg_catalog.pg_database_size(pg_catalog.current_database()),
         (select count(*) from auth.users where last_sign_in_at >= date_trunc('month', now())),
         (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
         (select count(*) from auth.users where created_at >= now() - interval '7 days')
  where public.is_admin()
$$;
revoke all on function public.admin_uso() from public, anon;
grant execute on function public.admin_uso() to authenticated;

-- Libera (ou tira) o acesso de uma conta. ate = null tira a liberação: a conta volta a depender do teste grátis.
create or replace function public.admin_definir_acesso(alvo uuid, ate date, plano_novo text, nota_nova text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Só para administradores' using errcode = '42501';
  end if;
  if plano_novo is not null and plano_novo not in ('basico', 'completo') then
    raise exception 'Plano inválido';
  end if;
  insert into public.assinaturas (user_id, pago_ate, plano, cortesia, nota)
  values (alvo, ate, case when ate is null then null else plano_novo end, ate is not null, nullif(trim(nota_nova), ''))
  on conflict (user_id) do update
    set pago_ate = excluded.pago_ate, plano = excluded.plano, cortesia = excluded.cortesia, nota = excluded.nota;
end $$;
revoke all on function public.admin_definir_acesso(uuid, date, text, text) from public, anon;
grant execute on function public.admin_definir_acesso(uuid, date, text, text) to authenticated;

-- ---------------------------------------------------------------- trava do teste grátis
-- A regra de verdade: conta com o teste vencido e sem plano (ou liberação do admin) NÃO consegue
-- salvar o caderno. Continua podendo LER, para baixar a cópia dos próprios dados.
-- O dia conta no horário de Brasília, igual ao que o app mostra.
-- O 14 abaixo é o DIAS_GRATIS de src/lib/acesso.ts: se mudar um, mude o outro.
create or replace function public.acesso_ativo() returns boolean
language sql stable security definer set search_path = '' as $$
  select
    exists (select 1 from public.admins where user_id = (select auth.uid()))
    or coalesce((
      select a.pago_ate >= (now() at time zone 'America/Sao_Paulo')::date
          or (now() at time zone 'America/Sao_Paulo')::date < a.inicio_teste + 14
      from public.assinaturas a
      where a.user_id = (select auth.uid())
    ), false)
$$;
revoke all on function public.acesso_ativo() from public, anon;
grant execute on function public.acesso_ativo() to authenticated;

-- Refaz as regras de criar e alterar o caderno, agora exigindo o acesso ativo.
-- (A regra de ler fica igual: a pessoa sempre vê o próprio caderno.)
drop policy if exists cadernos_criar on public.cadernos;
drop policy if exists cadernos_alterar on public.cadernos;
create policy cadernos_criar on public.cadernos
  for insert to authenticated with check ((select auth.uid()) = user_id and (select public.acesso_ativo()));
create policy cadernos_alterar on public.cadernos
  for update to authenticated
  using ((select auth.uid()) = user_id and (select public.acesso_ativo()))
  with check ((select auth.uid()) = user_id and (select public.acesso_ativo()));
