// Volt · sincronização com o servidor (v13). Só liga na versão pessoal (o publicador injeta o endereço e a chave PÚBLICA).
// O que vai:  preferências (voz, tema, alertas) em texto; perfil, foto, favoritos, viagens, avisos e bateria
//             CIFRADOS aqui no celular (AES-GCM 256). O servidor só guarda um bloco embaralhado.
// Conta:      criada sozinha (anônima). Em outro celular/endereço, o CÓDIGO DE RECUPERAÇÃO traz a conta e os dados (rpc assumir_conta).
// Recuperar:  o bloco cifrado só abre com a chave deste aparelho ou com o CÓDIGO DE RECUPERAÇÃO (PBKDF2 600 mil voltas).
(function () {
  'use strict';
  var C = window.VOLT_BANCO || {}, U = C.u || '', K = C.k || '';
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(U) || K.indexOf('sb_' + 'publishable_') !== 0 || !window.crypto || !crypto.subtle) return;

  var PREFS = ['pub-voz', 'pub-voz-tempo', 'pub-tema', 'pub-alag', 'pub-vel-limite', 'pub-painel-mini', 'pub-transito', 'pub-gravar', 'pub-perigo-perg', 'pub-eco', 'pub-neon', 'pub-icone', 'pub-visual'];   // v38: tema GTA 6 e ícone também   // pub-vel-max (recorde com data) vai cifrado
  var COFRE = ['pub-perfil', 'pub-favoritos', 'pub-historico', 'pub-relatos', 'pub-perigos-local', 'pub-bat-leitura', 'pub-bat-amostras', 'pub-bat-reg', 'pub-bat-cargas', 'pub-vel-max'];   // v36: registros de bateria (ODO, cheia/parcial) também vão pro cofre
  var CH = { ses: 'pub-sync-sessao', k: 'pub-sync-chave', rec: 'pub-sync-rec', emb: 'pub-sync-emb', em: 'pub-sync-em', hash: 'pub-sync-hash', off: 'pub-sync-off', viu: 'pub-sync-viu-codigo', falta: 'pub-sync-falta-codigo', forcar: 'pub-sync-forcar', motivo: 'pub-sync-motivo' };
  var ler = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var por = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  var lerJ = function (k) { try { return JSON.parse(ler(k)); } catch (e) { return null; } };
  var b64 = function (u8) { var s = ''; u8 = new Uint8Array(u8); for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return btoa(s); };
  var deB64 = function (t) { return Uint8Array.from(atob(t), function (c) { return c.charCodeAt(0); }); };
  var aleat = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; };
  var TE = new TextEncoder(), TD = new TextDecoder(), AAD = TE.encode('volt-cofre-v1');
  var estado = { txt: 'Começando…', ok: false, ultimo: 0, ocupado: false };
  // só o dono: a sincronização liga depois que o cofre abre com o PIN (quem entra no /meu/ sem PIN não manda nada)
  var dono = function () { try { var c = window.Nucleo && Nucleo.cofre; return !!(c && c.aberto()); } catch (e) { return false; } };

  // ---------- conta (Auth do Supabase, sem biblioteca) ----------
  function sessao() { return lerJ(CH.ses); }
  function guardarSessao(j, extra) {
    if (!j || !j.access_token) throw new Error('sem sessão');
    var s = { a: j.access_token, r: j.refresh_token, x: Math.floor(Date.now() / 1000) + (j.expires_in || 3600), u: j.user && j.user.id, email: (j.user && j.user.email) || (extra && extra.email) || '' };
    por(CH.ses, JSON.stringify(s)); return s;
  }
  function auth(caminho, corpo, token) {
    var h = { apikey: K, 'Content-Type': 'application/json' }; if (token) h.Authorization = 'Bearer ' + token;
    return fetch(U + '/auth/v1/' + caminho, { method: corpo === undefined ? 'GET' : (caminho === 'user' ? 'PUT' : 'POST'), headers: h, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} if (!r.ok) { var e2 = new Error((j && (j.msg || j.error_description || j.message)) || ('erro ' + r.status)); e2.status = r.status; throw e2; } return j; }); });
  }
  var pegando = null;
  // v26: token(true) = só usa/renova a conta que JÁ existe; nunca cria conta nova (ler avisos, apagar avisos)
  function token(semCriar) {
    var s = sessao();
    if (s && s.a && s.x > Date.now() / 1000 + 60) return Promise.resolve(s);
    if (semCriar && !(s && s.r)) return Promise.reject(new Error('sem conta'));
    if (pegando) return pegando;
    pegando = (s && s.r ? auth('token?grant_type=refresh_token', { refresh_token: s.r }).then(function (j) { return guardarSessao(j); })
      .catch(function (e) {
        if (!semCriar && e.status && e.status < 500) return novaAnonima();     // sessão anônima perdida: abre outra (os dados estão aqui no aparelho)
        throw e;
      }) : novaAnonima())
      .then(function (x) { pegando = null; return x; }, function (e) { pegando = null; throw e; });
    return pegando;
  }
  function novaAnonima() { return auth('signup', {}).then(function (j) { return guardarSessao(j); }); }
  window.VoltSync = { token: function () { return dono() ? token().then(function (s) { return s.a; }) : Promise.reject(new Error('cofre fechado')); } };

  // ---------- v24 (04/12, Bruno: "quando eu marcar ou outra pessoa, isso tem que subir no servidor") ----------
  // AVISOS PÚBLICOS: buraco, trânsito, interditado, contramão, confirmado e consertado sobem SEM cifra pra tabela `avisos`.
  // E o app baixa os avisos de todo mundo (30 dias) e mostra no mapa e na voz (self.AVISOS_VIVOS + evento 'volt-avisos').
  // v26 (11/12, checagem de compliance): o que sobe é só tipo, PONTO APROXIMADO (grade de ~45 m), DIA (sem hora), rua e versão.
  //   Sem velocidade, sem destino, sem hora exata, sem id de aviso pessoal. Só sobe com o "Compartilhar avisos com outros" ligado
  //   (a 1ª marcação pergunta: evento 'volt-avisos-perguntar'). A conta anônima só nasce quando a pessoa compartilha de fato.
  //   Ler os avisos não cria conta: usa a view pública `avisos_publicos` (seguranca/avisos.sql); sem ela, só lê quem já tem conta.
  var FILA = 'pub-avisos-fila', CHC = 'pub-avisos-compartilhar';   // CHC: null = ainda não perguntou, '1' = compartilha, '0' = não
  var GRADE = 0.0004;                                                   // ~44 m de latitude e ~41 m de longitude em Bauru
  var grade = function (x) { return +(Math.round(x / GRADE) * GRADE).toFixed(4); };
  function diaDeHoje() {                                                 // meio-dia do dia de hoje (horário do aparelho), sem hora real
    var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0).toISOString();
  }
  var compartilha = function () { return ler(CHC) === '1'; };
  var temConta = function () { var s = sessao(); return !!(s && (s.r || s.a)); };
  function postarAvisos(f, comData) {
    return token().then(function (s) {
      var corpo = comData ? f : f.map(function (x) { var y = {}; for (var k in x) if (k !== 'criado') y[k] = x[k]; return y; });
      return fetch(U + '/rest/v1/avisos', { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.a, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(corpo) });
    });
  }
  // limpa cada item na hora de mandar (a fila da v24/v25 pode ter ponto exato, vel e id pessoal)
  function limpo(x) {
    var pg = x && x.perigo ? String(x.perigo) : '';
    return { tipo: x.tipo, lat: grade(+x.lat), lon: grade(+x.lon), rua: x.rua ? String(x.rua).slice(0, 120) : null, criado: x.criado || diaDeHoje(),
      versao: x.versao === 'meu' ? 'meu' : 'novo', perigo: pg && !/^voce/.test(pg) ? pg.slice(0, 80) : null };
  }
  function enviarAvisos() {
    var f = (lerJ(FILA) || []).map(limpo);
    if (!f.length || !compartilha() || navigator.onLine === false) return Promise.resolve(0);
    return postarAvisos(f, true)
      .then(function (r) { return (r.status === 401 || r.status === 403) ? postarAvisos(f, false) : r; })   // banco sem permissão na coluna `criado`: o servidor põe a data (e o avisos.sql arredonda)
      .then(function (r) {
        if (r.ok || r.status === 400) { var g = lerJ(FILA) || []; por(FILA, g.length > f.length ? JSON.stringify(g.slice(f.length)) : null); }   // 400 = aviso inválido: descarta pra não travar a fila
        if (r.ok) por('pub-avisos-enviou', '1');                           // sabe que tem aviso seu no servidor (pra conferir o "apagar")
        return r.ok ? f.length : 0;
      }).catch(function () { return 0; });
  }
  function mapear(v) {
    self.AVISOS_VIVOS = v.map(function (x) { return { id: 'pub' + x.id, tipo: x.tipo, p: [x.lat, x.lon], rua: x.rua || '', quando: x.criado, perigo: x.perigo || '', publico: true }; });
    try { window.dispatchEvent(new Event('volt-avisos')); } catch (e) {}
  }
  function baixarAvisos() {
    if (navigator.onLine === false) return Promise.resolve();
    var desde = new Date(Date.now() - 30 * 864e5).toISOString();
    var q = '?select=id,criado,tipo,lat,lon,rua,perigo&criado=gte.' + encodeURIComponent(desde) + '&order=criado.desc&limit=3000';
    // 1º: view pública, só com a chave publishable (sem conta, sem user_id)
    return fetch(U + '/rest/v1/avisos_publicos' + q, { headers: { apikey: K } })
      .then(function (r) { return r.ok ? r.json() : null; }, function () { return null; })
      .then(function (v) {
        if (Array.isArray(v)) return v;
        if (!temConta()) return null;                                    // sem a view e sem conta: não lê (não cria conta só pra ler)
        return token(true).then(function (s) {
          return fetch(U + '/rest/v1/avisos' + q, { headers: { apikey: K, Authorization: 'Bearer ' + s.a } }).then(function (r) { return r.ok ? r.json() : null; });
        });
      })
      .then(function (v) { if (Array.isArray(v)) mapear(v); })
      .catch(function () {});
  }
  // apaga do servidor os avisos que ESTA conta mandou (rpc do avisos.sql; sem ela, DELETE direto pela regra "apaga os seus")
  function apagarAvisos() {
    por(FILA, null);
    if (!temConta()) return Promise.resolve('nada');
    return token(true).then(function (s) {
      var h = { apikey: K, Authorization: 'Bearer ' + s.a, 'Content-Type': 'application/json' };
      return fetch(U + '/rest/v1/rpc/apagar_meus_avisos', { method: 'POST', headers: h, body: '{}' }).then(function (r) {
        if (r.ok) return 'ok';
        if (r.status !== 404) throw new Error('banco ' + r.status);
        // sem a rpc (avisos.sql não rodou): DELETE direto contando as linhas; 0 apagadas com aviso enviado = não confirmou, avisa como falha
        var h2 = {}; for (var k in h) h2[k] = h[k]; h2.Prefer = 'count=exact,return=minimal';
        return fetch(U + '/rest/v1/avisos?user_id=eq.' + encodeURIComponent(s.u), { method: 'DELETE', headers: h2 })
          .then(function (r2) {
            if (!r2.ok) throw new Error('banco ' + r2.status);
            var n = +(String(r2.headers.get('content-range') || '').split('/')[1]);
            if (!(n > 0) && ler('pub-avisos-enviou') === '1') throw new Error('nada apagado');
            return 'ok';
          });
      });
    }).then(function (x) { if (x === 'ok') por('pub-avisos-enviou', null); baixarAvisos(); return x; });
  }
  window.VoltAvisos = {
    // devolve: n > 0 enviados; 0 = na fila (sem internet ou esperando a resposta da pergunta); -1 = compartilhar desligado (nada sai)
    enviar: function (reg) {
      if (!reg || !reg.p) return Promise.resolve(0);
      var c = ler(CHC); if (c === '0') return Promise.resolve(-1);
      var perigo = reg.perigo ? String(reg.perigo) : '';
      if (/^voce/.test(perigo)) perigo = '';                              // id de aviso pessoal tem o ponto exato: não sobe
      var f = lerJ(FILA) || [];
      f.push({ tipo: reg.tipo, lat: grade(reg.p[0]), lon: grade(reg.p[1]), rua: String(reg.rua || '').slice(0, 120) || null, criado: diaDeHoje(),
        versao: (/\/meu\//.test(location.pathname) ? 'meu' : 'novo'), perigo: perigo ? perigo.slice(0, 80) : null });
      por(FILA, JSON.stringify(f.slice(-200)));
      if (c !== '1') { try { window.dispatchEvent(new Event('volt-avisos-perguntar')); } catch (e) {} return Promise.resolve(0); }
      return enviarAvisos().then(function (n) { if (n) baixarAvisos(); return n; });
    },
    // resposta da pergunta ou da chave do menu: true liga e manda a fila; false desliga e joga a fila fora
    compartilhar: function (on) {
      por(CHC, on ? '1' : '0');
      if (!on) { por(FILA, null); return Promise.resolve(0); }
      return enviarAvisos().then(function (n) { if (n) baixarAvisos(); return n; });
    },
    estado: function () { return ler(CHC); },
    temConta: temConta,
    apagar: apagarAvisos,
    pendentes: function () { return (lerJ(FILA) || []).length; },
    baixar: baixarAvisos
  };
  window.addEventListener('online', function () { enviarAvisos().then(baixarAvisos); });
  setTimeout(baixarAvisos, 4000);                                         // v26: só lê (sem criar conta); manda a fila só se compartilhar estiver ligado
  setTimeout(enviarAvisos, 6000);
  setInterval(function () { if (!document.hidden) enviarAvisos().then(baixarAvisos); }, 10 * 60000);

  function api(caminho, opc) {
    opc = opc || {};
    return token().then(function (s) {
      var h = { apikey: K, Authorization: 'Bearer ' + s.a, 'Content-Type': 'application/json' };
      if (opc.prefer) h.Prefer = opc.prefer;
      return fetch(U + '/rest/v1/' + caminho, { method: opc.metodo || 'GET', headers: h, body: opc.corpo ? JSON.stringify(opc.corpo) : undefined, keepalive: !!opc.keepalive })
        .then(function (r) { if (!r.ok) { var e = new Error('banco ' + r.status); e.status = r.status; throw e; } return r.text().then(function (t) { try { return t ? JSON.parse(t) : null; } catch (e) { return null; } }); });
    });
  }

  // ---------- criptografia ----------
  function chave() {
    var raw = ler(CH.k); if (!raw) return Promise.resolve(null);
    return crypto.subtle.importKey('raw', deB64(raw), 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  var B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function novoCodigo() { var a = aleat(24), s = ''; for (var i = 0; i < 24; i++) { s += B32[a[i] % 32]; if (i % 4 === 3 && i < 23) s += '-'; } return s; }   // 120 bits
  var limpaCodigo = function (c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  function chaveDoCodigo(cod, sal) {
    return crypto.subtle.importKey('raw', TE.encode(limpaCodigo(cod)), 'PBKDF2', false, ['deriveKey'])
      .then(function (k) { return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sal, iterations: 600000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); });
  }
  function criarChave() {
    var raw = aleat(32), cod = novoCodigo(), sal = aleat(16), iv = aleat(12);
    return chaveDoCodigo(cod, sal).then(function (kc) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, kc, raw); })
      .then(function (emb) {
        por(CH.k, b64(raw)); por(CH.rec, cod); por(CH.viu, null);
        por(CH.emb, JSON.stringify({ c: b64(iv) + '.' + b64(emb), s: b64(sal) }));
        return provaHash(cod);
      }).then(function (ph) { var e = lerJ(CH.emb); e.p = ph; por(CH.emb, JSON.stringify(e)); });
  }
  function recuperar(cod, linha) {      // abre a chave do servidor com o código de recuperação
    var p = String(linha.chave_rec || '').split('.');
    return chaveDoCodigo(cod, deB64(linha.sal_rec)).then(function (kc) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(p[0]) }, kc, deB64(p[1])); })
      .then(function (raw) {
        por(CH.k, b64(raw)); por(CH.rec, limpaCodigo(cod).replace(/(.{4})(?!$)/g, '$1-')); por(CH.viu, '1');
        por(CH.emb, JSON.stringify({ c: linha.chave_rec, s: linha.sal_rec, p: linha.prova_hash })); por(CH.falta, null); por(CH.forcar, '1');
      });
  }
  var hex = function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
  function prova(cod) { return crypto.subtle.digest('SHA-256', TE.encode('volt-prova:' + limpaCodigo(cod))).then(hex); }
  function provaHash(cod) { return prova(cod).then(function (p) { return crypto.subtle.digest('SHA-256', TE.encode(p)); }).then(hex); }
  function cifrar(obj, uid) {
    var iv = aleat(12);
    return chave().then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: AAD }, k, TE.encode(JSON.stringify(obj))); })
      .then(function (c) { return { bloco: b64(c), iv: b64(iv) }; });
  }
  function decifrar(linha, uid) {
    return chave().then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(linha.iv), additionalData: AAD }, k, deB64(linha.bloco)); })
      .then(function (t) { return JSON.parse(TD.decode(t)); });
  }

  // ---------- o que está no aparelho ----------
  function foto(lista) { var o = {}; lista.forEach(function (k) { var v = ler(k); if (v != null) o[k] = v; }); return o; }
  function impressao() { var t = JSON.stringify([foto(PREFS), foto(COFRE)]), h = 2166136261; for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return String(h >>> 0); }
  function aplicar(lista, o) {
    var mudou = false;
    lista.forEach(function (k) { var v = o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null; if (typeof v === 'string' && v !== ler(k)) { por(k, v); mudou = true; } });
    return mudou;
  }

  // ---------- enviar e buscar ----------
  function enviar(keepalive) {
    if (ler(CH.off) === '1' || ler(CH.falta) === '1') return Promise.resolve(false);
    var h = impressao(); if (h === ler(CH.hash)) return Promise.resolve(false);
    var agora = new Date().toISOString();
    return token().then(function (s) {
      var c = foto(COFRE), emb = lerJ(CH.emb) || {};
      var tenta = function () {
        return cifrar(c, s.u).then(function (x) {
          if (x.bloco.length > 590000 && c['pub-historico']) {             // grande demais: guarda as viagens mais novas
            var hv = JSON.parse(c['pub-historico'] || '[]'); if (hv.length > 5) { c['pub-historico'] = JSON.stringify(hv.slice(0, Math.floor(hv.length * 0.6))); return tenta(); }
          }
          return x;
        });
      };
      return tenta().then(function (x) { return api('cofre', { metodo: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', corpo: { user_id: s.u, bloco: x.bloco, iv: x.iv, chave_rec: emb.c || null, sal_rec: emb.s || null, prova_hash: emb.p || null, versao: 1, atualizado: agora }, keepalive: keepalive && x.bloco.length < 50000 }); })
        .then(function () { return api('prefs', { metodo: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', corpo: { user_id: s.u, dados: foto(PREFS), atualizado: agora }, keepalive: keepalive }); });
    }).then(function () { por(CH.hash, h); por(CH.em, agora); estado.ultimo = Date.now(); marcar('Sincronizado', true); return true; });
  }
  function buscar(soChecar) {
    return token().then(function (s) {
      return Promise.all([api('prefs?select=dados,atualizado'), api('cofre?select=bloco,iv,chave_rec,sal_rec,atualizado')]).then(function (r) {
        var p = r[0] && r[0][0], c = r[1] && r[1][0], meu = ler(CH.em) || '';
        var forcar = ler(CH.forcar) === '1', sujo = !forcar && impressao() !== ler(CH.hash);
        var emb = lerJ(CH.emb) || {};
        if (!c && emb.p && ler(CH.hash)) { var e9 = new Error('levada'); e9.status = 409; throw e9; }
        if (c && !ler(CH.k)) {                                             // aparelho novo: os dados cifrados precisam do código
          por(CH.falta, '1'); marcar('Falta o código de recuperação', false); return false;
        }
        if (!ler(CH.k)) return criarChave().then(function () { return enviar(); }).then(function () { return false; });
        var t0 = Date.parse(meu) || 0, novo = function (x) { return x && (Date.parse(x.atualizado) || 0) > t0 + 1; }, maisNovo = novo(p) || novo(c);
        if (forcar) { maisNovo = true; por(CH.forcar, null); }
        if (!maisNovo || sujo) return enviar().then(function () { estado.ultimo = Date.now(); marcar('Sincronizado', true); return false; });
        if (soChecar) return false;                                          // no meio do uso não troca nada: aplica na próxima abertura
        var mudou = p ? aplicar(PREFS, p.dados) : false;
        return (c ? decifrar(c, s.u) : Promise.resolve(null)).then(function (o) {
          if (o) mudou = aplicar(COFRE, o) || mudou;
          por(CH.hash, impressao()); por(CH.em, [p && p.atualizado, c && c.atualizado].filter(Boolean).sort().pop());
          estado.ultimo = Date.now(); marcar('Sincronizado', true);
          return mudou;
        });
      });
    });
  }
  function ciclo(inicio, checar) {
    if (estado.ocupado || ler(CH.off) === '1' || !dono()) return;
    estado.ocupado = true;
    (inicio ? buscar() : checar ? buscar(true) : enviar()).then(function (mudou) {
      estado.ocupado = false;
      if (inicio && mudou) { avisar('Seus dados chegaram do servidor'); setTimeout(function () { location.reload(); }, 900); }
    }, function (e) {
      estado.ocupado = false;
      if (e && e.status === 409) {                                          // o código foi usado em outro aparelho: esta cópia para
        var msg = 'Seus dados agora estão em outro aparelho (o código de recuperação foi usado lá). A sincronização foi desligada aqui.';
        por(CH.off, '1'); por(CH.motivo, msg);
        [CH.k, CH.rec, CH.emb, CH.hash, CH.em, CH.viu, CH.ses, CH.falta].forEach(function (k) { por(k, null); });   // ao religar, vira conta nova com código novo
        marcar(msg, false); avisar('Seus dados foram levados pra outro aparelho'); return;
      }
      marcar(navigator.onLine === false ? 'Sem internet: sincroniza quando voltar' : 'Não deu pra sincronizar agora', false);
      if (inicio && navigator.onLine !== false) setTimeout(function () { ciclo(true); }, 30000);
    });
  }

  // ---------- tela ----------
  var $ = function (id) { return document.getElementById(id); };
  function avisar(t) { var tx = $('toastTxt'), to = $('toast'); if (!tx || !to) return; tx.textContent = t; to.classList.add('on'); clearTimeout(avisar.t); avisar.t = setTimeout(function () { to.classList.remove('on'); }, 2800); }
  function quando() { if (!estado.ultimo) return ''; var m = Math.round((Date.now() - estado.ultimo) / 60000); return m < 1 ? 'agora' : 'há ' + m + ' min'; }
  function marcar(txt, ok) { estado.txt = txt; estado.ok = ok; pintar(); }
  function el(tag, attrs, txt) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; return e; }

  function montar() {
    var menu = $('mPriv'); if (!menu || $('mSinc')) return;
    var it = el('button', { id: 'mSinc', 'class': 'item toque', type: 'button' });
    it.appendChild(el('i', { 'class': 'ic' })).textContent = '⟳';
    it.appendChild(el('span', {}, 'Sincronização'));
    it.appendChild(el('em', { id: 'mSincV' }));
    menu.parentNode.insertBefore(it, menu);

    var m = el('div', { id: 'sinc', 'class': 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sincTit' }); m.inert = true;
    var cx = el('div', { 'class': 'modalCx' }); m.appendChild(cx);
    var cab = el('div', { 'class': 'cab' }); cab.appendChild(el('h2', { id: 'sincTit' }, 'Sincronização'));
    var fx = el('button', { 'class': 'redondo toque', type: 'button', 'aria-label': 'Fechar', 'data-sfecha': '' }, '✕'); cab.appendChild(fx); cx.appendChild(cab);
    cx.appendChild(el('p', { id: 'sincEstado', 'class': 'modalSub' }));
    cx.appendChild(el('p', { 'class': 'modalSub' }, 'Este aparelho tem uma conta anônima no servidor do Volt (Supabase, em São Paulo), criada sozinha. Vão embaralhados (só você abre): perfil (nome e foto), salvos, viagens, avisos de perigo, bateria e recorde de velocidade. Vão legíveis: preferências (voz, tema, alertas, economia e outros ajustes do app) e, se "Gravar rolê" estiver ligado, o caminho do rolê sem os 150 m das pontas, que o Bruno e o Jarvis leem pra melhorar a seta. Se "Compartilhar avisos com outros" estiver ligado, os avisos que você marca (buraco, trânsito etc.) ficam públicos por até 30 dias, com ponto aproximado (~45 m), só o dia e sem seu nome.'));

    // conta
    cx.appendChild(el('p', { 'class': 'pfRot' }, 'Usar meus dados de outro aparelho'));
    cx.appendChild(el('p', { 'class': 'modalSub' }, 'Trocou de celular ou de endereço do app? Digite o código de recuperação e tudo volta pra cá. Os dados deste aparelho são trocados pelos da conta.'));
    var fRec = el('div', { id: 'sincFormRec' });
    fRec.appendChild(el('input', { id: 'sincRec', type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX', 'class': 'campo', maxlength: '40' }));
    fRec.appendChild(el('button', { id: 'sincUsarRec', 'class': 'item toque', type: 'button' }, 'Trazer meus dados'));
    cx.appendChild(fRec);

    // código de recuperação
    cx.appendChild(el('p', { 'class': 'pfRot' }, 'Seu código de recuperação'));
    cx.appendChild(el('p', { 'class': 'modalSub' }, 'Guarde nas Notas com cadeado ou nas Senhas do iPhone. É a única chave dos seus dados: sem ele, num celular novo nada volta (nem nós conseguimos abrir). Não mande pra ninguém.'));
    cx.appendChild(el('p', { id: 'sincCodigo', 'class': 'codigoRec' }));
    var verC = el('button', { id: 'sincVerCod', 'class': 'item toque', type: 'button' }, 'Mostrar o código'); cx.appendChild(verC);

    cx.appendChild(el('p', { 'class': 'pfRot' }, 'Controle'));
    cx.appendChild(el('button', { id: 'sincAgora', 'class': 'item toque', type: 'button' }, 'Sincronizar agora'));
    cx.appendChild(el('button', { id: 'sincDesliga', 'class': 'item toque', type: 'button' }));
    cx.appendChild(el('button', { id: 'sincApagar', 'class': 'item toque perigo', type: 'button' }, 'Apagar meus dados do servidor'));
    document.body.appendChild(m);

    var st = el('style'); st.textContent = '#sinc .campo{width:100%;box-sizing:border-box;margin:6px 0;padding:12px 14px;border-radius:14px;border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.12);color:inherit;font:inherit;font-size:16px}' +
      '#sinc .codigoRec{font:600 17px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.04em;user-select:all;-webkit-user-select:all;word-break:break-all}#sinc .perigo{color:#ff5a5a}#sinc{overflow-y:auto}';
    document.head.appendChild(st);

    var abrir = function (on) { m.classList.toggle('on', on); m.inert = !on; if (on) { pintar(); try { fx.focus({ preventScroll: true }); } catch (e) {} } };
    it.addEventListener('click', function () { var mm = $('menu'); if (mm) { mm.classList.remove('on'); mm.inert = true; } abrir(true); });
    m.addEventListener('click', function (ev) { if (ev.target === m || ev.target.closest('[data-sfecha]')) abrir(false); });

    var travar = function (b, on) { b.disabled = on; b.style.opacity = on ? .5 : 1; };
    verC.addEventListener('click', function () {
      var c = ler(CH.rec); if (!c) return;
      var p = $('sincCodigo'); if (p.textContent) { p.textContent = ''; verC.textContent = 'Mostrar o código'; return; }
      p.textContent = c; verC.textContent = 'Esconder o código'; por(CH.viu, '1'); pintarMenu();
    });
    $('sincUsarRec').addEventListener('click', function () {
      var c = $('sincRec').value; if (limpaCodigo(c).length !== 24) { avisar('O código tem 24 letras e números'); return; }
      if (!confirm('Trazer os dados da conta desse código? O que está neste aparelho é substituído.')) return;
      travar(this, true); var b = this;
      prova(c).then(function (pv) { return api('rpc/assumir_conta', { metodo: 'POST', corpo: { prova: pv } }); })
        .then(function (ok) { if (ok !== true) throw new Error('nao'); return api('cofre?select=chave_rec,sal_rec,prova_hash'); })
        .then(function (r) { if (!r || !r[0] || !r[0].chave_rec) throw new Error('sem'); return recuperar(c, r[0]); })
        .then(function () { $('sincRec').value = ''; por(CH.off, null); por(CH.motivo, null); avisar('Código certo. Trazendo seus dados…'); estado.ocupado = false; ciclo(true); pintar(); },
          function () { avisar('Esse código não confere'); })
        .then(function () { travar(b, false); });
    });
    $('sincAgora').addEventListener('click', function () { marcar('Sincronizando…', false); estado.ocupado = false; ciclo(true); });
    $('sincDesliga').addEventListener('click', function () {
      if (ler(CH.off) === '1') { por(CH.off, null); por(CH.motivo, null); por(CH.hash, null); ciclo(true); } else { por(CH.off, '1'); marcar('Desligada', false); }
      pintar();
    });
    $('sincApagar').addEventListener('click', function () {
      if (!confirm('Apagar do servidor suas preferências, dados embaralhados, rolês gravados e os avisos públicos que você mandou? Neste aparelho tudo continua. A sincronização, o envio de rolês e o compartilhamento de avisos ficam desligados. Fica no servidor só o número da conta anônima, sem dados.')) return;
      por(CH.off, '1'); por(CHC, '0');                                   // para de mandar antes de apagar
      (!temConta() ? Promise.resolve() : token(true).then(function (s) { var f = '?user_id=eq.' + encodeURIComponent(s.u); return Promise.all([api('cofre' + f, { metodo: 'DELETE' }), api('prefs' + f, { metodo: 'DELETE' }), api('gravacoes' + f, { metodo: 'DELETE' }), apagarAvisos()]); }))
        .then(function () { por(CH.hash, null); marcar('Dados apagados do servidor', false); avisar('Apagado do servidor'); },
          function () { marcar('Não deu pra apagar tudo. Tente de novo com internet.', false); avisar('Não deu pra apagar tudo, tente de novo'); });
    });
  }
  function pintarMenu() {
    var v = $('mSincV'); if (!v) return;
    v.textContent = ler(CH.off) === '1' ? 'desligada' : ler(CH.falta) === '1' ? 'falta código' : (ler(CH.rec) && !ler(CH.viu)) ? 'anote o código' : estado.ok ? 'ok' : '';
  }
  function pintar() {
    pintarMenu();
    var e = $('sincEstado'); if (!e) return;
    var off = ler(CH.off) === '1', falta = ler(CH.falta) === '1';
    var tx = off ? (ler(CH.motivo) || (estado.txt && !estado.ok && estado.txt !== 'Começando…' ? estado.txt : 'Sincronização desligada')) : estado.txt + (estado.ok && quando() ? ' ' + quando() : '');
    e.textContent = /[.…!?]$/.test(tx) ? tx : tx + '.';
    $('sincVerCod').hidden = !ler(CH.rec) || falta;
    $('sincDesliga').textContent = off ? 'Ligar a sincronização' : 'Desligar a sincronização (e o envio de rolês)';
  }

  // ---------- liga ----------
  function comecar() {
    if (!dono()) { setTimeout(comecar, 3000); return; }   // espera o PIN
    montar();
    if (ler(CH.off) === '1') { marcar('Desligada', false); return; }
    ciclo(true);
    var volta = 0;
    setInterval(function () { if (!document.hidden) ciclo(false, ++volta % 6 === 0); pintarMenu(); }, 20000);
    document.addEventListener('visibilitychange', function () { if (document.hidden && !estado.ocupado && ler(CH.off) !== '1' && dono()) enviar(true).catch(function () {}); });
    window.addEventListener('online', function () { ciclo(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(comecar, 1500); }); else setTimeout(comecar, 1500);
})();
