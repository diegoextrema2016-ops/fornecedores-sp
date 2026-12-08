import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import {
  lerContaDeServico, jwtDeConta, enviaParaDispositivo, mensagemDeAssinatura,
  enviaParaAdministradores, avisaNovaAssinatura, tokenFcmValido,
} from '../servidor/push.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const contaFalsa = JSON.stringify({ client_email: 'sa@fornecedores-sp.iam.gserviceaccount.com', private_key: pem, project_id: 'fornecedores-sp' });
const envComConta = { FIREBASE_SERVICE_ACCOUNT_JSON: contaFalsa };
const TOKEN_OK = 'a'.repeat(70);
const TOKEN_MORTO = 'b'.repeat(70);

// Resposta falsa do Google (OAuth) e do FCM, sem rede.
function fetchFalso(respostas) {
  const chamadas = [];
  const fn = async (url, opcoes = {}) => {
    chamadas.push({ url: String(url), opcoes });
    const r = respostas(String(url), opcoes);
    return {
      ok: r.status < 300,
      status: r.status,
      json: async () => r.corpo,
    };
  };
  fn.chamadas = chamadas;
  return fn;
}
const respostaGoogle = (url) => (url.includes('oauth2') ? { status: 200, corpo: { access_token: 'acesso-teste', expires_in: 3600 } } : null);

test('sem a variável de ambiente, o envio fica desligado (nada quebra)', () => {
  assert.equal(lerContaDeServico({}), null);
  assert.equal(lerContaDeServico({ FIREBASE_SERVICE_ACCOUNT_JSON: '   ' }), null);
});

test('conta de serviço malformada falha alto, sem revelar o conteúdo', () => {
  assert.throws(() => lerContaDeServico({ FIREBASE_SERVICE_ACCOUNT_JSON: '{nao-json' }), /firebase_conta_invalida/);
  assert.throws(() => lerContaDeServico({ FIREBASE_SERVICE_ACCOUNT_JSON: '{"client_email":"x"}' }), /firebase_conta_incompleta/);
});

test('o JWT é assinado com RS256 pela chave da conta', () => {
  const conta = lerContaDeServico(envComConta);
  const jwt = jwtDeConta(conta, 1_700_000_000_000);
  const [cabecalho, corpo, assinatura] = jwt.split('.');
  const claims = JSON.parse(Buffer.from(corpo, 'base64url').toString());
  assert.equal(claims.iss, conta.email);
  assert.equal(claims.scope, 'https://www.googleapis.com/auth/firebase.messaging');
  assert.equal(claims.exp - claims.iat, 3600);
  const verifica = createVerify('RSA-SHA256').update(`${cabecalho}.${corpo}`).verify(publicKey, Buffer.from(assinatura, 'base64url'));
  assert.equal(verifica, true);
});

test('a mensagem de nova assinatura traz cliente, plano, valor, pagamento e data', () => {
  const m = mensagemDeAssinatura({
    tipo: 'nova', cliente: 'Maria', plano: 'Acesso completo mensal', valor: 29.9, meio: 'pix', agora: Date.UTC(2026, 11, 8, 18, 0),
  });
  assert.equal(m.titulo, '🎉 NOVA ASSINATURA APROVADA!');
  assert.match(m.corpo, /Cliente: Maria/);
  assert.match(m.corpo, /Valor: R\$ 29,90/);
  assert.match(m.corpo, /Pagamento: Pix/);
  assert.match(m.corpo, /Data: 08\/12\/2026,? 15:00/);
  assert.equal(m.link, '/admin/pagamentos');
});

test('renovação tem título próprio e meio de pagamento desconhecido vira Mercado Pago', () => {
  const m = mensagemDeAssinatura({ tipo: 'renovacao', cliente: 'João', plano: 'x', valor: 10, meio: 'algo_novo' });
  assert.equal(m.titulo, '🔁 RENOVAÇÃO APROVADA!');
  assert.match(m.corpo, /Pagamento: Mercado Pago/);
});

test('envio ao FCM usa o token de acesso e não devolve o token nem a resposta', async () => {
  const conta = lerContaDeServico(envComConta);
  const fetchFn = fetchFalso((url) => respostaGoogle(url) || { status: 200, corpo: {} });
  const r = await enviaParaDispositivo(conta, { token: TOKEN_OK, titulo: 't', corpo: 'c', link: '/admin' }, { fetchFn });
  assert.deepEqual(r, { ok: true, codigo: '', remover: false });
  const envio = fetchFn.chamadas.find((c) => c.url.includes('fcm.googleapis.com'));
  assert.match(envio.url, /\/v1\/projects\/fornecedores-sp\/messages:send$/);
  assert.equal(envio.opcoes.headers.Authorization, 'Bearer acesso-teste');
  const corpo = JSON.parse(envio.opcoes.body).message;
  assert.equal(corpo.webpush.fcm_options.link, 'https://www.fornecedoresdesp.com.br/admin');
  assert.equal(corpo.webpush.notification.icon, 'https://www.fornecedoresdesp.com.br/img/icons/icon-192.png');
});

