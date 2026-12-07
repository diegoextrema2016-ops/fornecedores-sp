// Sino de avisos no cabeçalho: lista dos avisos de novos fornecedores e atualização em tempo real.
// Só aparece para quem tem conta. O e-mail é enviado pelo servidor (api/avisos/enviar.js).
import { sb, api } from './api.js';
import { icon } from './visual.js';
import { toast } from './ui.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let userId = null;
let avisos = [];
let porEmail = false;
let aberto = false;
let canal = null;

const naoLidos = () => avisos.filter((a) => !a.read_at).length;

// Desenha o sino em todo lugar em que o cabeçalho tiver o ponto de encaixe.
function pinta() {
  document.querySelectorAll('[data-avisos-sino]').forEach((el) => {
    if (!userId) { el.innerHTML = ''; return; }
    const n = naoLidos();
    el.innerHTML = `
      <div class="avisos">
        <button class="icon-btn avisos-botao" type="button" data-avisos-abrir aria-expanded="${aberto}" aria-label="Avisos${n ? `, ${n} não lidos` : ''}">
          ${icon('bell', 20)}${n ? `<span class="avisos-contador">${n > 9 ? '9+' : n}</span>` : ''}
        </button>
        <div class="avisos-painel" ${aberto ? '' : 'hidden'} role="region" aria-label="Seus avisos">
          <div class="avisos-cabeca"><strong>Avisos</strong></div>
          ${avisos.length
            ? `<ul class="avisos-lista">${avisos.map((a) => `
                <li class="${a.read_at ? '' : 'nao-lido'}">
                  <a href="${esc(a.link || '/site')}">
                    <strong>${esc(a.title)}</strong>
                    <span>${esc(a.body)}</span>
                  </a>
                </li>`).join('')}</ul>`
            : '<p class="avisos-vazio">Você ainda não tem avisos.</p>'}
          <div class="avisos-rodape">
            <button class="btn btn-ghost btn-sm" type="button" data-avisos-email>
              ${porEmail ? 'Parar avisos por e-mail' : 'Receber avisos por e-mail'}
            </button>
          </div>
        </div>
      </div>`;
  });
}

async function marcaLidos() {
  const agora = new Date().toISOString();
  avisos = avisos.map((a) => (a.read_at ? a : { ...a, read_at: agora }));
  pinta();
  try { await api.marcarAvisosLidos(); } catch { /* tenta de novo na próxima abertura */ }
}

async function paraAvisos() {
  if (canal) { await sb.removeChannel(canal).catch(() => {}); canal = null; }
  userId = null; avisos = []; porEmail = false; aberto = false;
  pinta();
}

export async function iniciaAvisos() {
  const { data } = await sb.auth.getSession();
  const sessao = data?.session || null;
  if (!sessao) { await paraAvisos(); return; }
  if (userId === sessao.user.id) { pinta(); return; }
  await paraAvisos();
  userId = sessao.user.id;
  try {
    avisos = (await api.listarAvisos()) || [];
    porEmail = Boolean((await api.lerOptInDeAvisos(userId))?.news_opt_in);
  } catch { avisos = []; }
  // Tempo real: o aviso aparece no sino na hora que é criado.
  canal = sb.channel(`avisos-${userId}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (payload) => {
      avisos = [payload.new, ...avisos];
      pinta();
      toast(`Novo aviso: ${payload.new.title}`);
    })
    .subscribe();
  pinta();
}

// Liga o sino: no login e no logout, e de novo sempre que o cabeçalho for redesenhado.
export function iniciaAvisosNoSite() {
  document.addEventListener('click', async (ev) => {
    if (ev.target.closest?.('[data-avisos-abrir]')) {
      aberto = !aberto;
      pinta();
      if (aberto && naoLidos()) await marcaLidos();
      return;
    }
    const botaoEmail = ev.target.closest?.('[data-avisos-email]');
    if (botaoEmail) {
      botaoEmail.disabled = true;
      try {
        const resposta = await api.definirAvisosPorEmail(!porEmail);
        porEmail = !porEmail;
        if (!porEmail) toast('Você não recebe mais avisos por e-mail.');
        else if (resposta?.confirmado) toast('Você vai receber avisos por e-mail.');
        else toast('Enviamos um e-mail para você confirmar. Abra o link para começar a receber avisos.');
      } catch {
        toast('Não foi possível alterar agora. Tente de novo.', 'error');
      }
      pinta();
      return;
    }
    if (aberto && !ev.target.closest?.('.avisos')) { aberto = false; pinta(); }
  });
  const cabecalho = document.getElementById('header');
  if (cabecalho) new MutationObserver(() => pinta()).observe(cabecalho, { childList: true });
  sb.auth.onAuthStateChange(() => { iniciaAvisos(); });
  iniciaAvisos();
}
