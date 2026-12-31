 
(function (raiz) {
  const KM_BATERIA = 45, KMH = 25;
  const metros = (a, b) => {
    const k = Math.PI / 180, dy = (b[0] - a[0]) * k, dx = (b[1] - a[1]) * k * Math.cos((a[0] + b[0]) / 2 * k);
    return Math.hypot(dx, dy) * 6371000;
  };

  function carregar(M) {
    const pos = M.nos.map(n => [n[0] / 1e5, n[1] / 1e5]);
    const alt = M.nos.map(n => n[2]);
    const trechos = M.arestas.map(([a, b, m, c, nome, mao, vel, evitar, meio, duvida]) => {
      const g = [pos[a]];
      for (let i = 0; i < meio.length; i += 2) g.push([meio[i] / 1e5, meio[i + 1] / 1e5]);
      g.push(pos[b]);
      return { a, b, m, c, nome: M.nomes[nome], mao, vel, evitar, duvida, g };
    });
     
    const C = M.correcoes || {}, bloq = new Set(C.bloq || []), penal = new Set(C.penal || []);
    const K = n => M.nos[n][0] + ',' + M.nos[n][1];
    const viz = pos.map(() => []);
    trechos.forEach((t, i) => {
      const ida = K(t.a) + '>' + K(t.b), volta = K(t.b) + '>' + K(t.a);
      t.ida = ida; t.volta = volta;
      if (penal.has(ida) || penal.has(volta)) t.penal = 20;
      if (t.mao >= 0 && !bloq.has(ida)) viz[t.a].push([t.b, i, 1]);
      if (t.mao <= 0 && !bloq.has(volta)) viz[t.b].push([t.a, i, -1]);
    });
     
    const CD = M.cidades || [], cidadeDe = p => { for (let i = 0; i < CD.length; i++) { const c = CD[i].caixa; if (p[0] >= c[0] && p[0] <= c[2] && p[1] >= c[1] && p[1] <= c[3]) return i + 1; } return 0; };
    const grupo = i => { for (let k = CD.length; k > 0; k--) if (i >= CD[k - 1].no) return k; return 0; };
    return { pos, alt, trechos, viz, cidadeDe, grupo, nomesCidade: ['Bauru', ...CD.map(c => c.nome)] };
  }

   
  function pesoMarcas(G, marcas) {
    const f = new Map();
    for (const mk of marcas || []) {
      if (mk.tipo === 'trechos') { for (const i of mk.ti) f.set(+i, 1000); continue; }    
      if (mk.tipo === 'sentido') { f.set(mk.k, 1e6); continue; }    
      G.trechos.forEach((t, i) => {
        if (!t.g.some((p, j) => j && distSeg(mk.p, t.g[j - 1], p) < 20)) return;
        if (mk.tipo === 'contramao') {  
          const az = rumoDe(t.g[0], t.g.at(-1)), d = Math.abs(((mk.rumo - az + 540) % 360) - 180);
          f.set(i + ':' + (d < 90 ? 1 : -1), 1e6); return;
        }
        f.set(i, Math.max(f.get(i) || 1, mk.tipo === 'interditado' ? 1000 : 2.5));
      });
    }
    return f;
  }
  const rumoDe = (a, b) => (Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI + 360) % 360;
  function distSeg(p, a, b) {
    const k = Math.cos(p[0] * Math.PI / 180), ax = (a[1] - p[1]) * k, ay = a[0] - p[0], bx = (b[1] - p[1]) * k, by = b[0] - p[0];
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l)) : 0;
    return Math.hypot(ax + t * dx, ay + t * dy) * 111320;
  }

   
  const FATOR = [60, 1, 1.25, 2.2, 4, 1.4, 3.5];
  function custo(G, t, sentido, op) {
    let f = t.c === 0 && op.ciclo ? op.ciclo : FATOR[t.c];
     
    if (t.evitar) f = op.semEvitar ? 2.2 : op.fugir || 30;    
    if (t.duvida) f = Math.max(f, 8);
    if (t.penal) f *= t.penal;
    if (t.vel > 40) f = Math.max(f, op.fugir && op.fugir < 2 ? 1.5 : t.vel >= 60 ? 6 : 3);
     
    if (!t.nome && !(t.c === 0 && op.ciclo) && op.livre && metros(t.g[0], op.livre[0]) > 400 && metros(t.g[0], op.livre[1]) > 400) f *= 6;
    if (op.pico && t.c >= 2 && t.c <= 4) f *= 1.3;
    const sobe = (G.alt[t.b] - G.alt[t.a]) * sentido, grau = sobe / Math.max(t.m, 40);
    if (grau > 0.03) f *= 1 + (grau - 0.03) * (op.teto ? 30 : op.garupa ? 60 : 12) + ((op.garupa || op.teto) && grau > 0.07 ? 3 : 0);
    if (op.teto && grau > op.teto) f *= 1 + (grau - op.teto) * 1500;    
    return t.m * f * (op.marcas.get(+t.i) || 1) * (op.marcas.get(t.i + ':' + sentido) || 1) * ((op.extra && op.extra.get(+t.i)) || 1);
  }

  function noMaisPerto(G, p) {
    let m = 1e18, r = -1;
    for (let i = 0; i < G.pos.length; i++) {
      const d = (G.pos[i][0] - p[0]) ** 2 + ((G.pos[i][1] - p[1]) * 0.925) ** 2;
      if (d < m && G.viz[i].length) { m = d; r = i; }
    }
    return r;
  }

   
   
   
  const soCiclo = (G, i) => G.viz[i].every(([, k]) => G.trechos[k].c === 0);
  function nosPerto(G, p, k) {
    const lista = [], cid = G.cidadeDe(p);
    for (let i = 0; i < G.pos.length; i++) {
      if (!G.viz[i].length || G.grupo(i) !== cid || soCiclo(G, i)) continue;
      const d = (G.pos[i][0] - p[0]) ** 2 + ((G.pos[i][1] - p[1]) * 0.925) ** 2;
      if (lista.length < k || d < lista[lista.length - 1][0]) { lista.push([d, i]); lista.sort((a, b) => a[0] - b[0]); if (lista.length > k) lista.pop(); }
    }
    const lim = (400 / 111000) ** 2;
    return lista.filter((x, j) => j === 0 || x[0] < lim).map(x => x[1]);
  }

  function caminho(G, ini, fim, o) {
    const g = new Float64Array(G.pos.length).fill(Infinity), veio = new Array(G.pos.length), fechado = new Uint8Array(G.pos.length);
    const heap = [];
    const poe = (f, n) => { let i = heap.push([f, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p; } heap[i] = [f, n]; };
    const tira = () => {
      const topo = heap[0], u = heap.pop();
      if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= u[0]) break; heap[i] = heap[c]; i = c; } heap[i] = u; }
      return topo;
    };
    g[ini] = 0; poe(0, ini);
    while (heap.length) {
      const n = tira()[1];
      if (n === fim) break;
      if (fechado[n]) continue;
      fechado[n] = 1;
      for (const [v, i, s] of G.viz[n]) {
        const t = G.trechos[i]; t.i = i;
        const c = g[n] + custo(G, t, s, o);
        if (c < g[v]) { g[v] = c; veio[v] = [n, i, s]; poe(c + 0.9 * metros(G.pos[v], G.pos[fim]), v); }
      }
    }
    if (g[fim] === Infinity) return null;
    const passos = [];
    for (let n = fim; n !== ini; n = veio[n][0]) passos.unshift(veio[n]);
    return { custo: g[fim], passos };
  }

   
  function rota(G, de, para, op = {}) {
    const o = { garupa: !!op.garupa, pico: !!op.pico, marcas: pesoMarcas(G, op.marcas), extra: op.extra, livre: [de, para], teto: op.teto || 0, fugir: op.fugir || 0, ciclo: op.ciclo || 0 };
    const inis = nosPerto(G, de, 8);
    for (const ini of inis) { const r = rotaDe(G, ini, para, op, o); if (r) return r; }
    return null;
  }
  function rotaDe(G, ini, para, op, o) {
    if (op.rua) {
      let melhor = null;
      G.trechos.forEach((t, i) => {
        if (t.nome !== op.rua) return;
        for (let j = 1; j < t.g.length; j++) { const d = distSeg(para, t.g[j - 1], t.g[j]); if (!melhor || d < melhor.d) melhor = { t, i, j, d }; }
      });
      if (melhor && melhor.d < 120) {
        const { t, i, j } = melhor, A = t.g[j - 1], B = t.g[j];
        const k = Math.cos(A[0] * Math.PI / 180), vx = (B[1] - A[1]) * k, vy = B[0] - A[0], wx = (para[1] - A[1]) * k, wy = para[0] - A[0];
        const f = Math.max(0, Math.min(1, (vx * wx + vy * wy) / ((vx * vx + vy * vy) || 1)));
        const P = [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
        const opcoes = [];
        if (G.viz[t.a].some(([v, ii]) => ii === i)) opcoes.push({ entra: t.a, geo: [...t.g.slice(0, j), P] });
        if (G.viz[t.b].some(([v, ii]) => ii === i)) opcoes.push({ entra: t.b, geo: [...t.g.slice(j).reverse(), P] });
        let fim = null;
        for (const x of opcoes) {
          const c = x.entra === ini ? { custo: 0, passos: [] } : caminho(G, ini, x.entra, o);
          if (!c) continue;
          let m = 0; for (let q = 1; q < x.geo.length; q++) m += metros(x.geo[q - 1], x.geo[q]);
          if (!fim || c.custo + m < fim.total) fim = { total: c.custo + m, c, x, m };
        }
        if (fim) {
          const r = resumo(G, semZigue(G, semVoltas(G, fim.c.passos, o), o));
          const ultimo = fim.x.geo;
          for (let q = r.linha.length ? 1 : 0; q < ultimo.length; q++) r.linha.push(ultimo[q]);
          r.partes.push({ g: ultimo, ruim: !!t.evitar, subida: false, nome: t.nome, m: fim.m, ti: i });
          r.m += fim.m; r.min = Math.round(r.m / 1000 / KMH * 60); r.cargas = r.m / 1000 / KM_BATERIA;
          return r;
        }
      }
    }
    for (const fim of nosPerto(G, para, 4)) { const c = caminho(G, ini, fim, o); if (c) return resumo(G, semZigue(G, semVoltas(G, c.passos, o), o)); }
    return null;
  }

   
   
   
   
  function semVoltas(G, passos, o) {
    if (!passos || passos.length < 3) return passos;
    const pode = (t, i, s) => !t.evitar && !t.duvida && !(t.vel > 40) && !!t.nome && !(o.marcas && ((o.marcas.get(i + ':' + s) || 0) >= 1e6 || (o.marcas.get(+i) || 0) >= 1000)) && !(o.extra && (o.extra.get(+i) || 0) >= 5e4);    
    const curto = (ini, fim, lim) => {
      const d = new Map([[ini, 0]]), veio = new Map(), h = [[0, ini]];
      while (h.length) {
        let k = 0; for (let q = 1; q < h.length; q++) if (h[q][0] < h[k][0]) k = q;
        const [c, n] = h[k]; h[k] = h[h.length - 1]; h.pop();
        if (n === fim) break;
        if (c > lim) return null;
        if (c > d.get(n)) continue;
        for (const [v, i, s] of G.viz[n]) {
          const t = G.trechos[i]; if (!pode(t, i, s)) continue;
          if (o.teto && (G.alt[v] - G.alt[n]) / Math.max(t.m, 40) > o.teto) continue;
          const nc = c + t.m; if (nc < (d.has(v) ? d.get(v) : Infinity)) { d.set(v, nc); veio.set(v, [n, i, s]); h.push([nc, v]); }
        }
      }
      if (!d.has(fim) || d.get(fim) > lim) return null;
      const ps = []; for (let n = fim; n !== ini; n = veio.get(n)[0]) ps.unshift(veio.get(n));
      return { m: d.get(fim), passos: ps };
    };
    for (let volta = 0; volta < 20; volta++) {
      const nos = [passos[0][0]], acc = [0];
      for (const [, i, s] of passos) { const t = G.trechos[i]; nos.push(s > 0 ? t.b : t.a); acc.push(acc[acc.length - 1] + t.m); }
      let troca = null;
      for (let a = 0; a < nos.length && !troca; a++) for (let b = a + 2; b < nos.length && acc[b] - acc[a] < 900; b++) {
        const dr = acc[b] - acc[a]; if (dr < 150) continue;
        const c = curto(nos[a], nos[b], dr * 0.55);
        if (c && dr - c.m >= 100) { troca = { a, b, c }; break; }
      }
      if (!troca) break;
      passos = [...passos.slice(0, troca.a), ...troca.c.passos, ...passos.slice(troca.b)];
    }
    return passos;
  }

   
   
  function semZigue(G, passos, o) {
    if (!passos || passos.length < 3) return passos;
    const nome = x => G.trechos[x[1]].nome, grau = (i, s) => { const t = G.trechos[i]; return (G.alt[s > 0 ? t.b : t.a] - G.alt[s > 0 ? t.a : t.b]) / Math.max(t.m, 40); };
    const pode = (t, i, s) => t.c !== 0 && !t.evitar && !t.duvida && !t.penal && !(t.vel > 40) && ((o.marcas && Math.max(o.marcas.get(i + ':' + s) || 1, o.marcas.get(+i) || 1)) || 1) <= 1 && ((o.extra && o.extra.get(+i)) || 1) <= 1.3;
    const reto = (rua, ini, fim, lim) => {
      const d = new Map([[ini, 0]]), veio = new Map(), h = [[0, ini]];
      while (h.length) {
        let k = 0; for (let q = 1; q < h.length; q++) if (h[q][0] < h[k][0]) k = q;
        const [c, u] = h.splice(k, 1)[0]; if (u === fim) break; if (c > d.get(u)) continue;
        for (const [v, i, s] of G.viz[u]) { const t = G.trechos[i]; if (t.nome !== rua || !pode(t, i, s)) continue; const nc = c + t.m; if (nc <= lim && nc < (d.has(v) ? d.get(v) : Infinity)) { d.set(v, nc); veio.set(v, [u, i, s]); h.push([nc, v]); } }
      }
      if (!d.has(fim)) return null;
      const ps = []; for (let u = fim; u !== ini; u = veio.get(u)[0]) ps.unshift(veio.get(u)); return ps;
    };
    for (let volta = 0; volta < 20; volta++) {
      let troca = null;
      for (let a = 0; a < passos.length - 2 && !troca; a++) {
        const rua = nome(passos[a]); if (!rua || nome(passos[a + 1]) === rua) continue;
        let m = 0, pior = 0;
        for (let b = a + 1; b < passos.length && m < 2500; b++) {
          if (nome(passos[b]) === rua) { const ps = reto(rua, passos[a + 1][0], passos[b][0], m * 1.05); if (ps && ps.length && Math.max(...ps.map(x => grau(x[1], x[2]))) <= Math.max(pior, o.teto || (o.garupa ? 0.08 : 0.12))) troca = { a, b, ps }; break; }
          m += G.trechos[passos[b][1]].m; pior = Math.max(pior, grau(passos[b][1], passos[b][2]));
        }
      }
      if (!troca) break;
      passos = [...passos.slice(0, troca.a + 1), ...troca.ps, ...passos.slice(troca.b)];
    }
    return passos;
  }

  function resumo(G, passos) {
    const linha = [], partes = [], evitadas = {}, rapidas = {}, subidas = [], duvidas = {};
    let m = 0, ganho = 0, sub = null;
    for (const [de, i, s] of passos) {
      const t = G.trechos[i], g = s > 0 ? t.g : [...t.g].reverse();
      const ruim = t.evitar || t.vel > 40 || t.c === 4;
      const ate = s > 0 ? t.b : t.a, d = G.alt[ate] - G.alt[de], grau = d / Math.max(t.m, 40);
      for (let j = linha.length ? 1 : 0; j < g.length; j++) linha.push(g[j]);
      partes.push({ g, ruim: !!ruim, subida: grau >= 0.06, nome: t.nome, m: t.m, ti: i, s });
      m += t.m; if (d > 0) ganho += d;
      if (t.duvida) duvidas[t.nome || 'rua sem nome'] = (duvidas[t.nome || 'rua sem nome'] || 0) + t.m;
      if (ruim) { const k = t.nome || 'via sem nome'; (t.evitar ? evitadas : rapidas)[k] = ((t.evitar ? evitadas : rapidas)[k] || 0) + t.m; }
      if (grau >= 0.06) {
        if (!sub) subidas.push(sub = { rua: t.nome || 'rua sem nome', m: 0, sobe: 0 });
        sub.m += t.m; sub.sobe += d;
      } else sub = null;
    }
    return {
      linha, partes, m, ganho: Math.round(ganho), min: Math.round(m / 1000 / KMH * 60), evitadas, rapidas, duvidas,
      subidas: subidas.filter(s => s.m >= 60).map(s => ({ rua: s.rua, m: s.m, grau: Math.round(s.sobe / s.m * 100) })),
      cargas: m / 1000 / KM_BATERIA,
    };
  }

   
   
  function alternativas(G, de, para, op = {}, base, n = 3) {
    base = base || rota(G, de, para, op); if (!base) return [];
     
    const lista = [base], extra = new Map(op.extra || []), ids = r => r.partes.filter(p => p.ti != null).map(p => p.ti);
    for (let k = 0; k < 7 && lista.length < n; k++) {
      for (const r of lista) for (const i of ids(r)) extra.set(i, (extra.get(i) || 1) * 1.6);
      const r = rota(G, de, para, { ...op, extra }); if (!r) break;
      const s = new Set(ids(r));
      const parecida = lista.some(o => { const a = ids(o); return a.filter(x => s.has(x)).length / Math.max(a.length, s.size, 1) > 0.75; });
      if (!parecida && r.m <= base.m * 1.45) lista.push(r);
    }
     
    if (!op.semEvitar && Object.keys(base.evitadas || {}).length === 0) {
      const d = rota(G, de, para, { ...op, extra: new Map(op.extra || []), semEvitar: true });
      if (d && d.m < base.m * 0.97) {
        const s = new Set(ids(d));
        if (!lista.some(o => { const a = ids(o); return a.filter(x => s.has(x)).length / Math.max(a.length, s.size, 1) > 0.75; })) {
          d.direta = true; if (lista.length >= n) lista.pop(); lista.push(d);
        }
      }
    }
    return lista.slice(1);
  }
   
  function porPontos(G, pts, op = {}) {
    let tudo = null;
    for (let i = 1; i < pts.length; i++) {
      const r = rota(G, pts[i - 1], pts[i], i === pts.length - 1 ? op : { ...op, rua: undefined }); if (!r) return null;
      if (!tudo) { tudo = r; continue; }
      for (let q = 1; q < r.linha.length; q++) tudo.linha.push(r.linha[q]);
      tudo.partes.push(...r.partes); tudo.m += r.m; tudo.ganho += r.ganho; tudo.subidas.push(...r.subidas);
      for (const k of ['evitadas', 'rapidas', 'duvidas']) for (const [n, m] of Object.entries(r[k])) tudo[k][n] = (tudo[k][n] || 0) + m;
    }
    tudo.min = Math.round(tudo.m / 1000 / KMH * 60); tudo.cargas = tudo.m / 1000 / KM_BATERIA;
    return tudo;
  }

  const api = { carregar, rota, alternativas, porPontos, metros, distSeg, KM_BATERIA };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Rotas = api;
})(this);
