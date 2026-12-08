-- Migração 029: o administrador não tem limite na checagem de duplicado.
-- Motivo: o cadastro de fornecedores chama a checagem de duplicado a cada salvamento. O limite de 20 por hora
-- (migração 011) era pensado para visitantes e bloqueava o administrador ao cadastrar vários fornecedores seguidos
-- ("Muitas verificações seguidas. Aguarde alguns minutos e tente de novo.").
-- Para os demais usuários nada muda: o limite continua de 20 checagens por hora.

create or replace function public.consume_limite_usuario(p_acao text, p_alvo text default '')
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  lim int;
  jan int;
begin
  if uid is null then
    return false;
  end if;

  if p_acao <> 'visualizacao' and coalesce(p_alvo, '') <> '' then
    raise exception 'Alvo não permitido para esta ação.';
  end if;

  if p_acao = 'visualizacao'
     and coalesce(p_alvo, '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Identificador de fornecedor inválido.';
  end if;

  -- Administrador (dono do site) cadastra muitos fornecedores seguidos: sem limite de checagem de duplicado.
  if p_acao = 'duplicado' and public.is_admin() then
    return true;
  end if;

  case p_acao
    when 'sugerir'       then lim := 100; jan := 3600;   -- sugestões de descrição com IA por hora
    when 'duplicado'     then lim := 20;  jan := 3600;   -- checagens de duplicado por hora
    when 'busca'         then lim := 300; jan := 3600;   -- buscas registradas por hora
    when 'visualizacao'  then lim := 1;   jan := 86400;  -- uma contagem por fornecedor por dia
    else raise exception 'Ação de limite desconhecida.';
  end case;
  return public.consume_rate_limit(p_acao || ':' || uid::text || ':' || coalesce(p_alvo, ''), lim, jan);
end;
$$;

revoke all on function public.consume_limite_usuario(text, text) from public, anon;
grant execute on function public.consume_limite_usuario(text, text) to authenticated;