test('token extinto é marcado para remoção; erro comum não remove', async () => {
  const conta = lerContaDeServico(envComConta);
  const extinto = fetchFalso((url) => respostaGoogle(url) || {
    status: 404, corpo: { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } },
  });
  const r1 = await enviaParaDispositivo(conta, { token: TOKEN_MORTO, titulo: 't', corpo: 'c', link: '/' }, { fetchFn: extinto });
  assert.equal(r1.codigo, 'UNREGISTERED');
  assert.equal(r1.remover, true);
  const comum = fetchFalso((url) => respostaGoogle(url) || { status: 500, corpo: { error: { status: 'INTERNAL' } } });
  const r2 = await enviaParaDispositivo(conta, { token: TOKEN_OK, titulo: 't', corpo: 'c', link: '/' }, { fetchFn: comum });
  assert.equal(r2.remover, false);
  assert.equal(r2.codigo, 'INTERNAL');
});

// Banco falso: guarda o que foi gravado e responde como o PostgREST.
function bancoFalso({ reserva = [{ id: 'env-1' }], dispositivos = [] } = {}) {
  const gravacoes = [];
  const servico = async (caminho, opcoes = {}) => {
    gravacoes.push({ caminho, method: opcoes.method || 'GET', corpo: opcoes.corpo });
    if (caminho.startsWith('push_envios?on_conflict')) return reserva;
    if (caminho.startsWith('push_dispositivos?select')) return dispositivos;
    return null;
  };
  servico.gravacoes = gravacoes;
  return servico;
}

test('aviso já enviado (chave repetida) não sai de novo', async () => {
  const servico = bancoFalso({ reserva: [] });
  const r = await enviaParaAdministradores({
    chave: 'assinatura:1', tipo: 'nova', titulo: 't', corpo: 'c', link: '/', destino: {}, env: envComConta, servico, fetchFn: fetchFalso(respostaGoogle),
  });
  assert.equal(r.estado, 'ja_enviado');
  assert.equal(servico.gravacoes.some((g) => g.caminho.startsWith('push_dispositivos?select')), false);
});

test('envio para dois aparelhos: um entrega, o outro sai da lista quando o token morreu', async () => {
  const servico = bancoFalso({ dispositivos: [{ id: 'd1', token: TOKEN_OK }, { id: 'd2', token: TOKEN_MORTO }] });
  const fetchFn = fetchFalso((url, opcoes) => {
    const g = respostaGoogle(url);
    if (g) return g;
    if (opcoes.body.includes(TOKEN_MORTO)) return { status: 404, corpo: { error: { details: [{ errorCode: 'UNREGISTERED' }] } } };
    return { status: 200, corpo: {} };
  });
  const r = await enviaParaAdministradores({
    chave: 'assinatura:2', tipo: 'nova', titulo: 't', corpo: 'c', link: '/', destino: {}, env: envComConta, servico, fetchFn,
  });
  assert.deepEqual(r, { estado: 'enviado', dispositivos: 2, entregues: 1, falhas: 1 });
  const desativado = servico.gravacoes.find((g) => g.caminho === 'push_dispositivos?id=eq.d2');
  assert.equal(desativado.corpo.ativo, false);
  const resumo = servico.gravacoes.find((g) => g.caminho === 'push_envios?id=eq.env-1');
  assert.deepEqual(resumo.corpo, { dispositivos: 2, entregues: 1, falhas: 1 });
});

test('sem conta configurada, o aviso de assinatura não consulta nada', async () => {
  const servico = bancoFalso();
  const r = await avisaNovaAssinatura({ linha: { id: 'x', user_id: 'u', plan: 'mensal', amount: 29.9 }, pagamento: {}, plano: null, destino: {}, env: {}, servico });
  assert.equal(r.estado, 'desligado');
  assert.equal(servico.gravacoes.length, 0);
});

test('o token do FCM precisa ter formato válido', () => {
  assert.equal(tokenFcmValido(TOKEN_OK), true);
  assert.equal(tokenFcmValido('curto'), false);
  assert.equal(tokenFcmValido('a'.repeat(70) + ' <script>'), false);
  assert.equal(tokenFcmValido(undefined), false);
});
