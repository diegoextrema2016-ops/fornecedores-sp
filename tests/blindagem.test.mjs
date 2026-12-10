// Blindagem (auditoria dez/2026): garante que as correções continuam no código.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const ler = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('armazenamento: só a própria pasta (ou admin) conta objetos', () => {
  const sql = ler('supabase/migration-032-blindagem.sql');
  assert.match(sql, /p_uid is distinct from auth\.uid\(\)::text then false/);
  assert.match(sql, /when public\.is_admin\(\) then true/);
});

test('visitas da home: teto global por hora antes de inserir', () => {
  const sql = ler('supabase/migration-032-blindagem.sql');
  assert.match(sql, /consume_rate_limit\('visita:home:global', 20000, 3600\)/);
  const cap = sql.indexOf('consume_rate_limit(\'visita');
  const ins = sql.indexOf('insert into public.visitas_home');
  assert.ok(cap > 0 && ins > cap, 'o teto precisa vir antes do insert');
});

test('duplicado: a função não revela o campo que bateu', () => {
  const sql = ler('supabase/migration-032-blindagem.sql');
  assert.match(sql, /select null::text, 'contato'::text/);
  assert.doesNotMatch(sql.split('find_supplier_duplicate')[2] || '', /'instagram'::text|'whatsapp'::text/);
  const store = ler('js/store.js');
  assert.doesNotMatch(store, /este Instagram|este WhatsApp/);
});

test('fornecedor_existe: só confirma fornecedor aprovado', () => {
  const sql = ler('supabase/migration-032-blindagem.sql');
  assert.match(sql, /slug = p_slug and approval_status = 'approved'/);
});

test('fornecedor: origem fixa, nunca pelo header Host', () => {
  const src = ler('api/fornecedor/[slug].js');
  assert.doesNotMatch(src, /req\.headers\.host/);
  assert.match(src, /const ORIGEM_SITE = 'https:\/\/fornecedoresdesp\.com\.br'/);
});
