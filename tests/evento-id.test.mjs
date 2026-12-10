// Regressão: o identificador de cada compra precisa passar na validação do servidor (eventIdValido).
// Antes, o UUID com hífens era recusado: event_id ficava NULL, event_consent virava false e o Purchase não saía.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novoIdentificador } from '../js/rastreamento.js';
import { eventIdValido } from '../servidor/meta-capi.js';

test('identificador de compra passa na validação do servidor (com randomUUID)', () => {
  const id = novoIdentificador({ randomUUID: () => '81eedf9c-39f2-4dda-a3db-bf1dcbefcaa2' });
  assert.equal(id, '81eedf9c39f24ddaa3dbbf1dcbefcaa2');
  assert.equal(eventIdValido(id), id);
});

test('identificador de compra passa na validação do servidor (sem randomUUID)', () => {
  const cripto = { getRandomValues: (b) => { b.fill(171); return b; } };
  const id = novoIdentificador(cripto);
  assert.equal(eventIdValido(id), id);
});

test('identificador gerado de verdade é aceito pelo servidor', () => {
  for (let i = 0; i < 20; i++) {
    const id = novoIdentificador();
    assert.notEqual(eventIdValido(id), null, `recusado: ${id}`);
  }
});
