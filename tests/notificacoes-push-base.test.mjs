import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('../supabase/migration-030-notificacoes-push.sql', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('../pwa/manifest.webmanifest', import.meta.url), 'utf8'));
const build = await readFile(new URL('../scripts/build.mjs', import.meta.url), 'utf8');

test('as tabelas de push ficam sem acesso direto pelo navegador', () => {
  for (const t of ['push_dispositivos', 'push_envios']) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security;`));
    assert.match(sql, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated;`));
  }
});

test('o histórico de envios não repete a mesma notificação (chave única)', () => {
  assert.match(sql, /chave\s+text not null unique/);
});

test('o manifesto do PWA tem modo app, cores da marca e ícones 192 e 512', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#2457f5');
  assert.deepEqual(manifest.icons.map((i) => i.sizes), ['192x192', '512x512']);
});

test('o build copia os arquivos do PWA para a raiz do site', () => {
  assert.match(build, /\['manifest\.webmanifest', 'sw\.js', 'firebase-messaging-sw\.js'\]/);
});
