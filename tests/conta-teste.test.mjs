// Conta de teste: validação do pedido do administrador, senha temporária e regra de contatos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validaTeste, geraSenha, DURACOES_MINUTOS } from '../servidor/testes.js';
import { hasPaidSubscription, hasActiveSubscription, PLANO_TESTE } from '../js/assinatura.js';

const agora = Date.parse('2026-12-05T20:00:00Z');
const daqui = (min) => new Date(agora + min * 60000).toISOString();
const sub = (planId, status, minutos) => ({ planId, status, expiresAt: daqui(minutos) });

test('durações permitidas são 30 min, 1, 2 e 3 horas', () => {
  assert.deepEqual(DURACOES_MINUTOS, [30, 60, 120, 180]);
});

test('pedido válido é normalizado (nome sem espaços, e-mail em minúsculas)', () => {
  const r = validaTeste({ nome: '  Ana  ', email: ' Ana@Exemplo.com ', minutos: '60' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, { nome: 'Ana', email: 'ana@exemplo.com', minutos: 60 });
});

test('duração fora da lista é recusada', () => {
  assert.equal(validaTeste({ nome: 'Ana', email: 'ana@exemplo.com', minutos: 45 }).ok, false);
  assert.equal(validaTeste({ nome: 'Ana', email: 'ana@exemplo.com', minutos: 1440 }).errors.minutos !== undefined, true);
});

test('nome curto e e-mail inválido são recusados com mensagem por campo', () => {
  const r = validaTeste({ nome: 'A', email: 'sem-arroba', minutos: 30 });
  assert.equal(r.ok, false);
  assert.ok(r.errors.nome);
  assert.ok(r.errors.email);
});

test('senha temporária tem 12 caracteres sem caracteres ambíguos', () => {
  const senha = geraSenha();
  assert.equal(senha.length, 12);
  assert.match(senha, /^[A-Za-z0-9]+$/);
  assert.doesNotMatch(senha, /[0OIl1]/);
  assert.notEqual(geraSenha(), geraSenha());
});

test('conta de teste dá acesso ao catálogo, mas não conta como assinatura paga', () => {
  const lista = [sub(PLANO_TESTE, 'active', 30)];
  assert.equal(hasActiveSubscription(lista, agora), true);
  assert.equal(hasPaidSubscription(lista, agora), false);
});

test('assinatura paga ativa libera contatos, mesmo com um teste junto', () => {
  const lista = [sub(PLANO_TESTE, 'active', 30), sub('mensal', 'active', 60 * 24 * 30)];
  assert.equal(hasPaidSubscription(lista, agora), true);
});

test('teste vencido não dá acesso nem contatos', () => {
  const lista = [sub(PLANO_TESTE, 'active', -1)];
  assert.equal(hasActiveSubscription(lista, agora), false);
  assert.equal(hasPaidSubscription(lista, agora), false);
});

test('assinatura paga cancelada ou pendente não libera contatos', () => {
  assert.equal(hasPaidSubscription([sub('mensal', 'cancelled', 60)], agora), false);
  assert.equal(hasPaidSubscription([sub('anual', 'pending', 60)], agora), false);
});

test('resposta 201 sem corpo (return=minimal) não quebra a leitura', async () => {
  const { lerCorpoSupabase } = await import('../servidor/mercadopago.js');
  assert.equal(lerCorpoSupabase(201, ''), null);
  assert.equal(lerCorpoSupabase(204, ''), null);
  assert.deepEqual(lerCorpoSupabase(200, '[{"id":1}]'), [{ id: 1 }]);
});
