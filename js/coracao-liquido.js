// Coração de líquido do botão de favoritar: ao favoritar, o líquido sobe como em um copo,
// chacoalha e assenta. Ao desfazer, ele esvazia. A lógica de favoritos não muda; só o desenho.

const CAMINHO_CORACAO = 'M12 20s-7.5-4.5-9.2-9.1C1.7 8.2 3.6 5 7 5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.4 0 5.3 3.2 4.2 5.9C19.5 15.5 12 20 12 20z';
const ID_RECORTE = 'spf-recorte-coracao';

// Markup do botão (dentro de <button class="fav-btn">). Não usa ids repetidos: o recorte fica no sprite.
export const CORACAO_LIQUIDO = `<svg class="coracao-liquido" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
  <g clip-path="url(#${ID_RECORTE})">
    <g class="cl-nivel"><g class="cl-inclina"><g class="cl-onda">
      <path class="cl-agua" d="M-30 0Q-22.5-2-15 0T0 0T15 0T30 0T45 0T60 0V30H-30Z"></path>
    </g></g></g>
  </g>
  <path class="cl-borda" d="${CAMINHO_CORACAO}"></path>
</svg>`;

const ESTILO = `
.coracao-liquido { width: 18px; height: 18px; overflow: visible; display: block; }
.coracao-liquido .cl-nivel { transform: translateY(24px); transition: transform .9s cubic-bezier(.3, 1.35, .5, 1); }
.fav-btn.is-on .coracao-liquido .cl-nivel { transform: translateY(4px); }
.coracao-liquido .cl-inclina { transform-box: view-box; transform-origin: 12px 12px; }
.coracao-liquido .cl-inclina.chacoalha { animation: cl-chacoalha 1.3s ease-out; }
.coracao-liquido .cl-onda { animation: cl-onda 2.4s linear infinite; }
.coracao-liquido .cl-agua { fill: #ff5470; }
.coracao-liquido .cl-borda { fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; transition: stroke .3s; }
.fav-btn.is-on .coracao-liquido .cl-borda { stroke: #ff5470; }
@keyframes cl-onda { to { transform: translateX(-15px); } }
@keyframes cl-chacoalha {
  0% { transform: rotate(0); } 18% { transform: rotate(11deg); } 36% { transform: rotate(-8deg); }
  54% { transform: rotate(5deg); } 72% { transform: rotate(-2.5deg); } 100% { transform: rotate(0); }
}
@media (prefers-reduced-motion: reduce) {
  .coracao-liquido .cl-onda, .coracao-liquido .cl-inclina.chacoalha { animation: none; }
  .coracao-liquido .cl-nivel { transition: none; }
}`;

// Reinicia o chacoalho a cada clique em favoritar.
export function animarCoracao(botao) {
  const inclina = botao?.querySelector('.cl-inclina');
  if (!inclina) return;
  inclina.classList.remove('chacoalha');
  void inclina.getBoundingClientRect();
  inclina.classList.add('chacoalha');
}

export function iniciaCoracaoLiquido() {
  if (!document.getElementById(ID_RECORTE)) {
    const sprite = document.createElement('div');
    sprite.setAttribute('aria-hidden', 'true');
    sprite.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    sprite.innerHTML = `<svg width="0" height="0" focusable="false"><defs><clipPath id="${ID_RECORTE}"><path d="${CAMINHO_CORACAO}"></path></clipPath></defs></svg>`;
    document.body.appendChild(sprite);
    const estilo = document.createElement('style');
    estilo.textContent = ESTILO;
    document.head.appendChild(estilo);
  }
  document.addEventListener('click', (ev) => {
    const botao = ev.target.closest?.('[data-action="fav"]');
    if (botao) animarCoracao(botao);
  });
}
