// Situação das notificações para o painel: se o servidor está configurado, os aparelhos e o histórico de envios.
// Só administradores. Não devolve tokens de aparelho nem nada da conta de serviço.
import { destinoDoServidor, supabaseServico } from '../../servidor/mercadopago.js';
import { administradorDaRequisicao, lerContaDeServico } from '../../servidor/push.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método não permitido.' });
  try {
    const destino = destinoDoServidor(process.env);
    const admin = await administradorDaRequisicao(req, destino);
    if (!admin) return res.status(403).json({ error: 'Apenas administradores.' });

    let configurado = false;
    try {
      configurado = Boolean(lerContaDeServico(process.env));
    } catch {
      configurado = false;
    }
    const dispositivos = await supabaseServico(
      `push_dispositivos?select=id,nome,plataforma,ativo,criado_em,ultimo_envio_em,ultimo_erro&user_id=eq.${admin.id}&order=criado_em.desc`,
      { destino },
    );
    const envios = await supabaseServico(
      'push_envios?select=tipo,titulo,criado_em,dispositivos,entregues,falhas&order=criado_em.desc&limit=20',
      { destino },
    );
    return res.status(200).json({ configurado, dispositivos, envios });
  } catch (err) {
    console.error('push estado: falha', err?.message);
    return res.status(500).json({ error: 'Não foi possível carregar as notificações.' });
  }
}
