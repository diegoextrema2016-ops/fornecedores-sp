// Notificações push para o administrador (Firebase Cloud Messaging, API HTTP v1).
// Roda só no servidor. A conta de serviço do Firebase fica na variável FIREBASE_SERVICE_ACCOUNT_JSON (Vercel)
// e nunca vai para o navegador nem para logs. Sem essa variável, nada é enviado e o site segue normal.
// Falhas de envio jamais interrompem o webhook do Mercado Pago: quem chama deve capturar o erro.
import { createSign } from 'node:crypto';
import { SITE } from '../js/config.js';
import { supabaseServico, usuarioDaSessao } from './mercadopago.js';

const ESCOPO = 'https://www.googleapis.com/auth/firebase.messaging';
const URL_TOKEN_GOOGLE = 'https://oauth2.googleapis.com/token';
// O iOS exige endereços completos (https) para ícone e link da notificação.
const ICONE = `${SITE.url}/img/icons/icon-192.png`;
const absoluto = (caminho) => (/^https?:\/\//.test(caminho) ? caminho : `${SITE.url}${caminho}`);
// Códigos do FCM que significam: este token não existe mais (o aparelho desinstalou o site ou revogou a permissão).
const TOKEN_EXTINTO = new Set(['UNREGISTERED', 'NOT_FOUND']);

let acessoEmCache = null;

// Lê a conta de serviço. Sem a variável, devolve null (push desligado). Variável malformada lança erro.
export function lerContaDeServico(env = process.env) {
  const bruto = env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!bruto || !String(bruto).trim()) return null;
  let dados;
  try {
    dados = JSON.parse(bruto);
  } catch {
    throw new Error('firebase_conta_invalida');
  }
  if (!dados.client_email || !dados.private_key || !dados.project_id) throw new Error('firebase_conta_incompleta');
  return { email: dados.client_email, chave: dados.private_key, projeto: dados.project_id };
}

const base64Url = (valor) => Buffer.from(valor).toString('base64url');

// JWT assinado com RS256, trocado depois por um token de acesso do Google (sem bibliotecas externas).
export function jwtDeConta(conta, agora = Date.now()) {
  const iat = Math.floor(agora / 1000);
  const cabecalho = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = base64Url(JSON.stringify({ iss: conta.email, scope: ESCOPO, aud: URL_TOKEN_GOOGLE, iat, exp: iat + 3600 }));
  const assinatura = createSign('RSA-SHA256').update(`${cabecalho}.${corpo}`).sign(conta.chave);
  return `${cabecalho}.${corpo}.${base64Url(assinatura)}`;
}

// Token de acesso guardado em memória por quase uma hora (evita pedir um novo a cada aviso).
export async function tokenDeAcesso(conta, { agora = Date.now(), fetchFn = fetch } = {}) {
  if (acessoEmCache && acessoEmCache.expiraEm > agora + 60_000) return acessoEmCache.token;
  const r = await fetchFn(URL_TOKEN_GOOGLE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwtDeConta(conta, agora) }),
  });
  if (!r.ok) throw new Error(`google_oauth_${r.status}`);
  const dados = await r.json();
  acessoEmCache = { token: dados.access_token, expiraEm: agora + Number(dados.expires_in || 3600) * 1000 };
  return acessoEmCache.token;
}

