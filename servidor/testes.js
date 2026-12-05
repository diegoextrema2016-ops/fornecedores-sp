// Conta de teste criada pelo administrador: validação e senha temporária. Funções puras, sem rede.
import { randomInt } from 'node:crypto';

export const DURACOES_MINUTOS = [30, 60, 120, 180];

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

// Confere nome, e-mail e duração. Devolve { ok, errors, dados } com dados já normalizados.
export function validaTeste({ nome = '', email = '', minutos } = {}) {
  const errors = {};
  const nomeLimpo = String(nome).trim();
  const emailLimpo = String(email).trim().toLowerCase();
  const duracao = Number(minutos);
  if (nomeLimpo.length < 2) errors.nome = 'Informe o nome.';
  if (!isEmail(emailLimpo)) errors.email = 'Informe um e-mail válido.';
  if (!DURACOES_MINUTOS.includes(duracao)) errors.minutos = 'Escolha uma duração de teste da lista.';
  const ok = Object.keys(errors).length === 0;
  return { ok, errors, dados: ok ? { nome: nomeLimpo, email: emailLimpo, minutos: duracao } : null };
}

// Senha temporária de 12 caracteres, com letras e números. Mostrada uma vez ao administrador.
const LETRAS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function geraSenha(tamanho = 12) {
  let senha = '';
  for (let i = 0; i < tamanho; i += 1) senha += LETRAS[randomInt(LETRAS.length)];
  return senha;
}
