-- Telefone/WhatsApp no cadastro de conta, com consentimento próprio (separado do aviso por e-mail).
-- Rodar uma vez no SQL Editor do Supabase (projeto de produção). É idempotente.
-- Não rodar antes de aprovar o deploy do código que envia phone/phone_opt_in.

-- 1) Colunas no perfil. Quem não marcou a caixinha não recebe mensagem por telefone.
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists phone_opt_in boolean not null default false;
alter table public.profiles add column if not exists phone_opt_in_at timestamptz;

-- 2) Cadastro: lê telefone e consentimento dos metadados do signUp, além do opt-in de avisos.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  quer_avisos boolean := coalesce((new.raw_user_meta_data->>'news_opt_in')::boolean, false);
  telefone text := coalesce(nullif(trim(new.raw_user_meta_data->>'phone'), ''), '');
  quer_telefone boolean := telefone <> '' and coalesce((new.raw_user_meta_data->>'phone_opt_in')::boolean, false);
begin
  insert into public.profiles (id, name, email, type, news_opt_in, news_opt_in_at, phone, phone_opt_in, phone_opt_in_at)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)),
    lower(new.email),
    'comprador',
    quer_avisos,
    case when quer_avisos then now() end,
    telefone,
    quer_telefone,
    case when quer_telefone then now() end
  )
  on conflict do nothing;
  return new;
end;
$$;
