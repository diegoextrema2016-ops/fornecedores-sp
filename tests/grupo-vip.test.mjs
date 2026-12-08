import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const js = await readFile(new URL('../js/grupo-vip.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../css/styles.css', import.meta.url), 'utf8');
const config = await readFile(new URL('../js/config.js', import.meta.url), 'utf8');

test('o widget só aceita link https do WhatsApp', () => {
  assert.match(js, /LINK_VALIDO = \/\^https:\\\/\\\/\(chat\\\.whatsapp\\\.com\|wa\\\.me\)/);
});

test('o botão de fechar fica fora do link do grupo, para não abrir o WhatsApp por engano', () => {
  const aba = js.match(/<a class="gvip__aba"[\s\S]*?<\/a>/)[0];
  assert.ok(!aba.includes('gvip__fechar'));
  assert.ok(js.includes('<button type="button" class="gvip__fechar"'));
});

test('fechar grava a escolha e não reabre nas próximas visitas', () => {
  assert.match(js, /localStorage\.setItem\(CHAVE, 'fechado'\)/);
  assert.match(js, /localStorage\.getItem\(CHAVE\) === 'fechado'/);
});

test('o link do grupo abre em nova aba com rel seguro', () => {
  assert.match(js, /target="_blank" rel="noopener noreferrer"/);
});

test('o widget é ocultado nas telas de conta, login e painel', () => {
  assert.match(js, /ROTAS_OCULTAS = \/\^\\\/\(admin\|login/);
});

test('o link configurado do grupo é um convite válido do WhatsApp (vazio = widget oculto)', () => {
  const valor = config.match(/grupoVipUrl: '([^']*)'/)[1];
  assert.ok(valor === '' || /^https:\/\/(chat\.whatsapp\.com|wa\.me)\/[^\s"'<>]+$/.test(valor));
});

test('o widget respeita a preferência de movimento reduzido e tem ajuste para celular', () => {
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.gvip, \.gvip__ico \{ animation: none; \}/);
  assert.match(css, /@media \(max-width: 640px\) \{\s*\.gvip \{ top: 62%; \}/);
});
