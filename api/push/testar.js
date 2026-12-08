// Envia um aviso de teste para os aparelhos ativos do administrador, para conferir a configuração.
// Só administradores. Cada teste tem chave própria, então pode ser repetido.
import { randomUUID } from 'node:crypto';
import { destinoDoServidor } from '../../servidor/mercadopago.js';
import { administradorDaRequisicao, enviaParaAdministradores, lerContaDeServico } from '../../servidor/push.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  try {
    const destino = destinoDoServidor(process.env);
    const admin = await administradorDaRequisicao(req, destino);
    if (!admin) return res.status(403).json({ error: 'Apenas administradores.' });
    if (!lerContaDeServico(process.env)) {
      return res.status(503).json({ error: 'As notificações ainda não estão configuradas no servidor.' });
    }
    const resultado = await enviaParaAdministradores({
      chave: `teste:${randomUUID()}`,
      tipo: 'teste',
      titulo: '🔔 Teste de notificação',
      corpo: 'Se você recebeu este aviso, as notificações do painel estão funcionando.',
      link: '/admin/notificacoes',
      destino,
    });
    if (resultado.estado !== 'enviado') return res.status(503).json({ error: 'Não foi possível enviar o teste agora.' });
    return res.status(200).json(resultado);
  } catch (err) {
    console.error('push teste: falha', err?.message);
    return res.status(500).json({ error: 'Não foi possível enviar o teste.' });
  }
}
