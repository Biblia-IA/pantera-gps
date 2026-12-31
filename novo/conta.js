 
 
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, A = window.VoltApp, C = window.VoltConta;
  if (!A) return;
  var css = document.createElement('style');
  css.textContent = [
    '.v55 .modalSub{margin:4px 0 14px}.v55 .campo{display:block;margin:0 0 14px;padding:0;height:58px;overflow:hidden}',
    '.v55 .campo input,#mediaCx select{display:block;width:100%;height:100%;box-sizing:border-box;padding:0 18px;border:0;outline:0;background:transparent;color:var(--txt);font-family:inherit;font-size:17px;font-weight:600}',
    '#mediaCx .campo{display:block;padding:0;height:54px;overflow:hidden;margin:8px 0 10px}#mediaCx option{color:#0B1220;background:#fff}',
    '.v55 .campo:focus-within{border-color:var(--neon-forte,#C6FF3A)}.v55 .campo input::placeholder{color:var(--mudo)}',
    '.v55 .btCheio{display:block;width:100%;min-height:58px;border:0;border-radius:18px;background:var(--neon,#C6FF3A);color:#0C1400;font-family:inherit;font-size:18px;font-weight:800}.v55 .btCheio:disabled,#nomeSalvar:disabled{opacity:.4}',
    '#cod{display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin:6px 0 14px}',
    '#cod input{width:100%;min-width:0;height:58px;box-sizing:border-box;padding:0;text-align:center;font-family:inherit;font-size:24px;font-weight:800;color:var(--txt);background:var(--sup2);border:1px solid var(--linha2);border-radius:14px}',
    '#cod input:focus{outline:2px solid var(--neon-forte,#C6FF3A)}.v55 .erro{color:#ff6b78;font-weight:700;margin:0 0 12px}',
    '.v55 .link{display:block;margin:12px auto 0;background:none;border:0;color:var(--txt2);font-family:inherit;font-size:15px;font-weight:600;padding:10px;min-height:44px}',
    '.pubpri{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 14px}.pubpri[hidden]{display:none}',
    '.pubpri button{min-height:96px;padding:14px;border-radius:18px;text-align:left;color:var(--txt);background:var(--sup2);border:1.5px solid var(--linha2);font:inherit}',
    '.pubpri b{display:block;font-size:17px;font-weight:800;margin-bottom:4px}.pubpri small{display:block;font-size:13.5px;line-height:1.35;color:var(--txt2)}',
    '.pubpri [aria-checked="true"]{border-color:var(--neon-forte,#C6FF3A);background:var(--neon-suave)}',
    '#mediaCx .dois{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}#mediaCx .num{display:block;font-size:26px;font-weight:800}#mediaCx small{color:var(--txt2);font-size:13.5px}',
    '#int8{position:fixed;left:12px;right:12px;bottom:calc(var(--sb,0px) + 150px);z-index:65;max-width:420px;margin:0 auto;padding:18px;border-radius:26px;background:rgba(12,16,25,.97);color:#fff;border:2px solid #FF4D5E;box-shadow:0 20px 50px rgba(0,0,0,.5)}',
    '#int8[hidden]{display:none}#int8 b{display:block;font-size:23px;font-weight:900}#int8 p{margin:4px 0 14px;font-size:16px;color:#D7DEEA}',
    '#int8 .bts{display:flex;gap:10px}#int8 button{flex:1;min-height:64px;border-radius:18px;border:0;font-family:inherit;font-size:18px;font-weight:800;background:#C6FF3A;color:#0C1400}',
    '#int8 button+button{background:#2A3142;color:#fff}#int8 .tempo{height:6px;border-radius:3px;background:#2A3142;margin:14px 0 0;overflow:hidden}',
    '#int8 .tempo i{display:block;height:100%;background:#FF4D5E;transform-origin:left;animation:t8 8s linear forwards}@keyframes t8{to{transform:scaleX(0)}}',
    '#int8.nav{bottom:auto;right:auto;margin:0;padding:12px 14px;border-radius:24px}#int8.nav b{font-size:18px;line-height:1.2}#int8.nav p{margin:2px 0 10px;font-size:14.5px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#int8.nav.baixo{padding:7px 12px 9px;border-radius:20px;overflow:hidden}#int8.nav.baixo b{font-size:16px}#int8.nav.baixo p{margin:0 0 5px;font-size:14px;line-height:1.2}#int8.nav.baixo button{min-height:44px;font-size:16px;border-radius:14px}#int8.nav.baixo .tempo{position:absolute;left:0;right:0;bottom:0;margin:0;height:4px}#int8.nav button{min-height:52px;font-size:17px}#int8.nav .tempo{margin-top:10px;height:4px}#int8.ambar{border-color:#FFB020}#int8.ambar .tempo i{background:#FFB020}'
  ].join('\n'); document.head.appendChild(css);

   
  var pp = document.createElement('div'); pp.id = 'nomeVis'; pp.className = 'pubpri'; pp.hidden = true; pp.setAttribute('role', 'radiogroup'); pp.setAttribute('aria-label', 'Esse lugar é');
  pp.innerHTML = '<button type="button" class="toque" role="radio" aria-checked="false" data-v="privado"><b>Privado</b><small>Casa, trabalho. Só você vê.</small></button>' +
    '<button type="button" class="toque" role="radio" aria-checked="false" data-v="publico"><b>Público</b><small>Loja, posto. Pode entrar no mapa, sem seu nome.</small></button>';
  $('nomeErro').parentNode.insertBefore(pp, $('nomeErro'));
  pp.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (b) A.vis(b.getAttribute('data-v')); });

   
  if (C && A.modelos && $('autonomia')) {
    var cx = document.createElement('div'); cx.id = 'mediaCx'; cx.className = 'autComo';
    cx.innerHTML = '<b>Média por modelo</b><label class="campo cx"><select id="mediaSel" aria-label="Modelo da scooter"></select></label><div id="mediaTx" aria-live="polite"></div>';
    ($('autRola') || $('autonomia').querySelector('.modalCx')).appendChild(cx);
    var sel = $('mediaSel'); A.modelos.forEach(function (m) { if (m.id === 'outro') return; var o = document.createElement('option'); o.value = m.id; o.textContent = m.nome; sel.appendChild(o); });
    var pedido = 0, mostra = function () {
      var m = A.modelos.find(function (x) { return x.id === sel.value; }), n = ++pedido; if (!m) return;
      var chute = '<small>Estimativa inicial</small><div class="dois"><div><span class="num">~' + m.km + ' km</span><small>sozinho</small></div></div><small>A média aparece quando 5 pessoas tiverem esse modelo.</small>';
      $('mediaTx').innerHTML = chute;
      C.media(m.id).then(function (r) {
        if (n !== pedido || !r || !(r.pessoas >= 5) || r.km_sozinho == null) return;
        $('mediaTx').innerHTML = '<small>Média de ' + (+r.pessoas) + ' pessoas</small><div class="dois"><div><span class="num">' + (+r.km_sozinho) + ' km</span><small>sozinho</small></div>' + (r.km_garupa != null ? '<div><span class="num">' + (+r.km_garupa) + ' km</span><small>com garupa</small></div>' : '') + '</div>';
      }, function () {});
    };
    sel.addEventListener('change', mostra);
    $('mAutonomia').addEventListener('click', function () { var p = A.perfil() || {}; if (p.modelo && p.modelo !== 'outro') sel.value = p.modelo; mostra(); });
  }

   
  var it = document.createElement('div'); it.id = 'int8'; it.hidden = true; it.setAttribute('role', 'alert'); document.body.appendChild(it); var tm = 0;
  A.popup = function (tit, sub, a, b, fim, cor) {                               
    clearTimeout(tm); it.innerHTML = '<b></b><p></p><div class="bts"><button type="button"></button><button type="button"></button></div><div class="tempo"><i></i></div>';
    it.querySelector('b').textContent = tit; it.querySelector('p').textContent = sub;
    var fx = $('faixa'), rf = fx && document.body.dataset.tela === 'nav' ? fx.getBoundingClientRect() : null, nv = !!(rf && rf.height); it.className = (nv ? 'nav' : '') + (innerHeight > 740 ? '' : ' baixo') + (cor === 'ambar' ? ' ambar' : '');
    it.style.top = nv ? Math.round(rf.bottom + (innerHeight > 740 ? 62 : 49)) + 'px' : ''; it.style.left = nv ? Math.round(rf.left) + 'px' : ''; it.style.width = nv ? Math.round(rf.width) + 'px' : ''; it.hidden = false;
    var bs = it.querySelectorAll('button'), some = function (f) { clearTimeout(tm); it.hidden = true; if (f) f(); };
    [a, b].forEach(function (x, i) { bs[i].textContent = x[0]; bs[i].onclick = function () { some(x[1]); }; });
    tm = setTimeout(function () { some(fim); }, 8000);
  };
  A.popupAberto = function () { return !it.hidden; };
  A.fecharPopup = function () { clearTimeout(tm); it.hidden = true; };

  if (!C) return;
   
  function modal(id, tit, corpo) {
    var m = document.createElement('div'); m.id = id; m.className = 'modal v55'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', tit); m.inert = true;
    m.innerHTML = '<div class="modalCx"><div class="cab"><h2>' + tit + '</h2><button class="redondo toque" type="button" data-x aria-label="Fechar">✕</button></div>' + corpo + '</div>';
    document.body.appendChild(m); m.addEventListener('click', function (e) { if (e.target === m || e.target.closest('[data-x]')) abrir(m, false); }); return m;
  }
  function abrir(m, on) { m.classList.toggle('on', on); m.inert = !on; }
  var login = modal('login55', 'Entrar no Volt', '<div id="l1"><p class="modalSub">Seus lugares, viagens e bateria ficam salvos na sua conta. Trocou de celular, é só entrar de novo.</p>' +
    '<label class="campo cx"><input id="l1e" type="email" inputmode="email" autocomplete="email" autocapitalize="none" placeholder="Seu e-mail" aria-label="Seu e-mail"></label><p class="erro" id="l1x" role="alert" hidden></p>' +
    '<button id="l1b" class="btCheio toque" type="button" disabled>Receber código</button><button class="link" type="button" data-x>Usar sem conta</button></div>' +
    '<div id="l2" hidden><p class="modalSub">Mandamos 6 números pra <b id="l2e"></b>. Valem por 10 minutos. Se não chegar, olhe o spam.</p><div id="cod"></div><p class="erro" id="l2x" role="alert" hidden></p>' +
    '<button id="l2b" class="btCheio toque" type="button" disabled>Entrar</button><button id="l2v" class="link" type="button">Trocar o e-mail</button></div>');
  for (var i = 0; i < 6; i++) { var c0 = document.createElement('input'); c0.type = 'text'; c0.inputMode = 'numeric'; c0.maxLength = 6; c0.setAttribute('aria-label', 'Número ' + (i + 1)); if (!i) c0.autocomplete = 'one-time-code'; $('cod').appendChild(c0); }
  var cs = [].slice.call($('cod').children), email = '', ocupado = false;
  var erro = function (id, t) { $(id).textContent = t || ''; $(id).hidden = !t; };
  var passo = function (n) { $('l1').hidden = n !== 1; $('l2').hidden = n !== 2; erro('l1x'); erro('l2x'); };
  var vale = function () { return /^\S+@\S+\.\S{2,}$/.test($('l1e').value.trim()); };
  $('l1e').addEventListener('input', function () { $('l1b').disabled = !vale(); erro('l1x'); });
  $('l1e').addEventListener('keydown', function (e) { if (e.key === 'Enter' && vale()) $('l1b').click(); });
  $('l1b').addEventListener('click', function () {
    if (ocupado) return; ocupado = true; email = $('l1e').value.trim().toLowerCase(); $('l1b').disabled = true; $('l1b').textContent = 'Mandando…'; erro('l1x');
    C.pedir(email).then(function () { $('l2e').textContent = email; cs.forEach(function (c) { c.value = ''; }); $('l2b').disabled = true; passo(2); cs[0].focus(); },
      function (e) { erro('l1x', navigator.onLine === false ? 'Sem internet. Tente quando voltar.' : e && e.status === 429 ? 'Espere 1 minuto e peça de novo.' : 'Não deu pra mandar o código agora.'); })
      .then(function () { ocupado = false; $('l1b').textContent = 'Receber código'; $('l1b').disabled = !vale(); });
  });
  $('l2v').addEventListener('click', function () { passo(1); });
  var codigo = function () { return cs.map(function (x) { return x.value; }).join(''); };
  cs.forEach(function (c, k) {
    c.addEventListener('input', function () {
      var d = c.value.replace(/\D/g, ''); c.value = d.charAt(0); for (var j = 1; j < d.length && cs[k + j]; j++) cs[k + j].value = d.charAt(j);
      var v = cs.find(function (x) { return !x.value; }); if (d && v) v.focus(); $('l2b').disabled = !!v; erro('l2x'); if (!v) $('l2b').click();
    });
    c.addEventListener('keydown', function (e) { if (e.key === 'Backspace' && !c.value && cs[k - 1]) cs[k - 1].focus(); });
    c.addEventListener('focus', function () { c.select(); });
  });
  $('l2b').addEventListener('click', function () {
    if (ocupado || codigo().length !== 6) return; ocupado = true; $('l2b').disabled = true; $('l2b').textContent = 'Entrando…';
    C.entrar(email, codigo()).then(function () { abrir(login, false); passo(1); A.toast('Pronto, você entrou'); },
      function (e) { erro('l2x', navigator.onLine === false ? 'Sem internet. Tente quando voltar.' : e && e.status && e.status < 500 ? 'Código errado ou vencido.' : 'Não deu pra entrar agora.'); cs.forEach(function (x) { x.value = ''; }); cs[0].focus(); })
      .then(function () { ocupado = false; $('l2b').textContent = 'Entrar'; });
  });

   
  var conta = modal('conta55', 'Minha conta', '<p class="modalSub">Você entrou como <b id="ctE"></b>.</p><p class="modalSub" id="ctS"></p><button id="ctSair" class="btCheio toque" type="button">Sair deste aparelho</button><button id="ctApaga" class="link" type="button" style="color:#ff6b78">Apagar minha conta e meus dados</button>');
  $('ctSair').addEventListener('click', function () {
    if (!confirm(C.faltaSubir() ? 'Tem coisa que ainda não subiu pra sua conta e vai se perder. Sair mesmo assim?' : 'Sair? Seus dados continuam na sua conta e somem deste aparelho.')) return;
    C.sair();
  });
  function apagarTudo() {
    if (!confirm('Apagar sua conta e TODOS os seus dados: lugares, viagens, rolês, bateria, avisos e perfil? Some do servidor e deste aparelho. Não dá pra desfazer.')) return;
    if (!confirm('Tem certeza? É pra sempre.')) return;
    C.apagarTudo().then(function () { A.toast('Tudo apagado'); setTimeout(function () { location.reload(); }, 1200); }, function () { A.toast('Não deu pra apagar agora. Nada mudou, tente de novo com internet', 'aviso'); });
  }
  $('ctApaga').addEventListener('click', apagarTudo);
  $('privApagarTudo').addEventListener('click', apagarTudo);
  var item = document.createElement('button'); item.id = 'mConta'; item.type = 'button'; item.className = 'item toque';
  item.innerHTML = '<i class="ic">' + (A.icone || '') + '</i><span></span><em></em>'; $('mPriv').parentNode.insertBefore(item, $('mPriv'));
  function pintar() { var on = C.logado(); item.querySelector('span').textContent = on ? 'Minha conta' : 'Entrar no Volt'; item.querySelector('em').textContent = on ? '' : C.caiu() ? 'entre de novo' : ''; }
  item.addEventListener('click', function () {
    A.fecharMenu();
    if (C.logado()) { $('ctE').textContent = C.email(); $('ctS').textContent = ($('sincEstado') && $('sincEstado').textContent) || (C.faltaSubir() ? 'Tem coisa nova esperando pra subir.' : 'Tudo salvo na sua conta.'); abrir(conta, true); } else { passo(1); abrir(login, true); }
  });
  window.addEventListener('volt-conta', pintar); pintar();
   
  var ja = document.createElement('button'); ja.type = 'button'; ja.className = 'link toque'; ja.id = 'pfJaConta'; ja.textContent = 'Já tenho conta';
  ja.style.cssText = 'display:block;margin:10px auto 0;background:none;border:0;color:var(--txt2);font:600 15px inherit;font-family:inherit;padding:10px;min-height:44px';
  $('pfSalvar').insertAdjacentElement('afterend', ja);
  ja.addEventListener('click', function () { $('perfil').classList.remove('on'); $('perfil').inert = true; passo(1); abrir(login, true); });
  $('mPerfil').addEventListener('click', function () { ja.hidden = C.logado(); }); ja.hidden = C.logado();
  window.VoltContaTela = { entrar: function () { passo(1); abrir(login, true); } };
})();
