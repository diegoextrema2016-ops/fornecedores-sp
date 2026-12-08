import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const js = await readFile(new URL('../js/grupo-vip.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../css/styles.css', import.meta.url), 'utf8');
const config = await readFile(new URL('../js/config.js', import.meta.url), 'utf8');

test('o widget só aceita link https do WhatsApp', () => {
  assert.match(js, /LINK_VALIDO = \/\^https:\\\/\\\/\(chat\\\.whatsapp\\\.com\|wa\\\.me\)/);
});

test('a aba abre o aviso em vez de ir direto para o grupo', () => {
  const aba = js.match(/<button type="button" class="gvip__aba"[\s\S]*?<\/button>/)[0];
  assert.ok(!/href=/.test(aba));
  assert.match(aba, /aria-expanded="false"/);
  assert.match(js, /aba\.addEventListener\('click', \(\) => \(painel\.hidden \? abrir\(\) : recolher\(\)\)\)/);
});

test('o botão ENTRAR é o único link para o grupo e abre em nova aba com rel seguro', () => {
  assert.match(js, /class="btn btn-whatsapp gvip__entrar" href="\$\{url\}" target="_blank" rel="noopener noreferrer"/);
  assert.equal((js.match(/href="\$\{url\}"/g) || []).length, 1);
});

test('o × do aviso só recolhe; o × da aba é separado e oculta o widget', () => {
  const recolher = js.match(/<button type="button" class="gvip__recolher"[^>]*>/);
  assert.ok(recolher);
  assert.ok(js.includes('<button type="button" class="gvip__fechar"'));
  assert.match(js, /widget\.querySelector\('\.gvip__recolher'\)\.addEventListener\('click', recolher\)/);
});

test('o aviso não abre sozinho (sem pop-up automático)', () => {
  assert.match(js, /<div class="gvip__painel" id="gvip-painel" role="dialog" aria-label="Grupo VIP no WhatsApp" hidden>/);
  assert.equal((js.match(/abrir\(\)/g) || []).length, 1); // só o clique na aba chama abrir()
});

test('fechar a aba grava a escolha e não reabre nas próximas visitas', () => {
  assert.match(js, /localStorage\.setItem\(CHAVE, 'fechado'\)/);
  assert.match(js, /localStorage\.getItem\(CHAVE\) === 'fechado'/);
});

test('o Escape fecha o aviso aberto', () => {
  assert.match(js, /e\.key === 'Escape' && !painel\.hidden/);
});

test('o widget é ocultado nas telas de conta, login e painel', () => {
  assert.match(js, /ROTAS_OCULTAS = \/\^\\\/\(admin\|login/);
});

test('o link configurado do grupo é um convite válido do WhatsApp (vazio = widget oculto)', () => {
  const valor = config.match(/grupoVipUrl: '([^']*)'/)[1];
  assert.ok(valor === '' || /^https:\/\/(chat\.whatsapp\.com|wa\.me)\/[^\s"'<>]+$/.test(valor));
});

test('o widget respeita a preferência de movimento reduzido e tem ajuste para celular', () => {
  assert.match(css, /prefers-reduced-motion: reduce\) \{\s*\.gvip, \.gvip__ico, \.gvip__painel \{ animation: none; \}/);
  assert.match(css, /@media \(max-width: 640px\) \{\s*\.gvip \{ top: 62%; \}/);
});
