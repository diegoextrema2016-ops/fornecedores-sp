import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('o módulo de rastreamento exporta o evento de cadastro concluído', () => {
  const src = readFileSync(new URL('../js/rastreamento.js', import.meta.url), 'utf8');
  assert.match(src, /export function registroConcluido\(\)/);
  assert.match(src, /'CompleteRegistration'/);
});

test('o cadastro dispara o evento depois de criar a conta', () => {
  const src = readFileSync(new URL('../js/pages-account.js', import.meta.url), 'utf8');
  const posCadastro = src.indexOf('await store.auth.signUp');
  const posEvento = src.indexOf('registroConcluido();');
  assert.ok(posCadastro > 0 && posEvento > posCadastro);
});

test('a política de privacidade cita o cadastro concluído entre os eventos', () => {
  const src = readFileSync(new URL('../js/pages-public.js', import.meta.url), 'utf8');
  assert.match(src, /cadastro concluído/);
});
