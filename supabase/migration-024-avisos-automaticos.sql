-- Envio automático dos avisos de novo fornecedor.
-- Ao aprovar um fornecedor (não demo), o banco chama /api/avisos/enviar com um segredo compartilhado.
-- O segredo e a URL ficam em configurações do banco, fora deste arquivo:
--   alter database postgres set app.avisos_url = 'https://www.fornecedoresdesp.com.br/api/avisos/enviar';
--   alter database postgres set app.avisos_secret = '<mesmo valor da variável AVISOS_SECRET na Vercel>';
-- Se alguma das duas não estiver configurada, a chamada é ignorada e os avisos continuam pendentes.

create extension if not exists pg_net with schema extensions;

create or replace function public.dispara_avisos_fornecedor()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  url text := current_setting('app.avisos_url', true);
  segredo text := current_setting('app.avisos_secret', true);
begin
  if new.approval_status = 'approved'
     and not coalesce(new.is_demo, false)
     and (tg_op = 'INSERT' or old.approval_status is distinct from 'approved')
     and coalesce(url, '') <> '' and coalesce(segredo, '') <> '' then
    perform net.http_post(
      url := url,
      headers := jsonb_build_object('content-type', 'application/json', 'x-avisos-secret', segredo),
      body := jsonb_build_object('supplierId', new.id)
    );
  end if;
  return new;
end;
$$;

-- Roda depois do gatilho que cria os avisos (nome em ordem alfabética: 'suppliers_avisa_aprovacao' vem antes).
drop trigger if exists suppliers_dispara_avisos on public.suppliers;
create trigger suppliers_dispara_avisos
  after insert or update of approval_status on public.suppliers
  for each row execute function public.dispara_avisos_fornecedor();

-- Ninguém chama essa função pela API pública.
revoke all on function public.dispara_avisos_fornecedor() from public, anon, authenticated;
