// Avisos push do administrador (Firebase Cloud Messaging). Só o painel usa este módulo.
// O Firebase carrega do CDN com versão fixa, só quando o administrador ativa ou abre o painel com permissão concedida.
import { FIREBASE } from './config.js';
import { sb } from './api.js';
import { toast } from './ui.js';

const VERSAO = '10.14.1';
const CDN = `https://cdn.jsdelivr.net/npm/firebase@${VERSAO}`;
const NOME_APP = 'avisos-admin';

export const suportaPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
export const ehAppInstalado = () => Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true);

export function plataformaDoAparelho() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  if (/Macintosh|Windows|Linux/.test(ua)) return 'desktop';
  return 'web';
}

const NOME_PLATAFORMA = { ios: 'iPhone', android: 'Android', desktop: 'Computador', web: 'Navegador' };
const navegadorDoAparelho = () => {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'navegador';
};
export const nomeDoAparelho = () => `${NOME_PLATAFORMA[plataformaDoAparelho()]} · ${navegadorDoAparelho()}`;

// Mensagem clara para o que impede a ativação neste aparelho (ou null se pode ativar).
export function motivoSemAtivacao() {
  if (!suportaPush()) return 'Este navegador não recebe notificações. No iPhone, use o Safari.';
  if (ehIphone() && !ehAppInstalado()) {
    return 'No iPhone, adicione o site à Tela de Início e abra por lá. Depois, ative as notificações.';
  }
  return null;
}

async function tokenDeAdmin() {
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error('Entre como administrador para continuar.');
  return token;
}

async function carregaMessaging() {
  const { initializeApp, getApps } = await import(`${CDN}/app/+esm`);
  const { getMessaging } = await import(`${CDN}/messaging/+esm`);
  const existente = getApps().find((a) => a.name === NOME_APP);
  const { vapidKey, ...config } = FIREBASE;
  const app = existente || initializeApp(config, NOME_APP);
  return { app, getMessaging, vapidKey };
}

// Ativa o aviso neste aparelho: pede permissão (precisa de toque), registra o service worker e grava o token no servidor.
export async function ativarNesteAparelho() {
  const motivo = motivoSemAtivacao();
  if (motivo) throw new Error(motivo);
  const permissao = await Notification.requestPermission();
  if (permissao !== 'granted') throw new Error('Permissão negada. Libere as notificações nos ajustes do aparelho e tente de novo.');

  const registro = await navigator.serviceWorker.register('/firebase-messaging-sw.js', { scope: '/' });
  const { app, getMessaging, vapidKey } = await carregaMessaging();
  const { getToken } = await import(`${CDN}/messaging/+esm`);
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: registro });
  if (!token) throw new Error('Não foi possível obter o endereço deste aparelho. Tente de novo.');

  const r = await fetch('/api/push/registrar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await tokenDeAdmin()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, plataforma: plataformaDoAparelho(), nome: nomeDoAparelho() }),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.error || 'Não foi possível ativar as notificações agora.');
  escutaAvisosAbertos(app, getMessaging);
  return true;
}

// Com o painel aberto, o aviso chega como mensagem na tela (o navegador não mostra sozinho nesse caso).
async function escutaAvisosAbertos(app, getMessaging) {
  const { onMessage } = await import(`${CDN}/messaging/+esm`);
  onMessage(getMessaging(app), (mensagem) => {
    const titulo = mensagem.notification?.title || 'Novo aviso';
    const corpo = mensagem.notification?.body || '';
    toast(corpo ? `${titulo} ${corpo}` : titulo, 'info');
  });
}

// Ao abrir o painel: se a permissão já foi dada, liga o aviso na tela sem pedir nada de novo.
export async function escutaSePermitido() {
  if (!suportaPush() || Notification.permission !== 'granted' || motivoSemAtivacao()) return;
  try {
    const { app, getMessaging } = await carregaMessaging();
    await escutaAvisosAbertos(app, getMessaging);
  } catch (err) {
    console.warn('avisos: escuta indisponível', err?.message);
  }
}

// Situação do servidor e dos aparelhos (lista e histórico). Só o administrador recebe.
export async function estadoPush() {
  const r = await fetch('/api/push/estado', { headers: { Authorization: `Bearer ${await tokenDeAdmin()}` } });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.error || 'Não foi possível carregar as notificações.');
  return dados;
}

// Ativa, desativa ou remove um aparelho da lista.
export async function mudaAparelho(id, acao) {
  const r = await fetch('/api/push/dispositivo', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await tokenDeAdmin()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, acao }),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.error || 'Não foi possível alterar o aparelho.');
  return true;
}

// Envia um aviso de teste para os aparelhos ativos.
export async function enviaTeste() {
  const r = await fetch('/api/push/testar', {
    method: 'POST',
    headers: { Authorization: `Bearer ${await tokenDeAdmin()}` },
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.error || 'Não foi possível enviar o teste.');
  return dados;
}
