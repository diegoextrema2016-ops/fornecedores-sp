import crypto from 'node:crypto';
// API de Conversões da Meta (envio pelo servidor). Usado para InitiateCheckout e Purchase, com o mesmo event_id
// do navegador: a Meta junta os dois e conta só uma vez.
// Não envia nome, e-mail, telefone nem dados de pagamento. O identificador da conta vai só criptografado (SHA-256).

const VERSAO_GRAPH = 'v21.0';
const TIMEOUT_MS = 2500;

const sha256 = (t) => crypto.createHash('sha256').update(String(t).trim().toLowerCase()).digest('hex');

// Monta um evento no formato da API de Conversões. Função pura, testável.
export function montaEvento({ nome, eventId, valor, nomeProduto, url, usuarioId, agora = Date.now() }) {
  const evento = {
    event_name: nome,
    event_time: Math.floor(agora / 1000),
    event_id: String(eventId),
    action_source: 'website',
    event_source_url: url,
    custom_data: { currency: 'BRL', value: Number(valor), content_name: nomeProduto, content_type: 'product' },
  };
  if (usuarioId) evento.user_data = { external_id: [sha256(usuarioId)] };
  return evento;
}

// Envia um evento à Meta. Sem token configurado, não envia nada. Nunca lança erro: o pagamento não pode depender disso.
export async function enviaParaMeta(evento, { token, pixelId }) {
  if (!token || !pixelId) {
    console.error('meta-capi: sem token ou pixel configurado', evento.event_name);
    return false;
  }
  try {
    const r = await fetch(`https://graph.facebook.com/${VERSAO_GRAPH}/${pixelId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [evento], access_token: token }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Registro sem dado pessoal e sem o token: evento, status da Meta, quantos chegaram e o rastreio da Meta.
    const corpo = await r.json().catch(() => ({}));
    if (!r.ok) {
      console.error('meta-capi: envio recusado', evento.event_name, r.status, corpo?.error?.message || '');
    } else {
      console.log('meta-capi: envio aceito', evento.event_name, r.status, 'recebidos', corpo?.events_received ?? '?', 'rastreio', corpo?.fbtrace_id || '');
    }
    return r.ok;
  } catch (err) {
    console.error('meta-capi: falha no envio', evento.event_name, err?.name || '');
    return false;
  }
}

// Identificador do evento vindo do navegador: 16 a 64 caracteres hexadecimais, ou nada.
export function eventIdValido(id) {
  return typeof id === 'string' && /^[a-f0-9]{16,64}$/i.test(id) ? id : null;
}
