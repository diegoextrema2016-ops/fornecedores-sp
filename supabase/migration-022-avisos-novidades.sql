-- Avisos de novos fornecedores: opt-in no cadastro, aviso no site (tempo real) e e-mail.
-- Rodar uma vez no SQL Editor do Supabase (projeto de produção). É idempotente.

-- 1) Opt-in de novidades no perfil. Quem não marcou a caixinha não recebe nada.
alter table public.profiles add column if not exists news_opt_in boolean not null default false;
alter table public.profiles add column if not exists news_opt_in_at timestamptz;

-- 2) Cadastro: lê a escolha enviada nos metadados do signUp.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  quer_avisos boolean := coalesce((new.raw_user_meta_data->>'news_opt_in')::boolean, false);
begin
  insert into public.profiles (id, name, email, type, news_opt_in, news_opt_in_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    lower(new.email),
    'comprador',
    quer_avisos,
    case when quer_avisos then now() end
  )
  on conflict do nothing;
  return new;
end;
$$;

-- 3) Avisos guardados por usuário. Só o gatilho e o servidor escrevem; o usuário só lê os próprios e marca como lido.
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete cascade,
  title       text not null,
  body        text not null default '',
  link        text not null default '',
  created_at  timestamptz not null default now(),
  read_at     timestamptz,
  emailed_at  timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_pendentes_email_idx on public.notifications (supplier_id) where emailed_at is null;

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Tempo real: o site recebe o aviso assim que ele é criado.
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

-- 4) Gatilho: ao aprovar um fornecedor (não demo), cria um aviso para cada usuário que aceitou novidades.
create or replace function public.avisa_novo_fornecedor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.approval_status = 'approved'
     and not coalesce(new.is_demo, false)
     and (tg_op = 'INSERT' or old.approval_status is distinct from 'approved') then
    insert into public.notifications (user_id, supplier_id, title, body, link)
    select p.id,
           new.id,
           'Novo fornecedor: ' || new.name,
           'Acabou de entrar no portal. Confira o catálogo.',
           '/fornecedor/' || new.slug
    from public.profiles p
    where p.news_opt_in;
  end if;
  return new;
end;
$$;

drop trigger if exists suppliers_avisa_aprovacao on public.suppliers;
create trigger suppliers_avisa_aprovacao
  after insert or update of approval_status on public.suppliers
  for each row execute function public.avisa_novo_fornecedor();

-- Ninguém chama essas funções pela API pública.
revoke all on function public.avisa_novo_fornecedor() from public, anon, authenticated;
