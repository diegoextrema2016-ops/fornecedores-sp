import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { montaEvento, eventIdValido, enviaParaMeta } from '../servidor/meta-capi.js';

const ID_CONTA = '1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed';
const base = { nome: 'Purchase', eventId: 'a1b2c3d4e5f60718293a4b5c6d7e8f90', valor: 29.9, nomeProduto: 'Assinatura Fornecedores de SP', url: 'https://www.fornecedoresdesp.com.br/conta', usuarioId: ID_CONTA, agora: 1_700_000_000_000 };

test('evento leva o mesmo event_id do navegador, valor em BRL e tempo em segundos', () => {
  const e = montaEvento(base);
  assert.equal(e.event_id, base.eventId);
  assert.equal(e.event_name, 'Purchase');
  assert.equal(e.event_time, 1700000000);
  assert.equal(e.action_source, 'website');
  assert.equal(e.custom_data.currency, 'BRL');
  assert.equal(e.custom_data.value, 29.9);
});

test('o identificador da conta vai criptografado, nunca em texto puro', () => {
  const e = montaEvento(base);
  const payload = JSON.stringify(e);
  assert.equal(payload.includes(ID_CONTA), false);
  assert.match(e.user_data.external_id[0], /^[0-9a-f]{64}$/);
});

test('o evento não leva nome, e-mail, telefone nem endereço', () => {
  const payload = JSON.stringify(montaEvento({ ...base, usuarioId: undefined }));
  assert.equal(/email|e-mail|phone|telefone|first_name|last_name|nome/i.test(payload.replace(/Assinatura Fornecedores de SP/g, '')), false);
});

test('identificador do navegador só é aceito em hexadecimal de 16 a 64 caracteres', () => {
  assert.equal(eventIdValido('a1b2c3d4e5f60718293a4b5c6d7e8f90'), 'a1b2c3d4e5f60718293a4b5c6d7e8f90');
  assert.equal(eventIdValido('curto'), null);
  assert.equal(eventIdValido('<script>'), null);
  assert.equal(eventIdValido(undefined), null);
});

test('sem token configurado, nada é enviado à Meta', async () => {
  assert.equal(await enviaParaMeta(montaEvento(base), { token: '', pixelId: '1825652548675496' }), false);
});

test('criar-pagamento e webhook só enviam quando há consentimento e não é prévia', () => {
  const criar = readFileSync(new URL('../api/mercadopago/criar-pagamento.js', import.meta.url), 'utf8');
  const hook = readFileSync(new URL('../api/mercadopago/webhook.js', import.meta.url), 'utf8');
  assert.match(criar, /consentimento && !destino\.sandbox/);
  assert.match(hook, /linha\.event_consent && linha\.event_id && !destino\.sandbox/);
  assert.match(hook, /nome: 'Purchase'/);
});

test('migração 028 cria as colunas de evento no pedido', () => {
  const sql = readFileSync(new URL('../supabase/migration-028-capi-eventos.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists event_id text/);
  assert.match(sql, /add column if not exists event_consent boolean not null default false/);
});
