-- Migração 017: visualizações com data, para o ranking "Categorias mais acessadas" dos últimos 30 dias.
-- Guarda só o id do fornecedor e a data da visualização. Não guarda quem acessou.
-- Os registros com mais de 90 dias são apagados a cada nova visualização (sem pg_cron).
-- Rodar no Supabase (SQL Editor) ANTES de publicar o código que usa estas funções.

create table if not exists public.supplier_views (
  id          bigint generated always as identity primary key,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists supplier_views_supplier_data_idx on public.supplier_views(supplier_id, created_at);
create index if not exists supplier_views_data_idx on public.supplier_views(created_at);

-- Ninguém lê nem escreve a tabela diretamente: só as funções abaixo (security definer).
alter table public.supplier_views enable row level security;
revoke all on public.supplier_views from public, anon, authenticated;

-- Mesma regra da migração 019 (catálogo, aprovação, limite por usuário), agora também registra a data.
create or replace function public.increment_supplier_views(p_supplier_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.pode_ver_catalogo() then
    return;
  end if;
  if not exists (
    select 1 from public.suppliers
    where id = p_supplier_id and approval_status = 'approved'
  ) then
    return;
  end if;
  if not public.consume_limite_usuario('visualizacao', p_supplier_id::text) then
    return;
  end if;
  perform set_config('spf.contando_visualizacao', '1', true);
  update public.suppliers set views = views + 1
  where id = p_supplier_id and approval_status = 'approved';
  perform set_config('spf.contando_visualizacao', '', true);
  insert into public.supplier_views (supplier_id) values (p_supplier_id);
  delete from public.supplier_views where created_at < now() - interval '90 days';
end;
$$;
revoke all on function public.increment_supplier_views(uuid) from public, anon;
grant execute on function public.increment_supplier_views(uuid) to authenticated;

-- Quantas visualizações cada fornecedor aprovado teve nos últimos 30 dias.
-- Só para quem pode ver o catálogo (assinante, dono ou administrador); para os demais, volta vazio.
create or replace function public.visualizacoes_30_dias()
returns table(supplier_id uuid, accesses bigint)
language sql
stable
security definer
set search_path = public
as $$
  select v.supplier_id, count(*)::bigint
  from public.supplier_views v
  join public.suppliers s on s.id = v.supplier_id and s.approval_status = 'approved'
  where public.pode_ver_catalogo()
    and v.created_at >= now() - interval '30 days'
  group by v.supplier_id;
$$;
revoke all on function public.visualizacoes_30_dias() from public, anon;
grant execute on function public.visualizacoes_30_dias() to authenticated;
