// Cronômetro da conta de teste: formato do tempo restante.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formataTempo } from '../js/utils.js';

test('mostra minutos e segundos até uma hora', () => {
  assert.equal(formataTempo(27 * 60000 + 5000), '27:05');
  assert.equal(formataTempo(0), '00:00');
  assert.equal(formataTempo(-5), '00:00');
});

test('acima de uma hora mostra horas, minutos e segundos', () => {
  assert.equal(formataTempo(3600000 + 60000 + 7000), '1:01:07');
});
