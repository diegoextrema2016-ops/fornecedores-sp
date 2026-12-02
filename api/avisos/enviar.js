// Envia por e-mail os avisos de um fornecedor recém-aprovado (só para quem aceitou novidades).
// Chamado pelo painel do administrador logo depois da aprovação. Só administradores podem chamar.
// Idempotente: avisos já enviados têm emailed_at preenchido e não saem de novo.
// Roda só na Vercel. A chave do Resend e a de serviço do Supabase nunca vão para o navegador nem para logs.
import { SITE } from '../../js/config.js';
import { destinoDoServidor, usuarioDaSessao, supabaseServico } from '../../servidor/mercadopago.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REMETENTE = 'Fornecedores de SP <avisos@auth.fornecedoresdesp.com.br>';
const LOTE = 100; // limite do endpoint de envio em lote do Resend

const escapaHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function mensagemDoAviso(aviso) {
  const link = `${SITE.url}${aviso.link || '/site'}`;
  const sair = `${SITE.url}/conta`;
  return {
    from: REMETENTE,
    to: [aviso.profiles.email],
    subject: aviso.title,
    html: `<p>Olá, ${escapaHtml(aviso.profiles.name || '')}!</p>
      <p>${escapaHtml(aviso.body)}</p>
      <p><a href="${escapaHtml(link)}">Ver no portal</a></p>
      <hr><p style="font-size:12px;color:#6c6f78">Você recebe este aviso porque marcou a opção de novidades na sua conta. Para parar de receber, <a href="${escapaHtml(sair)}">desative em Minha conta</a>.</p>`,
    headers: { 'List-Unsubscribe': `<${sair}>` },
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const chaveResend = process.env.RESEND_API_KEY;
  if (!chaveResend) {
    console.error('avisos: RESEND_API_KEY ausente');
    return res.status(503).json({ error: 'Envio de avisos indisponível no momento.' });
  }
  const supplierId = req.body?.supplierId;
  if (!UUID.test(String(supplierId || ''))) return res.status(400).json({ error: 'Fornecedor inválido.' });

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Entre como administrador.' });

  try {
    const destino = destinoDoServidor(process.env);
    const usuario = await usuarioDaSessao(token, destino);
    if (!usuario) return res.status(401).json({ error: 'Entre como administrador.' });
    const [perfil] = await supabaseServico(`profiles?select=type&id=eq.${usuario.id}`, { destino });
    if (perfil?.type !== 'admin') return res.status(403).json({ error: 'Apenas administradores.' });

    const pendentes = await supabaseServico(
      `notifications?select=id,title,body,link,profiles(email,name,news_opt_in)&supplier_id=eq.${supplierId}&emailed_at=is.null`,
      { destino },
    );
    const enviaveis = (pendentes || []).filter((a) => a.profiles?.email && a.profiles.news_opt_in);

    let enviados = 0;
    for (let i = 0; i < enviaveis.length; i += LOTE) {
      const lote = enviaveis.slice(i, i + LOTE);
      const r = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST',
        headers: { Authorization: `Bearer ${chaveResend}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(lote.map(mensagemDoAviso)),
      });
      if (!r.ok) {
        console.error('avisos: envio em lote recusado', r.status);
        continue; // esses avisos continuam pendentes e entram na próxima tentativa
      }
      await supabaseServico(`notifications?id=in.(${lote.map((a) => a.id).join(',')})`, {
        destino,
        method: 'PATCH',
        corpo: { emailed_at: new Date().toISOString() },
      });
      enviados += lote.length;
    }
    return res.status(200).json({ enviados, pendentes: (pendentes || []).length });
  } catch (err) {
    console.error('avisos: falha no envio', err?.message);
    return res.status(503).json({ error: 'Não foi possível enviar os avisos agora.' });
  }
}
