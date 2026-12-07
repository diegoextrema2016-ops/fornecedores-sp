import crypto from 'node:crypto';
// Confirmação própria do aviso de novos fornecedores por e-mail (opt-in em dois passos).
// O token vai só no link do e-mail. No banco fica o hash SHA-256, então um vazamento do banco não revela os links.

export const VALIDADE_CONFIRMACAO_MS = 7 * 24 * 60 * 60 * 1000;
export const INTERVALO_REENVIO_MS = 60 * 1000;

const FORMATO_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function gerarToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function tokenValido(token) {
  return typeof token === 'string' && FORMATO_TOKEN.test(token);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

const escapaHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// E-mail com o link de confirmação. Vai também uma versão em texto puro.
export function mensagemDeConfirmacao({ link, sair, nome }) {
  const primeiroNome = String(nome || '').trim().split(/\s+/)[0];
  const saudacao = primeiroNome ? `Olá, ${primeiroNome}!` : 'Olá!';
  const texto = [
    saudacao,
    '',
    'Você pediu para receber avisos de novos fornecedores no seu e-mail.',
    'Para confirmar, abra este link:',
    link,
    '',
    'O link vale por 7 dias. Se você não pediu isso, ignore este e-mail: nada será enviado sem a confirmação.',
    '',
    `Para parar de receber, desative a opção em Minha conta: ${sair}`,
  ].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:16px;color:#1d1f24;max-width:560px;margin:0 auto;">
<p>${escapaHtml(saudacao)}</p>
<p>Você pediu para receber avisos de novos fornecedores no seu e-mail.</p>
<p><a href="${escapaHtml(link)}" style="display:inline-block;background:#2457f5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">Confirmar avisos</a></p>
<p style="color:#6c6f78;font-size:14px;">O link vale por 7 dias. Se você não pediu isso, ignore este e-mail: nada será enviado sem a confirmação.</p>
<p style="color:#6c6f78;font-size:13px;">Para parar de receber, <a href="${escapaHtml(sair)}" style="color:#2457f5;">desative a opção em Minha conta</a>.</p>
</div>`;
  return { subject: 'Confirme para receber avisos de novos fornecedores', html, text: texto };
}

// Página simples para o link de confirmação (aparece no navegador, fora do site).
export function paginaHtml({ titulo, corpo }) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapaHtml(titulo)}</title>
<style>
body{font-family:Arial,sans-serif;background:#f6f7fb;color:#1d1f24;margin:0;padding:40px 16px}
main{max-width:520px;margin:0 auto;background:#fff;border-radius:12px;padding:28px;box-shadow:0 2px 12px rgba(0,0,0,.06)}
h1{font-size:22px;margin:0 0 12px}
p{line-height:1.5}
.btn,button{display:inline-block;background:#2457f5;color:#fff;border:0;padding:12px 20px;border-radius:8px;font-weight:bold;font-size:16px;text-decoration:none;cursor:pointer}
</style>
</head>
<body><main><h1>${escapaHtml(titulo)}</h1>${corpo}</main></body>
</html>`;
}
