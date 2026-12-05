// Telefone opcional no cadastro de conta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateUser } from '../js/utils.js';

const base = { name: 'Maria', email: 'maria@exemplo.com', password: '12345678', confirm: '12345678' };

test('telefone é opcional: cadastro sem telefone continua válido', () => {
  assert.equal(validateUser(base).ok, true);
  assert.equal(validateUser({ ...base, phone: '' }).ok, true);
});

test('telefone com DDD e número é aceito', () => {
  assert.equal(validateUser({ ...base, phone: '(11) 90000-0000' }).ok, true);
  assert.equal(validateUser({ ...base, phone: '11 3000-0000' }).ok, true);
  assert.equal(validateUser({ ...base, phone: '+55 11 90000-0000' }).ok, true);
});

test('telefone incompleto ou sem DDD é recusado com mensagem no campo phone', () => {
  const r = validateUser({ ...base, phone: '90000-0000' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.phone);
  assert.equal(validateUser({ ...base, phone: '123' }).ok, false);
});
