import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mensagemDoAviso } from '../api/avisos/enviar.js';

const aviso = {
  title: 'Novo fornecedor: Loja Exemplo',
  body: 'Acabou de entrar no portal. Confira o catálogo.',
  link: '/fornecedor/loja-exemplo',
  profiles: { email: 'pessoa@example.com', name: 'Ana' },
  suppliers: { name: 'Loja Exemplo', categories: { name: 'Moda feminina' } },
};

test('e-mail de novo fornecedor traz nome, categoria e rodapé com CNPJ', () => {
  const m = mensagemDoAviso(aviso);
  assert.equal(m.subject, 'Novo fornecedor no portal: Loja Exemplo');
  assert.match(m.html, /Loja Exemplo/);
  assert.match(m.html, /Categoria: Moda feminina/);
  assert.match(m.html, /CNPJ 55\.623\.105\/0001-99/);
});

test('e-mail tem link para sair e cabeçalho List-Unsubscribe', () => {
  const m = mensagemDoAviso(aviso);
  assert.match(m.html, /Minha conta/);
  assert.match(m.headers['List-Unsubscribe'], /<https?:\/\/.+\/conta>/);
});

test('e-mail não expõe contatos do fornecedor', () => {
  const html = mensagemDoAviso(aviso).html.toLowerCase();
  assert.doesNotMatch(html, /whatsapp|@gmail|\(11\)/);
});

test('texto do e-mail escapa HTML vindo do banco', () => {
  const m = mensagemDoAviso({ ...aviso, suppliers: { name: '<script>x</script>', categories: null } });
  assert.doesNotMatch(m.html, /<script>x<\/script>/);
});

test('migração 024 não guarda segredo no arquivo e não expõe a função', () => {
  const sql = readFileSync(new URL('../supabase/migration-024-avisos-automaticos.sql', import.meta.url), 'utf8');
  assert.doesNotMatch(sql, /app\.avisos_secret',\s*'[^']/);
  assert.match(sql, /revoke all on function public\.dispara_avisos_fornecedor\(\) from public, anon, authenticated/);
});
