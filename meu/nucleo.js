// Núcleo da versão pública do GPS de scooter (30/11/2026). Sem nada pessoal: só o mapa de Bauru e o motor de rotas.
// As telas (opcao-1.html, opcao-2.html, ...) cuidam só do visual e usam isto:
//
//   Nucleo.PARTIDA_DEMO            {nome, p:[lat,lon]}  ponto público pra usar quando não há GPS (simulador)
//   Nucleo.LIMITES                 [[lonMin,latMin],[lonMax,latMax]] da área com mapa
//   Nucleo.buscar(texto)           -> [{nome, sub, p, tipo}]  lugares e ruas de Bauru (até 9); tolera erro de digitação; aceita coordenada
//                                    colada ("-22.34, -49.05") e link completo do Google Maps (tipo:'ponto')
//   Nucleo.buscarOnline(texto)     -> Promise [{nome, sub, p, tipo:'online'}]  busca na internet (grátis, sem chave) pra endereço com número
//                                    e lugares fora do mapa embutido; use quando buscar() achar pouco; sem internet devolve []
//   Nucleo.relatos.registrar(tipo, p, {vel, destino}) -> registro {tipo, p, rua, quando, dia, hora, pico, vel}   tipo: 'transito'|'buraco'|'interditado'|'contramao'
//   Nucleo.relatos.listar(tipo?) / .exportar() -> texto / .limpar()        (ficam só neste aparelho)
//   Nucleo.rotas(de, para, {garupa}) -> [rota, ...]     a 1ª é a melhor; as outras são alternativas (0 a 2)
//        rota: { linha:[[lat,lon]...], m, min, ganho, evitadas:{nome:m}, rapidas:{nome:m}, subidas:[{rua,m,grau}],
//                manobras:[{s, icone:'direita'|'esquerda'|'retorno'|'chegada', texto, rua}], acum:[...], geojson }
//   Nucleo.simular(rota, cb, {passo, ms}) -> {parar()}   anda sozinho pela rota; cb({p, rumo, andado, falta, min, chega, manobra:{dist, icone, texto, rua}, chegou})
//   Nucleo.rotas(de, para, {garupa, transito})   transito:true = foge de avenidas e vias principais ("muito trânsito")
//   Nucleo.horaDePico()            -> true em dia de semana nos horários de pico (pra sugerir a opção de trânsito)
//   Nucleo.seguir(rota, cb, {erro}) -> {parar()}   navegação com o GPS de verdade; mesmo cb do simular, mais {fora:true,p} e {semSinal:true}
//   Nucleo.localizar(cb, erro)     -> {parar()}   posição atual: cb({p, precisao, dentro})
//   Nucleo.historico.viagem(rota, {destino, garupa, transito, simulada}) -> {ponto(e), fechar(chegou)} ; .listar() ; .limpar()
//   Nucleo.coresAreas(paleta)      -> {verde, agua}  cores das camadas 'verde', 'agua' e 'rio' (pra trocar no modo dia/noite)
//   Nucleo.liberar()               libera a cópia das ruas depois que o mapa carregou
//   Nucleo.cofre                   (só na versão pessoal) .tem() .aberto() .lembrar() .abrir(pin) -> Promise .lugares() -> [{nome,p,sub}] .trancar()
//                                    Com o cofre aberto, rotas() entre dois lugares do cofre pode devolver rotas com r.combinada=true e r.rotulo
//                                    ("Combinada", "Sem Nações"): mostre o r.rotulo no lugar de "Recomendado"/"Opção N".
//   Nucleo.favoritos.listar() / .salvar(nome, p, sub) / .remover(nome)    (ficam só neste aparelho)
//   Nucleo.estilo(paleta)          -> estilo MapLibre com as ruas de Bauru (fontes: ruas, rota, alts; camadas: fundo, borda, corpo, evitar, alts, rota-luz, rota, nomes)
//   Nucleo.rotas(de, para, {garupa, alagamento})   alagamento:true = foge (×30) das quadras perto dos pontos de alagamento (alagamentos.js); use só chovendo.
//        Toda rota também traz r.cicloM (metros em ciclovia/ciclofaixa, preferidas de leve ×0,85) e r.alagamentos (nomes dos pontos por onde passa).
//   Nucleo.tempo(p, forcar) -> Promise {temp, desc, icone, chovendo, intens, mmh, prob, resumo, horas:[{hora,temp,prob,mm,icone}]} (Open-Meteo, cache 10 min; null sem internet)
//   Nucleo.tempoUltimo()    -> o último tempo lido (ou null)
//   v6 (01/12): tempo().horas traz as 12 próximas horas (antes 5), cada uma com {hora, temp, prob, mm, icone, desc}
//   Nucleo.ruaPerto(p)      -> nome da rua mais perto do ponto ('' se nenhuma)
//   Nucleo.bairroPerto(p)   -> bairro mais perto (pelos pontos 'Bairro' do lugares.js, até 3 km; '' se nenhum)
//   Nucleo.endereco(p)      -> {rua, bairro} (os dois acima, com cache)
//   buscarOnline() também devolve rua, num e bairro crus do Photon; buscar() ignora apóstrofo e espaço ("mc donalds" = "McDonald's")
//   Ciclovias (camadas 'ciclo'/'ciclo-luz'): ciano neon #3DE8FF por padrão (paleta.ciclo muda)
//   Nucleo.estilo também tem a fonte 'ciclo' e as camadas 'ciclo-luz' e 'ciclo' (paleta: ciclo, cicloLuz)
//   Nucleo.linha(rota)             -> GeoJSON da rota;  Nucleo.km(m) -> "1,2 km";  Nucleo.falar(txt, urgente)
//   Nucleo.narrador()              -> { iniciar(nomeDestino), evento(e) }: devolve {texto, urgente} pra passar ao falar(), ou null.
//                                    Avisa cada curva de longe (~400 m), perto (~100 m) e na hora, mais "siga em frente por X" e a chegada.
(function () {
  'use strict';
  const M = self.MAPA, G = Rotas.carregar(M);
  // 01/12 (v6): apóstrofo some ("McDonald's" = "mcdonalds")
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`´]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const LAT0 = -22.33, KY = 111320, KX = KY * Math.cos(LAT0 * Math.PI / 180);
  const azim = (a, b) => (Math.atan2((b[1] - a[1]) * KX, (b[0] - a[0]) * KY) * 180 / Math.PI + 360) % 360;
  const km = m => { m = Math.round((+m || 0) / 10) * 10; return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, m) + ' m'; };
  const curto = n => (n || '').replace(/^Rua /, 'R. ').replace(/^Avenida /, 'Av. ').replace(/^Alameda /, 'Al. ');

  // ---------- busca: lugares públicos + ruas (01/12: mais lugares, tolera erro de digitação, aceita coordenada e link do Maps) ----------
  const LUG = (M.lugares || []).map(([n, la, lo, rua]) => ({ nome: n, sub: rua || 'Bauru', p: [la / 1e5, lo / 1e5], k: sem(n), tipo: 'lugar' }));
  // lugares.js (opcional): todo lugar com nome do OpenStreetMap em Bauru (prédios, lojas, praças, bairros...)
  for (const [n, la, lo, t] of (self.LUGARES_EXTRA || [])) {
    const p = [la / 1e5, lo / 1e5], k = sem(n);
    if (!LUG.some(x => x.k === k && Rotas.metros(x.p, p) < 150)) LUG.push({ nome: n, sub: t || 'Bauru', p, k, tipo: t === 'Bairro' ? 'bairro' : 'lugar' });
  }
  const porRua = new Map();
  for (const t of G.trechos) { if (!t.nome) continue; let r = porRua.get(t.nome); if (!r) porRua.set(t.nome, r = []); r.push(t.g[t.g.length >> 1]); }
  const RUAS = [...porRua].map(([nome, pts]) => ({ nome, sub: 'Rua em Bauru', p: pts[pts.length >> 1], k: sem(nome), tipo: 'rua' }));
  for (const x of LUG) { x.w = x.k.split(' '); x.c = x.k.replace(/[^a-z0-9]/g, ''); } for (const x of RUAS) { x.w = x.k.split(' '); x.c = x.k.replace(/[^a-z0-9]/g, ''); }
  // palavras que a pessoa digita mas que muitas vezes não estão no nome do mapa
  const GENERICAS = new Set(['edificio', 'ed', 'predio', 'condominio', 'cond', 'residencial', 'res', 'conjunto', 'loja', 'rua', 'r', 'avenida', 'av', 'alameda', 'al', 'de', 'da', 'do', 'das', 'dos', 'e', 'o', 'a', 'em', 'no', 'na', 'bauru']);
  const quase = (a, b) => {   // iguais com até 1 letra trocada, sobrando ou faltando
    if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, erros = 0;
    while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++erros > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
    return erros + (a.length - i) + (b.length - j) <= 1;
  };
  // nota de um item pra uma lista de palavras digitadas: 0 = nome começa igual ... 9 = não serve
  function nota(x, q, toks) {
    if (x.k.startsWith(q)) return 0;
    // junto ou separado dá no mesmo ("mc donalds" acha "McDonald's")
    const qc = q.replace(/[^a-z0-9]/g, '');
    if (qc.length >= 4 && x.c.startsWith(qc)) return 1;
    if (qc.length >= 5 && x.c.includes(qc)) return 2;
    let pior = 0;
    for (const t of toks) {
      let n = 9;
      for (const w of x.w) { if (w === t) { n = 0; break; } if (w.startsWith(t)) n = Math.min(n, 1); else if (t.length >= 3 && w.includes(t)) n = Math.min(n, 2); else if (t.length >= 4 && quase(w.slice(0, t.length + 1), t)) n = Math.min(n, 3); else if (t.length >= 4 && quase(w, t)) n = Math.min(n, 3); }
      if (n === 9) return 9; pior = Math.max(pior, n);
    }
    return 1 + pior;
  }
  const acha = (lista, q, toks) => lista.map(x => [nota(x, q, toks), x]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0] || a[1].nome.length - b[1].nome.length).map(([, x]) => x);
  // coordenada colada ("-22.34, -49.05") ou link do Google Maps (…/@-22.34,-49.05,17z ou …!3d-22.34!4d-49.05)
  function pontoColado(texto) {
    const s = String(texto || ''), m = s.match(/!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/) || s.match(/@(-?\d{1,2}\.\d{3,}),(-?\d{1,3}\.\d{3,})/) || s.match(/(-?\d{1,2}\.\d{3,})\s*[,;]\s*(-?\d{1,3}\.\d{3,})/);
    if (!m) return null; const p = [+m[1], +m[2]];
    return Number.isFinite(p[0]) && Number.isFinite(p[1]) ? { nome: 'Ponto colado', sub: p[0].toFixed(5) + ', ' + p[1].toFixed(5), p, tipo: 'ponto' } : null;
  }
  function buscar(texto) {
    const colado = pontoColado(texto); if (colado) return [colado];
    const q = sem(texto); if (q.length < 2) return [];
    let toks = q.split(' ').filter(Boolean);
    const limpa = r => r.map(({ nome, sub, p, tipo }) => ({ nome, sub, p, tipo }));
    let lug = acha(LUG, q, toks), ruas = acha(RUAS, q, toks);
    // nada? tenta sem as palavras genéricas ("edificio cravina" -> "cravina")
    if (!lug.length && !ruas.length) { const t2 = toks.filter(t => !GENERICAS.has(t)); if (t2.length && t2.length < toks.length) { lug = acha(LUG, t2.join(' '), t2); ruas = acha(RUAS, t2.join(' '), t2); } }
    return limpa([...lug.slice(0, 6), ...ruas.slice(0, 5)].slice(0, 9));
  }
  // buscarOnline(texto) -> Promise de [{nome, sub, p, tipo:'online'}] : procura na internet (Photon, grátis, sem chave, dados do OpenStreetMap)
  // endereço com número e lugares que não estão no mapa embutido. Use quando buscar() achar pouco. Sem internet devolve [].
  let pedidoOnline = 0;
  async function buscarOnline(texto) {
    const q = String(texto || '').trim(); if (q.length < 4) return [];
    const meu = ++pedidoOnline;
    try {
      const u = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(q + ' Bauru') + '&lat=-22.3249&lon=-49.07&limit=8&bbox=' + [lo0, la0, lo1, la1].map(v => v.toFixed(3)).join(',');
      const r = await fetch(u); if (!r.ok || meu !== pedidoOnline) return [];
      const j = await r.json(), vistos = new Set(), out = [];
      for (const f of j.features || []) {
        const c = f.geometry && f.geometry.coordinates, pr = f.properties || {}; if (!c) continue;
        const p = [c[1], c[0]]; if (p[0] < la0 || p[0] > la1 || p[1] < lo0 || p[1] > lo1) continue;
        const rua = [pr.street, pr.housenumber].filter(Boolean).join(', '), nome = pr.name || rua; if (!nome) continue;
        const sub = [pr.name ? rua : '', pr.district || pr.suburb || '', pr.city || ''].filter(Boolean).join(' · ') || 'Bauru', ch = sem(nome) + '|' + p[0].toFixed(3) + p[1].toFixed(3);
        // rua/num/bairro crus (v6): a tela monta "R. Tal, 123 · Bairro · 2,4 km"
        if (vistos.has(ch)) continue; vistos.add(ch); out.push({ nome, sub, p, tipo: 'online', rua: pr.street || '', num: pr.housenumber || '', bairro: pr.district || pr.suburb || pr.locality || '' });
      }
      return out.slice(0, 6);
    } catch { return []; }
  }

  // ---------- avisos durante a viagem (trânsito, buraco, interditado, contramão): cada um vira um registro com rua, ponto, dia e hora ----------
  // ruaPerto(p): rua com nome mais perto do ponto. v6: mede até o traçado da quadra (segmento a segmento), não só até o meio dela
  function ruaPerto(p) {
    let m = 1e18, n = '';
    const segD = (a, b) => { const ax = (a[1] - p[1]) * 0.925, ay = a[0] - p[0], dx = (b[1] - a[1]) * 0.925, dy = b[0] - a[0], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; return (ax + t * dx) ** 2 + (ay + t * dy) ** 2; };
    for (const t of G.trechos) {
      if (!t.nome) continue; const q = t.g[t.g.length >> 1];
      if ((q[0] - p[0]) ** 2 + ((q[1] - p[1]) * 0.925) ** 2 > 1.8e-4) continue;   // meio da quadra a mais de ~1,5 km: nem olha
      for (let j = 1; j < t.g.length; j++) { const d = segD(t.g[j - 1], t.g[j]); if (d < m) { m = d; n = t.nome; } }
    }
    if (!n) for (const t of G.trechos) { if (!t.nome) continue; const q = t.g[t.g.length >> 1], d = (q[0] - p[0]) ** 2 + ((q[1] - p[1]) * 0.925) ** 2; if (d < m) { m = d; n = t.nome; } }
    return n;
  }
  // bairro mais perto (v6): o ponto de bairro do lugares.js mais próximo, até 3 km ("Bauru" é a cidade, não conta)
  const BAIRROS = (self.LUGARES_EXTRA || []).filter(x => x[3] === 'Bairro' && sem(x[0]) !== 'bauru').map(([n, la, lo]) => ({ n, p: [la / 1e5, lo / 1e5] }));
  function bairroPerto(p) {
    let m = 1e18, n = '';
    for (const b of BAIRROS) { const d = (b.p[0] - p[0]) ** 2 + ((b.p[1] - p[1]) * 0.925) ** 2; if (d < m) { m = d; n = b.n; } }
    return Math.sqrt(m) * 111320 <= 3000 ? n : '';
  }
  // endereco(p) -> {rua, bairro} da rua e do bairro mais perto (com cache por ponto, ~1 m)
  const endCache = new Map();
  function endereco(p) {
    if (!p) return { rua: '', bairro: '' };
    const ch = p[0].toFixed(5) + ',' + p[1].toFixed(5); let v = endCache.get(ch);
    if (!v) { v = { rua: ruaPerto(p), bairro: bairroPerto(p) }; if (endCache.size > 400) endCache.clear(); endCache.set(ch, v); }
    return v;
  }
  const CHR = 'pub-relatos';
  const lerR = () => { try { const v = JSON.parse(localStorage.getItem(CHR)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const relatos = {
    // registrar(tipo, p, {vel, destino}) -> o registro gravado. tipo: 'transito' | 'buraco' | 'interditado' | 'contramao'
    registrar(tipo, p, extra = {}) {
      const d = new Date(), reg = { tipo, p: [+p[0].toFixed(5), +p[1].toFixed(5)], rua: ruaPerto(p), quando: d.toISOString(), dia: d.getDay(), hora: +(d.getHours() + d.getMinutes() / 60).toFixed(2), pico: horaDePico(d),
        vel: extra.vel != null ? Math.round(extra.vel) : null, destino: extra.destino || '' };
      const v = lerR(); v.unshift(reg); try { localStorage.setItem(CHR, JSON.stringify(v.slice(0, 500))); } catch {}
      return reg;
    },
    listar: tipo => lerR().filter(r => !tipo || r.tipo === tipo),
    limpar() { try { localStorage.removeItem(CHR); } catch {} },
    // texto pra copiar/mandar: uma linha por aviso (data, hora, tipo, rua, coordenada)
    exportar() {
      const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
      return lerR().map(r => { const d = new Date(r.quando); return [d.toLocaleDateString('pt-BR'), DIAS[r.dia], d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), r.tipo, r.rua || 'rua sem nome', r.p.join(','), r.vel != null ? r.vel + ' km/h' : ''].join(' | '); }).join('\n');
    },
  };

  // ---------- rotas ----------
  function preparar(r) {
    const l = r.linha, acum = [0];
    for (let i = 1; i < l.length; i++) acum[i] = acum[i - 1] + Rotas.metros(l[i - 1], l[i]);
    const manobras = []; let k = 0;
    for (let i = 0; i < r.partes.length - 1; i++) {
      k += r.partes[i].g.length - 1;
      if (!l[k - 1] || !l[k + 1]) continue;
      const g = ((azim(l[k], l[k + 1]) - azim(l[k - 1], l[k]) + 540) % 360) - 180;
      if (Math.abs(g) < 35) continue;
      const a = r.partes[i].nome || '', b = r.partes[i + 1].nome || '';
      const lado = g > 0 ? 'direita' : 'esquerda', retorno = Math.abs(g) > 165 && !!a && a === b, curva = !!a && a === b && !retorno;
      const ant = manobras.at(-1);
      // duas curvas coladas (menos de 20 m) viram uma instrução só: "Vire à direita e logo à esquerda"
      if (ant && acum[k] - ant.s < 20 && !retorno && ant.icone !== 'retorno') { if (!ant.depois) { ant.depois = lado; ant.texto = ant.lado === lado ? 'Faça o contorno à ' + lado : ant.texto + ' e logo à ' + lado; } if (b && a !== b) ant.rua = b; continue; }
      manobras.push({ s: acum[k], icone: retorno ? 'retorno' : lado, texto: retorno ? 'Faça o retorno' : (curva ? 'Curva à ' : 'Vire à ') + lado, rua: b && a !== b ? b : '', lado });
    }
    manobras.push({ s: acum.at(-1), icone: 'chegada', texto: 'Chegada', rua: '' });
    r.acum = acum; r.manobras = manobras; r.geojson = linha(r);
    return r;
  }
  function rotas(de, para, op = {}) {
    // lugares do cofre (versão pessoal): chegada pela rua certa e rotas combinadas com o dono
    const pertoDe = q => PRIV.find(x => Rotas.metros(x.p, q) < 200), dest = para && pertoDe(para), orig = de && pertoDe(de);
    const o = { garupa: !!op.garupa, pico: !!op.transito, rua: (dest && dest.rua) || undefined, extra: extraBase(!!op.alagamento) };   // op.alagamento: desviar dos pontos de alagamento (só quando está chovendo)
    // fora da área com mapa, ou destino colado na partida: sem rota (Nucleo.motivo diz por quê: 'fora' | 'perto' | 'sem-caminho')
    const dentro = p => p && p[0] >= la0 && p[0] <= la1 && p[1] >= lo0 && p[1] <= lo1;
    if (!dentro(de) || !dentro(para)) { self.Nucleo.motivo = 'fora'; return []; }
    const base = Rotas.rota(G, de, para, o);
    if (!base) { self.Nucleo.motivo = 'sem-caminho'; return []; }
    if (base.linha.length < 2 || base.m < 15) { self.Nucleo.motivo = 'perto'; return []; }
    self.Nucleo.motivo = '';
    let lista = [base, ...Rotas.alternativas(G, de, para, o, base, 3)];
    if (dest && orig && dest !== orig) for (const c of dest.combos) {
      if (!c || c.de !== orig.nome || !c.via) continue;
      const extra = new Map(o.extra); if (c.evitar) G.trechos.forEach((t, i) => { if (c.evitar.includes(t.nome)) extra.set(i, (extra.get(i) || 1) * 300); });
      const r = Rotas.porPontos(G, [de, ...c.via, para], { ...o, extra }); if (!r) continue;
      r.combinada = true; r.rotulo = c.nome || 'Combinada';
      if (c.padrao === false) lista.splice(1, 0, r); else lista.unshift(r);   // "Sem Nações" entra como opção; a combinada vira a principal
    }
    lista = lista.filter((r, i) => lista.findIndex(x => Math.abs(x.m - r.m) < 60) === i).slice(0, 4);
    lista.forEach(r => { marcarRota(r); r.desviaAlag = !!op.alagamento; });
    // desviando de alagamento: se o desvio ficou bem mais longo, o caminho de sempre entra como última opção ("Sem desvio"), com o aviso
    if (op.alagamento) {
      const normal = Rotas.rota(G, de, para, { ...o, extra: extraBase(false) });
      if (normal) { marcarRota(normal); if (normal.alagamentos.length && lista[0].m > normal.m * 1.3) { normal.rotulo = 'Sem desvio'; lista.push(normal); } }
    }
    return lista.map(preparar);
  }
  const linha = r => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: r.linha.map(p => [p[1], p[0]]) } });

  // ---------- simulação da navegação (pro simulador; no celular de verdade entra o GPS) ----------
  function simular(rota, cb, op = {}) {
    const passo = op.passo || 3.5, ms = op.ms || 300, ac = rota.acum, l = rota.linha; let s = 0;
    if (!l || l.length < 2) return { parar() {} };
    const tique = () => {
      s = Math.min(ac.at(-1), s + passo);
      let i = ac.findIndex(a => a >= s); if (i < 1) i = 1;
      const a = l[i - 1], b = l[i], f = (s - ac[i - 1]) / ((ac[i] - ac[i - 1]) || 1);
      const p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], falta = ac.at(-1) - s;
      const m = rota.manobras.find(m => m.s > s + 5) || rota.manobras.at(-1), min = Math.max(1, Math.round(falta / 1000 / 25 * 60));
      const chegou = falta < 12;
      cb({ p, rumo: azim(a, b), andado: s, falta, min, chega: new Date(Date.now() + min * 6e4).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        manobra: { dist: m.s - s, icone: m.icone, texto: m.texto, rua: m.rua }, chegou });
      if (chegou) clearInterval(id);
    };
    const id = setInterval(tique, ms); tique();
    return { parar: () => clearInterval(id) };
  }

  // ---------- favoritos (só neste aparelho) ----------
  const CH = 'pub-favoritos';
  const ler = () => { try { const v = JSON.parse(localStorage.getItem(CH)); return Array.isArray(v) ? v.filter(f => f && f.nome && Array.isArray(f.p)) : []; } catch { return []; } };
  const gravar = v => { try { localStorage.setItem(CH, JSON.stringify(v)); } catch {} };
  const favoritos = {
    listar: ler,
    salvar(nome, p, sub) { if (!nome || !Array.isArray(p)) return ler(); const v = ler().filter(f => f.nome !== nome); v.unshift({ nome, p, sub: sub || '' }); const c = v.slice(0, 20); gravar(c); return c; },
    remover(nome) { const v = ler().filter(f => f.nome !== nome); gravar(v); return v; },
  };

  // ---------- estilo do mapa (MapLibre) ----------
  const zoomDe = z => Math.log2(40075016.686 * Math.cos(LAT0 * Math.PI / 180) * z / 512);
  const ORDEM = [5, 6, 0, 1, 2, 3, 4];
  let ruasCache = null;
  function ruasGeoJSON() {
    return ruasCache || (ruasCache = { type: 'FeatureCollection', features: G.trechos.map(t => ({ type: 'Feature',
      properties: { c: t.c, ev: t.evitar ? 1 : 0, k: ORDEM.indexOf(t.c), n: curto(t.nome), m: t.mao || 0, p: t.c >= 2 && t.c <= 4 ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: t.g.map(p => [p[1], p[0]]) } })) });
  }
  // pasta desta base (pra achar as letras do mapa), e as cores de verde/água conforme o fundo ser claro ou escuro
  const BASE = (() => { try { const e = document.currentScript; if (e && e.src) return e.src.replace(/[^/]*$/, ''); } catch {} return ''; })();
  function coresAreas(P) {
    const h = (P.fundo || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16), claro = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 128;
    return { verde: P.verde || (claro ? '#CDE8C9' : '#10271D'), agua: P.agua || (claro ? '#A9D3F2' : '#0E2A47') };
  }
  // paleta: { fundo, rua:[7 cores por classe 0..6], borda (cor ou null), evitar, rotulo, halo, rota, rotaLuz, alt, fonte }
  function estilo(P) {
    const z1 = zoomDe(0.1875), z2 = zoomDe(1.5), vazio = { type: 'FeatureCollection', features: [] };
    const base = ['case', ['==', ['get', 'ev'], 1], 8, ['match', ['get', 'c'], 0, 2, 1, 4, 2, 6, 3, 8, 4, 9, 2.5]];
    const larg = (a, b) => ['interpolate', ['exponential', 2], ['zoom'], z1, a, z2, b];
    const cor = ['match', ['get', 'c'], ...P.rua.flatMap((v, i) => [i, v]), P.rua[1]];
    const camadas = [{ id: 'fundo', type: 'background', paint: { 'background-color': P.fundo } }], ca = coresAreas(P);
    if (self.AREAS) camadas.push(
      { id: 'verde', type: 'fill', source: 'areas', filter: ['==', ['get', 'k'], 'verde'], paint: { 'fill-color': ca.verde } },
      { id: 'agua', type: 'fill', source: 'areas', filter: ['==', ['get', 'k'], 'agua'], paint: { 'fill-color': ca.agua } },
      { id: 'rio', type: 'line', source: 'areas', filter: ['==', ['get', 'k'], 'rio'], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ca.agua, 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1, 16, 4] } });
    if (P.borda) camadas.push({ id: 'borda', type: 'line', source: 'ruas', filter: ['<', ['get', 'c'], 5], layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'k'] },
      paint: { 'line-color': P.borda, 'line-width': larg(['+', ['*', 0.3, base], 1.2], ['+', ['*', 2.4, base], 3.4]) } });
    camadas.push(
      { id: 'corpo', type: 'line', source: 'ruas', layout: { 'line-cap': 'round', 'line-join': 'round', 'line-sort-key': ['get', 'k'] }, paint: { 'line-color': cor, 'line-width': larg(['*', 0.3, base], ['*', 2.4, base]) } },
      { id: 'evitar', type: 'line', source: 'ruas', filter: ['==', ['get', 'ev'], 1], paint: { 'line-color': P.evitar || P.rotulo, 'line-width': larg(1, 3.4), 'line-dasharray': [1.8, 3.2] } },
      // ciclovias e ciclofaixas mapeadas, por baixo das rotas. v6 (01/12): ciano neon #3DE8FF (o verde-limão fica só pra rota)
      { id: 'ciclo-luz', type: 'line', source: 'ciclo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.ciclo || '#3DE8FF', 'line-width': larg(4, 14), 'line-blur': larg(3, 8), 'line-opacity': P.cicloLuz != null ? P.cicloLuz : 0.35 } },
      { id: 'ciclo', type: 'line', source: 'ciclo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.ciclo || '#3DE8FF', 'line-width': larg(1.6, 4.5), 'line-opacity': 0.95 } },
      { id: 'alts', type: 'line', source: 'alts', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.alt || P.rotulo, 'line-width': 5, 'line-opacity': 0.7 } },
      { id: 'rota-luz', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.rotaLuz || P.rota, 'line-width': 16, 'line-blur': 12, 'line-opacity': 0.55 } },
      { id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.rota, 'line-width': 6 } },
      { id: 'nomes', type: 'symbol', source: 'ruas', filter: ['all', ['!=', ['get', 'n'], ''], ['any', ['all', ['==', ['get', 'p'], 1], ['>=', ['zoom'], zoomDe(0.1)]], ['>=', ['zoom'], zoomDe(0.28)]]],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'symbol-sort-key': ['-', 1, ['get', 'p']], 'text-field': ['get', 'n'], 'text-font': [P.fonte || 'osr'], 'text-size': 11, 'text-max-angle': 35, 'text-padding': 6 },
        paint: { 'text-color': P.rotulo, 'text-halo-color': P.halo || P.fundo, 'text-halo-width': 1.6 } });
    return { version: 8, glyphs: BASE + 'letras-{fontstack}-{range}.pbf',
      sources: Object.assign({ ruas: { type: 'geojson', data: ruasGeoJSON(), tolerance: 0.3, maxzoom: 14, buffer: 64 }, rota: { type: 'geojson', data: vazio }, alts: { type: 'geojson', data: vazio }, ciclo: { type: 'geojson', data: self.CICLOVIAS || vazio, tolerance: 0.3, maxzoom: 15 } }, self.AREAS ? { areas: { type: 'geojson', data: self.AREAS, tolerance: 0.4, maxzoom: 14 } } : {}), layers: camadas };
  }

  // ---------- cofre (versão pessoal): lugares salvos do dono, cifrados em cadeado.js, abrem com o PIN ----------
  let PRIV = [];
  const normPriv = l => (Array.isArray(l) ? l : []).filter(x => x && Array.isArray(x[1])).map(x => ({ nome: x[0], p: x[1], rua: x[2] || '', combos: [].concat(x[3] || []) }));
  const cofre = {
    tem: () => !!self.CADEADO,                       // esta cópia do app tem cofre?
    aberto: () => PRIV.length > 0,
    lugares: () => PRIV.map(({ nome, p, rua }) => ({ nome, p, sub: rua || 'Lugar salvo' })),
    // abrir(pin) -> Promise com a lista; rejeita se o PIN estiver errado
    async abrir(pin) {
      const C = self.CADEADO, b = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
      const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(C.sal), iterations: C.n, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const l = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(C.iv) }, k, b(C.dados))));
      PRIV = normPriv(l); try { localStorage.setItem('pub-cofre', JSON.stringify({ iv: C.iv, lugares: l })); } catch {}
      return cofre.lugares();
    },
    // lembrar() -> true se este aparelho já abriu o cofre antes (não pede o PIN de novo)
    lembrar() { try { const g = JSON.parse(localStorage.getItem('pub-cofre')); if (g && self.CADEADO && g.iv === self.CADEADO.iv) { PRIV = normPriv(g.lugares); return PRIV.length > 0; } } catch {} return false; },
    trancar() { PRIV = []; try { localStorage.removeItem('pub-cofre'); } catch {} },
  };

  // ---------- GPS de verdade (no celular); o simular() fica só pro simulador ----------
  function projetar(rota, p, desde) {
    const l = rota.linha, ac = rota.acum, k = Math.cos(p[0] * Math.PI / 180); let melhor = null;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], ax = (a[1] - p[1]) * k, ay = a[0] - p[0], bx = (b[1] - p[1]) * k, by = b[0] - p[0], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy) * 111320, s = ac[i - 1] + t * (ac[i] - ac[i - 1]);
      const nota = d + (s < desde - 30 ? 30 : 0) + (s > desde + 400 ? 15 : 0);   // prefere seguir pra frente, perto de onde estava
      if (!melhor || nota < melhor.nota) melhor = { nota, d, s, i, t };
    }
    return melhor;
  }
  // seguir(rota, cb, {erro}) -> {parar()} . cb recebe o mesmo formato do simular, mais: real:true, precisao (m), vel (km/h ou null).
  // Também pode chamar cb({fora:true, p}) quando a pessoa saiu da rota (quem chama recalcula) e cb({semSinal:true}) com GPS ruim.
  function seguir(rota, cb, op = {}) {
    if (!navigator.geolocation) { if (op.erro) op.erro('sem-gps'); return { parar() {} }; }
    let andado = 0, fora = 0, fim = false;
    const id = navigator.geolocation.watchPosition(g => {
      if (fim) return;
      const p = [g.coords.latitude, g.coords.longitude], acc = g.coords.accuracy || 0;
      if (acc > 80) { cb({ semSinal: true, precisao: acc }); return; }
      const pr = projetar(rota, p, andado);
      if (pr.d > Math.max(45, acc * 1.5)) { if (++fora >= 3) { fora = 0; cb({ fora: true, p, precisao: acc }); } return; }
      fora = 0; andado = pr.s;
      const l = rota.linha, a = l[pr.i - 1], b = l[pr.i], v = g.coords.speed, h = g.coords.heading;
      const rumo = v > 1.5 && h != null && !Number.isNaN(h) ? h : azim(a, b);
      const falta = rota.acum.at(-1) - andado, m = rota.manobras.find(m => m.s > andado + 5) || rota.manobras.at(-1), min = Math.max(1, Math.round(falta / 1000 / 25 * 60)), chegou = falta < 25;
      cb({ p: [a[0] + (b[0] - a[0]) * pr.t, a[1] + (b[1] - a[1]) * pr.t], bruto: p, real: true, rumo, andado, falta, min,
        chega: new Date(Date.now() + min * 6e4).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        manobra: { dist: m.s - andado, icone: m.icone, texto: m.texto, rua: m.rua }, chegou, precisao: acc, vel: v >= 0 && v != null ? v * 3.6 : null });
      if (chegou) { fim = true; navigator.geolocation.clearWatch(id); }
    }, e => { if (op.erro) op.erro(e.code === 1 ? 'negado' : 'sem-gps'); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    return { parar() { fim = true; try { navigator.geolocation.clearWatch(id); } catch {} } };
  }
  // localizar(cb, erro) -> {parar()} : posição atual pra tela inicial. cb({p, precisao, dentro}) ; dentro = está na área com mapa
  function localizar(cb, erro) {
    if (!navigator.geolocation) { if (erro) erro('sem-gps'); return { parar() {} }; }
    const id = navigator.geolocation.watchPosition(g => { const p = [g.coords.latitude, g.coords.longitude]; cb({ p, precisao: g.coords.accuracy || 0, dentro: p[0] >= la0 && p[0] <= la1 && p[1] >= lo0 && p[1] <= lo1 }); },
      e => { if (erro) erro(e.code === 1 ? 'negado' : 'sem-gps'); }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
    return { parar() { try { navigator.geolocation.clearWatch(id); } catch {} } };
  }

  // ---------- trânsito e histórico ----------
  // Sem dados de trânsito ao vivo (isso exigiria serviço pago). O que existe: (1) a opção "muito trânsito", que faz o motor
  // fugir das avenidas e vias principais; (2) o horário de pico como sugestão; (3) um diário de cada viagem neste aparelho
  // (dia da semana, hora, tempo real, velocidade por rua), que é a base pro app aprender onde e quando é lento.
  const horaDePico = (d = new Date()) => { const h = d.getHours() + d.getMinutes() / 60, s = d.getDay(); return s > 0 && s < 6 && ((h >= 6.75 && h < 8.5) || (h >= 11.5 && h < 13.5) || (h >= 17 && h < 19.25)); };
  const CHH = 'pub-historico';
  const lerH = () => { try { const v = JSON.parse(localStorage.getItem(CHH)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const historico = {
    listar: lerH,
    limpar() { try { localStorage.removeItem(CHH); } catch {} },
    // viagem(rota, {destino, garupa, transito, simulada}) -> { ponto(e), fechar(chegou) } ; fechar grava e devolve o registro
    viagem(rota, info = {}) {
      const t0 = Date.now(), ruas = new Map(); let ult = null, andado = 0, ini = 0;
      const cortes = []; let ac = 0; for (const p of rota.partes) { cortes.push([ac, p.nome || '']); ac += p.m || 0; }
      const ruaEm = s => { let n = ''; for (const [c, nome] of cortes) { if (c > s) break; n = nome; } return n; };
      return {
        ponto(e) {
          if (!e || e.andado == null) return; const agora = Date.now();
          if (ult && e.andado > ult.s) { const n = ruaEm(ult.s); if (n) { const r = ruas.get(n) || { m: 0, s: 0 }; r.m += e.andado - ult.s; r.s += (agora - ult.t) / 1000; ruas.set(n, r); } }
          if (!ult) ini = e.andado; ult = { s: e.andado, t: agora }; andado = e.andado;
        },
        fechar(chegou) {
          const d = new Date(t0), seg = Math.round((Date.now() - t0) / 1000), kmAnd = Math.max(0, andado - ini) / 1000;
          const reg = { quando: d.toISOString(), dia: d.getDay(), hora: +(d.getHours() + d.getMinutes() / 60).toFixed(2), pico: horaDePico(d), destino: info.destino || '', garupa: !!info.garupa, transito: !!info.transito, simulada: !!info.simulada,
            kmPlanejado: +(rota.m / 1000).toFixed(2), kmAndado: +kmAnd.toFixed(2), segundos: seg, kmh: seg > 20 ? +(kmAnd / (seg / 3600)).toFixed(1) : null, chegou: !!chegou,
            ruas: [...ruas].filter(([, r]) => r.m >= 80 && r.s >= 8).map(([n, r]) => ({ n, m: Math.round(r.m), kmh: +(r.m / r.s * 3.6).toFixed(1) })) };
          if (!reg.simulada && seg >= 30) { const v = lerH(); v.unshift(reg); try { localStorage.setItem(CHH, JSON.stringify(v.slice(0, 200))); } catch {} }
          return reg;
        },
      };
    },
  };

  // ---------- ciclovias e alagamentos no roteador (01/12/2026) ----------
  // As duas listas viram "op.extra" do Rotas: um multiplicador por quadra (índice do trecho).
  //   ciclovia/ciclofaixa mapeada (ciclovias.js + highway=cycleway do grafo): × 0,85 (preferência leve)
  //   alagamento (alagamentos.js), só com a opção ligada E chovendo: × 30 nas quadras a menos de r metros do ponto
  const CICLO_F = 0.85, ALAG_F = 30;
  // distância (m) de p até o segmento a-b, tudo [lat,lon]
  const dSeg = (p, a, b) => Rotas.distSeg(p, a, b);
  // grade de ~110 m pra achar rápido os segmentos perto de um ponto
  function grade(segs) {
    const g = new Map(), k = (la, lo) => Math.floor(la * 900) + ':' + Math.floor(lo * 900);
    segs.forEach((s, i) => {
      const [a, b] = s, la0 = Math.min(a[0], b[0]), la1 = Math.max(a[0], b[0]), lo0 = Math.min(a[1], b[1]), lo1 = Math.max(a[1], b[1]);
      for (let x = Math.floor(la0 * 900); x <= Math.floor(la1 * 900); x++) for (let y = Math.floor(lo0 * 900); y <= Math.floor(lo1 * 900); y++) { const c = x + ':' + y; let l = g.get(c); if (!l) g.set(c, l = []); l.push(i); }
    });
    return { perto(p, raio) { const out = new Set(), d = Math.ceil(raio / 110); const x0 = Math.floor(p[0] * 900), y0 = Math.floor(p[1] * 900); for (let x = x0 - d; x <= x0 + d; x++) for (let y = y0 - d; y <= y0 + d; y++) for (const i of g.get(x + ':' + y) || []) out.add(i); return out; } };
  }
  let CICLO = null;
  function trechosCiclo() {
    if (CICLO) return CICLO;
    CICLO = new Set(); G.trechos.forEach((t, i) => { if (t.c === 0) CICLO.add(i); });
    const segs = [];
    for (const f of (self.CICLOVIAS && self.CICLOVIAS.features) || []) { const c = f.geometry.coordinates; for (let j = 1; j < c.length; j++) segs.push([[c[j - 1][1], c[j - 1][0]], [c[j][1], c[j][0]]]); }
    if (!segs.length) return CICLO;
    const gr = grade(segs);
    G.trechos.forEach((t, i) => {
      if (CICLO.has(i) || t.c >= 4) return;
      // a quadra conta se o meio de cada pedaço dela fica a menos de 14 m da ciclovia e na mesma direção (ciclofaixa pintada na rua)
      let ok = 0, n = 0;
      for (let j = 1; j < t.g.length; j++) {
        const a = t.g[j - 1], b = t.g[j], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], az = azim(a, b); n++;
        for (const s of gr.perto(m, 20)) { const [c, d] = segs[s]; if (dSeg(m, c, d) > 14) continue; const dif = Math.abs(((azim(c, d) - az + 540) % 360) - 180); if (dif < 30 || dif > 150) { ok++; break; } }
      }
      if (n && ok / n >= 0.6) CICLO.add(i);
    });
    return CICLO;
  }
  let ALAG = null;   // Map índice do trecho -> nome do ponto de alagamento
  function trechosAlag() {
    if (ALAG) return ALAG;
    ALAG = new Map(); const segs = [];
    for (const a of self.ALAGAMENTOS || []) { const ps = a.pts || []; if (ps.length === 1) segs.push([ps[0], ps[0], a]); for (let j = 1; j < ps.length; j++) segs.push([ps[j - 1], ps[j], a]); }
    if (!segs.length) return ALAG;
    const gr = grade(segs);
    G.trechos.forEach((t, i) => {
      for (const p of t.g) {
        for (const s of gr.perto(p, 200)) { const [c, d, a] = segs[s]; if (dSeg(p, c, d) <= a.r) { ALAG.set(i, a.nome); return; } }
      }
      // quadra comprida: confere também o meio de cada pedaço
      for (let j = 1; j < t.g.length; j++) { const m = [(t.g[j - 1][0] + t.g[j][0]) / 2, (t.g[j - 1][1] + t.g[j][1]) / 2]; for (const s of gr.perto(m, 200)) { const [c, d, a] = segs[s]; if (dSeg(m, c, d) <= a.r) { ALAG.set(i, a.nome); return; } } }
    });
    return ALAG;
  }
  // extra(alag) -> Map pro Rotas
  function extraBase(alag) {
    const ex = new Map();
    for (const i of trechosCiclo()) ex.set(i, CICLO_F);
    if (alag) for (const i of trechosAlag().keys()) ex.set(i, (ex.get(i) || 1) * ALAG_F);
    return ex;
  }
  // o que a rota tem de ciclovia (m) e por quais pontos de alagamento ela passa (nomes)
  function marcarRota(r) {
    const ci = trechosCiclo(), al = trechosAlag(); let m = 0; const nomes = new Set();
    for (const p of r.partes) { if (p.ti == null) continue; if (ci.has(p.ti)) m += p.m || 0; if (al.has(p.ti)) nomes.add(al.get(p.ti)); }
    r.cicloM = Math.round(m); r.alagamentos = [...nomes];
    return r;
  }

  // ---------- tempo agora e nas próximas horas (Open-Meteo: grátis, sem chave; a coordenada vai arredondada a ~1 km) ----------
  const WMO = c => c === 0 ? ['Céu limpo', 'sol'] : c <= 2 ? ['Poucas nuvens', 'solnuvem'] : c === 3 ? ['Nublado', 'nuvem'] : c <= 48 ? ['Neblina', 'nuvem'] : c <= 57 ? ['Garoa', 'chuva'] : c === 61 ? ['Chuva fraca', 'chuva'] : c === 63 ? ['Chuva', 'chuva'] : c <= 67 ? ['Chuva forte', 'chuva'] : c <= 77 ? ['Neve', 'nuvem'] : c === 80 ? ['Pancadas fracas', 'chuva'] : c <= 82 ? ['Pancadas de chuva', 'chuva'] : ['Trovoada', 'raio'];
  const intens = mmh => mmh < 0.1 ? '' : mmh < 2.5 ? 'fraca' : mmh < 7.6 ? 'moderada' : 'forte';
  let tempoCache = null, tempoPend = null;
  // tempo(p, forcar) -> Promise {temp, desc, icone, dia, chovendo, intens, mmh, prob, resumo, horas:[{hora, temp, prob, mm, icone}], quando} ou null sem internet
  async function tempo(p, forcar) {
    p = p || [-22.3249, -49.07];
    const ch = p[0].toFixed(2) + ',' + p[1].toFixed(2);
    if (!forcar && tempoCache && tempoCache.ch === ch && Date.now() - tempoCache.t < 10 * 6e4) return tempoCache.v;
    if (tempoPend && tempoPend.ch === ch) return tempoPend.pr;
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + p[0].toFixed(2) + '&longitude=' + p[1].toFixed(2) +
      '&current=temperature_2m,precipitation,weather_code,is_day&minutely_15=precipitation&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day' +
      '&forecast_hours=13&forecast_minutely_15=16&timezone=America%2FSao_Paulo';   // v6: a hora atual + as 12 próximas
    const pr = (async () => {
      try {
        const r = await fetch(u); if (!r.ok) return tempoCache ? tempoCache.v : null;
        const j = await r.json(), c = j.current || {}, h = j.hourly || {}, mq = j.minutely_15 || {};
        const agoraMm = Math.max(+c.precipitation || 0, (mq.precipitation || [])[0] || 0);   // mm nos 15 min de agora
        const mmh = agoraMm * 4, codigo = +c.weather_code || 0, [desc, ic] = WMO(codigo);
        const chovendo = mmh >= 0.2 || (codigo >= 51 && codigo <= 67) || codigo >= 80;
        const horas = (h.time || []).slice(1, 13).map((t, i) => { const k = i + 1, cod = h.weather_code[k]; return { hora: t.slice(11, 13) + 'h', temp: Math.round(h.temperature_2m[k]), prob: h.precipitation_probability[k], mm: h.precipitation[k], icone: WMO(cod)[1] === 'sol' && !h.is_day[k] ? 'lua' : WMO(cod)[1], desc: WMO(cod)[0] }; });
        // resumo de chuva: está chovendo? começa em quanto tempo? senão a maior chance das próximas 3 h
        let resumo = '';
        const mm15 = mq.precipitation || [], t15 = mq.time || [];
        if (chovendo) { let k = 0; while (k < mm15.length && mm15[k] >= 0.05) k++; resumo = (intens(mmh) ? 'Chuva ' + intens(mmh) : desc) + (k > 0 && k < mm15.length ? ' até ' + t15[k].slice(11, 16) : ' agora'); }
        else {
          const k = mm15.findIndex((v, i) => i > 0 && v >= 0.05);
          if (k > 0) resumo = 'Chuva em ' + k * 15 + ' min';
          else { const pm = Math.max(0, ...horas.slice(0, 3).map(x => x.prob || 0)); const hp = horas.slice(0, 3).find(x => x.prob === pm); resumo = pm >= 40 ? pm + '% de chance de chuva' + (hp ? ' às ' + hp.hora : '') : 'Sem chuva nas próximas 3 h'; }
        }
        const v = { temp: Math.round(c.temperature_2m), desc: chovendo && intens(mmh) ? 'Chuva ' + intens(mmh) : desc, icone: chovendo ? (codigo >= 95 ? 'raio' : 'chuva') : (ic === 'sol' && !c.is_day ? 'lua' : ic), dia: !!c.is_day,
          chovendo, intens: intens(mmh), mmh: +mmh.toFixed(1), prob: (h.precipitation_probability || [])[0], resumo, horas, quando: new Date() };
        tempoCache = { ch, t: Date.now(), v }; return v;
      } catch { return tempoCache ? tempoCache.v : null; } finally { tempoPend = null; }
    })();
    tempoPend = { ch, pr }; return pr;
  }
  const tempoUltimo = () => tempoCache ? tempoCache.v : null;

  let lo0 = 1e9, la0 = 1e9, lo1 = -1e9, la1 = -1e9;
  for (const p of G.pos) { if (p[0] < la0) la0 = p[0]; if (p[0] > la1) la1 = p[0]; if (p[1] < lo0) lo0 = p[1]; if (p[1] > lo1) lo1 = p[1]; }
  // ---------- narrador (30/11): voz mais natural e frases de GPS de verdade ----------
  // Escolhe a melhor voz em português do Brasil que o aparelho tiver (as "naturais"/"neurais" primeiro).
  let vozBoa = null;
  function escolherVoz() {
    try {
      const vs = speechSynthesis.getVoices().filter(v => /^pt[-_]BR/i.test(v.lang));
      const nota = v => (/natural|neural|enhanced|premium|siri/i.test(v.name) ? 8 : 0) + (/google/i.test(v.name) ? 5 : 0) + (/francisca|luciana|thalita|fernanda/i.test(v.name) ? 3 : 0) + (v.localService ? 1 : 0);
      vozBoa = vs.sort((a, b) => nota(b) - nota(a))[0] || null;
    } catch {}
  }
  try { escolherVoz(); speechSynthesis.addEventListener('voiceschanged', escolherVoz); } catch {}
  // falar(txt): entra na fila; falar(txt, true): interrompe o que estiver falando (instrução urgente)
  function falar(txt, urgente) {
    try {
      if (!txt) return; if (!vozBoa) escolherVoz();
      const u = new SpeechSynthesisUtterance(txt); u.lang = 'pt-BR'; if (vozBoa) u.voice = vozBoa; u.rate = 1.03; u.pitch = 1; u.volume = 1;
      const corta = (urgente && speechSynthesis.speaking) || speechSynthesis.pending;
      if (corta) { speechSynthesis.cancel(); setTimeout(() => { try { speechSynthesis.speak(u); } catch {} }, 70); }
      else speechSynthesis.speak(u);
      if (speechSynthesis.paused) speechSynthesis.resume();
    } catch {}
  }
  const dizDist = m => { if (m >= 950) { const k = Math.round(m / 100) / 10; return (k === 1 ? '1 quilômetro' : String(k).replace('.', ',') + ' quilômetros'); } return Math.max(50, Math.floor((m + 10) / 50) * 50) + ' metros'; };
  const naRua = r => !r ? '' : (/^(Rua|Avenida|Alameda|Travessa|Praça|Rodovia|Via|Viela|Estrada|Marginal|Servidão|Ciclovia|Passagem) /i.test(r) ? ' na ' : /^(Viaduto|Acesso|Corredor|Largo|Túnel|Trevo|Anel) /i.test(r) ? ' no ' : ' em ') + r;
  // narrador(): devolve { iniciar(nomeDestino), evento(e) } ; evento recebe o mesmo "e" do simular (ou do GPS) e devolve
  // { texto, urgente } quando tem algo a dizer, ou null. Cada curva é avisada em até 3 momentos: de longe, perto e na hora.
  function narrador() {
    let dito = new Map(), ultima = null, chegou = false;
    return {
      iniciar(nome) { dito = new Map(); ultima = null; chegou = false; return { texto: 'Vamos lá' + (nome ? ' até ' + nome : '') + '.', urgente: true }; },
      evento(e) {
        if (!e || !e.manobra) return null;
        if (e.chegou) { if (chegou) return null; chegou = true; return { texto: 'Você chegou ao seu destino.', urgente: true }; }
        const m = e.manobra, id = Math.round((e.andado + m.dist) / 5), d = m.dist, fim = m.icone === 'chegada';
        const tx = m.texto || 'Siga', novo = !dito.has(id), oque = fim ? 'seu destino' : tx.toLowerCase() + naRua(m.rua);
        if (novo) dito.set(id, d <= 70 ? 2 : 0);   // curva que já surge colada: pula o "em X metros" e fala só o "agora"
        let fase = 0, texto = '';
        if (d <= 35) { fase = 3; texto = fim ? 'Seu destino está logo à frente.' : 'Agora, ' + tx.toLowerCase() + naRua(m.rua) + '.'; }
        else if (d <= 130) { fase = 2; texto = fim ? 'Em ' + dizDist(d) + ', você chega ao seu destino.' : 'Em ' + dizDist(d) + ', ' + oque + '.'; }
        else if (d <= 450 && d > 220) { fase = 1; texto = fim ? 'Seu destino fica a ' + dizDist(d) + '.' : 'Em ' + dizDist(d) + ', ' + oque + '.'; }
        else if (novo && d >= 700) { ultima = id; return { texto: 'Siga em frente por ' + dizDist(d) + '.', urgente: false }; }
        if (!fase || fase <= (dito.get(id) || 0)) return null;
        ultima = id; dito.set(id, fase);
        return { texto, urgente: fase >= 2 };
      },
    };
  }

  self.Nucleo = { PARTIDA_DEMO: { nome: 'Bauru Shopping', p: [-22.34249, -49.04955] }, LIMITES: [[lo0, la0], [lo1, la1]], CENTRO: [-22.3249, -49.0700],
    buscar, buscarOnline, relatos, rotas, simular, seguir, localizar, favoritos, historico, horaDePico, estilo, coresAreas, linha, km, falar, narrador, zoomDe, azim,
    cofre, tempo, tempoUltimo, ruaPerto, bairroPerto, endereco, liberar() { ruasCache = null; } };
})();
