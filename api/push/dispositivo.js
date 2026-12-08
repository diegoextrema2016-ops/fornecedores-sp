// Ativa, desativa ou remove um aparelho do administrador. Só mexe nos aparelhos do próprio administrador.
import { destinoDoServidor, supabaseServico } from '../../servidor/mercadopago.js';
import { administradorDaRequisicao } from '../../servidor/push.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACOES = new Set(['ativar', 'desativar', 'remover']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const id = String(req.body?.id || '');
  const acao = String(req.body?.acao || '');
  if (!UUID.test(id) || !ACOES.has(acao)) return res.status(400).json({ error: 'Pedido inválido.' });
  try {
    const destino = destinoDoServidor(process.env);
    const admin = await administradorDaRequisicao(req, destino);
    if (!admin) return res.status(403).json({ error: 'Apenas administradores.' });
    const filtro = `push_dispositivos?id=eq.${id}&user_id=eq.${admin.id}`;
    if (acao === 'remover') {
      await supabaseServico(filtro, { method: 'DELETE', prefer: 'return=minimal', destino });
    } else {
      await supabaseServico(filtro, {
        method: 'PATCH',
        prefer: 'return=minimal',
        corpo: { ativo: acao === 'ativar', ...(acao === 'ativar' ? { ultimo_erro: '' } : {}) },
        destino,
      });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('push dispositivo: falha', err?.message);
    return res.status(500).json({ error: 'Não foi possível alterar o aparelho.' });
  }
}
