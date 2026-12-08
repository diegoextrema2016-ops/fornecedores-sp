// Registra o aparelho do administrador para receber avisos push (ex.: nova assinatura aprovada).
// Só administradores. Um token por navegador/celular: se o mesmo aparelho registrar de novo, só atualiza o nome.
import { destinoDoServidor, supabaseServico } from '../../servidor/mercadopago.js';
import { administradorDaRequisicao, tokenFcmValido } from '../../servidor/push.js';

const PLATAFORMAS = new Set(['android', 'ios', 'desktop', 'web']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  try {
    const destino = destinoDoServidor(process.env);
    const admin = await administradorDaRequisicao(req, destino);
    if (!admin) return res.status(403).json({ error: 'Apenas administradores.' });

    const token = String(req.body?.token || '');
    if (!tokenFcmValido(token)) return res.status(400).json({ error: 'Aparelho não reconhecido. Tente ativar de novo.' });
    const plataforma = PLATAFORMAS.has(req.body?.plataforma) ? req.body.plataforma : 'web';
    const nome = String(req.body?.nome || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);

    await supabaseServico('push_dispositivos?on_conflict=token', {
      method: 'POST',
      corpo: { user_id: admin.id, token, plataforma, nome, ativo: true, ultimo_erro: '' },
      prefer: 'resolution=merge-duplicates,return=minimal',
      destino,
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('push registrar: falha', err?.message);
    return res.status(500).json({ error: 'Não foi possível ativar as notificações agora.' });
  }
}
