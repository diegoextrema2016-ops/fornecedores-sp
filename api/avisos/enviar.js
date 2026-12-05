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
export function mensagemDoAviso(aviso) {
  const link = `${SITE.url}${aviso.link || '/site'}`;
  const sair = `${SITE.url}/conta`;
  const nomeFornecedor = aviso.suppliers?.name || '';
  const categoria = aviso.suppliers?.categories?.name || '';
  const linhaCategoria = categoria ? `<p style="margin:0 0 16px;color:#6c6f78">Categoria: ${escapaHtml(categoria)}</p>` : '';
  return {
    from: REMETENTE,
    to: [aviso.profiles.email],
    subject: `Novo fornecedor no portal: ${nomeFornecedor || aviso.title}`,
    html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#1b2233;max-width:560px;line-height:1.5">
      <p>Olá, ${escapaHtml(aviso.profiles.name || '')}!</p>
      <p>Entrou um novo fornecedor no Fornecedores de SP:</p>
      <p style="font-size:18px;font-weight:700;margin:12px 0 4px">${escapaHtml(nomeFornecedor || aviso.title)}</p>
      ${linhaCategoria}
      <p>As fichas completas e os contatos ficam disponíveis para quem tem assinatura ativa.</p>
      <p style="margin:24px 0"><a href="${escapaHtml(link)}" style="background:#2457f5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700">Ver no portal</a></p>
      <hr style="border:none;border-top:1px solid #e5e7ee;margin:24px 0">
      <p style="font-size:12px;color:#6c6f78">Fornecedores de SP · CNPJ ${CNPJ}<br>
      Você recebe este e-mail porque optou por receber novidades na sua conta. Para parar, <a href="${escapaHtml(sair)}">desative a opção em Minha conta</a>.</p>
    </div>`,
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
      `notifications?select=id,title,body,link,profiles(email,name,news_opt_in),suppliers(name,categories(name))&supplier_id=eq.${supplierId}&emailed_at=is.null`,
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
