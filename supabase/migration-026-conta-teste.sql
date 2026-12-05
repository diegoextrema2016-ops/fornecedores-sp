-- Conta de teste (plano 'teste', sem pagamento): vê as fichas, mas não os contatos.
-- Rodar uma vez no SQL Editor do Supabase (projeto de produção). É idempotente.
-- Só fazer depois do deploy do código que cria as contas de teste.

-- 1) Assinatura paga: ativa, com prazo vigente e fora do plano de teste.
create or replace function public.has_paid_subscription()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = auth.uid() and s.status = 'active' and s.plan <> 'teste' and s.expires_at > now()
  );
$$;

revoke all on function public.has_paid_subscription() from public;
grant execute on function public.has_paid_subscription() to anon, authenticated;

-- 2) Contatos (WhatsApp, Instagram, endereço) só para assinante pago, administrador ou dono.
drop policy if exists "contacts_read_subscribers" on public.supplier_contacts;
create policy "contacts_read_subscribers" on public.supplier_contacts
  for select using (
    public.is_admin()
    or public.fornecedor_do_usuario(supplier_id)
    or (
      public.has_paid_subscription()
      and exists (select 1 from public.suppliers s where s.id = supplier_id and s.approval_status = 'approved')
    )
  );
