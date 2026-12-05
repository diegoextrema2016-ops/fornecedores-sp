-- Envio automático dos avisos de novo fornecedor.
-- Ao aprovar um fornecedor (não demo), o banco chama /api/avisos/enviar com um segredo compartilhado.
-- URL e segredo ficam na tabela avisos_config, que não é acessível pela API pública.
-- Preenchimento (feito uma vez, fora deste arquivo, com o mesmo valor da variável AVISOS_SECRET na Vercel):
--   insert into public.avisos_config (chave, valor) values ('url', 'https://www.fornecedoresdesp.com.br/api/avisos/enviar'), ('secret', '<segredo>');
-- Se faltar a URL ou o segredo, a chamada é ignorada e os avisos continuam pendentes.

create extension if not exists pg_net with schema extensions;

create table if not exists public.avisos_config (
  chave text primary key,
  valor text not null
);
alter table public.avisos_config enable row level security;
revoke all on public.avisos_config from public, anon, authenticated;

create or replace function public.dispara_avisos_fornecedor()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  url text;
  segredo text;
begin
  if new.approval_status = 'approved'
     and not coalesce(new.is_demo, false)
     and (tg_op = 'INSERT' or old.approval_status is distinct from 'approved') then
    select valor into url from public.avisos_config where chave = 'url';
    select valor into segredo from public.avisos_config where chave = 'secret';
    if coalesce(url, '') <> '' and coalesce(segredo, '') <> '' then
      perform net.http_post(
        url := url,
        headers := jsonb_build_object('content-type', 'application/json', 'x-avisos-secret', segredo),
        body := jsonb_build_object('supplierId', new.id)
      );
    end if;
  end if;
  return new;
end;
$$;

-- Roda depois do gatilho que cria os avisos (suppliers_avisa_aprovacao).
drop trigger if exists suppliers_dispara_avisos on public.suppliers;
create trigger suppliers_dispara_avisos
  after insert or update of approval_status on public.suppliers
  for each row execute function public.dispara_avisos_fornecedor();

-- Ninguém chama essa função nem lê a tabela de configuração pela API pública.
revoke all on function public.dispara_avisos_fornecedor() from public, anon, authenticated;
