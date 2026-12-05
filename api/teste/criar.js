// Cria uma conta de teste com prazo curto (30 min a 3 horas). Só administradores chamam.
// A conta já nasce confirmada e com uma assinatura de plano 'teste', sem pagamento, que vence sozinha.
// A chave de serviço do Supabase nunca vai para o navegador nem para logs: erros registram só o código HTTP.
import { destinoDoServidor, usuarioDaSessao, supabaseServico } from '../../servidor/mercadopago.js';
import { validaTeste, geraSenha } from '../../servidor/testes.js';

const cabecalhosServico = (chave) => ({ apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' });

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return res.status(503).json({ error: 'configuracao' });

  let destino;
  try {
    destino = destinoDoServidor();
  } catch {
    return res.status(503).json({ error: 'configuracao' });
  }

  const token = String(req.headers.authorization || '').replace(/^Bearer /, '');
  const dono = token ? await usuarioDaSessao(token, destino) : null;
  if (!dono) return res.status(401).end();

  try {
    const [perfil] = await supabaseServico(`profiles?id=eq.${dono.id}&select=type`, { destino });
    if (perfil?.type !== 'admin') return res.status(403).end();

    const valida = validaTeste(req.body || {});
    if (!valida.ok) return res.status(400).json({ errors: valida.errors });
    const { nome, email, minutos } = valida.dados;

    const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const senha = geraSenha();
    const cria = await fetch(`${destino.supabaseUrl}/auth/v1/admin/users`, {
      method: 'POST',
      headers: cabecalhosServico(chave),
      body: JSON.stringify({
        email,
        password: senha,
        email_confirm: true,
        user_metadata: { name: nome, news_opt_in: false, phone: '', phone_opt_in: false },
      }),
    });
    if (cria.status === 422 || cria.status === 400) return res.status(409).json({ error: 'email_em_uso' });
    if (!cria.ok) return res.status(502).json({ error: 'criar_usuario', detalhe: `auth_${cria.status}` });
    const usuario = await cria.json();

    const agora = new Date();
    const expira = new Date(agora.getTime() + minutos * 60 * 1000);
    try {
      await supabaseServico('subscriptions', {
        method: 'POST',
        prefer: 'return=minimal',
        destino,
        corpo: {
          user_id: usuario.id,
          plan: 'teste',
          amount: 0,
          starts_at: agora.toISOString(),
          expires_at: expira.toISOString(),
          status: 'active',
          payment_note: 'Conta de teste criada pelo administrador',
        },
      });
    } catch (err) {
      // Sem assinatura, a conta não teria acesso: desfaz a criação para não deixar conta sem prazo.
      await fetch(`${destino.supabaseUrl}/auth/v1/admin/users/${usuario.id}`, { method: 'DELETE', headers: cabecalhosServico(chave) });
      // Só o código HTTP do banco vai de volta (sem segredos), para diagnóstico.
      return res.status(502).json({ error: 'criar_assinatura', detalhe: err?.message || 'desconhecido' });
    }

    return res.status(200).json({ email, senha, expiraEm: expira.toISOString() });
  } catch (err) {
    console.error('teste: falha', err?.message);
    return res.status(502).json({ error: 'falha' });
  }
}
