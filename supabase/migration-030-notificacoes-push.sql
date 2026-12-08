-- Migração 030: notificações push para o administrador (nova assinatura aprovada).
-- As duas tabelas ficam sem acesso direto pelo navegador (RLS ligado e sem políticas):
-- só o servidor (chave de serviço, em /api) lê e grava. O servidor confere se quem pede é administrador.

-- Dispositivos do administrador que recebem as notificações (um por navegador/celular).
create table if not exists public.push_dispositivos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  token           text not null unique,            -- token do FCM deste navegador/celular
  plataforma      text not null default 'web',     -- 'android', 'ios', 'desktop' ou 'web'
  nome            text not null default '',        -- apelido dado pelo administrador (ex.: "Meu Android")
  ativo           boolean not null default true,
  criado_em       timestamptz not null default now(),
  ultimo_envio_em timestamptz,
  ultimo_erro     text not null default ''         -- último motivo de falha (sem dados pessoais)
);
create index if not exists push_dispositivos_user_idx on public.push_dispositivos (user_id);

-- Histórico de envios. A chave única impede enviar duas vezes a mesma notificação
-- (ex.: webhook do Mercado Pago entregue de novo).
create table if not exists public.push_envios (
  id           uuid primary key default gen_random_uuid(),
  chave        text not null unique,               -- ex.: 'assinatura:<uuid>' ou 'teste:<uuid>'
  tipo         text not null check (tipo in ('nova', 'renovacao', 'teste')),
  titulo       text not null default '',
  corpo        text not null default '',
  link         text not null default '',
  dispositivos integer not null default 0,
  entregues    integer not null default 0,
  falhas       integer not null default 0,
  criado_em    timestamptz not null default now()
);
create index if not exists push_envios_criado_idx on public.push_envios (criado_em desc);

alter table public.push_dispositivos enable row level security;
alter table public.push_envios enable row level security;
revoke all on public.push_dispositivos from public, anon, authenticated;
revoke all on public.push_envios from public, anon, authenticated;
