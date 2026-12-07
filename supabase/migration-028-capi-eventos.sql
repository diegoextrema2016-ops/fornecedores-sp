-- Eventos de compra pelo servidor (API de Conversões da Meta).
-- Rodar uma vez no SQL Editor do Supabase (projeto de produção). É idempotente.
-- Ordem: rodar ANTES de publicar o código que grava event_id e event_consent no pedido.

-- event_id: identificador aleatório da tentativa, o mesmo que o navegador usa (deduplicação na Meta).
-- event_consent: o navegador tinha cookies de marketing aceitos nessa tentativa. Sem isso, o servidor não envia nada.
alter table public.subscriptions add column if not exists event_id text;
alter table public.subscriptions add column if not exists event_consent boolean not null default false;
