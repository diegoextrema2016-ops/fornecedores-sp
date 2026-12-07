-- Confirmação própria do aviso de novos fornecedores por e-mail (opt-in em dois passos).
-- Rodar uma vez no SQL Editor do Supabase (projeto de produção). É idempotente.
-- Ordem: rodar esta migração ANTES de publicar o código que usa news_opt_in_confirmed_at.

-- 1) Data da confirmação pelo link do e-mail. Sem ela, nenhum aviso por e-mail sai.
alter table public.profiles add column if not exists news_opt_in_confirmed_at timestamptz;

-- 2) Quem já tinha aceitado, com o e-mail confirmado antes desta mudança (a confirmação do Supabase estava ligada),
--    fica confirmado. Quem se cadastrou depois da mudança precisa confirmar pelo link.
update public.profiles p
   set news_opt_in_confirmed_at = coalesce(p.news_opt_in_at, now())
  from auth.users u
 where u.id = p.id
   and p.news_opt_in
   and p.news_opt_in_confirmed_at is null
   and u.email_confirmed_at is not null
   and u.email_confirmed_at < '2026-12-07 19:30:00+00';

-- 3) Tokens do link de confirmação: guarda só o hash, expira em 7 dias e some ao ser usado.
create table if not exists public.news_optin_tokens (
  token_hash text primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists news_optin_tokens_user_idx on public.news_optin_tokens (user_id);
alter table public.news_optin_tokens enable row level security;
revoke all on public.news_optin_tokens from public, anon, authenticated;

-- 4) Perfil: a conta logada não escreve mais tudo na tabela. Só o nome e o tipo (o admin muda o tipo).
--    O opt-in e a confirmação passam pelo servidor, que usa a chave de serviço. Assim ninguém confirma a própria inscrição pelo navegador.
revoke update on public.profiles from authenticated;
grant update (name, type) on public.profiles to authenticated;