// Envia uma notificação a um aparelho. Devolve o código de erro (nunca o token nem a resposta completa).
export async function enviaParaDispositivo(conta, { token, titulo, corpo, link }, { fetchFn = fetch } = {}) {
  const acesso = await tokenDeAcesso(conta, { fetchFn });
  const destino = absoluto(link);
  const r = await fetchFn(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(conta.projeto)}/messages:send`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${acesso}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: titulo, body: corpo },
        data: { link: destino },
        webpush: {
          fcm_options: { link: destino },
          notification: { icon: ICONE, badge: ICONE },
        },
      },
    }),
  });
  if (r.ok) return { ok: true, codigo: '', remover: false };
  const erro = await r.json().catch(() => ({}));
  const codigo = erro?.error?.details?.find((d) => d.errorCode)?.errorCode || erro?.error?.status || String(r.status);
  return { ok: false, codigo, remover: TOKEN_EXTINTO.has(codigo) };
}

const MEIOS = { pix: 'Pix', credit_card: 'Cartão de crédito', debit_card: 'Cartão de débito', account_money: 'Saldo Mercado Pago', ticket: 'Boleto' };
const dataBr = (agora) => new Date(agora).toLocaleString('pt-BR', {
  timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

// Texto da notificação de assinatura. Mostra só o necessário para o administrador: quem, qual plano, quanto, como e quando.
export function mensagemDeAssinatura({ tipo, cliente, plano, valor, meio, agora = Date.now() }) {
  const titulo = tipo === 'renovacao' ? '🔁 RENOVAÇÃO APROVADA!' : '🎉 NOVA ASSINATURA APROVADA!';
  const valorBr = `R$ ${Number(valor || 0).toFixed(2).replace('.', ',')}`;
  const corpo = `Cliente: ${cliente} · Plano: ${plano} · Valor: ${valorBr} · Pagamento: ${MEIOS[meio] || 'Mercado Pago'} · Data: ${dataBr(agora)}`;
  return { titulo, corpo, link: '/admin/pagamentos' };
}

// Envia para todos os aparelhos ativos do administrador. Idempotente: a chave única em push_envios
// impede o mesmo aviso de sair duas vezes (ex.: webhook entregue de novo).
export async function enviaParaAdministradores({ chave, tipo, titulo, corpo, link, destino, env = process.env, servico = supabaseServico, fetchFn = fetch }) {
  const conta = lerContaDeServico(env);
  if (!conta) return { estado: 'desligado' };

  const reserva = await servico('push_envios?on_conflict=chave', {
    method: 'POST',
    corpo: { chave, tipo, titulo, corpo, link },
    prefer: 'resolution=ignore-duplicates,return=representation',
    destino,
  });
  if (!Array.isArray(reserva) || !reserva.length) return { estado: 'ja_enviado' };
  const envio = reserva[0];

  const dispositivos = await servico('push_dispositivos?select=id,token&ativo=eq.true', { destino });
  const resultados = await Promise.all(dispositivos.map(async (d) => {
    try {
      const r = await enviaParaDispositivo(conta, { token: d.token, titulo, corpo, link }, { fetchFn });
      await servico(`push_dispositivos?id=eq.${d.id}`, {
        method: 'PATCH',
        prefer: 'return=minimal',
        corpo: r.ok
          ? { ultimo_envio_em: new Date().toISOString(), ultimo_erro: '' }
          : { ultimo_erro: r.codigo, ...(r.remover ? { ativo: false } : {}) },
        destino,
      });
      return r.ok;
    } catch (err) {
      console.error('push: falha ao enviar', err?.message);
      return false;
    }
  }));

  const entregues = resultados.filter(Boolean).length;
  const falhas = resultados.length - entregues;
  await servico(`push_envios?id=eq.${envio.id}`, {
    method: 'PATCH',
    prefer: 'return=minimal',
    corpo: { dispositivos: resultados.length, entregues, falhas },
    destino,
  });
  return { estado: 'enviado', dispositivos: resultados.length, entregues, falhas };
}

// Aviso de pagamento aprovado. Chamado pelo webhook só quando a assinatura foi ativada agora.
export async function avisaNovaAssinatura({ linha, pagamento, plano, destino, env = process.env, agora = Date.now(), servico = supabaseServico, fetchFn = fetch }) {
  if (!lerContaDeServico(env)) return { estado: 'desligado' };
  const [perfil] = await servico(`profiles?select=name,email&id=eq.${linha.user_id}`, { destino });
  const anteriores = await servico(
    `subscriptions?select=id&user_id=eq.${linha.user_id}&id=neq.${linha.id}&status=in.(active,cancelled)&limit=1`,
    { destino },
  );
  const tipo = anteriores?.length ? 'renovacao' : 'nova';
  const mensagem = mensagemDeAssinatura({
    tipo,
    cliente: perfil?.name || perfil?.email || 'Cliente',
    plano: plano?.name || linha.plan,
    valor: linha.amount,
    meio: pagamento?.payment_type_id,
    agora,
  });
  return enviaParaAdministradores({ chave: `assinatura:${linha.id}`, tipo, ...mensagem, destino, env, servico, fetchFn });
}

// Confere se quem chama é administrador (sessão válida e perfil tipo admin). Devolve o usuário ou null.
export async function administradorDaRequisicao(req, destino) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const usuario = await usuarioDaSessao(token, destino);
  if (!usuario) return null;
  const [perfil] = await supabaseServico(`profiles?select=type&id=eq.${usuario.id}`, { destino });
  return perfil?.type === 'admin' ? usuario : null;
}

// Token do FCM: formato longo e sem espaços. Recusa lixo antes de gravar.
export function tokenFcmValido(token) {
  return typeof token === 'string' && token.length >= 60 && token.length <= 500 && /^[A-Za-z0-9:_-]+$/.test(token);
}
