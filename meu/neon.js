// Volt · Modo Neon (v28, 12/12/2026, Jarvis). Fica por cima do app, sem mexer no código dele.
// Liga/desliga no item "Modo Neon" do menu (fica salvo em pub-neon). Desligado de fábrica.
(function () {
  // v45 (Bruno 15/12): o interruptor virou uma GALERIA de temas (carrossel com prévia). pub-visual = padrao | gta6 | doom.
  // O Doom é só da versão pessoal (/meu/, que tem cofre): o Bruno pediu pra ele, com o nome mesmo.
  var R = document.documentElement, PESSOAL = !!self.VOLT_PESSOAL;   // v56: era a presença do cadeado.js, que saiu do site
  var visual = localStorage.getItem('pub-visual') || (localStorage.getItem('pub-neon') === '1' ? 'gta6' : 'padrao');
  if (visual === 'doom' && !PESSOAL) visual = 'padrao';
  var ligado = visual !== 'padrao';
  var $ = function (id) { return document.getElementById(id); };

  // radar: chão grafite, ruas cinza-claro (as maiores mais claras), parque verde-musgo, água azul, rota roxa
  // v2 (Bruno mandou print do minimapa do GTA VI): ruas cinza-claro largas, quarteirões azul-acinzentados, rota rosa grossa
  // v4 (Bruno: 'mais sutil, mais suave, igual o minimapa'): ruas cinza-médio com pouco contraste, chão cinza-azulado, rota rosa
  var PALS = {
    gta6: {
      fundo: '#7A8392', borda: '#6E7683', verde: '#7B8F83', agua: '#5F89AE', evitar: '#9AA0A8',
      rua: ['#959AA2', '#9A9FA6', '#A0A4AA', '#A6A9AE', '#ACAFB3', '#8B9099', '#8B9099'],
      rotulo: '#3A3F49', halo: '#9DA1A8', ciclo: '#9FD6DF', cicloLuz: 0,
      rota: '#FF4FA8', rotaLuz: '#FF8CC8', alt: '#B58AA6', rotaBorda: '#FFC2E1'
    },
    // Doom: capa verde quase preta, ruas de metal, rota verde esmeralda brilhando, detalhes em ouro velho
    // Doom v48 (Bruno mandou as referências: verde 'Deep Emerald' #00643D + metal cromado + preto). Fundo verde-preto,
    // ruas em verde-petróleo escuro, rota de cromo prateado com brilho esmeralda.
    doom: {
      fundo: '#06120C', borda: '#030906', verde: '#0B2A1C', agua: '#0B1F22', evitar: '#1C2A23',
      rua: ['#163126', '#1A382C', '#204033', '#27493B', '#2F5244', '#142D23', '#142D23'],
      rotulo: '#B9C3C9', halo: '#030906', ciclo: '#00643D', cicloLuz: 0,
      rota: '#D9DFE4', rotaLuz: '#00A866', alt: '#5E7A6C', rotaBorda: '#00643D'
    },
  };
  var PAL = PALS[visual] || PALS.gta6;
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
    s('rota', 'line-color', P.rota); s('rota', 'line-width', ['interpolate', ['linear'], ['zoom'], 13, 6, 17, 16]); s('rota-borda', 'line-color', P.rotaBorda); s('rota-borda', 'line-opacity', 0.9); s('rota-borda', 'line-width', ['interpolate', ['linear'], ['zoom'], 13, 8, 17, 20]); s('rota-luz', 'line-width', 26);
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
  var ICONES = { normal: 'Padrão', neon: 'Do tema' };   // v48: 'Do tema' = neon no GTA 6, cromo/esmeralda no Doom   // v33b (Bruno): só Padrão ou Neon
  function prefIcone() { var p = localStorage.getItem('pub-icone'); return ICONES[p] ? p : (ligado ? 'neon' : 'normal'); }
  function iconeNeon() { return prefIcone() === 'neon'; }
  function trocaLink(sel, neon) {
    var el = document.querySelector(sel); if (!el) return;
    if (!el.dataset.normal) el.dataset.normal = el.getAttribute('href');
    el.setAttribute('href', neon || el.dataset.normal);
  }
  function logo() {
    var imgs = document.querySelectorAll('img.logo'), n = iconeNeon();
    var base = visual === 'doom' ? 'icone-doom' : 'icone-neon';
    imgs.forEach(function (im) { if (!im.dataset.normal) im.dataset.normal = im.getAttribute('src'); im.setAttribute('src', ligado ? base + '.svg' : im.dataset.normal); });
    trocaLink('link[rel="icon"][type="image/svg+xml"]', n && ligado && base + '.svg');
    trocaLink('link[rel="icon"][type="image/png"]', n && ligado && base + '-192.png');
    trocaLink('link[rel="apple-touch-icon"]', n && ligado && base + '-180.png');
    var v = $('mIconeV'); if (v) v.textContent = ICONES[prefIcone()];
  }
  var btIc = $('mIcone');
  if (btIc) btIc.onclick = function () {
    var p = prefIcone() === 'neon' ? 'normal' : 'neon';
    localStorage.setItem('pub-icone', p); logo();
  };
  function aplicar() {
    if (ligado) R.setAttribute('data-neon', ''); else R.removeAttribute('data-neon');
    if (visual === 'doom') R.setAttribute('data-doom', ''); else R.removeAttribute('data-doom');
    var v = $('mNeonV'); if (v) v.textContent = (TEMAS.find(function (t) { return t.id === visual; }) || TEMAS[0]).nome;
    if (ligado) pintar();
    logo();
  }
  // ---------- galeria de temas (carrossel com prévia) ----------
  var TEMAS = [
    { id: 'padrao', nome: 'Padrão', sub: 'O Volt de sempre: claro de dia, escuro de noite.', fundo: '#E6EAF0', rua: '#FFFFFF', agua: '#A9CBE8', verde: '#CFE6C8', rota: '#9BD11E', card: '#FFFFFF', txt: '#141A28', acento: '#9BD11E' },
    { id: 'gta6', nome: 'GTA 6', sub: 'Pôr do sol de Vice City: mapa de minimapa, rota rosa e HUD de missão.', fundo: '#7A8392', rua: '#A6A9AE', agua: '#5F89AE', verde: '#7B8F83', rota: '#FF4FA8', card: '#1E0E34', txt: '#FFF6FB', acento: '#FF3E9A' }
  ];
  if (PESSOAL) TEMAS.push({ id: 'doom', nome: 'Doom', sub: 'Verde Deep Emerald, cromo prateado e preto. Só no seu Volt.', fundo: '#06120C', rua: '#27493B', agua: '#0B1F22', verde: '#0B2A1C', rota: '#D9DFE4', card: '#0A1E15', txt: '#EEF2F4', acento: '#00643D' });
  function previa(t) {
    return '<svg viewBox="0 0 260 300" class="tgPrev" aria-hidden="true"><rect width="260" height="300" fill="' + t.fundo + '"/>' +
      '<path d="M-10 70 L270 40 L270 72 L-10 104Z" fill="' + t.agua + '" opacity=".9"/><rect x="150" y="150" width="80" height="60" rx="8" fill="' + t.verde + '"/>' +
      '<g stroke="' + t.rua + '" stroke-width="9" stroke-linecap="round" fill="none"><path d="M20 -10 L60 310"/><path d="M120 -10 L140 310"/><path d="M220 -10 L200 310"/><path d="M-10 140 L270 120"/><path d="M-10 230 L270 215"/></g>' +
      '<path d="M54 280 L46 232 L138 220 L132 140 L214 132" stroke="' + t.rota + '" stroke-width="16" stroke-opacity=".35" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M54 280 L46 232 L138 220 L132 140 L214 132" stroke="' + t.rota + '" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="214" cy="132" r="9" fill="' + t.acento + '" stroke="#000" stroke-opacity=".4" stroke-width="2"/><circle cx="54" cy="280" r="10" fill="#fff" stroke="' + t.rota + '" stroke-width="4"/>' +
      '<rect x="14" y="14" width="232" height="34" rx="' + (t.id === 'padrao' ? 17 : 4) + '" fill="' + t.card + '" opacity=".95"/><circle cx="34" cy="31" r="6" fill="' + t.acento + '"/>' +
      '<text x="48" y="36" font-size="14" font-weight="800" fill="' + t.txt + '" font-family="system-ui,sans-serif">' + (t.id === 'padrao' ? 'Para onde?' : 'PARA ONDE?') + '</text></svg>';
  }
  var gal = null;
  function abrirGaleria() {
    try { var f = document.querySelector('#menu [data-fecha]'); if (f) f.click(); } catch (e) {}
    if (!gal) {
      gal = document.createElement('div'); gal.id = 'temasGal'; gal.setAttribute('role', 'dialog'); gal.setAttribute('aria-modal', 'true'); gal.setAttribute('aria-label', 'Temas');
      document.body.appendChild(gal);
      gal.addEventListener('click', function (ev) {
        if (ev.target === gal || ev.target.closest('[data-tg-fecha]')) { gal.classList.remove('vis'); return; }
        var b = ev.target.closest('[data-tg-usar]'); if (!b) return;
        var id = b.getAttribute('data-tg-usar'); if (id === visual) { gal.classList.remove('vis'); return; }
        localStorage.setItem('pub-visual', id); localStorage.setItem('pub-neon', id === 'padrao' ? '0' : '1');
        location.reload();
      });
      gal.addEventListener('scroll', function () {}, true);
    }
    var i0 = Math.max(0, TEMAS.findIndex(function (t) { return t.id === visual; }));
    gal.innerHTML = '<div class="tgCx"><div class="tgCab"><b>Temas</b><button type="button" class="tgX" data-tg-fecha aria-label="Fechar">✕</button></div>' +
      '<div class="tgTrilho">' + TEMAS.map(function (t) {
        var em = t.id === visual;
        return '<div class="tgCard" data-id="' + t.id + '">' + previa(t) + '<h3>' + t.nome + (em ? ' <span class="tgSelo">em uso</span>' : '') + '</h3><p>' + t.sub + '</p>' +
          '<button type="button" class="tgUsar' + (em ? ' em' : '') + '" data-tg-usar="' + t.id + '">' + (em ? 'Em uso' : 'Usar este tema') + '</button></div>';
      }).join('') + '</div><div class="tgPontos">' + TEMAS.map(function (t, i) { return '<i class="' + (i === i0 ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      '<p class="tgDica">Arraste pro lado pra ver os outros. Mais temas chegando.</p></div>';
    var tr = gal.querySelector('.tgTrilho'), pts = gal.querySelectorAll('.tgPontos i');
    tr.addEventListener('scroll', function () { var k = Math.round(tr.scrollLeft / (tr.firstChild.offsetWidth + 14)); pts.forEach(function (p, j) { p.classList.toggle('on', j === k); }); });
    gal.classList.add('vis');
    setTimeout(function () { var c = tr.children[i0]; if (c) tr.scrollLeft = c.offsetLeft - (tr.clientWidth - c.offsetWidth) / 2; }, 30);
  }
  if (bt) bt.onclick = abrirGaleria;
  window.voltTemas = abrirGaleria;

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
    var semRota = document.body.classList.contains('semRota');   // v63: corrida livre
    if (tela === 'nav' && telaAntes !== 'nav') falar(semRota ? '<em>Corrida livre</em>. Sem destino, sem pressa.' : 'Vá até <em>' + esc(destino || 'o destino') + '</em>.');
    if (tela === 'nav') {
      var tx = (($('manTexto') || {}).textContent || '').trim(), rua = (($('manRua') || {}).textContent || '').trim(), ch = tx + '|' + rua;
      if (tx && !semRota && ch !== ultimo && telaAntes === 'nav') falar(esc(tx) + (rua ? ' ' + esc(rua).replace(/^(em|na|no|pela|pelo)\s+(.*)$/i, '$1 <u>$2</u>') : '') + '.');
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
