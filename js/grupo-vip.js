// Widget lateral fixo do Grupo VIP no WhatsApp.
// - Só aparece se SITE.grupoVipUrl for um link https do WhatsApp (chat.whatsapp.com ou wa.me).
// - Clicar na aba abre um aviso com o botão ENTRAR (o aviso não abre sozinho: nada de pop-up).
// - ENTRAR abre o grupo em nova aba. O × do aviso só recolhe o aviso.
// - O × da aba oculta o widget e a escolha fica salva (localStorage), sem voltar nas próximas visitas.
import { SITE } from './config.js';

const CHAVE = 'spf:grupoVip';
const LINK_VALIDO = /^https:\/\/(chat\.whatsapp\.com|wa\.me)\/[^\s"'<>]+$/;
// Telas de login, cadastro, conta e painel não recebem o widget.
const ROTAS_OCULTAS = /^\/(admin|login|registro|cadastro|conta|sair|esqueci-senha|redefinir-senha|reenviar-confirmacao)(\/|$)/;

// Ícone do WhatsApp (logo em branco sobre círculo verde). Para trocar pelo arquivo oficial da marca,
// substitua apenas este SVG.
const ICONE_WHATSAPP = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
  <path fill="#fff" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm0 18.15h-.01a8.22 8.22 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.23 8.23 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.19 8.19 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.27 8.23zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.23-.17-.48-.29z"/>
</svg>`;

const MENSAGEM = 'Participe do nosso <strong>Grupo VIP no WhatsApp!</strong> E receba em primeira mão as principais novidades e promoções.';

export function iniciaGrupoVip() {
  const url = (SITE.grupoVipUrl || '').trim();
  if (!LINK_VALIDO.test(url)) return;
  if (ROTAS_OCULTAS.test(location.pathname)) return;
  if (document.querySelector('.gvip')) return;

  try {
    if (localStorage.getItem(CHAVE) === 'fechado') return;
  } catch {
    /* navegador sem armazenamento: o widget aparece normalmente */
  }

  const widget = document.createElement('aside');
  widget.className = 'gvip';
  widget.setAttribute('aria-label', 'Grupo VIP no WhatsApp');
  widget.innerHTML = `
    <div class="gvip__painel" id="gvip-painel" role="dialog" aria-label="Grupo VIP no WhatsApp" hidden>
      <button type="button" class="gvip__recolher" aria-label="Fechar o aviso">×</button>
      <p class="gvip__msg">${MENSAGEM}</p>
      <a class="btn btn-whatsapp gvip__entrar" href="${url}" target="_blank" rel="noopener noreferrer">ENTRAR</a>
    </div>
    <div class="gvip__trilho">
      <button type="button" class="gvip__fechar" aria-label="Ocultar o Grupo VIP" title="Ocultar">×</button>
      <button type="button" class="gvip__aba" aria-expanded="false" aria-controls="gvip-painel" aria-label="Abrir o aviso do Grupo VIP no WhatsApp">
        <span class="gvip__texto">GRUPO VIP</span>
        <span class="gvip__ico">${ICONE_WHATSAPP}</span>
      </button>
    </div>`;

  const painel = widget.querySelector('.gvip__painel');
  const aba = widget.querySelector('.gvip__aba');
  const entrar = widget.querySelector('.gvip__entrar');

  const abrir = () => {
    painel.hidden = false;
    widget.classList.add('is-aberto');
    aba.setAttribute('aria-expanded', 'true');
    entrar.focus({ preventScroll: true });
  };
  const recolher = () => {
    painel.hidden = true;
    widget.classList.remove('is-aberto');
    aba.setAttribute('aria-expanded', 'false');
    aba.focus({ preventScroll: true });
  };

  aba.addEventListener('click', () => (painel.hidden ? abrir() : recolher()));
  widget.querySelector('.gvip__recolher').addEventListener('click', recolher);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !painel.hidden) recolher();
  });

  widget.querySelector('.gvip__fechar').addEventListener('click', () => {
    widget.remove();
    try {
      localStorage.setItem(CHAVE, 'fechado');
    } catch {
      /* sem armazenamento: fecha só nesta visita */
    }
  });

  document.body.appendChild(widget);
}
