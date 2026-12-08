-- Migração 031: guarda o motivo da recusa do Mercado Pago (status_detail), para o site mostrar a mensagem certa.
-- Coluna nova, sem valor padrão perigoso. O webhook só grava este campo; nada no navegador lê a tabela direto.
alter table public.subscriptions add column if not exists mp_status_detail text not null default '';
