-- Migração 016: segunda categoria opcional para o fornecedor.
-- Ex.: uma loja que vende iPhones (Eletrônicos) e relógios (Relógios).
-- Rodar no Supabase (SQL Editor) ANTES de publicar o código que usa esta coluna.
-- Não cria política nova: o RLS de "suppliers" (insert/update do dono e do administrador) já cobre a coluna.

alter table public.suppliers
  add column if not exists secondary_category_id uuid
  references public.categories(id) on delete set null;

create index if not exists suppliers_secondary_category_idx
  on public.suppliers(secondary_category_id);

-- Libera a leitura da nova coluna para visitantes e usuários logados (mesmo padrão da migração 008).
grant select (secondary_category_id) on public.suppliers to anon, authenticated;
