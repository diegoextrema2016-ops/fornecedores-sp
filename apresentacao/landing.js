// Landing de apresentação: botão de play sobre o vídeo, borda do topo ao rolar
// e entrada suave dos blocos. Sem dependências.
(function () {
  document.documentElement.classList.add('js');

  // Play central sobre a capa do vídeo
  var video = document.querySelector('.video video');
  var button = document.getElementById('play-btn');
  if (video && button) {
    // Capa limpa: os controles nativos só aparecem depois do primeiro play
    video.controls = false;
    button.addEventListener('click', function () {
      video.controls = true;
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    });
    video.addEventListener('play', function () { button.hidden = true; });
    video.addEventListener('pause', function () { button.hidden = false; });
    video.addEventListener('ended', function () { button.hidden = false; });
  }

  // Linha sob o topo quando a página rola
  var topo = document.getElementById('topo');
  if (topo) {
    var marcar = function () { topo.classList.toggle('com-borda', window.scrollY > 8); };
    marcar();
    window.addEventListener('scroll', marcar, { passive: true });
  }

  // Entrada em cascata
  var itens = document.querySelectorAll('.revelar');
  if (!('IntersectionObserver' in window)) {
    itens.forEach(function (el) { el.classList.add('visivel'); });
    return;
  }
  var grupos = new Map();
  itens.forEach(function (el) {
    var pai = el.parentElement;
    var i = grupos.get(pai) || 0;
    el.style.setProperty('--atraso', (i * 0.08) + 's');
    grupos.set(pai, i + 1);
  });
  var obs = new IntersectionObserver(function (entradas) {
    entradas.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('visivel'); obs.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
  itens.forEach(function (el) { obs.observe(el); });
})();
