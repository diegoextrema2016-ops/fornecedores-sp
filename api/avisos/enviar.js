import crypto from 'node:crypto';
// Envia por e-mail os avisos de um fornecedor recém-aprovado (só para quem aceitou novidades).
// Chamado pelo painel do administrador logo depois da aprovação. Só administradores podem chamar.
// Idempotente: avisos já enviados têm emailed_at preenchido e não saem de novo.
// Roda só na Vercel. A chave do Resend e a de serviço do Supabase nunca vão para o navegador nem para logs.
import { SITE } from '../../js/config.js';
import { destinoDoServidor, usuarioDaSessao, supabaseServico } from '../../servidor/mercadopago.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REMETENTE = 'Fornecedores de SP <avisos@auth.fornecedoresdesp.com.br>';
const CNPJ = '55.623.105/0001-99';
const LOTE = 100; // limite do endpoint de envio em lote do Resend

const escapaHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Um e-mail por fornecedor aprovado, para cada pessoa que aceitou novidades.
// Mostra só nome, categoria e link: os contatos ficam para quem tem assinatura ativa.
// Layout em tabelas e estilos embutidos, para funcionar nos clientes de e-mail comuns. Vai também uma versão em texto puro.
export function mensagemDoAviso(aviso) {
  const link = `${SITE.url}${aviso.link || '/site'}`;
  const sair = `${SITE.url}/conta`;
  const nomeFornecedor = aviso.suppliers?.name || '';
  const titulo = nomeFornecedor || aviso.title || 'Novo fornecedor';
  const categoria = aviso.suppliers?.categories?.name || '';
  const primeiroNome = String(aviso.profiles?.name || '').trim().split(/\s+/)[0];
  const saudacaoTexto = primeiroNome ? `Olá, ${primeiroNome}!` : 'Olá!';
  const saudacao = escapaHtml(saudacaoTexto);
  const linhaCategoriaHtml = categoria
    ? `<p style="margin:0;color:#6c6f78;font-size:14px;">Categoria: ${escapaHtml(categoria)}</p>`
    : '';
  const linhaCategoriaTexto = categoria ? `Categoria: ${categoria}\n` : '';
  return {
    from: REMETENTE,
    to: [aviso.profiles.email],
    subject: `Novo fornecedor no portal: ${titulo}`,
    text: `${saudacaoTexto}

Um novo fornecedor acaba de ser aprovado no portal.

${titulo}
${linhaCategoriaTexto}
As fichas completas e os contatos ficam disponíveis para quem tem assinatura ativa.

Ver fornecedor no portal: ${link}

Fornecedores de SP · CNPJ ${CNPJ}
Para parar de receber novidades, acesse Minha conta: ${sair}
`,
    html: `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#f4f5f8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Um novo fornecedor acaba de ser aprovado no portal.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">
  <tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
      <tr><td style="background:#1b2233;padding:18px 28px;color:#ffffff;font-size:16px;font-weight:700;">Fornecedores de SP</td></tr>
      <tr><td style="padding:28px;color:#1b2233;font-size:15px;line-height:1.6;">
        <p style="margin:0 0 14px;">${saudacao}</p>
        <p style="margin:0 0 20px;">Um novo fornecedor acaba de ser aprovado no portal.</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;border-radius:10px;">
          <tr><td style="padding:18px 20px;">
            <p style="margin:0 0 6px;font-size:18px;font-weight:700;color:#1b2233;">${escapaHtml(titulo)}</p>
            ${linhaCategoriaHtml}
          </td></tr>
        </table>
        <p style="margin:20px 0 24px;">As fichas completas e os contatos ficam disponíveis para quem tem assinatura ativa.</p>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="border-radius:8px;background:#2457f5;">
            <a href="${escapaHtml(link)}" style="display:inline-block;padding:12px 22px;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;">Ver fornecedor no portal</a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="padding:18px 28px;background:#f4f6fb;color:#6c6f78;font-size:12px;line-height:1.5;">
        Fornecedores de SP · CNPJ ${CNPJ}<br>
        Você recebe este e-mail porque optou por receber novidades na sua conta. Para parar, <a href="${escapaHtml(sair)}" style="color:#2457f5;">desative a opção em Minha conta</a>.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`,
    headers: { 'List-Unsubscribe': `<${sair}>` },
  };
}

// Compara o segredo em tempo constante. Sem AVISOS_SECRET configurado, nada passa.
function segredoValido(recebido) {
  const esperado = process.env.AVISOS_SECRET || '';
  if (!esperado || typeof recebido !== 'string') return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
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

  try {
    const destino = destinoDoServidor(process.env);
    // Chamada automática do banco (gatilho na aprovação) usa um segredo compartilhado.
    // O painel do administrador continua podendo chamar com a sessão dele.
    if (!segredoValido(req.headers['x-avisos-secret'])) {
      const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) return res.status(401).json({ error: 'Entre como administrador.' });
      const usuario = await usuarioDaSessao(token, destino);
      if (!usuario) return res.status(401).json({ error: 'Entre como administrador.' });
      const [perfil] = await supabaseServico(`profiles?select=type&id=eq.${usuario.id}`, { destino });
      if (perfil?.type !== 'admin') return res.status(403).json({ error: 'Apenas administradores.' });
    }

    const pendentes = await supabaseServico(
      `notifications?select=id,title,body,link,profiles(email,name,news_opt_in,news_opt_in_confirmed_at),suppliers(name,categories(name))&supplier_id=eq.${supplierId}&emailed_at=is.null`,
      { destino },
    );
    // Só sai para quem ligou o aviso e confirmou pelo link do e-mail.
    const enviaveis = (pendentes || []).filter((a) => a.profiles?.email && a.profiles.news_opt_in && a.profiles.news_opt_in_confirmed_at);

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
