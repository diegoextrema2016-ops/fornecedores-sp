// O envio ao servidor da Meta precisa deixar registro de sucesso e de falha, sem token e sem dado pessoal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enviaParaMeta, montaEvento } from '../servidor/meta-capi.js';

async function comMock(resposta, fn) {
  const logs = [];
  const erros = [];
  const log0 = console.log;
  const err0 = console.error;
  const fetch0 = globalThis.fetch;
  console.log = (...a) => logs.push(a.join(' '));
  console.error = (...a) => erros.push(a.join(' '));
  globalThis.fetch = async () => resposta;
  try {
    const ok = await fn();
    return { ok, logs, erros };
  } finally {
    console.log = log0;
    console.error = err0;
    globalThis.fetch = fetch0;
  }
}

const evento = montaEvento({ nome: 'Purchase', eventId: 'a'.repeat(32), valor: 29.9, nomeProduto: 'Teste', url: 'https://x.test/conta' });
const TOKEN_FAKE = 'TOKEN-SECRETO-123';

test('envio aceito: registra status, quantidade e rastreio sem o token', async () => {
  const resposta = new Response(JSON.stringify({ events_received: 1, fbtrace_id: 'TRACE1' }), { status: 200 });
  const { ok, logs, erros } = await comMock(resposta, () => enviaParaMeta(evento, { token: TOKEN_FAKE, pixelId: '1' }));
  assert.equal(ok, true);
  assert.equal(erros.length, 0);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /envio aceito Purchase 200 recebidos 1 rastreio TRACE1/);
  assert.ok(!logs[0].includes(TOKEN_FAKE));
});

test('envio recusado: registra a mensagem da Meta sem o token', async () => {
  const resposta = new Response(JSON.stringify({ error: { message: 'Token inválido' } }), { status: 400 });
  const { ok, erros } = await comMock(resposta, () => enviaParaMeta(evento, { token: TOKEN_FAKE, pixelId: '1' }));
  assert.equal(ok, false);
  assert.match(erros[0], /envio recusado Purchase 400 Token inválido/);
  assert.ok(!erros[0].includes(TOKEN_FAKE));
});

test('sem token: avisa no registro e não envia', async () => {
  const { ok, erros } = await comMock(new Response('{}', { status: 200 }), () => enviaParaMeta(evento, { token: '', pixelId: '1' }));
  assert.equal(ok, false);
  assert.match(erros[0], /sem token ou pixel configurado Purchase/);
});
