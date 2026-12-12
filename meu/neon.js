// Volt · Modo Neon (v28, 12/12/2026, Jarvis). Fica por cima do app, sem mexer no código dele.
// Liga/desliga no item "Modo Neon" do menu (fica salvo em pub-neon). Desligado de fábrica.
(function () {
  var R = document.documentElement, ligado = localStorage.getItem('pub-neon') === '1';
  var $ = function (id) { return document.getElementById(id); };

  // radar: chão grafite, ruas cinza-claro (as maiores mais claras), parque verde-musgo, água azul, rota roxa
  // v2 (Bruno mandou print do minimapa do GTA VI): ruas cinza-claro largas, quarteirões azul-acinzentados, rota rosa grossa
  // v4 (Bruno: 'mais sutil, mais suave, igual o minimapa'): ruas cinza-médio com pouco contraste, chão cinza-azulado, rota rosa
  var PAL = {
    fundo: '#7A8392', borda: '#6E7683', verde: '#7B8F83', agua: '#5F89AE', evitar: '#9AA0A8',
    rua: ['#959AA2', '#9A9FA6', '#A0A4AA', '#A6A9AE', '#ACAFB3', '#8B9099', '#8B9099'],
    rotulo: '#3A3F49', halo: '#9DA1A8', ciclo: '#9FD6DF', cicloLuz: 0,
    rota: '#FF4FA8', rotaLuz: '#FF8CC8', alt: '#B58AA6'
  };
  function cor(P) { var e = ['match', ['get', 'c']]; P.rua.forEach(function (v, i) { e.push(i, v); }); e.push(P.rua[1]); return e; }
  function pintar() {
    var map = window.__voltMapa; if (!map || !map.isStyleLoaded || !map.isStyleLoaded()) return;
    var s = function (c, p, v) { try { if (map.getLayer(c)) map.setPaintProperty(c, p, v); } catch (e) {} }, P = PAL;
    s('fundo', 'background-color', P.fundo); s('verde', 'fill-color', P.verde); s('agua', 'fill-color', P.agua); s('rio', 'line-color', P.agua);
    s('borda', 'line-color', P.borda); s('borda', 'line-opacity', 0);
    var B = ['match', ['get', 'c'], 0, 2, 1, 4, 2, 6, 3, 8, 4, 9, 2.5];   // ruas bem mais largas, como no minimapa
    s('corpo', 'line-width', ['interpolate', ['exponential', 2], ['zoom'], 13, ['*', 0.3, B], 18, ['*', 4.6, B]]); s('corpo', 'line-color', cor(P)); s('evitar', 'line-color', P.evitar);
    s('ciclo', 'line-color', P.ciclo); s('ciclo-luz', 'line-color', P.ciclo); s('ciclo-luz', 'line-opacity', P.cicloLuz); s('ciclo', 'line-opacity', 0.55);
    s('alts', 'line-color', P.alt); s('rota-luz', 'line-color', P.rotaLuz); s('rota-luz', 'line-opacity', 0.45);
    s('rota', 'line-color', P.rota); s('rota', 'line-width', ['interpolate', ['linear'], ['zoom'], 13, 6, 17, 16]); s('rota-borda', 'line-color', '#FFC2E1'); s('rota-borda', 'line-opacity', 0.9); s('rota-borda', 'line-width', ['interpolate', ['linear'], ['zoom'], 13, 8, 17, 20]); s('rota-luz', 'line-width', 26);
    s('rota-fio', 'line-opacity', 0); s('evitar', 'line-opacity', 0); s('nomes', 'text-opacity', 0.55); s('rampa', 'line-opacity', 0.75);
    s('nomes', 'text-color', P.rotulo); s('nomes', 'text-halo-color', P.halo);
  }

  // peças de tela
  var moldura = document.createElement('div'); moldura.id = 'neonMoldura'; document.body.appendChild(moldura);
  var norte = document.createElement('div'); norte.id = 'neonNorte'; norte.innerHTML = '<b>N</b>'; document.body.appendChild(norte);
  var legenda = document.createElement('div'); legenda.id = 'neonLegenda'; document.body.appendChild(legenda);
  var fim = document.createElement('div'); fim.id = 'neonFim'; fim.innerHTML = '<b>ROLÊ CONCLUÍDO</b><small></small>'; document.body.appendChild(fim);
  var barras = document.createElement('div'); barras.id = 'neonBarras'; barras.innerHTML = '<i class="vida"></i><i class="colete"></i>';
  var barra = $('barra'); if (barra) barra.parentNode.insertBefore(barras, barra);
  var dist = document.createElement('div'); dist.id = 'neonDist'; document.body.appendChild(dist);
  var bt = $('mNeon');

  // logo da Volt com as cores do pôr do sol (mesmo desenho, só a cor muda)
  var logoNormal = null;
  // v30 (Bruno: "opção de trocar o ícone; no modo neon o ícone fica no tema também"): pub-icone = auto (segue o Neon) | normal | neon.
  // O iPhone só lê o ícone na hora de "Adicionar à Tela de Início": trocar aqui muda a aba e o próximo atalho, não o que já está na tela.
  var ICONES = { auto: 'Igual ao tema', normal: 'Normal', neon: 'Neon' };
  function prefIcone() { var p = localStorage.getItem('pub-icone'); return ICONES[p] ? p : 'auto'; }
  function iconeNeon() { var p = prefIcone(); return p === 'neon' || (p === 'auto' && ligado); }
  function trocaLink(sel, neon) {
    var el = document.querySelector(sel); if (!el) return;
    if (!el.dataset.normal) el.dataset.normal = el.getAttribute('href');
    el.setAttribute('href', neon || el.dataset.normal);
  }
  function logo() {
    var imgs = document.querySelectorAll('img.logo'), n = iconeNeon();
    imgs.forEach(function (im) { if (!im.dataset.normal) im.dataset.normal = im.getAttribute('src'); im.setAttribute('src', ligado ? 'icone-neon.svg' : im.dataset.normal); });
    trocaLink('link[rel="icon"][type="image/svg+xml"]', n && 'icone-neon.svg');
    trocaLink('link[rel="icon"][type="image/png"]', n && 'icone-neon-192.png');
    trocaLink('link[rel="apple-touch-icon"]', n && 'icone-neon-180.png');
    var v = $('mIconeV'); if (v) v.textContent = ICONES[prefIcone()];
  }
  var btIc = $('mIcone');
  if (btIc) btIc.onclick = function () {
    var ordem = ['auto', 'normal', 'neon'], p = ordem[(ordem.indexOf(prefIcone()) + 1) % 3];
    localStorage.setItem('pub-icone', p); logo();
  };
  function aplicar() {
    if (ligado) R.setAttribute('data-neon', ''); else R.removeAttribute('data-neon');
    if (bt) bt.setAttribute('aria-checked', String(ligado));
    if (ligado) pintar();
    logo();
  }
  if (bt) bt.onclick = function () {
    ligado = !ligado; localStorage.setItem('pub-neon', ligado ? '1' : '0');
    if (!ligado) { location.reload(); return; }   // desligar = recarregar com as cores normais
    aplicar();
  };

  // "N" anda na borda da tela conforme o mapa gira (norte do radar)
  function norteGira() {
    var map = window.__voltMapa; if (!map) return;
    var b = map.getBearing() * Math.PI / 180, w = innerWidth, h = innerHeight, rx = w / 2 - 26, ry = h / 2 - 90;
    var x = -Math.sin(b), y = -Math.cos(b), k = Math.min(Math.abs(rx / (x || 1e-6)), Math.abs(ry / (y || 1e-6)));
    norte.style.transform = 'translate(' + (x * k).toFixed(1) + 'px,' + (y * k + 20).toFixed(1) + 'px)';
  }

  // legenda de missão: aparece ao começar a navegar e a cada manobra nova, some depois de 5 s
  var ultimo = '', tLeg = 0, destino = '';
  function falar(html) { legenda.innerHTML = html; legenda.classList.add('vis'); clearTimeout(tLeg); tLeg = setTimeout(function () { legenda.classList.remove('vis'); }, 5000); }
  var esc = function (t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var telaAntes = '';
  function tique() {
    if (!ligado) return;
    pintar(); norteGira();
    var tela = document.body.getAttribute('data-tela') || '';
    if (tela === 'rota') destino = ($('rotaNome') || {}).textContent || destino;
    if (tela === 'nav' && telaAntes !== 'nav') falar('Vá até <em>' + esc(destino || 'o destino') + '</em>.');
    if (tela === 'nav') {
      var tx = (($('manTexto') || {}).textContent || '').trim(), rua = (($('manRua') || {}).textContent || '').trim(), ch = tx + '|' + rua;
      if (tx && ch !== ultimo && telaAntes === 'nav') falar(esc(tx) + (rua ? ' ' + esc(rua).replace(/^(em|na|no|pela|pelo)\s+(.*)$/i, '$1 <u>$2</u>') : '') + '.');
      ultimo = ch;
      dist.textContent = (($('navKm') || {}).textContent || '').trim();
      var map2 = window.__voltMapa; if (map2 && map2.getPitch() < 58) map2.setPitch(60);
      var prog = $('navProg'), m = prog && /scaleX\(([\d.]+)\)/.exec(prog.style.transform || '');
      barras.querySelector('.vida').style.setProperty('--v', m ? (1 - (+m[1])).toFixed(3) : 1);   // a "vida" é o que falta do rolê
      var vel = parseFloat((($('navVel') || {}).textContent || '0').replace(',', '.')) || 0;
      barras.querySelector('.colete').style.setProperty('--v', Math.min(1, vel / 32).toFixed(3));
    }
    if (tela === 'chegou' && telaAntes !== 'chegou') {
      var km = (($('chegouKm') || {}).textContent || '').trim(), tp = (($('chegouTempo') || {}).textContent || '').trim();
      fim.querySelector('small').textContent = [destino, km && km + ' rodados', tp].filter(Boolean).join('  ·  ');
      fim.classList.add('vis'); setTimeout(function () { fim.classList.remove('vis'); }, 4200);
    }
    telaAntes = tela;
  }
  setInterval(tique, 400);
  var espera = setInterval(function () { var map = window.__voltMapa; if (map) { clearInterval(espera); map.on('rotate', norteGira); map.on('styledata', function () { if (ligado) pintar(); }); aplicar(); } }, 100);
  aplicar();
})();
