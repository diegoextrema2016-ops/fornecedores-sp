import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sql = await readFile(new URL('../supabase/migration-029-limite-admin.sql', import.meta.url), 'utf8');

test('o administrador não tem limite na checagem de duplicado', () => {
  assert.match(sql, /if p_acao = 'duplicado' and public\.is_admin\(\) then\s*return true;/);
});

test('o limite de 20 por hora continua para os demais usuários', () => {
  assert.match(sql, /when 'duplicado'\s+then lim := 20;\s+jan := 3600;/);
});
