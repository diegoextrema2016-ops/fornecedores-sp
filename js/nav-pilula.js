// Pílula que desliza pela navegação principal (computador).
// A frente da pílula sai primeiro e a parte de trás segue com um pequeno atraso.
// O cabeçalho é redesenhado a cada troca de página, então o módulo se reaplica sozinho.

let navAtual = null;
let pilula = null;
let posEsq = null;
let ativoAnterior = null;

const telaGrande = () => window.matchMedia('(min-width: 1101px)').matches;
const ativoLink = () => navAtual?.querySelector(':scope > a.is-active') || null;

function preparar(nav) {
  nav.classList.add('tem-pilula');
  pilula = document.createElement('span');
  pilula.className = 'nav-pilula';
  pilula.setAttribute('aria-hidden', 'true');
  nav.prepend(pilula);
  posEsq = null;
}

function posicionar(link, animar) {
  if (!navAtual || !pilula) return;
  if (!link || !telaGrande()) {
    pilula.style.opacity = '0';
    return;
  }
  const esq = link.offsetLeft;
  const dir = navAtual.clientWidth - (link.offsetLeft + link.offsetWidth);
  const curva = 'cubic-bezier(.3, .7, .2, 1)';
  if (!animar || posEsq === null) {
    pilula.style.transition = 'none';
  } else if (esq > posEsq) {
    // indo para a direita: a borda da frente (direita) sai na hora, a de trás segue
    pilula.style.transition = `right .28s ${curva}, left .28s ${curva} .09s`;
  } else {
    pilula.style.transition = `left .28s ${curva}, right .28s ${curva} .09s`;
  }
  pilula.style.left = esq + 'px';
  pilula.style.right = dir + 'px';
  pilula.style.opacity = '1';
  posEsq = esq;
}

export function iniciaPilulaNav() {
  // Passar o mouse ou o foco em um item leva a pílula até ele.
  document.addEventListener('mouseover', (ev) => {
    const link = ev.target.closest?.('.main-nav > a');
    if (link) posicionar(link, true);
  });
  document.addEventListener('focusin', (ev) => {
    const link = ev.target.closest?.('.main-nav > a');
    if (link) posicionar(link, true);
  });
  // Ao sair de um item para fora dos links, a pílula volta para a aba atual.
  document.addEventListener('mouseout', (ev) => {
    if (!ev.target.closest?.('.main-nav > a')) return;
    if (ev.relatedTarget?.closest?.('.main-nav > a')) return;
    posicionar(ativoLink(), true);
  });

  const observar = () => {
    const nav = document.querySelector('.main-nav');
    if (!nav) {
      navAtual = null;
      pilula = null;
      return;
    }
    if (nav !== navAtual || !nav.contains(pilula)) {
      navAtual = nav;
      preparar(nav);
      ativoAnterior = ativoLink();
      posicionar(ativoAnterior, false);
      return;
    }
    const ativo = ativoLink();
    if (ativo !== ativoAnterior) {
      ativoAnterior = ativo;
      posicionar(ativo, true);
    }
  };
  new MutationObserver(observar).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  observar();
  window.addEventListener('resize', () => posicionar(ativoLink(), false), { passive: true });
  window.addEventListener('load', () => posicionar(ativoLink(), false), { once: true });
}
