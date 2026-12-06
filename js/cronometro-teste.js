// Cronômetro da conta de teste: mostra quanto tempo falta para o acesso terminar.
// Fica fixo no canto inferior esquerdo; o cliente pode abrir ou fechar. Só aparece para conta de teste em vigor.
import { store } from './store.js';
import { formataTempo } from './utils.js';

const CHAVE_ESTADO = 'spf-cronometro-aberto';
const PASSO_MS = 1000;

let widget = null;
let timer = null;
let aoExpirar = () => {};

function estaAberto() {
  try {
    return localStorage.getItem(CHAVE_ESTADO) !== '0';
  } catch {
    return true;
  }
}

function guardaEstado(aberto) {
  try {
    localStorage.setItem(CHAVE_ESTADO, aberto ? '1' : '0');
  } catch {
    // navegador sem armazenamento: o estado vale só nesta página
  }
}

function monta() {
  if (widget) return;
  widget = document.createElement('div');
  widget.className = 'cronometro-teste';
  widget.innerHTML = `
    <button type="button" class="cronometro-toggle" aria-expanded="${estaAberto()}" aria-controls="cronometro-corpo">
      <span aria-hidden="true">⏱</span>
      <span class="cronometro-rotulo">Acesso de teste ·</span>
      <span class="cronometro-tempo" data-tempo aria-live="off">--:--</span>
    </button>
    <a class="cronometro-assinar" href="/planos">Assinar</a>`;
  const botao = widget.querySelector('.cronometro-toggle');
  botao.addEventListener('click', () => {
    const aberto = !(botao.getAttribute('aria-expanded') === 'true');
    botao.setAttribute('aria-expanded', String(aberto));
    widget.classList.toggle('is-fechado', !aberto);
    guardaEstado(aberto);
  });
  widget.classList.toggle('is-fechado', !estaAberto());
  document.body.appendChild(widget);
}

function desmonta() {
  widget?.remove();
  widget = null;
}

function tick() {
  if (!store.loaded()) return;
  if (!store.subscriptions.isTrial()) {
    // Conta de teste deixou de valer (venceu ou foi substituída): o cronômetro sai e a tela é redesenhada.
    if (widget) {
      desmonta();
      aoExpirar();
    }
    return;
  }
  const sub = store.subscriptions.get();
  const falta = new Date(sub.expiresAt).getTime() - Date.now();
  if (falta <= 0) {
    desmonta();
    aoExpirar();
    return;
  }
  monta();
  const tempo = widget.querySelector('[data-tempo]');
  if (tempo) tempo.textContent = formataTempo(falta);
}

// Liga o cronômetro uma vez. aoExpirar é chamada quando o teste termina, para a tela mostrar o bloqueio.
export function mountCronometroTeste({ aoExpirar: callback } = {}) {
  aoExpirar = callback || (() => {});
  if (timer) return;
  timer = setInterval(tick, PASSO_MS);
  tick();
}
