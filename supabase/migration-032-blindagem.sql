-- Migração 032: blindagem da auditoria de segurança (dezembro de 2026).
-- Aprovada pelo responsável. Pode ser rodada mais de uma vez (create or replace / idempotente).
--
-- O que muda:
--  1) armazenamento_tem_espaco(p_uid): quem está logado só consulta a própria pasta (ou é admin).
--  2) registra_visita_home(): teto global por hora antes de inserir.
--  3) find_supplier_duplicate(): responde só se existe duplicado, sem dizer em qual campo bate.
--  4) fornecedor_existe(slug): só confirma fornecedor aprovado (não revela cadastros pendentes).
--
-- Não muda aqui: UPDATE em suppliers. O admin usa a mesma role authenticated; a proteção principal
-- continua sendo o trigger suppliers_guard.

-- ---------- 1) Espaço no bucket: só a própria pasta ----------
create or replace function public.armazenamento_tem_espaco(p_uid text)
returns boolean
language sql
security definer
stable
set search_path = public, storage
as $$
  select case
    when public.is_admin() then true
    when p_uid is distinct from auth.uid()::text then false
    else (
      select count(*)
      from storage.objects o
      where o.bucket_id = 'supplier-images'
        and (storage.foldername(o.name))[1] = p_uid
    ) < 200
  end;
$$;

revoke all on function public.armazenamento_tem_espaco(text) from public, anon;
grant execute on function public.armazenamento_tem_espaco(text) to authenticated;

-- ---------- 2) Visitas da home: teto global por hora ----------
-- Limite de volume: protege a tabela contra inserção em massa. Ao atingir o teto a visita não é
-- contada, e a página continua funcionando. Ajustar o número 20000 conforme o tráfego real.
create or replace function public.registra_visita_home()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.consume_rate_limit('visita:home:global', 20000, 3600) then
    return;
  end if;
  insert into public.visitas_home default values;
end;
$$;

grant execute on function public.registra_visita_home() to anon, authenticated;

-- ---------- 3) Duplicado: só sim ou não, sem revelar o campo ----------
-- Mantém a assinatura (name, field) para o cliente atual. Quando existe duplicado, devolve uma linha
-- com field = 'contato' e name = null. Quem chama não sabe se bateu Instagram ou WhatsApp.
create or replace function public.find_supplier_duplicate(
  p_instagram text,
  p_whatsapp text,
  p_exclude uuid default null
)
returns table (name text, field text)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.consume_limite_usuario('duplicado') then
    raise exception 'Muitas verificações seguidas. Aguarde alguns minutos e tente de novo.';
  end if;

  return query
  select null::text, 'contato'::text
  where exists (
    select 1
    from public.supplier_contacts c
    join public.suppliers s on s.id = c.supplier_id
    where (p_exclude is null or s.id <> p_exclude)
      and (
        (nullif(lower(p_instagram), '') is not null and lower(c.instagram) = lower(p_instagram))
        or (nullif(p_whatsapp, '') is not null and (case
              when length(regexp_replace(coalesce(c.whatsapp, ''), '\D', '', 'g')) >= 11
                then right(regexp_replace(c.whatsapp, '\D', '', 'g'), 11)
              else regexp_replace(coalesce(c.whatsapp, ''), '\D', '', 'g')
            end) = p_whatsapp)
      )
  );
end;
$$;

revoke all on function public.find_supplier_duplicate(text, text, uuid) from public, anon;
grant execute on function public.find_supplier_duplicate(text, text, uuid) to authenticated;

-- ---------- 4) Existência de fornecedor: só aprovado ----------
create or replace function public.fornecedor_existe(p_slug text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.suppliers
    where slug = p_slug and approval_status = 'approved'
  );
$$;

revoke all on function public.fornecedor_existe(text) from public;
grant execute on function public.fornecedor_existe(text) to anon, authenticated;
