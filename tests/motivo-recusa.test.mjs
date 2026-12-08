import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { motivoDaRecusa, avisoDaRecusa } from '../js/pagamento.js';

const ler = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('cada motivo do Mercado Pago cai no grupo certo', () => {
  assert.equal(motivoDaRecusa('cc_rejected_insufficient_amount'), 'saldo');
  assert.equal(motivoDaRecusa('cc_rejected_bad_filled_security_code'), 'dados');
  assert.equal(motivoDaRecusa('cc_rejected_call_for_authorize'), 'banco');
  assert.equal(motivoDaRecusa('cc_rejected_card_disabled'), 'banco');
  assert.equal(motivoDaRecusa('cc_rejected_high_risk'), 'seguranca');
  assert.equal(motivoDaRecusa('cc_rejected_other_reason'), 'seguranca');
  assert.equal(motivoDaRecusa('cc_rejected_max_attempts'), 'tentativas');
  assert.equal(motivoDaRecusa('cc_rejected_invalid_installments'), 'parcelas');
  assert.equal(motivoDaRecusa('cc_rejected_duplicated_payment'), 'duplicado');
});

test('motivo desconhecido ou vazio vira a mensagem geral', () => {
  assert.equal(motivoDaRecusa('algo_novo'), 'outro');
  assert.equal(motivoDaRecusa(undefined), 'outro');
  assert.equal(avisoDaRecusa('codigo_inventado').texto, avisoDaRecusa('outro').texto);
});

test('o aviso da recusa sugere Pix e nunca mostra dado do cliente', () => {
  const aviso = avisoDaRecusa('saldo');
  assert.equal(aviso.tom, 'erro');
  assert.match(aviso.texto, /Pix/);
  assert.doesNotMatch(aviso.texto, /@|\d{11}/);
});

test('o webhook guarda o motivo da recusa junto com o status', async () => {
  const webhook = await ler('api/mercadopago/webhook.js');
  assert.match(webhook, /mp_status_detail: String\(pagamento\.status_detail \|\| ''\)/);
});

test('a criação do pagamento pré-seleciona o Pix e tem a rota de volta com motivo', async () => {
  const criar = await ler('api/mercadopago/criar-pagamento.js');
  assert.match(criar, /default_payment_method_id: 'pix'/);
  assert.match(criar, /retorno-recusado/);
  assert.match(criar, /mercadopago_preferencia_400/);
});

test('a migração 031 cria a coluna do motivo sem apagar nada', async () => {
  const sql = await ler('supabase/migration-031-motivo-recusa.sql');
  assert.match(sql, /add column if not exists mp_status_detail text not null default ''/);
  assert.doesNotMatch(sql, /drop /i);
});

test('a volta de recusa aceita só número de pagamento', async () => {
  const retorno = await ler('api/mercadopago/retorno-recusado.js');
  assert.match(retorno, /\^\\d\{1,20\}\$/);
});
