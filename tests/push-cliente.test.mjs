import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const config = await readFile(new URL('../js/config.js', import.meta.url), 'utf8');
const sw = await readFile(new URL('../pwa/firebase-messaging-sw.js', import.meta.url), 'utf8');
const vercel = await readFile(new URL('../vercel.json', import.meta.url), 'utf8');
const pagina = await readFile(new URL('../js/pages-admin.js', import.meta.url), 'utf8');
const app = await readFile(new URL('../js/app.js', import.meta.url), 'utf8');
const webhook = await readFile(new URL('../api/mercadopago/webhook.js', import.meta.url), 'utf8');

const valores = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];

test('o service worker usa os mesmos identificadores públicos de js/config.js', () => {
  for (const campo of valores) {
    const v = config.match(new RegExp(`${campo}: '([^']+)'`))?.[1];
    assert.ok(v, `config sem ${campo}`);
    assert.ok(sw.includes(`${campo}: '${v}'`), `service worker difere em ${campo}`);
  }
});

test('o service worker importa o Firebase de versão fixa e nunca uma conta de serviço', () => {
  assert.match(sw, /firebase@10\.14\.1\/firebase-messaging-compat\.js/);
  assert.doesNotMatch(sw, /private_key|client_email|FIREBASE_SERVICE_ACCOUNT/);
  assert.doesNotMatch(config, /private_key|client_email|BEGIN PRIVATE KEY/);
});

test('o CSP libera as conexões do Firebase Cloud Messaging', () => {
  for (const host of ['https://fcm.googleapis.com', 'https://fcmregistrations.googleapis.com', 'https://firebaseinstallations.googleapis.com']) {
    assert.ok(vercel.includes(host), `CSP sem ${host}`);
  }
  assert.match(vercel, /script-src 'self' https:\/\/cdn\.jsdelivr\.net/);
});

test('o painel tem a página de notificações, o link no menu e a rota protegida', () => {
  assert.match(pagina, /\/admin\/notificacoes/);
  assert.match(app, /\^\\\/admin\\\/notificacoes\$/);
  assert.match(app, /adminNotificacoes\(\)[\s\S]{0,120}\{ admin: true \}/);
});

test('o webhook avisa o administrador só depois da ativação e sem deixar a falha escapar', () => {
  const trecho = webhook.slice(webhook.indexOf('Aviso ao administrador'), webhook.indexOf('Compra confirmada'));
  assert.match(trecho, /ativadas\.length/);
  assert.match(trecho, /try \{[\s\S]*catch/);
});
