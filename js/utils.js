// Utilitários puros (sem DOM), usados pelas páginas e pelos testes.

export const slugify = (text = '') =>
  String(text)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const onlyDigits = (value = '') => String(value).replace(/\D/g, '');

// Monta o link wa.me. Aceita número com ou sem DDI; assume Brasil (55) quando faltar.
export function whatsappLink(phone, message = '') {
  let digits = onlyDigits(phone);
  if (!digits) return '';
  if (digits.length <= 11) digits = `55${digits}`; // DDD + número, sem DDI
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${text}`;
}

// Destino do ícone do WhatsApp: o número (wa.me) tem prioridade; se não houver número,
// usa o link de WhatsApp cadastrado pelo fornecedor (campo whatsappUrl). Vazio se não houver nenhum.
export function whatsappTarget(s = {}, message = '') {
  const byPhone = whatsappLink(s.whatsapp, message);
  if (byPhone) return byPhone;
  if (s.whatsappUrl && isUrl(s.whatsappUrl)) return normalizeUrl(s.whatsappUrl);
  return '';
}

// Link de rota/busca no Google Maps. Não exige chave de API.
export function mapsLink({ address = '', number = '', bairro = '', city = 'São Paulo', state = 'SP', cep = '' } = {}) {
  const parts = [address && number ? `${address}, ${number}` : address, bairro, city, state, cep]
    .filter(Boolean)
    .join(', ');
  if (!parts) return '';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts)}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatCount(n) {
  return new Intl.NumberFormat('pt-BR').format(Number(n) || 0);
}

export const isEmail = (v = '') => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

// Aceita 10 ou 11 dígitos (DDD + número), com ou sem DDI 55.
export function isBrazilPhone(v = '') {
  let d = onlyDigits(v);
  if (d.startsWith('55') && d.length === 13) d = d.slice(2);
  return d.length === 10 || d.length === 11;
}

export const isCep = (v = '') => onlyDigits(v).length === 8;

export const isUrl = (v = '') => {
  if (!v) return true;
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return u.hostname.includes('.');
  } catch {
    return false;
  }
};

export function normalizeUrl(v = '') {
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

// Aceita "@loja", "loja", "instagram.com/loja" e o link completo (com ou sem https, barra final ou ?parâmetros).
export function instagramHandle(v = '') {
  return String(v).trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0]
    .trim();
}

// Nome de usuário do Instagram: letras, números, ponto e sublinhado, até 30 caracteres.
export const isInstagramHandle = (v = '') => /^[a-z0-9._]{1,30}$/i.test(instagramHandle(v));

// Valida o cadastro de fornecedor. Retorna { ok, errors } com mensagens por campo.
export function validateSupplier(data, { requireTerms = true, required = true } = {}) {
  const e = {};
  const req = (k, label, feminino = false) => {
    if (required && !String(data[k] ?? '').trim()) e[k] = `${label} é ${feminino ? 'obrigatória' : 'obrigatório'}.`;
  };
  req('name', 'Nome da empresa');
  req('responsible', 'Nome do responsável');
  req('email', 'E-mail');
  req('category', 'Categoria', true);
  req('address', 'Endereço');
  req('number', 'Número');
  req('bairro', 'Bairro');
  req('cep', 'CEP');
  req('description', 'Descrição comercial', true);
  req('supplierType', 'Tipo de fornecedor');

  // O banco exige nome com 2 a 120 caracteres: avisar aqui evita um erro técnico na hora de gravar.
  const nome = String(data.name ?? '').trim();
  if (nome && (nome.length < 2 || nome.length > 120)) e.name = 'O nome da empresa deve ter de 2 a 120 caracteres.';
  if (data.email && !isEmail(data.email)) e.email = 'Informe um e-mail válido.';
  if (data.whatsapp && !isBrazilPhone(data.whatsapp)) e.whatsapp = 'WhatsApp inválido. Use DDD + número.';
  if (data.whatsappUrl && !isUrl(data.whatsappUrl)) e.whatsappUrl = 'Link de WhatsApp inválido.';
  if (data.cep && !isCep(data.cep)) e.cep = 'CEP deve ter 8 dígitos.';
  if (data.instagram && !isInstagramHandle(data.instagram)) e.instagram = 'Instagram inválido. Use só o nome de usuário, como @sualoja.';
  if (data.site && !isUrl(data.site)) e.site = 'Site inválido.';
  if (data.description && String(data.description).length > 600) e.description = 'Máximo de 600 caracteres.';
  // Cadastro público: sem contato o comprador não tem como falar com a loja.
  if (required && !e.whatsapp && !e.instagram && !(data.whatsapp || data.whatsappUrl || data.instagram)) {
    e.whatsapp = 'Informe pelo menos um contato: WhatsApp ou Instagram.';
  }
  if (required && !(data.saleWholesale || data.saleRetail || data.saleResellers)) {
    e.sale = 'Marque pelo menos um tipo de venda (atacado, varejo ou lojistas).';
  }
  if (data.minOrder && !/^\d+([.,]\d+)?$/.test(String(data.minOrder).trim())) {
    e.minOrder = 'Pedido mínimo deve ser um número.';
  }
  if (requireTerms && !data.acceptTerms) e.acceptTerms = 'Você precisa aceitar os termos de uso.';
  return { ok: Object.keys(e).length === 0, errors: e };
}

export function validateUser({ name = '', email = '', password = '', confirm = '', phone = '' } = {}, { requirePassword = true } = {}) {
  const e = {};
  if (name.trim().length < 2) e.name = 'Informe seu nome.';
  if (!isEmail(email)) e.email = 'Informe um e-mail válido.';
  // Telefone é opcional; se for preenchido, precisa ser DDD + número.
  if (String(phone).trim() && !isBrazilPhone(phone)) e.phone = 'Telefone inválido. Use DDD + número.';
  if (requirePassword) {
    if (password.length < 8) e.password = 'A senha deve ter pelo menos 8 caracteres.';
    if (password !== confirm) e.confirm = 'As senhas não coincidem.';
  }
  return { ok: Object.keys(e).length === 0, errors: e };
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function debounce(fn, wait = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

// Formata telefone brasileiro para exibição: (11) 98765-4321
export function formatPhone(phone = '') {
  let d = onlyDigits(phone);
  if (d.startsWith('55') && d.length === 13) d = d.slice(2);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return phone;
}

// Versão mascarada para quem não tem acesso: (11) 9****-**21
export function maskPhone(phone = '') {
  let d = onlyDigits(phone);
  if (!d) return '';
  if (d.startsWith('55') && d.length === 13) d = d.slice(2);
  if (d.length < 10) return '••••••';
  const ddd = d.slice(0, 2);
  const last = d.slice(-2);
  const middle = d.length === 11 ? '9****' : '****';
  return `(${ddd}) ${middle}-**${last}`;
}

// Arroba mascarada: @jor*******
export function maskHandle(handle = '') {
  const h = instagramHandle(handle);
  if (!h) return '';
  return `@${h.slice(0, 3)}${'*'.repeat(Math.max(4, h.length - 3))}`;
}

// ---------- Pix (BR Code estático) ----------
// CRC-16/CCITT-FALSE, exigido pelo padrão do Banco Central.
export function crc16Ccitt(str = '') {
  let crc = 0xffff;
  for (const byte of new TextEncoder().encode(String(str))) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// Monta o código "copia e cola" do Pix com valor fixo. Chave, nome e cidade vêm do config.js.
export function pixPayload({ key, amount, name, city, txid = '***' } = {}) {
  const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;
  const body = tlv('00', '01')
    + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', String(key)))
    + tlv('52', '0000')
    + tlv('53', '986')
    + tlv('54', Number(amount).toFixed(2))
    + tlv('58', 'BR')
    + tlv('59', String(name).slice(0, 25))
    + tlv('60', String(city).slice(0, 15))
    + tlv('62', tlv('05', txid));
  return body + '6304' + crc16Ccitt(body + '6304');
}

// mm:ss até uma hora; h:mm:ss acima disso.
export function formataTempo(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
