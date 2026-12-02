// Contador simples de visitas à página inicial (/). Não usa cookie nem dados de pessoa.
// Chamada direta à função do banco, sem o cliente do Supabase, para a landing continuar leve.
import { SUPABASE } from './config.js';

// Registra uma visita. Nunca lança erro: se a rede falhar, a página segue normalmente.
export async function registraVisitaHome({ fetchFn = globalThis.fetch } = {}) {
  try {
    await fetchFn(`${SUPABASE.url}/rest/v1/rpc/registra_visita_home`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE.anonKey,
        Authorization: `Bearer ${SUPABASE.anonKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      keepalive: true,
    });
  } catch {
    // Contagem perdida não atrapalha o visitante.
  }
}
