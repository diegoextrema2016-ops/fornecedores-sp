// Contador de visitas à página inicial: a chamada da landing, a tolerância a falhas e as regras do banco.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registraVisitaHome } from '../js/visitas.js';
import { SUPABASE } from '../js/config.js';

test('registra a visita por POST na função do banco, com a chave pública', async () => {
  const chamadas = [];
  const fetchFn = async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    return { ok: true };
  };
  await registraVisitaHome({ fetchFn });
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, `${SUPABASE.url}/rest/v1/rpc/registra_visita_home`);
  assert.equal(chamadas[0].opcoes.method, 'POST');
  assert.equal(chamadas[0].opcoes.headers.apikey, SUPABASE.anonKey);
  assert.equal(chamadas[0].opcoes.body, '{}');
});

test('se a rede falhar, a visita é ignorada sem lançar erro', async () => {
  const fetchFn = async () => {
    throw new Error('offline');
  };
  await assert.doesNotReject(registraVisitaHome({ fetchFn }));
});

test('a landing (/) chama o contador de visitas', async () => {
  const pixel = await readFile(new URL('../apresentacao/pixel.js', import.meta.url), 'utf8');
  assert.match(pixel, /import \{ registraVisitaHome \} from '\/js\/visitas\.js';/);
  assert.match(pixel, /^registraVisitaHome\(\);$/m);
});

test('migração 023: tabela sem acesso direto e resumo só para administrador', async () => {
  const sql = await readFile(new URL('../supabase/migration-023-visitas-da-home.sql', import.meta.url), 'utf8');
  assert.match(sql, /revoke all on table public\.visitas_home from public, anon, authenticated;/);
  assert.match(sql, /if not public\.is_admin\(\) then/);
  assert.match(sql, /revoke all on function public\.visitas_home_resumo\(\) from public, anon;/);
  assert.match(sql, /grant execute on function public\.registra_visita_home\(\) to anon, authenticated;/);
  assert.doesNotMatch(sql, /drop\s/i, 'a migração é aditiva e não apaga nada');
});
