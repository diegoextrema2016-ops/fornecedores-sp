import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gerarToken, tokenValido, hashToken, mensagemDeConfirmacao } from '../servidor/avisos-confirmacao.js';

test('token tem 43 caracteres base64url e passa na validação', () => {
  const t = gerarToken();
  assert.equal(t.length, 43);
  assert.ok(tokenValido(t));
  assert.equal(tokenValido('curto'), false);
  assert.equal(tokenValido(undefined), false);
  assert.equal(tokenValido(`${t.slice(0, 42)}!`), false);
});

test('tokens são diferentes a cada geração', () => {
  assert.notEqual(gerarToken(), gerarToken());
});

test('o banco guarda só o hash, que é estável e tem 64 caracteres hexadecimais', () => {
  const t = gerarToken();
  assert.notEqual(hashToken(t), t);
  assert.equal(hashToken(t), hashToken(t));
  assert.match(hashToken(t), /^[0-9a-f]{64}$/);
});

test('o e-mail traz o link de confirmação e escapa o nome no HTML', () => {
  const m = mensagemDeConfirmacao({
    link: 'https://www.fornecedoresdesp.com.br/api/avisos/confirmar?t=abc',
    sair: 'https://www.fornecedoresdesp.com.br/conta',
    nome: '<b>Ana</b> Silva',
  });
  assert.match(m.html, /href="https:\/\/www\.fornecedoresdesp\.com\.br\/api\/avisos\/confirmar\?t=abc"/);
  assert.equal(m.html.includes('<b>Ana'), false);
  assert.ok(m.text.includes('https://www.fornecedoresdesp.com.br/api/avisos/confirmar?t=abc'));
});

test('o envio de avisos só considera quem confirmou', () => {
  const src = readFileSync(new URL('../api/avisos/enviar.js', import.meta.url), 'utf8');
  assert.match(src, /news_opt_in_confirmed_at/);
});

test('migração 027 cria a coluna e a tabela de tokens fechada, e tira a escrita direta do perfil', () => {
  const sql = readFileSync(new URL('../supabase/migration-027-confirmacao-avisos.sql', import.meta.url), 'utf8');
  assert.match(sql, /add column if not exists news_opt_in_confirmed_at/);
  assert.match(sql, /create table if not exists public\.news_optin_tokens/);
  assert.match(sql, /revoke all on public\.news_optin_tokens from public, anon, authenticated/);
  assert.match(sql, /revoke update on public\.profiles from authenticated/);
  assert.match(sql, /grant update \(name, type\) on public\.profiles to authenticated/);
});
