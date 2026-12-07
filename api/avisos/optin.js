// Liga ou desliga o aviso de novos fornecedores por e-mail.
// Ligar exige confirmação: o servidor manda um link para o e-mail do próprio perfil, e só depois de clicar é que os avisos saem.
// O navegador nunca escreve a confirmação: o campo news_opt_in_confirmed_at fica fechado para a conta logada no banco.
import { destinoDoServidor, usuarioDaSessao, supabaseServico } from '../../servidor/mercadopago.js';
import { gerarToken, hashToken, mensagemDeConfirmacao, VALIDADE_CONFIRMACAO_MS, INTERVALO_REENVIO_MS } from '../../servidor/avisos-confirmacao.js';

const REMETENTE = 'Fornecedores de SP <avisos@auth.fornecedoresdesp.com.br>';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });
  const ativo = req.body?.ativo;
  if (typeof ativo !== 'boolean') return res.status(400).json({ error: 'Escolha ligar ou desligar.' });

  let destino;
  try {
    destino = destinoDoServidor(process.env);
  } catch {
    return res.status(503).json({ error: 'Configuração indisponível.' });
  }
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const usuario = token ? await usuarioDaSessao(token, destino) : null;
  if (!usuario) return res.status(401).json({ error: 'Entre na sua conta.' });

  try {
    if (!ativo) {
      await supabaseServico(`profiles?id=eq.${usuario.id}`, {
        destino,
        method: 'PATCH',
        corpo: { news_opt_in: false, news_opt_in_at: null, news_opt_in_confirmed_at: null },
      });
      await supabaseServico(`news_optin_tokens?user_id=eq.${usuario.id}`, { destino, method: 'DELETE' });
      return res.status(200).json({ ativo: false });
    }

    const [perfil] = await supabaseServico(`profiles?id=eq.${usuario.id}&select=name,email,news_opt_in_confirmed_at`, { destino });
    if (!perfil?.email) return res.status(404).json({ error: 'Perfil não encontrado.' });
    if (perfil.news_opt_in_confirmed_at) return res.status(200).json({ ativo: true, confirmado: true, emailEnviado: false });

    await supabaseServico(`profiles?id=eq.${usuario.id}`, {
      destino,
      method: 'PATCH',
      corpo: { news_opt_in: true, news_opt_in_at: new Date().toISOString(), news_opt_in_confirmed_at: null },
    });

    // Não manda outro e-mail logo depois do anterior (evita spam por cliques repetidos).
    const [ultimo] = await supabaseServico(`news_optin_tokens?user_id=eq.${usuario.id}&select=created_at&order=created_at.desc&limit=1`, { destino });
    if (ultimo && Date.now() - new Date(ultimo.created_at).getTime() < INTERVALO_REENVIO_MS) {
      return res.status(200).json({ ativo: true, confirmado: false, emailEnviado: false, aguardando: true });
    }

    const chaveResend = process.env.RESEND_API_KEY;
    if (!chaveResend) {
      console.error('avisos: RESEND_API_KEY ausente');
      return res.status(503).json({ error: 'Não foi possível enviar o e-mail agora. Tente de novo em instantes.' });
    }

    await supabaseServico(`news_optin_tokens?user_id=eq.${usuario.id}`, { destino, method: 'DELETE' });
    const novoToken = gerarToken();
    await supabaseServico('news_optin_tokens', {
      destino,
      method: 'POST',
      prefer: 'return=minimal',
      corpo: {
        token_hash: hashToken(novoToken),
        user_id: usuario.id,
        expires_at: new Date(Date.now() + VALIDADE_CONFIRMACAO_MS).toISOString(),
      },
    });

    const msg = mensagemDeConfirmacao({
      link: `${destino.siteUrl}/api/avisos/confirmar?t=${novoToken}`,
      sair: `${destino.siteUrl}/conta`,
      nome: perfil.name,
    });
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chaveResend}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: REMETENTE, to: [perfil.email], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!r.ok) {
      console.error('avisos: e-mail de confirmação recusado', r.status);
      await supabaseServico(`news_optin_tokens?user_id=eq.${usuario.id}`, { destino, method: 'DELETE' });
      return res.status(503).json({ error: 'Não foi possível enviar o e-mail agora. Tente de novo em instantes.' });
    }
    return res.status(200).json({ ativo: true, confirmado: false, emailEnviado: true });
  } catch (err) {
    console.error('avisos: falha ao alterar o aviso', err?.message);
    return res.status(503).json({ error: 'Não foi possível atualizar o aviso agora.' });
  }
}
