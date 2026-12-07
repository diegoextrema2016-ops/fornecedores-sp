// Link do e-mail de confirmação dos avisos.
// O GET só mostra a página com o botão. O POST é que confirma, para que leitores automáticos de e-mail,
// que seguem links, não confirmem a inscrição sem a pessoa clicar.
import { destinoDoServidor, supabaseServico } from '../../servidor/mercadopago.js';
import { tokenValido, hashToken, paginaHtml } from '../../servidor/avisos-confirmacao.js';

function enviaHtml(res, status, html) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.status(status).send(html);
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).end();

  let destino;
  try {
    destino = destinoDoServidor(process.env);
  } catch {
    return enviaHtml(res, 503, paginaHtml({ titulo: 'Indisponível', corpo: '<p>Tente de novo em instantes.</p>' }));
  }
  const conta = `${destino.siteUrl}/conta`;
  const token = req.query?.t;
  if (!tokenValido(token)) {
    return enviaHtml(res, 400, paginaHtml({
      titulo: 'Link inválido',
      corpo: `<p>Este link não é válido. Entre na sua conta e ative os avisos de novo.</p><p><a class="btn" href="${conta}">Ir para Minha conta</a></p>`,
    }));
  }

  try {
    const [linha] = await supabaseServico(`news_optin_tokens?token_hash=eq.${hashToken(token)}&select=user_id,expires_at`, { destino });
    if (!linha || new Date(linha.expires_at).getTime() < Date.now()) {
      return enviaHtml(res, 410, paginaHtml({
        titulo: 'Link expirado',
        corpo: `<p>Este link expirou ou já foi usado. Entre na sua conta e ative os avisos de novo.</p><p><a class="btn" href="${conta}">Ir para Minha conta</a></p>`,
      }));
    }

    if (req.method === 'GET') {
      return enviaHtml(res, 200, paginaHtml({
        titulo: 'Confirmar avisos de novos fornecedores',
        corpo: `<p>Clique no botão para começar a receber avisos de novos fornecedores no seu e-mail.</p><form method="POST" action="/api/avisos/confirmar?t=${encodeURIComponent(token)}"><button type="submit">Confirmar avisos</button></form>`,
      }));
    }

    await supabaseServico(`profiles?id=eq.${linha.user_id}&news_opt_in=eq.true`, {
      destino,
      method: 'PATCH',
      corpo: { news_opt_in_confirmed_at: new Date().toISOString() },
    });
    await supabaseServico(`news_optin_tokens?token_hash=eq.${hashToken(token)}`, { destino, method: 'DELETE' });
    return enviaHtml(res, 200, paginaHtml({
      titulo: 'Avisos confirmados',
      corpo: `<p>Pronto! Você vai receber avisos de novos fornecedores no seu e-mail.</p><p><a class="btn" href="${destino.siteUrl}/fornecedores">Ver fornecedores</a></p>`,
    }));
  } catch (err) {
    console.error('avisos: falha ao confirmar', err?.message);
    return enviaHtml(res, 503, paginaHtml({ titulo: 'Não foi possível confirmar', corpo: '<p>Tente de novo em instantes.</p>' }));
  }
}
