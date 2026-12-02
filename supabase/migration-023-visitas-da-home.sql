-- ============================================================================
-- Migração 023: contador simples de visitas à página inicial (/).
--
-- Cada carregamento da landing grava uma linha com a data e a hora. Não guarda IP, cookie,
-- identificador de navegador nem qualquer dado de pessoa. Não há leitura direta da tabela:
-- o visitante só registra uma visita; só o administrador lê o resumo.
--
-- Rode uma vez no SQL Editor do Supabase. É aditiva: não altera tabelas existentes.
-- ============================================================================

create table if not exists public.visitas_home (
  id        bigint generated always as identity primary key,
  criada_em timestamptz not null default now()
);

alter table public.visitas_home enable row level security;
-- Sem políticas: ninguém lê ou escreve a tabela direto. Só pelas funções abaixo.
revoke all on table public.visitas_home from public, anon, authenticated;

-- Registra uma visita à página inicial. Qualquer visitante pode chamar.
create or replace function public.registra_visita_home()
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.visitas_home default values;
$$;

-- Resumo para o administrador: hoje, últimos 7 e 30 dias e a contagem por dia (horário de São Paulo).
create or replace function public.visitas_home_resumo()
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  inicio_do_dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if not public.is_admin() then
    raise exception 'Somente administrador.' using errcode = '42501';
  end if;

  return json_build_object(
    'hoje', (select count(*) from public.visitas_home v where v.criada_em >= inicio_do_dia),
    'sete_dias', (select count(*) from public.visitas_home v where v.criada_em > now() - interval '7 days'),
    'trinta_dias', (select count(*) from public.visitas_home v where v.criada_em > now() - interval '30 days'),
    'dias', (
      select coalesce(json_agg(json_build_object('dia', d.dia, 'total', d.total) order by d.dia desc), '[]'::json)
      from (
        select (v.criada_em at time zone 'America/Sao_Paulo')::date as dia, count(*) as total
        from public.visitas_home v
        where v.criada_em > now() - interval '30 days'
        group by 1
      ) d
    )
  );
end;
$$;

grant execute on function public.registra_visita_home() to anon, authenticated;
revoke all on function public.visitas_home_resumo() from public, anon;
grant execute on function public.visitas_home_resumo() to authenticated;
