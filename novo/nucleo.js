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
//   v7 (01/12): narrador por TEMPO quando e.vel existe (mín. 12 km/h no cálculo): de longe ~20–30 s, perto ~8–12 s, "Agora" ~4,3 s
//                (3,5 s + 0,8 s de latência da fala). Sem e.vel volta pras distâncias. Curvas a < 40 m: "Vire à direita e logo depois à esquerda".
//   v7: o "manobra" do cb (simular/seguir) também traz s (metros da manobra na rota) e, se a seguinte vem a < 40 m, logo:'esquerda'|'direita'.
//       simular() agora informa vel (km/h da simulação).
//   v7: Nucleo.pontoEm(rota, s) -> [lat,lon] a s metros da rota;  Nucleo.rumoEm(rota, s) -> rumo da linha ali;  Nucleo.manobraEm(rota, s)
//   v7 perigos: toda rota traz r.perigos = [{id, s, tipo, nivel:1|2|3, texto, rua, comprimento?, chuva?, voce?, p:[lat,lon], linha?:[[lon,lat]...]}]
//        tipo: 'buraco'|'cratera'|'lombada-ruim'|'desnivel' (pontos de perigos.js, e os buracos que VOCÊ marcou nos últimos 30 dias)
//              'esburacada'|'terra'|'paralelepipedo'|'cascalho' (rua ruim de perigos.js que coincide com a rota por >= 40 m: s = início, comprimento)
//              'alagamento' (alagamentos.js; chuva:true = só avise quando estiver chovendo)
//        Nucleo.perigosRota(rota) recalcula (ex.: depois de um relato novo). Nucleo.falaPerigo(perigo, dist) -> frase pra voz.
//        Roteador: rua ruim nível 3 ou terra ×1,6; nível 2 ×1,25; nível 1 e pontos não mudam a rota.
//   v7b: itens do perigos.js com `ate` vencido somem; `data` vira p.data (pra "relatado em nov/26").
//        Nucleo.perigoAcao(perigo, 'confirmado'|'consertado', p) grava o relato (com o id do perigo) e:
//          confirmado = renova a validade NESTE aparelho por 3 meses; consertado = esconde o perigo neste aparelho.
//        Alagamento no roteador: ×6 (era ×30); se o desvio passar de 1,6× a rota normal, a normal vira a 1ª
//          (r.passaAlag = true, r.rotulo 'Recomendado') e a desviada fica como alternativa ('Desvia da água').
//        narrador().evento(e): o modo por TEMPO só vale com e.porTempo = true; sem isso, distâncias de antes.
//        Nucleo.bateria: perfil, leitura da bateria, previsão de gasto (ida e volta) e aprendizado do consumo. Tudo no aparelho.
//        r.perda = metros de descida da rota (vira a subida da volta).
//   v7c: r.rampas = [{s0, s1, grau(%), sobe(m)}] trechos com 4% ou mais (pra pintar a rota); r.perigos também traz tipo 'subida'
//        (rampa de 6%+ e 60 m+: aviso antes, voz animada; não aparece no resumo de perigos). Nucleo.rampasGeo(r) -> GeoJSON (k: 'a' 4–6%, 'b' 6–9%, 'c' >9%).
//        bateria.base(): autonomia por faixas (v54), sempre medida pelo ODO; sem registro usa a estimativa do modelo;
//        devolve autonomia, pm (o "±"), lo/hi (faixa 16%–84%), conf (0–100), margem (true = conta 10% a menos), fonte ('inicial'|'misturada'|'medida').
(function () {
  'use strict';
  const M = self.MAPA, G = Rotas.carregar(M);
  // 01/12 (v6): apóstrofo some ("McDonald's" = "mcdonalds")
  const sem = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`´]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const LAT0 = -22.33, KY = 111320, KX = KY * Math.cos(LAT0 * Math.PI / 180);
  const azim = (a, b) => (Math.atan2((b[1] - a[1]) * KX, (b[0] - a[0]) * KY) * 180 / Math.PI + 360) % 360;
  const km = m => { m = Math.round((+m || 0) / 10) * 10; return m >= 1000 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, m) + ' m'; };
  const curto = n => (n || '').replace(/^Rua /, 'R. ').replace(/^Avenida /, 'Av. ').replace(/^Alameda /, 'Al. ');

  // v64: cidade do ponto ('Bauru', 'Agudos') e a cidade em que a pessoa está (a tela avisa com Nucleo.estou(p))
  const cidadeNome = p => G.nomesCidade[G.cidadeDe(p)];
  let cidAtual = 0;
  const estou = p => { if (p) cidAtual = G.cidadeDe(p); return G.nomesCidade[cidAtual]; };

  // ---------- busca: lugares públicos + ruas (01/12: mais lugares, tolera erro de digitação, aceita coordenada e link do Maps) ----------
  const LUG = (M.lugares || []).filter(x => !/^C&C Casa/.test(x[0])).map(([n, la, lo, rua]) => ({ nome: n, sub: rua || 'Bauru', p: [la / 1e5, lo / 1e5], k: sem(n), tipo: 'lugar', cid: 0 }));
  // lugares.js (opcional): todo lugar com nome do OpenStreetMap em Bauru (prédios, lojas, praças, bairros...)
  for (const [n, la, lo, t, end] of (self.LUGARES_EXTRA || [])) {
    const p = [la / 1e5, lo / 1e5], k = sem(n);
    if (!LUG.some(x => x.k === k && Rotas.metros(x.p, p) < 150)) LUG.push({ nome: n, sub: [end, t, G.cidadeDe(p) ? cidadeNome(p) : ''].filter(Boolean).join(' · ') || 'Bauru', p, k, cid: G.cidadeDe(p), tipo: t === 'Bairro' ? 'bairro' : 'lugar' });   // v18: endereço do OSM quando tem
  }
  // v15 (03/12, Bruno): PONTOS DE REFERÊNCIA que o OpenStreetMap não tem (ou tem com outro nome) + apelidos do jeito que a gente fala.
  // Quem digita um apelido (ou o começo dele) vê o ponto em PRIMEIRO. Endereço de fonte pública; coordenada aproximada (não conferida no local).
  const REFERENCIAS = [
    { nome: 'Panda Scooter Elétrica', sub: 'R. Marcondes Salgado, 9-60 · Vila Antarctica', p: [-22.31738, -49.06722],   // v20 (03/12, Bruno: "pega a rua paralela"): pin conferido no Google Maps
      al: ['panda', 'panda scooter', 'panda scooters', 'panda scooter eletrica'] },   // compliance: só apelido com a marca (busca genérica não favorece uma loja)
    { nome: 'Seo Espeto Bar', sub: 'R. Dionísio de Aguiar, 5-6 · Jardim Auri Verde (Contorno)', p: [-22.33380, -49.04517],   // v20 (03/12, Bruno não achava): pin conferido no Google Maps
      al: ['seo espeto', 'seu espeto', 'seo espeto bar', 'espeto contorno', 'espetinho contorno'] },
    { nome: 'Assaí Atacadista', sub: 'Av. Nações Unidas', p: [-22.31625, -49.06807],                             // perto do Boulevard (OpenStreetMap)
      al: ['assai', 'acai', 'acai mercado', 'assai mercado', 'acai atacadista', 'assai atacadista'] },
  ].map(r => ({ nome: r.nome, sub: r.sub, p: r.p, k: sem(r.nome), tipo: 'lugar', al: r.al.map(sem), ref: true }));
  for (const r of REFERENCIAS) {   // o ponto curado substitui o igual do mapa (ex.: "Assaí" do OSM a 10 m)
    for (let i = LUG.length - 1; i >= 0; i--) if (Rotas.metros(LUG[i].p, r.p) < 120 && (r.al.includes(LUG[i].k) || LUG[i].k === r.k)) LUG.splice(i, 1);
    LUG.push(r);
  }
  const refDe = q => REFERENCIAS.filter(r => q.length >= 3 && r.al.some(a => a.startsWith(q) || (q.startsWith(a) && a.length >= 4)));
  const porRua = new Map();
  for (const t of G.trechos) { if (!t.nome) continue; const c = G.grupo(t.a), ch = t.nome + '|' + c; let r = porRua.get(ch); if (!r) porRua.set(ch, r = { nome: t.nome, c, pts: [] }); r.pts.push(t.g[t.g.length >> 1]); }
  const RUAS = [...porRua.values()].map(({ nome, c, pts }) => ({ nome, sub: 'Rua em ' + G.nomesCidade[c], p: pts[pts.length >> 1], k: sem(nome), tipo: 'rua', cid: c }));
  for (const x of LUG) { x.w = x.k.split(' '); x.c = x.k.replace(/[^a-z0-9]/g, ''); } for (const x of RUAS) { x.w = x.k.split(' '); x.c = x.k.replace(/[^a-z0-9]/g, ''); }
  // palavras que a pessoa digita mas que muitas vezes não estão no nome do mapa
  const GENERICAS = new Set(['edificio', 'ed', 'predio', 'condominio', 'cond', 'residencial', 'res', 'conjunto', 'loja', 'rua', 'r', 'avenida', 'av', 'alameda', 'al', 'de', 'da', 'do', 'das', 'dos', 'e', 'o', 'a', 'em', 'no', 'na', 'bauru', 'agudos']);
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
    let q = sem(texto); if (q.length < 2) return [];
    // v64: "treze de maio agudos" = só em Agudos. Sem dizer a cidade: primeiro a cidade em que a pessoa está, depois até 2 da outra
    const pediu = G.nomesCidade.findIndex((n, i) => i > 0 && q.endsWith(' ' + sem(n)));
    if (pediu > 0) q = q.slice(0, -sem(G.nomesCidade[pediu]).length).replace(/[\s,-]+(em)?[\s,-]*$/, '');
    let toks = q.split(' ').filter(Boolean);
    const limpa = r => r.map(({ nome, sub, p, tipo }) => ({ nome, sub, p, tipo }));
    let lug = acha(LUG, q, toks), ruas = acha(RUAS, q, toks);
    // nada? tenta sem as palavras genéricas ("edificio cravina" -> "cravina")
    if (!lug.length && !ruas.length) { const t2 = toks.filter(t => !GENERICAS.has(t)); if (t2.length && t2.length < toks.length) { lug = acha(LUG, t2.join(' '), t2); ruas = acha(RUAS, t2.join(' '), t2); } }
    const refs = refDe(q); lug = [...refs, ...lug.filter(x => !refs.includes(x))];   // ponto de referência pelo apelido vem primeiro
    const so = (l, c) => l.filter(x => (x.cid || 0) === c), aqui = pediu > 0 ? pediu : cidAtual;
    const casa = [...so(lug, aqui).slice(0, 6), ...so(ruas, aqui).slice(0, 5)].slice(0, 9);
    if (pediu > 0) return limpa(casa);
    const la = l => l.filter(x => (x.cid || 0) !== aqui), outra = [...la(ruas).slice(0, 1), ...la(lug).slice(0, 2)].slice(0, casa.length ? 2 : 6);
    return limpa([...casa, ...outra]);
  }
  // buscarOnline(texto) -> Promise de [{nome, sub, p, tipo:'online'}] : procura na internet (Photon, grátis, sem chave, dados do OpenStreetMap)
  // endereço com número e lugares que não estão no mapa embutido. Use quando buscar() achar pouco. Sem internet devolve [].
  let pedidoOnline = 0;
  const emAgudos = q => G.nomesCidade.length > 1 && (/\bagudos\b/i.test(q) || (cidAtual === 1 && !/\bbauru\b/i.test(q)));   // v64
  async function buscarOnline(texto) {
    const q = String(texto || '').trim(); if (q.length < 4) return [];
    const meu = ++pedidoOnline;
    try {
      const u = 'https://photon.komoot.io/api/?q=' + encodeURIComponent(emAgudos(q) && /agudos/i.test(q) ? q : q + (emAgudos(q) ? ' Agudos' : ' Bauru')) + (emAgudos(q) ? '&lat=-22.47&lon=-48.987' : '&lat=-22.3249&lon=-49.07') + '&limit=8&bbox=' + [lo0, la0, lo1, la1].map(v => v.toFixed(3)).join(',');
      const r = await fetch(u); if (!r.ok || meu !== pedidoOnline) return [];
      const j = await r.json(), vistos = new Set(), out = [];
      for (const f of j.features || []) {
        const c = f.geometry && f.geometry.coordinates, pr = f.properties || {}; if (!c) continue;
        const p = [c[1], c[0]]; if (p[0] < la0 || p[0] > la1 || p[1] < lo0 || p[1] > lo1) continue;
        if (REFERENCIAS.some(r => Rotas.metros(r.p, p) < 150 && r.al.includes(sem(pr.name || '')))) continue;   // v15: o ponto curado já aparece (sem "Assaí" repetido)
        const rua = [pr.street, pr.housenumber].filter(Boolean).join(', '), nome = pr.name || rua; if (!nome) continue; if (/^C&C Casa/.test(nome)) continue;   // v70: fechou, no prédio agora é a Leroy
        const sub = [pr.name ? rua : '', pr.district || pr.suburb || '', pr.city || ''].filter(Boolean).join(' · ') || 'Bauru', ch = sem(nome) + '|' + p[0].toFixed(3) + p[1].toFixed(3);
        // rua/num/bairro crus (v6): a tela monta "R. Tal, 123 · Bairro · 2,4 km"
        if (vistos.has(ch)) continue; vistos.add(ch); out.push({ nome, sub, p, tipo: 'online', rua: pr.street || '', num: pr.housenumber || '', bairro: pr.district || pr.suburb || pr.locality || '' });
      }
      // v16: o Photon achou pouco (loja, prédio, mercado que o OpenStreetMap não tem) -> pergunta pro Google Places
      // v18: também quando nada do Photon tem todas as palavras (ex.: "edificio cravino" voltava 6 prédios errados)
      const toks = sem(q).split(/\s+/).filter(t => t.length >= 3 && !GENERICAS.has(t));
      const exato = toks.length && out.some(x => { const n = sem(x.nome + ' ' + x.sub); return toks.every(t => n.includes(t)); });
      const ultima = sem(q).split(/\s+/).pop() || '';   // v18 (ciber): palavra ainda sendo digitada ("crav") não gasta a cota do Google
      if (GOOGLE_LIGADO && ultima.length >= 4 && (out.length < 3 || (toks.length && !exato)) && meu === pedidoOnline) {
        const doG = [];
        for (const g of await buscarGoogle(q)) {
          if (meu !== pedidoOnline) break;
          if (out.some(x => sem(x.nome) === sem(g.nome) && Rotas.metros(x.p, g.p) < 150)) continue;
          if (REFERENCIAS.some(r => Rotas.metros(r.p, g.p) < 150 && (r.al.includes(sem(g.nome)) || r.k === sem(g.nome)))) continue;
          doG.push(g);
        }
        // v18 (QA): se o Photon só trouxe "parecidos", o Google vem na frente (senão o corte em 6 jogava ele fora)
        if (!exato) out.unshift(...doG); else out.push(...doG);
      }
      return out.slice(0, 6);
    } catch { return []; }
  }
  // buscarGoogle(texto) -> Promise [{nome, sub, p, tipo:'online'}] (v16). Google Places "Text Search" (New), só nome + endereço + ponto
  // (faixa Pro: 5.000 grátis/mês; o projeto tem teto de 100/dia no Google Cloud). A chave é restrita aos 2 sites do Volt e só à Places API.
  // Aqui ainda: no máximo 25 por aparelho por dia, mesma busca não repete (cache) e sem chave (PC/artefato) não faz nada.
  // Atenção (03/12, compliance): os termos do Google proíbem resultado do Places em mapa que não é Google (Service Terms 15.2). O Bruno decidiu ligar assumindo o risco.
  const GOOGLE_LIGADO = true;   // 03/12 ~21h: Bruno no chat: "Liga Google, assumo risco"
  const cacheG = new Map(), TETO_G = 25;
  // v27 (11/12): sem chave no site. Quem fala com o Google é o Worker volt-busca (Cloudflare), que guarda a chave como segredo.
  const BUSCA_PROXY = 'https://volt-busca.balestracorporation.workers.dev/busca';
  async function buscarGoogle(q) {
    if (!/^https?:$/.test(location.protocol)) return [];   // arquivo local/artefato: não chama
    const k = sem(q).replace(/[^a-z0-9]/g, '') + (emAgudos(q) ? '|agudos' : ''); if (k.length < 4) return [];
    if (cacheG.has(k)) return cacheG.get(k);
    const hoje = new Date().toLocaleDateString('sv-SE');   // dia local (em UTC virava às 21h)
    let c = { d: hoje, n: 0 };
    try { const s = JSON.parse(localStorage.getItem('volt-google-dia') || 'null'); if (s && s.d === hoje) c = s; } catch {}
    if (c.n >= TETO_G) return [];
    c.n++; try { localStorage.setItem('volt-google-dia', JSON.stringify(c)); } catch {}
    try {
      const r = await fetch(BUSCA_PROXY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(emAgudos(q) ? { q, c: 'agudos' } : { q }) });
      if (!r.ok) { cacheG.set(k, []); return []; }   // recusou: não tenta de novo o mesmo texto nesta sessão
      const j = await r.json(), out = [];
      for (const pl of j.r || []) {
        const nome = pl.nome; if (!nome || !Number.isFinite(pl.lat) || !Number.isFinite(pl.lng)) continue;
        const p = [pl.lat, pl.lng]; if (p[0] < la0 || p[0] > la1 || p[1] < lo0 || p[1] > lo1) continue;
        const end = String(pl.end || '').replace(/, Bauru - SP.*$/, '').replace(/, Agudos - SP.*$/, ' · Agudos').replace(/, \d{5}-\d{3}.*$/, '');
        const m = end.match(/^([^,]+),\s*([\d-]+[A-Za-z]?)\s*(?:-\s*([^,]+))?/);
        out.push({ nome, sub: end || 'Bauru', p, tipo: 'online', fonte: 'google', rua: m ? m[1] : '', num: m ? m[2] : '', bairro: m && m[3] ? m[3].trim() : '' });
      }
      cacheG.set(k, out); return out;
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
        vel: extra.vel != null ? Math.round(extra.vel) : null, destino: extra.destino || '', rumo: extra.rumo != null ? Math.round(extra.rumo) : null };
      if (extra.perigo) reg.perigo = String(extra.perigo);   // v7b: confirmado / consertado de um perigo (id)
      const v = lerR(); v.unshift(reg); try { localStorage.setItem(CHR, JSON.stringify(v.slice(0, 500))); } catch {}
      return reg;
    },
    listar: tipo => lerR().filter(r => !tipo || r.tipo === tipo),
    // v38b (Bruno 15/12, igual ao Waze): no alerta, "Ainda está lá" renova o aviso e "Não está mais" tira ele da rota e dos alertas.
    responder(quando, tipo, ainda) {
      const v = lerR(), r = v.find(x => x.quando === quando && x.tipo === tipo); if (!r) return null;
      const agora = new Date().toISOString();
      if (ainda) { r.confirmadoEm = agora; delete r.resolvido; } else r.resolvido = agora;
      try { localStorage.setItem(CHR, JSON.stringify(v)); } catch {}
      return relatos.registrar(ainda ? 'confirmado' : 'consertado', r.p, { perigo: 'voce:' + r.tipo + ':' + r.quando });
    },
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
    try { perigosRota(r); } catch { r.perigos = []; }
    try { const a0 = altEm(l[0]), a1 = altEm(l.at(-1)); r.perda = a0 != null && a1 != null ? Math.max(0, Math.round((r.ganho || 0) - (a1 - a0))) : Math.round(r.ganho || 0); } catch { r.perda = Math.round(r.ganho || 0); }
    return r;
  }
  // altitude do nó do mapa mais perto do ponto (null se o mapa não tiver altitude)
  function altEm(p) {
    if (!G.alt || !G.pos) return null; let m = 1e18, a = null;
    for (let i = 0; i < G.pos.length; i++) { const q = G.pos[i], d = (q[0] - p[0]) ** 2 + ((q[1] - p[1]) * 0.925) ** 2; if (d < m) { m = d; a = G.alt[i]; } }
    return a == null || Number.isNaN(+a) ? null : +a;
  }
  // ---------- v7: posição, rumo e manobra a s metros da rota ----------
  function pontoEm(r, s) {
    const l = r.linha, ac = r.acum; if (!l || !ac || l.length < 2) return l && l[0] ? [l[0][0], l[0][1]] : null;
    s = Math.max(0, Math.min(ac.at(-1), s));
    let lo = 1, hi = ac.length - 1;
    while (lo < hi) { const md = (lo + hi) >> 1; if (ac[md] < s) lo = md + 1; else hi = md; }
    const a = l[lo - 1], b = l[lo], f = (s - ac[lo - 1]) / ((ac[lo] - ac[lo - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  }
  function rumoEm(r, s) {
    const a = pontoEm(r, s - 6), b = pontoEm(r, s + 6);
    return a && b && (a[0] !== b[0] || a[1] !== b[1]) ? azim(a, b) : null;
  }
  // próxima manobra depois de s (como o cb do simular/seguir): {dist, icone, texto, rua, s, logo?, logoS?}
  function manobraEm(r, s) {
    const ms = r.manobras; let i = ms.findIndex(m => m.s > s + 5); if (i < 0) i = ms.length - 1;
    const m = ms[i], n = ms[i + 1], o = { dist: m.s - s, icone: m.icone, texto: m.texto, rua: m.rua, s: m.s };
    if (n && m.icone !== 'chegada' && n.icone !== 'chegada' && n.lado && n.s - m.s < 40) { o.logo = n.lado; o.logoS = n.s; }
    return o;
  }

  // ---------- v7: perigos na rota (perigos.js, buracos que você marcou, alagamentos) ----------
  const PER_TXT = { subida: 'Subida', buraco: 'Buraco à frente', cratera: 'Cratera à frente', 'lombada-ruim': 'Lombada ruim', desnivel: 'Desnível na pista', esburacada: 'Rua esburacada',
    terra: 'Rua de terra', paralelepipedo: 'Paralelepípedo', cascalho: 'Cascalho na pista', alagamento: 'Ponto de alagamento' };
  const PER_FALA = { buraco: 'buraco', cratera: 'cratera', 'lombada-ruim': 'lombada ruim', desnivel: 'desnível na pista', esburacada: 'rua esburacada',
    terra: 'rua de terra', paralelepipedo: 'trecho de paralelepípedo', cascalho: 'cascalho na pista', alagamento: 'ponto de alagamento' };
  // ruas ruins do perigos.js em segmentos (com grade pra achar rápido); refaz se o arquivo trocar
  let PSEG = null, PSEG_DE = null;
  function segsPerigo() {
    const P = self.PERIGOS;
    if (PSEG && PSEG_DE === P) return PSEG;
    PSEG_DE = P; const segs = [];
    ((P && P.ruas) || []).forEach((r, k) => { for (const tr of r.trechos || []) for (let j = 1; j < (tr || []).length; j++) segs.push([tr[j - 1], tr[j], k]); });
    PSEG = { segs, gr: segs.length ? grade(segs) : null };
    return PSEG;
  }
  // rua ruim (índice em PERIGOS.ruas) que corre junto do pedaço a-b (meio a < 12 m e mesma direção), ou -1
  function ruaRuimEm(a, b) {
    const S = segsPerigo(); if (!S.gr) return -1;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], az = azim(a, b);
    let melhor = -1, dm = 12;
    for (const i of S.gr.perto(m, 20)) {
      const [c, d, k] = S.segs[i], dd = dSeg(m, c, d); if (dd > dm) continue;
      const dif = Math.abs(((azim(c, d) - az + 540) % 360) - 180); if (dif < 35 || dif > 145) { dm = dd; melhor = k; }
    }
    return melhor;
  }
  // roteador: Map trecho -> multiplicador (nível 3 ou terra ×1,6; nível 2 ×1,25)
  let TPER = null, TPER_DE = null;
  function trechosPerigo() {
    if (TPER && TPER_DE === self.PERIGOS) return TPER;
    TPER = new Map(); TPER_DE = self.PERIGOS;
    const ruas = (self.PERIGOS && self.PERIGOS.ruas) || []; if (!ruas.length || !segsPerigo().gr) return TPER;
    const fator = r => r ? ((+r.nivel >= 3 || r.motivo === 'terra') ? 1.6 : +r.nivel === 2 ? 1.25 : 1) : 1;
    G.trechos.forEach((t, i) => {
      let ok = 0, n = 0, f = 1;
      for (let j = 1; j < t.g.length; j++) { n++; const k = ruaRuimEm(t.g[j - 1], t.g[j]); if (k >= 0) { ok++; f = Math.max(f, fator(ruas[k])); } }
      if (n && ok / n >= 0.6 && f > 1) TPER.set(i, f);
    });
    return TPER;
  }
  // ponto p na linha da rota: {d (m até a linha), s} do trecho mais perto, só se d <= raio
  function naRota(r, p, raio) {
    const l = r.linha, ac = r.acum, k = Math.cos(p[0] * Math.PI / 180), gLa = raio / 111320 + 1e-5, gLo = gLa / k; let best = null;
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i];
      if (p[0] < Math.min(a[0], b[0]) - gLa || p[0] > Math.max(a[0], b[0]) + gLa || p[1] < Math.min(a[1], b[1]) - gLo || p[1] > Math.max(a[1], b[1]) + gLo) continue;
      const ax = (a[1] - p[1]) * k, ay = a[0] - p[0], dx = (b[1] - a[1]) * k, dy = b[0] - a[0], L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy) * 111320;
      if (d <= raio && (!best || d < best.d - 0.5)) best = { d, s: ac[i - 1] + t * (ac[i] - ac[i - 1]) };
    }
    return best;
  }
  // v7b: validade (campo `ate` do arquivo, renovada aqui por "confirmado") e perigos escondidos neste aparelho ("consertado")
  const CHP = 'pub-perigos-local', TRES_MESES = 92 * 864e5;
  const lerPL = () => { try { const v = JSON.parse(localStorage.getItem(CHP)); return v && typeof v === 'object' ? { ocultos: v.ocultos || {}, renovado: v.renovado || {} } : { ocultos: {}, renovado: {} }; } catch { return { ocultos: {}, renovado: {} }; } };
  // escondido aqui, a não ser que o arquivo traga um relato MAIS NOVO que o "não tem mais" (o buraco voltou)
  function ocultoLocal(id, data) { const o = lerPL().ocultos[id]; if (!o) return false; const d = Date.parse(data || ''); return !(d > Date.parse(o)); }
  function perigoValido(id, x) {
    if (ocultoLocal(id, x && x.data)) return false;
    const ate = Date.parse((x && x.ate) || ''); if (!ate) return true;
    const ren = Date.parse(lerPL().renovado[id] || ''); const fim = Math.max(ate, ren ? ren + TRES_MESES : 0);
    return Date.now() <= fim + 864e5;   // vale até o fim do dia do `ate`
  }
  const ruaId = k => { const ru = ((self.PERIGOS && self.PERIGOS.ruas) || [])[k]; return 'rua-' + ((ru && (ru.id || ru.nome)) || k); };
  const ruaValida = k => { const ru = ((self.PERIGOS && self.PERIGOS.ruas) || [])[k]; return !!ru && perigoValido(ruaId(k), ru); };
  // perigoAcao(perigo, 'confirmado'|'consertado', p) -> o relato gravado
  function perigoAcao(pg, acao, p) {
    if (!pg || !pg.id) return null;
    const v = lerPL(), agora = new Date().toISOString();
    if (acao === 'consertado') v.ocultos[pg.id] = agora; else { v.renovado[pg.id] = agora; delete v.ocultos[pg.id]; }
    try { localStorage.setItem(CHP, JSON.stringify(v)); } catch {}
    return relatos.registrar(acao === 'consertado' ? 'consertado' : 'confirmado', p || pg.p, { perigo: pg.id });
  }
  // perigosRota(r): calcula r.perigos (ordenados por s) e devolve a lista
  function perigosRota(r) {
    const out = [], l = r.linha; if (!l || l.length < 2 || !r.acum) { r.perigos = out; return out; }
    let la0 = 1e9, la1 = -1e9, lo0 = 1e9, lo1 = -1e9;
    for (const p of l) { if (p[0] < la0) la0 = p[0]; if (p[0] > la1) la1 = p[0]; if (p[1] < lo0) lo0 = p[1]; if (p[1] > lo1) lo1 = p[1]; }
    const fora = (p, m) => !p || p[0] < la0 - m / 111320 || p[0] > la1 + m / 111320 || p[1] < lo0 - m / KX || p[1] > lo1 + m / KX;
    const P = self.PERIGOS || {}, pontos = [];
    for (const x of P.pontos || []) if (x && Array.isArray(x.p)) { const id = x.id || ('p' + x.p.join(',')); if (!perigoValido(id, x)) continue; pontos.push({ id, tipo: x.tipo || 'buraco', nivel: Math.max(1, Math.min(3, +x.nivel || 1)), rua: x.rua || '', p: x.p, data: x.data || '' }); }
    // os buracos que a própria pessoa marcou nos últimos 30 dias (nível 2)
    const lim = Date.now() - 30 * 864e5;
    for (const x of lerR()) if (x && x.tipo === 'buraco' && Array.isArray(x.p) && Date.parse(x.quando) >= lim && !ocultoLocal('voce' + x.p.join(','), x.quando)) pontos.push({ id: 'voce' + x.p.join(','), tipo: 'buraco', nivel: 2, rua: x.rua || '', p: x.p, voce: true, data: x.quando });
    // v24: buracos marcados por QUALQUER pessoa (servidor, 30 dias). 2+ marcações a menos de 15 m = nível 2. "consertado" mais novo por perto tira.
    const viv = (self.AVISOS_VIVOS || []).filter(x => x && Array.isArray(x.p));
    const cons = viv.filter(x => x.tipo === 'consertado');
    for (const x of viv) {
      if (x.tipo !== 'buraco' || Date.parse(x.quando) < lim) continue;
      // v26: o servidor guarda só o dia (consertado do mesmo dia ganha) e o ponto na grade de ~45 m (até ~30 m do lugar real)
      if (cons.some(c => (c.perigo && c.perigo === x.id) || (Date.parse(c.quando) >= Date.parse(x.quando) && Rotas.metros(c.p, x.p) < 15))) continue;
      if (pontos.some(o => Rotas.metros(o.p, x.p) < 32)) continue;
      const n = viv.filter(y => y.tipo === 'buraco' && Rotas.metros(y.p, x.p) < 46).length;   // vizinho de célula conta como o mesmo buraco
      pontos.push({ id: x.id, tipo: 'buraco', nivel: n >= 2 ? 2 : 1, rua: x.rua || '', p: x.p, publico: true });
    }
    for (const x of pontos) {
      if (fora(x.p, 40)) continue;
      const pr = naRota(r, x.p, x.publico ? 32 : 20); if (!pr) continue;
      // repetido (o mesmo buraco no arquivo e marcado por você): fica um só, com o nível maior
      const ig = out.find(o => !o.comprimento && Math.abs(o.s - pr.s) < (x.publico ? 32 : 15) && Rotas.metros(o.p, x.p) < (x.publico ? 32 : 15));
      if (ig) { ig.nivel = Math.max(ig.nivel, x.nivel); if (x.voce) ig.voce = true; continue; }
      out.push({ id: x.id, s: pr.s, tipo: x.tipo, nivel: x.nivel, texto: PER_TXT[x.tipo] || 'Perigo à frente', rua: x.rua || '', p: x.p, voce: !!x.voce, data: x.data || '' });
    }
    // alagamento: o ponto (ou a linha de pontos) a até 40 m da rota; ou o mais perto, se a rota já passa pelas quadras dele (r.alagamentos)
    for (const a of self.ALAGAMENTOS || []) {
      const ps = (a && a.pts) || []; if (!ps.length || ps.every(p => fora(p, 200))) continue;
      let best = null; for (const p of ps) { const pr = naRota(r, p, (r.alagamentos || []).includes(a.nome) ? Math.max(40, a.r || 0) : 40); if (pr && (!best || pr.d < best.d)) best = { ...pr, p }; }
      if (best) out.push({ id: 'alag-' + (a.id || a.nome), s: best.s, tipo: 'alagamento', nivel: 2, texto: PER_TXT.alagamento, rua: a.nome || '', p: best.p, chuva: true });
    }
    // ruas ruins: pedaços de até 15 m da rota que correm junto de uma rua do perigos.js; trechos de >= 40 m viram um aviso
    const ruas = P.ruas || [];
    if (ruas.length && segsPerigo().gr) {
      const ac = r.acum, runs = []; let cur = null;
      for (let i = 1; i < l.length; i++) {
        const a = l[i - 1], b = l[i], L = ac[i] - ac[i - 1]; if (L <= 0) continue;
        const n = Math.max(1, Math.ceil(L / 15));
        for (let j = 0; j < n; j++) {
          const f0 = j / n, f1 = (j + 1) / n, pa = [a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0], pb = [a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1];
          let k = fora(pa, 30) ? -1 : ruaRuimEm(pa, pb); if (k >= 0 && !ruaValida(k)) k = -1;
          const s0 = ac[i - 1] + L * f0, s1 = ac[i - 1] + L * f1;
          if (k < 0) continue;
          if (cur && cur.k === k && s0 - cur.s1 <= 25) cur.s1 = s1; else { cur = { k, s0, s1 }; runs.push(cur); }
        }
      }
      for (const c of runs) {
        const comp = c.s1 - c.s0; if (comp < 40) continue;
        const ru = ruas[c.k], tipo = ru.motivo || 'esburacada', linhaR = [];
        for (let s = c.s0; s < c.s1; s += 8) { const q = pontoEm(r, s); linhaR.push([q[1], q[0]]); }
        const qf = pontoEm(r, c.s1); linhaR.push([qf[1], qf[0]]);
        out.push({ id: ruaId(c.k), data: ru.data || '', s: c.s0, tipo, nivel: Math.max(1, Math.min(3, +ru.nivel || 1)), texto: PER_TXT[tipo] || 'Rua ruim', rua: ru.nome || '', comprimento: Math.round(comp), p: pontoEm(r, c.s0), linha: linhaR });
      }
    }
    // v7c: subidas (rampas de 6%+ com 60 m+) entram como aviso 'subida'
    for (const q of rampasRota(r)) if (q.grau >= 6 && q.s1 - q.s0 >= 60 && q.forte) out.push({ id: 'subida-' + Math.round(q.s0), s: q.s0, tipo: 'subida', nivel: q.grau >= 9 ? 3 : 2, texto: q.grau >= 9 ? 'Subida forte' : 'Subida', rua: q.rua || '', comprimento: 0, rampa: Math.round(q.s1 - q.s0), grau: q.grau, p: pontoEm(r, q.s0) });
    out.sort((a, b) => a.s - b.s);
    r.perigos = out;
    return out;
  }
  // v7c: trechos da rota com 4%+ de inclinação (subindo no sentido da rota), juntando os vizinhos da mesma faixa
  function rampasRota(r) {
    if (r.rampas) return r.rampas;
    const out = [], ac = r.acum, faixa = g => g >= 9 ? 'c' : g >= 6 ? 'b' : 'a'; let k = 0, cur = null;
    for (const p of r.partes || []) {
      const s0 = ac[k] || 0; k += (p.g ? p.g.length - 1 : 0); const s1 = ac[Math.min(k, ac.length - 1)] || s0;
      const t = p.ti != null ? G.trechos[p.ti] : null;
      if (!t || !p.s || !G.alt) { cur = null; continue; }
      const de = p.s > 0 ? t.a : t.b, ate = p.s > 0 ? t.b : t.a, d = G.alt[ate] - G.alt[de], grau = d / Math.max(t.m, 40) * 100;
      if (!(grau >= 4)) { cur = null; continue; }
      const fx = faixa(grau);
      if (cur && Math.abs(cur.s1 - s0) < 1 && cur.fx === fx) { cur.s1 = s1; cur.sobe += d; cur.m += t.m; }
      else { cur = { s0, s1, sobe: d, m: t.m, fx, rua: p.nome || '' }; out.push(cur); }
    }
    for (const q of out) { q.grau = Math.round(q.sobe / Math.max(q.m, 40) * 100); q.sobe = Math.round(q.sobe); }
    // pro aviso: uma subida "forte" é o começo de uma sequência de rampas 6%+ (o aviso vai no começo)
    let ult = -1e9; for (const q of out) { if (q.fx !== 'a' && q.s0 - ult > 30) q.forte = true; if (q.fx !== 'a') ult = q.s1; }
    // junta a sequência no primeiro pedaço forte (comprimento e grau médio)
    for (let i = 0; i < out.length; i++) { const q = out[i]; if (!q.forte) continue; let s1 = q.s1, sobe = q.sobe, m = q.m; for (let j = i + 1; j < out.length && out[j].fx !== 'a' && !out[j].forte && out[j].s0 - s1 < 30; j++) { s1 = out[j].s1; sobe += out[j].sobe; m += out[j].m; } q.s1Seq = s1; q.grauSeq = Math.round(sobe / Math.max(m, 40) * 100); }
    for (const q of out) if (q.forte) { q.s1 = Math.max(q.s1, q.s1Seq); q.grau = Math.max(q.grau, q.grauSeq); }
    r.rampas = out;
    return out;
  }
  function rampasGeo(r) {
    const f = [];
    if (!r || !r.acum) return { type: 'FeatureCollection', features: f };
    let k = 0; const ac = r.acum, l = r.linha;
    for (const p of r.partes || []) {
      const i0 = k; k += (p.g ? p.g.length - 1 : 0);
      const t = p.ti != null ? G.trechos[p.ti] : null; if (!t || !p.s || !G.alt) continue;
      const de = p.s > 0 ? t.a : t.b, ate = p.s > 0 ? t.b : t.a, grau = (G.alt[ate] - G.alt[de]) / Math.max(t.m, 40) * 100;
      if (!(grau >= 4)) continue;
      const c = l.slice(i0, Math.min(k, l.length - 1) + 1).map(q => [q[1], q[0]]); if (c.length < 2) continue;
      f.push({ type: 'Feature', properties: { k: grau >= 9 ? 'c' : grau >= 6 ? 'b' : 'a' }, geometry: { type: 'LineString', coordinates: c } });
    }
    return { type: 'FeatureCollection', features: f };
  }
  const SOBE_FRASES = {
    forte: ['Em {d}, subida forte! Segura firme.', 'Ladeira braba chegando em {d}. Bora!', 'Atenção, subidona em {d}. Acelera com jeito!'],
    normal: ['Ladeira chegando em {d}, bora!', 'Subida em {d}. Prepara o motor!', 'Em {d} começa uma subida. Vamos nessa!'],
    garupa: ['Subida em {d}. Com garupa, vai com calma.', 'Ladeira em {d}. Com garupa, segura firme e vai com calma.', 'Em {d}, subida. Com garupa, devagar e sempre.'] };
  // frase pra voz: "Atenção: rua esburacada em 200 metros. Reduza a velocidade."
  function falaPerigo(p, dist, op = {}) {
    if (!p) return '';
    if (p.tipo === 'subida') { const l = op.garupa ? SOBE_FRASES.garupa : p.grau >= 9 ? SOBE_FRASES.forte : SOBE_FRASES.normal; return l[Math.floor(Math.random() * l.length)].replace('{d}', dist >= 30 ? dizDist(dist) : 'poucos metros'); }
    const nome = PER_FALA[p.tipo] || 'perigo';
    let t = 'Atenção: ' + nome + (dist >= 30 ? ' em ' + dizDist(dist) : ' logo à frente');
    if (p.comprimento >= 100) t += ', por ' + dizDist(p.comprimento);
    t += '.';
    if (p.tipo === 'alagamento') t += ' Cuidado com a água.';
    else if (p.nivel >= 2 || p.comprimento) t += ' Reduza a velocidade.';
    else t += ' Tome cuidado.';
    return t;
  }
  // v60: preferência que só vale saindo de um lugar (x.de, ex.: a volta da Mansano). Guarda por 90 min, pra valer também no recálculo no meio do caminho.
  function saiuDe(x, de, orig) {
    const CH = 'pub-pref-volta', k = x.de + '>' + x.para;
    try {
      if (PRIV.some(l => (l.nome === x.de || l.nome.startsWith(x.de + ' (')) && Rotas.metros(l.p, de) < 200)) { localStorage.setItem(CH, JSON.stringify({ k, t: Date.now() })); return true; }
      const g = JSON.parse(localStorage.getItem(CH) || 'null');
      return !orig && !!g && g.k === k && Date.now() - g.t < 90 * 6e4;
    } catch { return false; }
  }
  function rotas(de, para, op = {}) {
    // lugares do cofre (versão pessoal): chegada pela rua certa e rotas combinadas com o dono
    const pertoDe = q => PRIV.find(x => Rotas.metros(x.p, q) < 200), dest = para && pertoDe(para), orig = de && pertoDe(de);
    const o = { garupa: !!op.garupa, pico: !!op.transito, rua: (dest && dest.rua) || undefined, extra: extraBase(!!op.alagamento) };
    // v38 (Bruno 15/12): os SEUS avisos entram na rota. Contramão bloqueia o sentido em que você estava indo (pra sempre);
    // interditado evita por 2 dias; buraco pesa por 30 dias. (Avisos dos outros: só quando o público sair da espera.)
    try {
      const ag = Date.now(), idade = r => ag - Math.max(Date.parse(r.quando), r.confirmadoEm ? Date.parse(r.confirmadoEm) : 0);
      o.marcas = lerR().filter(r => r && r.p && !r.resolvido && ((r.tipo === 'contramao' && r.rumo != null) || (r.tipo === 'interditado' && idade(r) < 2 * 864e5) || (r.tipo === 'buraco' && idade(r) < 30 * 864e5)))
        .slice(0, 60).map(r => ({ tipo: r.tipo, p: r.p, rumo: r.rumo }))
        .concat((self.VOLT_DESVIOS || []).map(d => ({ tipo: 'interditado', p: d })));   // v55: ruas fechadas que a pessoa mandou desviar
    } catch {}   // op.alagamento: desviar dos pontos de alagamento (só quando está chovendo)
    // v59 (23/12, Bruno): preferência de caminho por destino, só na versão pessoal (VOLT_PREF, sem coordenadas). Vale de qualquer partida e no recálculo.
    // evitar: ruas que ele não quer pegar; sozinho: com garupa usa o mesmo caminho de quando vai sozinho (aceita a subida mais forte)
    const maisPerto = dest && PRIV.reduce((m, x) => Rotas.metros(x.p, para) < Rotas.metros(m.p, para) ? x : m, dest);   // a Mansano é vizinha do Shopping: vale o mais perto
    const pref = maisPerto && (self.VOLT_PREF || []).find(x => x.para === maisPerto.nome && (!x.soGarupa || op.garupa) && (!x.de || saiuDe(x, de, orig))), oSem = { ...o };
    const comPref = ex => { if (!pref) return ex; const m = new Map(ex); G.trechos.forEach((t, i) => { if (pref.evitar.includes(t.nome)) m.set(i, (m.get(i) || 1) * (pref.curta ? 1e5 : 300)); }); (pref.corta || []).forEach(c => cortar(m, c)); return m; };
    // v61: corta = [rua, da travessa, até a travessa] -> não usa a rua só nesse pedaço
    const cortar = (m, [rua, a, b]) => { const de1 = n => new Set(G.trechos.filter(t => t.nome === n).flatMap(t => [t.a, t.b])), R = G.trechos.filter(t => t.nome === rua).flatMap(t => [t.a, t.b]), y = n => { const s = de1(n), k = R.find(q => s.has(q)); return k == null ? null : G.pos[k][0]; }, p = y(a), q = y(b); if (p == null || q == null) return; const lo = Math.min(p, q) - 1e-6, hi = Math.max(p, q) + 1e-6; G.trechos.forEach((t, i) => { if (t.nome === rua && [t.a, t.b].every(n => G.pos[n][0] >= lo && G.pos[n][0] <= hi)) m.set(i, (m.get(i) || 1) * 1e5); }); };
    // v61: rota validada pelo dono não muda com a correção de mão de rua (ruaNao = rua que essa rota não usa indo pra leste)
    if (pref && pref.ruaNao) G.trechos.forEach((t, i) => { if (t.nome === pref.ruaNao && t.mao === 0 && !t.duvida) (o.marcas = o.marcas || []).push({ tipo: 'sentido', k: i + ':' + (G.pos[t.a][1] < G.pos[t.b][1] ? 1 : -1) }); });
    if (pref) { o.extra = comPref(o.extra); if (pref.sozinho) o.garupa = false; if (pref.teto) o.teto = pref.teto; }
    // fora da área com mapa, ou destino colado na partida: sem rota (Nucleo.motivo diz por quê: 'fora' | 'perto' | 'sem-caminho')
    const dentro = p => p && p[0] >= la0 && p[0] <= la1 && p[1] >= lo0 && p[1] <= lo1;
    if (!dentro(de) || !dentro(para)) { self.Nucleo.motivo = 'fora'; return []; }
    if (G.cidadeDe(de) !== G.cidadeDe(para)) { self.Nucleo.motivo = 'outra-cidade'; return []; }   // v64: Bauru–Agudos desligada até o Bruno liberar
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
    // v25 (04/12, Bruno): combinada com "so: true" = só as rotas combinadas aparecem (ex.: Igreja: Pelo Boulevard principal + Combinada)
    if (dest && orig && dest !== orig && dest.combos.some(c => c && c.de === orig.nome && c.so) && lista.some(r => r.combinada)) lista = lista.filter(r => r.combinada);
    lista = lista.filter((r, i) => lista.findIndex(x => Math.abs(x.m - r.m) < 60) === i).slice(0, 4);
    if (pref && pref.curta) {   // v61: a 1ª foge das ladeiras; a 2ª é mais curta e tem ladeira (só estas duas)
      const ex = new Map(oSem.extra); G.trechos.forEach((t, i) => { if (pref.curta.includes(t.nome)) ex.set(i, (ex.get(i) || 1) * 1e5); }); (pref.corta2 || []).forEach(c => cortar(ex, c));
      const c = Rotas.rota(G, de, para, { ...oSem, garupa: false, extra: ex, ...(pref.rotulo2 ? { teto: pref.teto } : {}) });
      base.rotulo = pref.rotulo; lista = [base]; if (c && Math.abs(c.m - base.m) >= 60) { c.rotulo = pref.rotulo2 || 'Mais curta, com ladeira'; lista.push(c); }
    } else if (pref && oSem.garupa && !o.garupa) {   // com garupa, o caminho de menos subida continua como última opção
      const leve = Rotas.rota(G, de, para, oSem);
      if (leve && !lista.some(x => Math.abs(x.m - leve.m) < 60)) { leve.rotulo = 'Menos subida'; lista = lista.slice(0, 3).concat(leve); }
    }
    lista.forEach(r => { marcarRota(r); r.desviaAlag = !!op.alagamento; });
    // desviando de alagamento: se o desvio ficou bem mais longo, o caminho de sempre entra como última opção ("Sem desvio"), com o aviso
    if (op.alagamento) {
      const normal = Rotas.rota(G, de, para, { ...o, extra: comPref(extraBase(false)) });
      if (normal) {
        marcarRota(normal);
        if (normal.alagamentos.length && lista[0].m > normal.m * 1.6) {
          // v7b: desvio longo demais: a de sempre vira a 1ª (com o aviso) e a que desvia fica como opção
          normal.rotulo = 'Recomendado'; normal.passaAlag = true; normal.desviaAlag = false;
          if (!lista[0].rotulo) lista[0].rotulo = 'Desvia da água';
          lista = [normal, ...lista].slice(0, 4);
        } else if (normal.alagamentos.length && lista[0].m > normal.m * 1.3) { normal.rotulo = 'Sem desvio'; lista.push(normal); }
      }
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
      const min = Math.max(1, Math.round(falta / 1000 / 25 * 60));
      const chegou = falta < 12;
      cb({ p, rumo: azim(a, b), andado: s, falta, min, chega: new Date(Date.now() + min * 6e4).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        manobra: manobraEm(rota, s), chegou, vel: passo / ms * 3600 });   // v7: vel = km/h da simulação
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
    // v55: cada lugar tem número próprio (id), visibilidade e a marca "falta subir" (sujo). Quem leva pro banco é o sync.js.
    salvar(nome, p, sub, vis) {
      if (!nome || !Array.isArray(p)) return ler();
      const t = ler(), velho = t.find(f => f.nome === nome), v = t.filter(f => f.nome !== nome);
      if (v.length >= 100) return t;                       // cheio: não joga fora lugar antigo em silêncio
      v.unshift({ nome, p, sub: sub || '', vis: vis || (velho && velho.vis) || 'privado', id: velho && velho.id, sujo: Date.now() }); gravar(v); return v;
    },
    remover(nome) {
      const t = ler(), x = t.find(f => f.nome === nome), v = t.filter(f => f.nome !== nome); gravar(v);
      if (x && x.id) try { const a = JSON.parse(localStorage.getItem('pub-lug-apagar') || '[]'); a.push(x.id); localStorage.setItem('pub-lug-apagar', JSON.stringify(a)); } catch {}
      return v;
    },
  };

  // ---------- estilo do mapa (MapLibre) ----------
  const zoomDe = z => Math.log2(40075016.686 * Math.cos(LAT0 * Math.PI / 180) * z / 512);
  const ORDEM = [5, 6, 0, 1, 2, 3, 4];
  let ruasCache = null;
  function ruasGeoJSON() {
    return ruasCache || (ruasCache = { type: 'FeatureCollection', features: G.trechos.map((t, i) => ({ type: 'Feature',
      properties: { c: t.c, ev: t.evitar ? 1 : 0, k: ORDEM.indexOf(t.c), n: curto(t.nome), m: t.mao || 0, pi: trechosPista().has(i) ? 1 : 0, p: t.c >= 2 && t.c <= 4 ? 1 : 0 },
      geometry: { type: 'LineString', coordinates: t.g.map(p => [p[1], p[0]]) } })) });
  }
  // pasta desta base (pra achar as letras do mapa), e as cores de verde/água conforme o fundo ser claro ou escuro
  const BASE = (() => { try { const e = document.currentScript; if (e && e.src) return e.src.replace(/[^/]*$/, ''); } catch {} return ''; })();
  function coresAreas(P) {
    const h = (P.fundo || '#000').replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16), claro = ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 128;
    return { verde: P.verde || (claro ? '#CDE8C9' : '#10271D'), agua: P.agua || (claro ? '#A9D3F2' : '#0E2A47'), escuro: !claro };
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
      // v63 (Bruno): estrada de terra em marrom tracejado, com "terra" escrito. Só desenho, não muda a rota
      { id: 'terra', type: 'line', source: 'ruas', filter: ['==', ['get', 'c'], 6], layout: { 'line-join': 'round' }, paint: { 'line-color': '#6B5442', 'line-width': larg(0.8, 6), 'line-dasharray': [1.4, 1.3] } },
      { id: 'evitar', type: 'line', source: 'ruas', filter: ['==', ['get', 'ev'], 1], paint: { 'line-color': P.evitar || P.rotulo, 'line-width': larg(1, 3.4), 'line-dasharray': [1.8, 3.2] } },
      // 23/12 (Bruno): pistas em laranja = proibida pra scooter. Só desenho, a rota nunca usa
      { id: 'pista-luz', type: 'line', source: 'pistas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF7A1A', 'line-width': larg(6, 26), 'line-blur': larg(5, 16), 'line-opacity': 0.28 } },
      { id: 'pista', type: 'line', source: 'pistas', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF7A1A', 'line-width': larg(['match', ['get', 'a'], 1, 1, 2.2], ['match', ['get', 'a'], 1, 8, 16]) } },
      { id: 'pista-rua', type: 'line', source: 'ruas', filter: ['==', ['get', 'pi'], 1], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FF7A1A', 'line-width': larg(1.4, 12) } },
      // ciclovias e ciclofaixas mapeadas, por baixo das rotas. v6 (01/12): ciano neon #3DE8FF (o verde-limão fica só pra rota)
      { id: 'ciclo-luz', type: 'line', source: 'ciclo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.ciclo || '#3DE8FF', 'line-width': larg(4, 14), 'line-blur': larg(3, 8), 'line-opacity': P.cicloLuz != null ? P.cicloLuz : 0.35 } },
      { id: 'ciclo', type: 'line', source: 'ciclo', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.ciclo || '#3DE8FF', 'line-width': larg(1.6, 4.5), 'line-opacity': 0.95 } },
      { id: 'alts', type: 'line', source: 'alts', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.alt || P.rotulo, 'line-width': 5, 'line-opacity': 0.7 } },
      { id: 'rota-luz', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.rotaLuz || P.rota, 'line-width': 16, 'line-blur': 12, 'line-opacity': 0.55 } },
      { id: 'rota', type: 'line', source: 'rota', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': P.rota, 'line-width': 6 } },
      { id: 'nomes', type: 'symbol', source: 'ruas', filter: ['all', ['!=', ['get', 'n'], ''], ['any', ['all', ['==', ['get', 'p'], 1], ['>=', ['zoom'], zoomDe(0.1)]], ['>=', ['zoom'], zoomDe(0.28)]]],
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 320, 'symbol-sort-key': ['-', 1, ['get', 'p']], 'text-field': ['case', ['==', ['get', 'c'], 6], ['concat', ['get', 'n'], ' · terra'], ['get', 'n']], 'text-font': [P.fonte || 'osr'], 'text-size': 11, 'text-max-angle': 35, 'text-padding': 6 },
        paint: { 'text-color': P.rotulo, 'text-halo-color': P.halo || P.fundo, 'text-halo-width': 1.6 } },
      { id: 'terra-nome', type: 'symbol', source: 'ruas', filter: ['all', ['==', ['get', 'c'], 6], ['==', ['get', 'n'], '']], minzoom: 14.5,
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 300, 'text-field': 'terra', 'text-font': [P.fonte || 'osr'], 'text-size': 11, 'text-max-angle': 35, 'text-padding': 6 },
        paint: { 'text-color': ca.escuro ? '#9C8168' : '#8F7355', 'text-halo-color': P.halo || P.fundo, 'text-halo-width': 1.6 } },
      { id: 'pista-nome', type: 'symbol', source: 'pistas', filter: ['!=', ['get', 'n'], ''], minzoom: 11.5,
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 420, 'text-field': ['get', 'n'], 'text-font': [P.fonte || 'osr'], 'text-size': 12, 'text-max-angle': 40, 'text-padding': 4 },
        paint: { 'text-color': ca.escuro ? '#FFB27A' : '#A33C00', 'text-halo-color': P.halo || P.fundo, 'text-halo-width': 2 } });
    return { version: 8, glyphs: BASE + 'letras-{fontstack}-{range}.pbf',
      sources: Object.assign({ ruas: { type: 'geojson', data: ruasGeoJSON(), tolerance: 0.3, maxzoom: 14, buffer: 64 }, rota: { type: 'geojson', data: vazio }, alts: { type: 'geojson', data: vazio }, pistas: { type: 'geojson', data: self.PISTAS || vazio, tolerance: 0.3, maxzoom: 14 }, ciclo: { type: 'geojson', data: self.CICLOVIAS || vazio, tolerance: 0.3, maxzoom: 15 } }, self.AREAS ? { areas: { type: 'geojson', data: self.AREAS, tolerance: 0.4, maxzoom: 14 } } : {}), layers: camadas };
  }

  // ---------- cofre (versão pessoal): lugares salvos do dono, cifrados em cadeado.js, abrem com o PIN ----------
  let PRIV = [];
  const normPriv = l => (Array.isArray(l) ? l : []).filter(x => x && Array.isArray(x[1])).map(x => ({ nome: x[0], p: x[1], rua: x[2] || '', combos: [].concat(x[3] || []) }));
  const cofre = {
    tem: () => !!self.CADEADO,                       // esta cópia do app tem cofre?
    aberto: () => PRIV.length > 0,
    // v55: com login, estes lugares vêm do banco (tabela lugares, cifrados); aqui fica só a cópia pra usar sem sinal
    crus: () => PRIV.map(x => [x.nome, x.p, x.rua, x.combos]),
    definir(l) { PRIV = normPriv(l); try { if (PRIV.length) localStorage.setItem('pub-lugares-conta', JSON.stringify(cofre.crus())); else localStorage.removeItem('pub-lugares-conta'); } catch {} },
    lugares: () => PRIV.map(({ nome, p, rua }) => ({ nome, p, sub: rua || 'Lugar salvo' })),
    // abrir(pin) -> Promise com a lista; rejeita se o PIN estiver errado
    async abrir(pin) {
      const C = self.CADEADO, b = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
      const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b(C.sal), iterations: C.n, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['decrypt']);
      const l = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(C.iv) }, k, b(C.dados))));
      // v7b: guarda também a chave (no mesmo lugar dos lugares já abertos): versão nova do cadeado.js com o mesmo PIN não pede de novo
      let kb = ''; try { kb = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('raw', k)))); } catch {}
      PRIV = normPriv(l); try { localStorage.setItem('pub-cofre', JSON.stringify({ iv: C.iv, sal: C.sal, n: C.n, k: kb, lugares: l })); } catch {}
      return cofre.lugares();
    },
    // lembrar() -> true se este aparelho já abriu o cofre antes (não pede o PIN de novo)
    // v7b: antes só valia se o cadeado.js fosse idêntico (mesmo iv): toda versão nova pedia o PIN de novo.
    // Agora: com a chave guardada, abre o cadeado novo sozinho; sem dar, segue com os lugares que já tinha.
    lembrar() {
      try { const c = JSON.parse(localStorage.getItem('pub-lugares-conta')); if (Array.isArray(c) && c.length) { PRIV = normPriv(c); if (PRIV.length) return true; } } catch {}
      try {
        const g = JSON.parse(localStorage.getItem('pub-cofre')), C = self.CADEADO;
        if (!g || !Array.isArray(g.lugares)) return false;       // v56: sem cadeado.js no site, vale a cópia deste aparelho
        PRIV = normPriv(g.lugares);
        if (C && g.iv !== C.iv && g.k && g.sal === C.sal && g.n === C.n) (async () => {
          try {
            const b = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), k = await crypto.subtle.importKey('raw', b(g.k), 'AES-GCM', false, ['decrypt']);
            const l = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(C.iv) }, k, b(C.dados))));
            PRIV = normPriv(l); localStorage.setItem('pub-cofre', JSON.stringify({ ...g, iv: C.iv, lugares: l }));
          } catch {}
        })();
        return PRIV.length > 0;
      } catch {} return false;
    },
    // confere um PIN sem mexer em nada (bloqueio ao abrir): Promise<boolean>
    // v56: confere só com o que está no aparelho (a chave derivada do PIN, guardada quando o cofre abriu)
    temPin() { try { const g = JSON.parse(localStorage.getItem('pub-cofre')); return !!(g && g.k && g.sal && g.n); } catch { return false; } },
    async confere(pin) {
      try {
        const g = JSON.parse(localStorage.getItem('pub-cofre')), b = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
        const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
        const h = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: b(g.sal), iterations: g.n, hash: 'SHA-256' }, base, 256);
        return btoa(String.fromCharCode(...new Uint8Array(h))) === g.k;
      } catch { return false; }
    },
    trancar() { PRIV = []; try { localStorage.removeItem('pub-cofre'); localStorage.removeItem('pub-lugares-conta'); } catch {} },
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
    let andado = 0, fora = 0, fim = false, naLinha = false;
    const id = navigator.geolocation.watchPosition(g => {
      if (fim) return;
      const p = [g.coords.latitude, g.coords.longitude], acc = g.coords.accuracy || 0;
      if (acc > 80) { cb({ semSinal: true, precisao: acc }); return; }
      const pr = projetar(rota, p, andado), v = g.coords.speed, h = g.coords.heading;
      const curso = v > 1.5 && h != null && !Number.isNaN(h) ? h : null, velKmh = v >= 0 && v != null ? v * 3.6 : null;
      // v11: GPS bom (3 m) = decide rápido. Saiu = mais de max(25 m, 2,5 × precisão) por 2 sinais seguidos (antes: 45 m e 3 sinais)
      const andando = velKmh != null && velKmh >= 8 && naLinha;   // v11: rota nova só fica 'rápida' depois do 1º sinal em cima dela   // parado/devagar (garagem, começo, semáforo) o GPS passeia: aí vale a regra antiga
      const limite = andando ? Math.max(25, acc * 2.5) : !naLinha ? Math.max(75, acc * 2) : Math.max(45, acc * 1.5);   // rota nova: tolera a partida encaixada a uns metros
      if (pr.d > limite) { if (++fora >= (andando ? 2 : 3)) { fora = 0; cb({ fora: true, p, precisao: acc, curso, vel: velKmh }); } else cb({ solto: true, p, precisao: acc, curso, vel: velKmh }); return; }
      // entre 15 m e o limite: ainda na rota, mas a seta mostra onde você está de verdade
      if (pr.d > Math.max(15, acc * 2)) { fora = 0; cb({ solto: true, p, precisao: acc, curso, vel: velKmh }); return; }
      fora = 0; andado = pr.s; naLinha = true;
      const l = rota.linha, a = l[pr.i - 1], b = l[pr.i];
      const rumo = v > 1.5 && h != null && !Number.isNaN(h) ? h : azim(a, b);
      const falta = rota.acum.at(-1) - andado, min = Math.max(1, Math.round(falta / 1000 / 25 * 60)), chegou = falta < 25;
      cb({ p: [a[0] + (b[0] - a[0]) * pr.t, a[1] + (b[1] - a[1]) * pr.t], bruto: p, real: true, rumo, andado, falta, min,
        chega: new Date(Date.now() + min * 6e4).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        manobra: manobraEm(rota, andado), chegou, precisao: acc, curso, vel: v >= 0 && v != null ? v * 3.6 : null });
      if (chegou) { fim = true; navigator.geolocation.clearWatch(id); }
    }, e => { if (op.erro) op.erro(e.code === 1 ? 'negado' : 'sem-gps'); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });   // v9: sem posição guardada (era até 1 s velha)
    return { parar() { fim = true; try { navigator.geolocation.clearWatch(id); } catch {} } };
  }
  // localizar(cb, erro) -> {parar()} : posição atual pra tela inicial. cb({p, precisao, dentro}) ; dentro = está na área com mapa
  function localizar(cb, erro) {
    if (!navigator.geolocation) { if (erro) erro('sem-gps'); return { parar() {} }; }
    const id = navigator.geolocation.watchPosition(g => { const p = [g.coords.latitude, g.coords.longitude]; cb({ p, precisao: g.coords.accuracy || 0, vel: g.coords.speed != null && g.coords.speed >= 0 ? g.coords.speed * 3.6 : null, curso: g.coords.speed > 1.5 && g.coords.heading != null && !Number.isNaN(g.coords.heading) ? g.coords.heading : null, dentro: p[0] >= la0 && p[0] <= la1 && p[1] >= lo0 && p[1] <= lo1 }); },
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
  // v38 (Bruno 12/12): cada recálculo fechava um pedaço e "Minhas viagens" mostrava a corrida picada. Os pedaços da mesma
  // corrida levam o mesmo `grupo` (hora em que a navegação começou) e aqui viram UMA corrida (km e tempo somados).
  // v58 (Bruno 22/12): a corrida agora é UMA linha só (junto: true), somada na hora de gravar. Se aparecerem pedaços velhos da mesma
  // corrida (sincronização), vale a linha junta, sem somar de novo. Corrida com menos de 30 s no total não aparece.
  const juntarH = v => {
    const out = [], por = new Map(), jt = new Map();
    for (const x of v) if (x && x.grupo && x.junto && !((jt.get(x.grupo) || {}).kmAndado >= x.kmAndado)) jt.set(x.grupo, x);
    for (const x of v) {
      if (x && x.grupo && jt.has(x.grupo)) { if (jt.get(x.grupo) === x && x.segundos >= 30) out.push(Object.assign({}, x)); continue; }
      if (!x || !x.grupo) { out.push(x); continue; }
      const g = por.get(x.grupo);
      if (!g) { const c = Object.assign({}, x, { pedacos: 1 }); por.set(x.grupo, c); out.push(c); continue; }
      g.kmAndado = +((g.kmAndado || 0) + (x.kmAndado || 0)).toFixed(2); g.segundos = (g.segundos || 0) + (x.segundos || 0); g.chegou = g.chegou || x.chegou;
      if (Date.parse(x.quando) < Date.parse(g.quando)) { g.quando = x.quando; g.dia = x.dia; g.hora = x.hora; g.pico = x.pico; g.kmPlanejado = x.kmPlanejado; }
      g.ruas = (x.ruas || []).concat(g.ruas || []); g.pedacos++;
      g.kmh = g.segundos > 20 ? +(g.kmAndado / (g.segundos / 3600)).toFixed(1) : null;
    }
    return out;
  };
  const gravarH = v => { try { localStorage.setItem(CHH, JSON.stringify(v.slice(0, 200))); return true; } catch { return false; } };
  const kmhDe = (km, s) => s > 20 ? +(km / (s / 3600)).toFixed(1) : null;
  const doGrupo = (x, ini) => !!(x && x.grupo) && Math.abs(Date.parse(x.grupo) - ini) < 5000;   // até a v57 a gravação começava uns ms depois da corrida
  const historico = {
    listar: () => juntarH(lerH()),
    // v58: mede uma gravação (fix do app): metros, hora (ms) e ponto do último movimento
    medir(fix) {
      const v = historico.viagem({ partes: [], m: 0 }, {}); let ms = 0, p = null, m = 0, tf = null;
      for (const f of fix || []) {
        if (!f || f[1] == null || f[2] == null || /^aviso:/.test(f[11] || '')) continue;
        const sal = v.salto(); v.gps([f[1], f[2]], f[3], f[4], f[0]); if (f[3] == null || f[3] <= 40) tf = f[0];
        if (!p || v.metrosGps() > m) { m = v.metrosGps(); ms = v.salto() !== sal ? Math.min(f[0], Math.round(v.salto().de + v.salto().m / 5 * 1000)) : f[0]; p = [f[1], f[2]]; }
      }
      return { m, ms, p, tf, est: v.estimado() };
    },
    // v58: troca os pedaços de uma corrida (que o iPhone fechou no meio) por uma linha só, com o total medido na gravação
    consolidar(inicio, d) {
      const ini = Date.parse(inicio), v = lerH(), meus = v.filter(x => doGrupo(x, ini)), base = juntarH(meus.map(x => Object.assign({}, x, { grupo: inicio })))[0], dt = new Date(ini);
      const km = +Math.max(d.kmAndado || 0, (base && base.kmAndado) || 0).toFixed(2), seg = Math.max(d.segundos || 0, (base && base.segundos) || 0);
      if (seg < 30) return null;
      const reg = Object.assign({ quando: dt.toISOString(), dia: dt.getDay(), hora: +(dt.getHours() + dt.getMinutes() / 60).toFixed(2), pico: horaDePico(dt), destino: d.destino || '', garupa: !!d.garupa, transito: false, simulada: false, kmPlanejado: +(d.kmPlanejado || 0).toFixed(2), ruas: [] },
        base || {}, { grupo: inicio, junto: true, kmGps: true, kmAndado: km, kmEst: +Math.max(d.kmEst || 0, (base && base.kmEst) || 0).toFixed(2), segundos: seg, kmh: kmhDe(km, seg), chegou: !!(d.chegou || (base && base.chegou)) });
      const i = Math.max(0, v.findIndex(x => doGrupo(x, ini))), resto = v.filter(x => !doGrupo(x, ini)); resto.splice(i, 0, reg); gravarH(resto);
      return reg;
    },
    // v58: o banco tem o km certo (recontado pela gravação) de uma corrida antiga: corrige a daqui. Só aumenta, nunca diminui.
    corrigir(quando, km, seg) {
      const t = Date.parse(quando), x = juntarH(lerH()).find(y => Date.parse(y.quando) === t); if (!x || !(km > (x.kmAndado || 0) + 0.05)) return false;
      const v = lerH(), meu = y => x.grupo ? y && y.grupo === x.grupo : y && y.quando === x.quando, i = v.findIndex(meu), resto = v.filter(y => !meu(y));
      const s = Math.max(seg || 0, x.segundos || 0); resto.splice(i, 0, Object.assign({}, x, { junto: true, kmGps: true, kmAndado: +(+km).toFixed(2), segundos: s, kmh: kmhDe(km, s) }));
      return gravarH(resto);
    },
    limpar() { try { localStorage.removeItem(CHH); } catch {} },
    // viagem(rota, {destino, garupa, transito, simulada}) -> { ponto(e), fechar(chegou) } ; fechar grava e devolve o registro
    viagem(rota, info = {}) {
      const t0 = Date.now(), ruas = new Map(); let ult = null, andado = 0, ini = 0;
      // v51 (17/12, Bruno: "se eu saio da rota, tem que registrar o km que foi andado"): odômetro pelo GPS de verdade,
      // dentro OU fora da rota. Antes o km era só o avanço em cima da rota planejada (cortou caminho = km sumia).
      let gpsM = 0, gpsUlt = info.gpsUlt || null, gpsT = info.gpsT != null ? info.gpsT : null, estM = 0, salto = null;
      // v67 (25/12, Bruno: "isso não pode acontecer"): com a tela bloqueada o iPhone para o GPS. Quando ele volta longe de onde parou, soma o caminho
      // pelas ruas entre os dois pontos (o da rota, se ele está nela; senão o mais curto que o Volt acha: errou 14% nos trajetos reais dele). Antes: salto de mais de 1,5 km era jogado fora.
      const peloCaminho = (a, b, dm) => {
        if (rota.linha && rota.linha.length > 1) { const x = projetar(rota, a, 0), y = projetar(rota, b, x.s); if (x.d < 60 && y.d < 60 && y.s - x.s >= dm * 0.9) return y.s - x.s; }
        const mot = self.Nucleo.motivo; let m = 0;
        try { const r = rotas(a, b, { garupa: !!info.garupa }); m = r && r[0] ? Math.min(...r.map(q => q.m)) : 0; } catch {}
        self.Nucleo.motivo = mot;
        return m >= dm * 0.9 ? Math.min(m, dm * 2.5) : dm * 1.3;
      };
      const cortes = []; let ac = 0; for (const p of rota.partes) { cortes.push([ac, p.nome || '']); ac += p.m || 0; }
      const ruaEm = s => { let n = ''; for (const [c, nome] of cortes) { if (c > s) break; n = nome; } return n; };
      return {
        ponto(e) {
          if (!e || e.andado == null) return; const agora = Date.now();
          if (ult && e.andado > ult.s) { const n = ruaEm(ult.s); if (n) { const r = ruas.get(n) || { m: 0, s: 0 }; r.m += e.andado - ult.s; r.s += (agora - ult.t) / 1000; ruas.set(n, r); } }
          if (!ult) ini = e.andado; ult = { s: e.andado, t: agora }; andado = e.andado;
        },
        // gps(p, precisao, velKmh): cada sinal real do GPS. Filtra a tremida de parado: só soma quando andou mais que o erro do sinal.
        gps(p, acc, vel, quando) {
          if (!p || !(acc == null || acc <= 40)) return gpsUlt;
          const ag = quando != null ? quando : Date.now(), sumiu = gpsT != null ? ag - gpsT : 0; gpsT = ag;
          if (!gpsUlt) { gpsUlt = p; return gpsUlt; }
          const k = Math.cos(p[0] * Math.PI / 180), dm = Math.hypot((p[0] - gpsUlt[0]) * 111320, (p[1] - gpsUlt[1]) * 111320 * k);
          const min = vel != null && vel < 4 ? Math.max(20, (acc || 10) * 1.5) : Math.max(6, (acc || 10) * 0.8);
          if (sumiu > 20e3 && dm > 150) {                          // ficou sem GPS e reapareceu longe
            const e = sumiu <= 90 * 6e4 ? peloCaminho(gpsUlt, p, dm) : 0;
            if (e && e / (sumiu / 1000) <= 20) { gpsM += e; estM += e; salto = { m: e, de: ag - sumiu, ate: ag }; }   // até 72 km/h; mais que isso, ou mais de 1h30 sumido, não foi a scooter
            gpsUlt = p; return gpsUlt;
          }
          if (dm > 1500) { gpsUlt = p; return gpsUlt; }            // pulo absurdo (GPS voltou depois de perder o sinal): não soma
          if (dm >= min) { gpsM += dm; gpsUlt = p; }
          return gpsUlt;
        },
        ultGps: () => gpsUlt,
        metrosGps: () => gpsM,
        ultT: () => gpsT,
        estimado: () => estM,                                    // v67: metros somados pelo caminho das ruas (tela bloqueada)
        salto: () => salto,
        fechar(chegou) {
          const d = new Date(t0), seg = Math.round((Date.now() - t0) / 1000), kmRota = Math.max(0, andado - ini) / 1000;
          const kmAnd = gpsM > 0 ? Math.max(gpsM / 1000, kmRota) : kmRota;
          const reg = { quando: d.toISOString(), grupo: info.grupo || null, dia: d.getDay(), hora: +(d.getHours() + d.getMinutes() / 60).toFixed(2), pico: horaDePico(d), destino: info.destino || '', garupa: !!info.garupa, transito: !!info.transito, simulada: !!info.simulada,
            kmPlanejado: +(rota.m / 1000).toFixed(2), kmAndado: +kmAnd.toFixed(2), kmEst: +(estM / 1000).toFixed(2), kmGps: gpsM > 0, segundos: seg, kmh: seg > 20 ? +(kmAnd / (seg / 3600)).toFixed(1) : null, chegou: !!chegou,
            ruas: [...ruas].filter(([, r]) => r.m >= 80 && r.s >= 8).map(([n, r]) => ({ n, m: Math.round(r.m), kmh: +(r.m / r.s * 3.6).toFixed(1) })) };
          // v58: cada recálculo fecha um pedaço, e pedaço com menos de 30 s era jogado fora (9,3 km viravam 4,7). Agora todo pedaço soma na linha da corrida.
          if (!reg.simulada && reg.grupo) {
            const v = lerH(), i = v.findIndex(x => x && x.grupo === reg.grupo), b = juntarH(v.filter(x => x && x.grupo === reg.grupo).map(x => Object.assign({}, x, x.junto ? { segundos: Math.max(30, x.segundos), _s: x.segundos } : {})))[0];
            let c = Object.assign({}, reg, { junto: true });
            if (b) { const s = (b._s != null ? b._s : b.segundos || 0) + seg, k = +((b.kmAndado || 0) + reg.kmAndado).toFixed(2); c = Object.assign({}, b, { junto: true, kmAndado: k, segundos: s, kmh: kmhDe(k, s), kmEst: +((b.kmEst || 0) + reg.kmEst).toFixed(2), kmGps: b.kmGps || reg.kmGps, chegou: b.chegou || reg.chegou, ruas: (b.ruas || []).concat(reg.ruas) }); delete c._s; }
            const resto = v.filter(x => !(x && x.grupo === reg.grupo)); resto.splice(Math.max(0, i), 0, c); gravarH(resto);
          } else if (!reg.simulada && seg >= 30) { const v = lerH(); v.unshift(reg); gravarH(v); }
          return reg;
        },
      };
    },
  };

  // ---------- ciclovias e alagamentos no roteador (01/12/2026) ----------
  // As duas listas viram "op.extra" do Rotas: um multiplicador por quadra (índice do trecho).
  //   ciclovia/ciclofaixa mapeada (ciclovias.js + highway=cycleway do grafo): × 0,85 (preferência leve)
  //   alagamento (alagamentos.js), só com a opção ligada E chovendo: × 30 nas quadras a menos de r metros do ponto
  const CICLO_F = 0.85, ALAG_F = 6;   // v7b: alagamento ×6 (×30 mandava atravessar a cidade)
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
  // 23/12 (Bruno): alças da Nuno de Assis embaixo da Rondon são pista de alta velocidade (ônibus colado, buzina). Nenhuma rota passa ali.
  // caixa = [lat mín, lat máx, lon mín, lon máx]; vale pras vias grandes (classe 3) que estão dentro dela
  const PISTA_CAIXAS = [[-22.3112, -22.3092, -49.0584, -49.0519]];
  let pistaIdx = null;
  function trechosPista() {
    if (pistaIdx) return pistaIdx; pistaIdx = new Set();
    const den = (n, c) => { const p = G.pos[n]; return p[0] > c[0] && p[0] < c[1] && p[1] > c[2] && p[1] < c[3]; };
    G.trechos.forEach((t, i) => { if (t.c === 3 && PISTA_CAIXAS.some(c => t.nome ? den(t.a, c) && den(t.b, c) : den(t.a, c) || den(t.b, c))) pistaIdx.add(i); });
    return pistaIdx;
  }
  function extraBase(alag) {
    const ex = new Map();
    for (const i of trechosPista()) ex.set(i, 1e6);
    for (const i of trechosCiclo()) ex.set(i, (ex.get(i) || 1) * CICLO_F);
    if (alag) for (const i of trechosAlag().keys()) ex.set(i, (ex.get(i) || 1) * ALAG_F);
    try { for (const [i, f] of trechosPerigo()) ex.set(i, (ex.get(i) || 1) * f); } catch {}   // v7: rua ruim (perigos.js) fica mais "cara"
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
  // v74: o que vem de fora é conferido antes de entrar na conta (número é número, alerta tem nível e horas)
  const num = x => x == null || x === '' || !isFinite(+x) ? null : +x;
  const okAviso = a => a && typeof a === 'object' && /^(amarelo|laranja|vermelho)$/.test(a.nivel) && Date.parse(a.de) && Date.parse(a.ate) ? { nivel: a.nivel, texto: String(a.texto || 'alerta').slice(0, 40), de: String(a.de), ate: String(a.ate) } : null;
  const okMedida = m => m && typeof m === 'object' && num(m.mm) != null ? { mm: num(m.mm), onde: String(m.onde || '').slice(0, 40), ha: Math.max(0, num(m.ha) || 0), desde: num(m.desde), chove: m.chove === true ? true : m.chove === false ? false : null } : null;
  // última resposta do medidor + INMET (fica no aparelho por causa da reabertura; é dado público, não tem nada da pessoa)
  let servico = null; try { const s = JSON.parse(localStorage.getItem('pub-tempo-serv')); if (s && Date.now() - s.em >= 0 && Date.now() - s.em < 144e5) servico = { em: +s.em, medidor: !!s.medidor, inmet: !!s.inmet, medida: okMedida(s.medida), medidaEm: +s.medidaEm || +s.em, aviso: okAviso(s.aviso) }; } catch {}
  function guardaServico(x) {
    const ag = Date.now(), ant = servico, ok = x && typeof x === 'object' && !Array.isArray(x);
    if (!ok && ant && ag - ant.em < 15 * 6e4) return;   // uma falha solta não apaga o que ele disse há pouco
    const em = Math.min(ag, Date.parse(ok && x.em) || ag), s = { em, medidor: !!(ok && x.medidor), inmet: !!(ok && x.inmet), medida: ok ? okMedida(x.medida) : null, medidaEm: em };
    if (!s.medidor && !s.medida && ant && ant.medida && ag - ant.medidaEm < 240 * 6e4) { s.medida = ant.medida; s.medidaEm = ant.medidaEm; }   // medidor caiu: a chuva medida continua valendo e envelhece
    s.aviso = s.inmet ? okAviso(x.aviso) : ant && ant.aviso && Date.parse(ant.aviso.ate) > ag ? ant.aviso : null;
    if (ok && x.medida && !s.medida) s.medidor = false; if (ok && x.aviso && !s.aviso) s.inmet = false;   // veio, mas estragado: não é "sem chuva"
    servico = s; try { localStorage.setItem('pub-tempo-serv', JSON.stringify(s)); } catch {}
  }
  // junto = o serviço já respondeu a este pedido; conferido = dá pra confiar (respondeu agora ou há menos de 20 min)
  function aplicaServico(v, junto) {
    const s = servico && (junto || Date.now() - servico.em < 20 * 6e4) ? servico : null;
    v.junto = junto; v.conferido = junto || !!s; v.medidor = s ? s.medidor : undefined; v.inmet = s ? s.inmet : undefined; v.medida = s ? s.medida : null; v.medidaEm = s ? s.medidaEm : null; v.aviso = s ? s.aviso : null;
    return v;
  }
  const tempoServico = () => servico;
  // tempo(p, forcar) -> Promise {temp, desc, icone, dia, chovendo, intens, mmh, prob, resumo, horas:[{hora, temp, prob, mm, icone}], quando} ou null sem internet
  async function tempo(p, forcar) {
    p = p || [-22.3249, -49.07];
    const ch = p[0].toFixed(2) + ',' + p[1].toFixed(2);
    if (!forcar && tempoCache && tempoCache.ch === ch && Date.now() - tempoCache.t < 10 * 6e4) return tempoCache.v;
    if (tempoPend && tempoPend.ch === ch) return tempoPend.pr;
    const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + p[0].toFixed(2) + '&longitude=' + p[1].toFixed(2) +
      '&current=temperature_2m,precipitation,weather_code,is_day&minutely_15=precipitation&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day' +
      '&forecast_hours=16&forecast_minutely_15=16&timezone=America%2FSao_Paulo';   // v6: a hora atual + as próximas (v74: 15, pra sobrar 12 mesmo com a previsão de até 3 h atrás)
    // v74: o app.html já pediu os dois assim que abriu (VOLT_TEMPO); aproveita uma vez, se for a mesma região e recente
    const pre = self.VOLT_TEMPO, cedo = pre && Date.now() - pre.em < 6e4 && Math.abs(p[0] - pre.p[0]) < 0.1 && Math.abs(p[1] - pre.p[1]) < 0.1 ? pre : null; self.VOLT_TEMPO = null;
    const extra = cedo ? cedo.medidor : fetch('https://volt-tempo.balestracorporation.workers.dev/tempo', { signal: self.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }).then(r => r.ok ? r.json() : null).catch(() => null);
    const depois = v => { v.mais = extra.then(x => { guardaServico(x); return aplicaServico(v, true); }); return aplicaServico(v, false); };
    const falhou = async () => {   // sem previsão nova: segue a última (a conta sabe a idade dela), com o medidor e o INMET em dia
      if (tempoCache) return depois(tempoCache.v);
      await Promise.race([extra.then(guardaServico), new Promise(ok => setTimeout(ok, 4000))]); return null;
    };
    const pr = (async () => {
      try {
        let j = cedo ? await cedo.previsao : null;
        if (!j) { const r = await fetch(u, { signal: self.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }); if (!r.ok) return await falhou(); j = await r.json(); }
        if (!j || !j.hourly || !Array.isArray(j.hourly.time)) return await falhou();
        const c = j.current || {}, h = j.hourly || {}, mq = j.minutely_15 || {};
        const agoraMm = Math.max(num(c.precipitation) || 0, num((mq.precipitation || [])[0]) || 0);   // mm nos 15 min de agora
        const mmh = agoraMm * 4, codigo = +c.weather_code || 0, [desc, ic] = WMO(codigo);
        const chovendo = mmh >= 0.2 || (codigo >= 51 && codigo <= 67) || codigo >= 80;
        const horas = (h.time || []).slice(1, 16).map((t, i) => { const k = i + 1, col = n => (h[n] || [])[k], cod = num(col('weather_code')) || 0, tp = num(col('temperature_2m')); return { hora: String(t).slice(11, 13) + 'h', temp: tp == null ? null : Math.round(tp), prob: num(col('precipitation_probability')), mm: num(col('precipitation')), cod, icone: WMO(cod)[1] === 'sol' && !col('is_day') ? 'lua' : WMO(cod)[1], desc: WMO(cod)[0], dia: !!col('is_day') }; });
        const base = Date.parse((h.time || [])[0] + ':00-03:00') || null;   // v74: horas[0] começa aqui; a conta desconta o que já passou
        // resumo de chuva: está chovendo? começa em quanto tempo? senão a maior chance das próximas 3 h
        let resumo = '';
        const mm15 = mq.precipitation || [], t15 = mq.time || [];
        if (chovendo) { let k = 0; while (k < mm15.length && mm15[k] >= 0.05) k++; resumo = (intens(mmh) ? 'Chuva ' + intens(mmh) : desc) + (k > 0 && k < mm15.length ? ' até ' + t15[k].slice(11, 16) : ' agora'); }
        else {
          const k = mm15.findIndex((v, i) => i > 0 && v >= 0.05);
          if (k > 0) resumo = 'Chuva em ' + k * 15 + ' min';
          else { const pm = Math.max(0, ...horas.slice(0, 3).map(x => x.prob || 0)); const hp = horas.slice(0, 3).find(x => x.prob === pm); resumo = pm >= 40 ? pm + '% de chance de chuva' + (hp ? ' às ' + hp.hora : '') : 'Sem chuva nas próximas 3 h'; }
        }
        const v = { base, temp: num(c.temperature_2m) == null ? (horas[0] || {}).temp : Math.round(c.temperature_2m), desc: chovendo && intens(mmh) ? 'Chuva ' + intens(mmh) : desc, icone: chovendo ? (codigo >= 95 ? 'raio' : 'chuva') : (ic === 'sol' && !c.is_day ? 'lua' : ic), dia: !!c.is_day,
          chovendo, intens: intens(mmh), mmh: +mmh.toFixed(1), prob: num((h.precipitation_probability || [])[0]), resumo, horas, quando: new Date() };
        // a previsão não espera o medidor: se ele demorar, entra depois (v.mais)
        depois(v);
        await Promise.race([v.mais, new Promise(ok => setTimeout(ok, 300))]);
        tempoCache = { ch, t: Date.now(), v }; return v;
      } catch { return await falhou(); } finally { tempoPend = null; }
    })();
    tempoPend = { ch, pr }; return pr;
  }
  const tempoUltimo = () => tempoCache ? tempoCache.v : null;

  // ---------- v72: dá pra sair? (janela seca x janela de chuva nas próximas 12 h) ----------
  // Entra o resultado de tempo(); se houver, também t.medida {mm (em 1 h), onde, ha (min desde que mediu), desde (h que começou)} e t.aviso (INMET) {nivel, de, ate, texto}.
  // Hora de risco = 50% ou mais de chance (ou 0,4 mm com pelo menos 30%); a janela só conta se chegar a 60%. Medido em 55 dias (01/11 a 25/12/2026): avisou nos 19 dias que choveu,
  // mas de cada 10 dias avisados choveu em uns 5. Por isso o texto é sempre "pode chover". Chuva forte = 10 mm em 1 h; dura 3 h na mediana de 211 casos desde 2015.
  // v74 (auditoria de 26/12): as horas ficam presas à previsão (t.base) e não ao relógio; "tranquilo" só com medidor e INMET respondendo; a volta pula a chuva e o alerta seguintes.
  const FORTE = 10, AGUA_MIN = 240, BR = 108e5;   // BR: Brasília = UTC-3
  function planoChuva(t) {
    if (!t) return null;
    const agora = t.agora || new Date(), min = agora.getMinutes(), pula = t.base ? Math.max(0, Math.floor((agora - t.base) / 36e5)) : 0, idade = t.quando ? (agora - t.quando) / 6e4 : 0;
    const hs = (t.horas || []).slice(pula, pula + 12); if (hs.length < 6 || idade > 180 || !hs.some(h => h.prob != null || h.mm != null)) return null;   // velha demais ou sem dado: melhor dizer que não sabe
    const h0 = t.base ? t.base + pula * 36e5 : agora - min * 6e4 - agora.getSeconds() * 1000 - agora.getMilliseconds(), hb = d => new Date(+new Date(d) - BR), H = t.base ? hb(h0).getUTCHours() : agora.getHours();
    const velha = idade > 45 ? (d => 'Previsão das ' + d.getUTCHours() + 'h' + ('0' + d.getUTCMinutes()).slice(-2))(hb(t.quando)) : '';
    let m = t.medida || null; if (m && t.medidaEm) { const p = Math.max(0, (agora - t.medidaEm) / 6e4); m = Object.assign({}, m, { ha: m.ha + p, chove: p > 40 ? null : m.chove }); }
    const nh = k => { const h = (H + k) % 24; return h === 0 ? 'meia-noite' : h + 'h'; };   // horas[i] cobre de H+i até H+i+1
    const as = k => { const x = nh(k); return x === 'meia-noite' ? 'a meia-noite' : x === '1h' ? 'a 1h' : 'as ' + x; };
    const das = k => { const x = nh(k); return x === 'meia-noite' ? 'da meia-noite' : x === '1h' ? 'da 1h' : 'das ' + x; };
    const ate = k => as(k).replace(/^as /, 'às ').replace(/^a /, 'à ');
    const mol = h => (h.mm || 0) >= 0.4 && (h.prob == null || h.prob >= 30), risco = h => (h.prob || 0) >= 50 || mol(h), firme = h => (h.prob || 0) >= 60 || mol(h);
    const cru = [], jan = [];
    for (let i = 0; i < hs.length; i++) if (risco(hs[i])) { let f = i; while (f < hs.length && risco(hs[f])) f++; const tr = hs.slice(i, f); if (tr.some(firme)) cru.push({ ini: i, fim: f, max: Math.max(...tr.map(h => h.prob || 0)) }); i = f; }
    for (const x of cru) { const u = jan[jan.length - 1]; if (u && x.ini - u.fim <= 1) { u.fim = x.fim; u.max = Math.max(u.max, x.max); } else jan.push(Object.assign({}, x)); }   // 1 h de folga entre duas chuvas não é hora de sair
    const forte = !!(m && m.mm >= FORTE && m.ha <= AGUA_MIN), semLeitura = !!(m && m.chove === null), chove = (!!t.chovendo && idade <= 60) || !!(m && (m.chove === true || (m.chove === undefined && m.mm >= 0.4 && m.ha <= 20)));
    const j = jan[0] || null, seca = hs.length, temp = pula || t.temp == null ? hs[0].temp : t.temp;
    const r = { agora, forte, agua: forte, janela: j, velha, temp: temp == null ? '–' : temp, horas: hs.map((h, i) => ({ h: nh(i), prob: h.prob || 0, mm: h.mm || 0, temp: i || pula ? (h.temp == null ? '–' : h.temp) : t.temp, icone: i || pula ? h.icone : t.icone, noite: h.dia != null ? !h.dia : ((H + i) % 24 >= 19 || (H + i) % 24 < 6), molha: cru.some(x => i >= x.ini && i < x.fim) })).map(x => { if (x.noite) x.icone = x.icone === 'sol' ? 'lua' : x.icone === 'solnuvem' ? 'nuvem' : x.icone; return x; }), medida: m, aviso: t.aviso && Date.parse(t.aviso.ate) > +agora ? Object.assign({}, t.aviso) : null, sairH: null, chuvaH: null };
    // alerta oficial laranja ou vermelho: vale a partir de 30 min antes de começar
    const br = d => { const x = hb(d); return x.getUTCHours() + 'h' + (x.getUTCMinutes() ? ('0' + x.getUTCMinutes()).slice(-2) : ''); }, a = r.aviso;
    if (a) a.quando = 'até ' + br(a.ate) + (hb(a.ate).getUTCDate() !== hb(agora).getUTCDate() ? ' de amanhã' : '');
    const falta = a && a.nivel !== 'amarelo' ? (Date.parse(a.de) - agora) / 6e4 : 1e9, al = falta < 720 ? { ini: Math.max(0, Math.floor((Date.parse(a.de) - h0) / 36e5)), fim: Math.ceil((Date.parse(a.ate) - h0) / 36e5), ja: falta <= 30 } : null;
    // primeira hora boa a partir de k, sem cair dentro de outra chuva ou do alerta (nem com menos de 1 h de folga)
    const livreDe = k => { for (let mudou = true; mudou;) { mudou = false; for (const x of al ? jan.concat(al) : jan) if (x.ini <= k + 1 && k < x.fim) { k = x.fim; mudou = true; } } return k; };
    const semFim = al && al.fim >= seca ? 'Alerta do INMET ' + a.quando : '';
    const jaj = !!j && (j.ini === 0 || (j.ini === 1 && min >= 45)), conferindo = !!t.mais && !t.conferido;
    if (chove) {
      let k = j && j.ini === 0 ? j.fim : min >= 40 ? 2 : 1;
      if (forte) k = Math.max(k, 3 - (m.desde != null ? (H - m.desde + 24) % 24 : 0));
      const cor = k; k = livreDe(k);
      r.estado = 'chove'; r.sairH = k; r.chuvaH = 0;
      for (let i = 0; i < Math.min(cor, r.horas.length); i++) r.horas[i].molha = true;
      r.titulo = forte ? 'Espere a chuva passar' : 'Chovendo agora';
      r.sub = k >= seca ? semFim || 'Sem hora prevista pra parar' : 'Deve dar pra sair perto ' + das(k);
    } else if (jaj || (forte && j && j.ini <= 1)) {
      r.estado = 'risco'; r.chuvaH = 0; r.sairH = livreDe(j.fim);
      r.titulo = jaj ? 'Pode chover a qualquer hora' : 'Pode voltar a chover'; r.sub = r.sairH >= seca ? semFim || 'Risco nas próximas 12 horas' : 'Mais tranquilo depois ' + das(r.sairH);
    } else if (forte && semLeitura) {
      r.estado = 'depois'; r.sairH = 0; r.chuvaH = j ? j.ini : null;
      r.titulo = 'Olhe a rua antes de sair'; r.sub = 'Choveu forte e o medidor parou de responder';
    } else if (j) {
      r.estado = forte ? 'depois' : 'antes'; r.chuvaH = j.ini; r.sairH = 0;
      r.titulo = forte ? 'Já dá pra sair' : 'Melhor ir antes ' + das(j.ini);
      r.sub = 'Pode chover ' + das(j.ini) + (j.fim >= seca ? ' em diante' : ' ' + ate(j.fim) + (jan[1] ? ' e de novo ' + ate(jan[1].ini) : ''));
      if (conferindo) { r.titulo = 'Pode chover ' + das(j.ini); r.sub = 'Conferindo a chuva de agora'; }
    } else {
      r.estado = forte ? 'depois' : 'livre'; r.sairH = 0;
      r.titulo = forte ? 'Já dá pra sair' : 'Pode sair tranquilo'; r.sub = forte ? 'Só evite onde alaga' : 'Sem chuva prevista até ' + as(seca);
      const tv = hs.findIndex(risco);
      if (!forte) {
        if (tv >= 0) { r.titulo = 'Dá pra sair'; r.sub = tv ? 'Chance de chuva perto ' + das(tv) : 'Chance de chuva nesta hora'; }
        else if (a || hs.some(h => h.prob == null || h.prob >= 30 || (h.mm || 0) >= 0.4 || (h.cod || 0) >= 95)) { r.titulo = 'Dá pra sair'; r.sub = 'Chance baixa de chuva até ' + as(seca); }
        // sem confirmação do medidor não existe "pode sair": só o que a previsão diz
        if (conferindo) { r.titulo = tv >= 0 ? 'Pode chover hoje' : 'Sem chuva prevista'; r.sub = 'Conferindo a chuva de agora'; }
        else if (t.medidor === false || semLeitura) { r.titulo = tv >= 0 ? 'Pode chover hoje' : 'Sem chuva prevista'; r.sub = 'Sem medição da chuva de agora'; }
        else if (t.inmet === false && r.titulo === 'Pode sair tranquilo') r.titulo = 'Dá pra sair';
      }
    }
    if (velha && !chove) { if (r.estado === 'livre') r.titulo = hs.some(risco) ? 'Pode chover hoje' : 'Sem chuva prevista'; if (r.estado === 'livre' || conferindo) r.sub = velha + ', sem atualizar'; }
    r.falta = r.chuvaH > 0 ? r.chuvaH * 60 - min : null;   // minutos até a chuva (a rota compara com a hora de chegada)
    if (al && !chove) {   // nunca dizer que está tranquilo dentro dele
      if (al.ja) { r.titulo = 'Tempestade a qualquer hora'; r.sub = j ? (j.ini ? 'Maior chance ' + das(j.ini) + ' ' + ate(j.fim) : 'Maior chance até ' + as(j.fim)) : 'Alerta do INMET ' + a.quando; r.estado = 'risco'; r.chuvaH = 0; r.falta = null; }
      else if (r.estado !== 'risco' && (r.falta == null || falta <= r.falta)) { const x = br(a.de); r.estado = 'antes'; r.chuvaH = Math.min(seca - 1, Math.max(1, al.ini)); r.falta = falta; r.titulo = 'Melhor ir antes ' + (/^0h$/.test(x) ? 'da meia-noite' : (/^[01]h/.test(x) ? 'da ' : 'das ') + x); r.sub = 'Alerta de tempestade ' + a.quando; }
    }
    return r;
  }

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
    let dito = new Map(), chegou = false;
    const LAT = 0.8;   // v7: segundos que a fala leva pra começar
    return {
      iniciar(nome) { dito = new Map(); chegou = false; return { texto: 'Vamos lá' + (nome ? ' até ' + nome : '') + '.', urgente: true }; },
      evento(e) {
        if (!e || !e.manobra) return null;
        if (e.chegou) { if (chegou) return null; chegou = true; return { texto: 'Você chegou ao seu destino.', urgente: true }; }
        const m = e.manobra, id = Math.round((m.s != null ? m.s : e.andado + m.dist) / 5), d = m.dist, fim = m.icone === 'chegada';
        // v7: com velocidade, as fases são por tempo até a manobra (mínimo 12 km/h no cálculo); sem velocidade, pelas distâncias de antes
        const temV = !!e.porTempo && e.vel != null && e.vel >= 0, v = temV ? Math.max(12, e.vel) / 3.6 : 0, t = temV ? d / v : null;
        const dFala = temV ? Math.max(0, d - v * LAT) : d;
        const logo = !fim && m.logo ? ' e logo depois à ' + m.logo : '';
        const tx = m.texto || 'Siga', novo = !dito.has(id), oque = fim ? 'seu destino' : tx.toLowerCase() + naRua(m.rua) + logo;
        if (novo) dito.set(id, (temV ? t <= 7 : d <= 70) ? 2 : 0);   // curva que já surge colada: pula o "em X metros" e fala só o "agora"
        let fase = 0, texto = '';
        const f3 = temV ? t <= 3.5 + LAT : d <= 35, f2 = temV ? t <= 12 : d <= 130, f1 = temV ? t <= 30 && t > 18 && d >= 120 : d <= 450 && d > 220;
        if (f3) { fase = 3; texto = fim ? 'Seu destino está logo à frente.' : 'Agora, ' + tx.toLowerCase() + naRua(m.rua) + logo + '.'; }
        else if (f2) { fase = 2; texto = fim ? 'Em ' + dizDist(dFala) + ', você chega ao seu destino.' : 'Em ' + dizDist(dFala) + ', ' + oque + '.'; }
        else if (f1) { fase = 1; texto = fim ? 'Seu destino fica a ' + dizDist(dFala) + '.' : 'Em ' + dizDist(dFala) + ', ' + oque + '.'; }
        else if (novo && d >= 700 && (!temV || t > 35)) return { texto: 'Siga em frente por ' + dizDist(d) + '.', urgente: false };
        if (!fase || fase <= (dito.get(id) || 0)) return null;
        dito.set(id, fase);
        // curva logo em seguida já foi dita junto ("... e logo depois à esquerda"): não repete por cima da fala
        if (logo && fase >= 2 && m.logoS != null) { const id2 = Math.round(m.logoS / 5); dito.set(id2, Math.max(dito.get(id2) || 0, fase)); }
        return { texto, urgente: fase >= 2 };
      },
    };
  }

  // ---------- v7b: bateria inteligente (fase 1, tudo neste aparelho) ----------
  // v69: gasto (%) = km × (subida da rota ÷ subida normal de Bauru) × 100/média × frio (<15 °C) 1,1 × chuva 1,05 × velocidade (>30 km/h) 1,1
  // A base sai do modelo (CHUTE conservador: autonomia de fábrica não conferida) e vai sendo trocada pela média das viagens da pessoa.
  const MODELOS = [
    { id: 'panda-r13', nome: 'Panda R13 1000W', km: 40 },          // v33b: estimativa inicial 40 km (média das scooters, Bruno 12/12); a medição pelo ODO substitui
    { id: 'e500', nome: 'Scooter elétrica 500W', km: 25 },         // CHUTE
    { id: 'e800', nome: 'Scooter elétrica 800W', km: 30 },         // CHUTE
    { id: 'e1000', nome: 'Scooter elétrica 1000W', km: 40 },       // CHUTE
    { id: 'e2000', nome: 'Scooter elétrica 2000W', km: 45 },       // CHUTE
    { id: 'bike', nome: 'Bicicleta elétrica', km: 40 },            // CHUTE
    { id: 'outro', nome: 'Outro (digitar)', km: 30 } ];            // CHUTE
  const SUBIDA_KM = 0.02, SUBIDA_NORMAL = 21,   // v69: Bauru sobe ~21 m por km (39 rotas, 17 a 25); a média por carga já foi medida nessas ruas
     GARUPA = 40 / 35, FRIO = 1.1, CHUVA = 1.05, RAPIDO = 1.1;
  // v54: conta de autonomia por faixas (ver bateria._calc): janela de 20 cargas, peso 0,95 por posição, grades de cálculo
  const JANELA = 20, DECAI = 0.95, VARIA = 0.10;   // v68 (Bruno 25/12): 20 cargas (eram 15, com peso 0,92)
  const INFLA1 = 1.4, INFLA2 = 1.9;   // quanto as cargas discordam (1 = combinam)
  const NIVEIS = [[0, 2, 'Aprendendo', 0.9], [3, 7, 'Boa', 0.9], [8, 14, 'Ótima', 0.95], [15, JANELA, 'Excelente', 1]];   // cargas fechadas: de, até, nome, folga (0,9 = conta 10% a menos no "dá pra ir?")
  const AGRID = []; for (let a = 12; a <= 130; a += 1.5) AGRID.push(a);
  const L0G = []; for (let l = 0; l <= 100; l += 2.5) L0G.push(l);
  const FGRID = [1, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6];
  const erf = x => { const s = x < 0 ? -1 : 1; x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)); };
  const KCONV = AGRID.map(a => { const w = AGRID.map(b => Math.exp(-0.5 * Math.pow((b - a) / (VARIA * a), 2))), s = w.reduce((t, x) => t + x, 0); return w.map(x => x / s); });
  const CHPF = 'pub-perfil', CHBL = 'pub-bat-leitura', CHBA = 'pub-bat-amostras', CHCG = 'pub-bat-cargas', CHRG = 'pub-bat-reg';
  const lerJ = (k, def) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch { return def; } };
  const gravJ = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const bateria = {
    MODELOS,
    // perfil salvo; na versão pessoal (cofre presente) já vem o do dono
    perfil() {
      const p = lerJ(CHPF, null); if (p && p.nome) return p;
      if (self.VOLT_PESSOAL) return { nome: 'Bruno', apelido: 'Pantera', modelo: 'panda-r13', painel: 'barras', barras: 5, pronto: true };
      return null;
    },
    salvarPerfil(p) { const v = Object.assign({}, bateria.perfil() || {}, p || {}); delete v.pronto; return gravJ(CHPF, v) ? v : null; },
    modelo(id) { return MODELOS.find(m => m.id === id) || MODELOS.find(m => m.id === 'outro'); },
    nomeModelo(p) { p = p || bateria.perfil() || {}; return p.modelo === 'outro' ? (p.modeloOutro || 'Outro') : bateria.modelo(p.modelo).nome; },
    // painel: {tipo:'barras'|'pct'|'ambos', n}. 'ambos' usa a %, que é mais precisa
    painel() { const p = bateria.perfil() || {}; const tipo = p.painel === 'pct' || p.painel === 'ambos' ? p.painel : 'barras'; return { tipo, n: [4, 5, 6, 8, 10].includes(+p.barras) ? +p.barras : 5, usaPct: tipo !== 'barras' }; },
    // k barrinhas acesas de n: o meio da faixa ((k-0,5)/n); cheia = 100 só no "Carreguei"
    pctDeBarras: (k, n) => Math.max(0, Math.min(100, k >= n ? 100 - 50 / n : (k - 0.5) / n * 100)),
    barrasDePct: (pct, n) => Math.max(0, Math.min(n, Math.ceil(Math.round(pct) / 100 * n - 1e-9))),
    leitura() { const l = lerJ(CHBL, null); return l && Number.isFinite(+l.pct) ? l : null; },
    salvarLeitura(pct, info = {}) { const l = { pct: Math.max(0, Math.min(100, +pct)), quando: new Date().toISOString(), unidade: info.unidade || 'pct', n: info.n || null, cheia: !!info.cheia }; gravJ(CHBL, l); return l; },
    // fator das condições: {garupa, temp, chuva, kmh}
    fator(c = {}) { return (c.garupa ? bateria.fatorGarupa() : 1) * (c.temp != null && c.temp < 15 ? FRIO : 1) * (c.chuva ? CHUVA : 1) * (c.kmh != null && c.kmh > 30 ? RAPIDO : 1); },
    amostras: () => { const v = lerJ(CHBA, []); return Array.isArray(v) ? v : []; },
    // v27 (bateria por carga, 11/12): a cada "Carreguei" o dono anota o ODO do painel e quanto tinha antes de pôr pra carregar.
    // Entre duas cargas seguidas: km rodados (ODO) e % gasta (cheia -> o que sobrou). Pega TODO rolê, com ou sem o app.
    cargas: () => { const v = lerJ(CHCG, []); return Array.isArray(v) ? v.filter(x => x && x.quando) : []; },
    ultimaCarga: () => bateria.cargas()[0] || null,
    registrarCarga(c = {}) {
      const odo = Number.isFinite(+c.odo) && +c.odo > 0 ? Math.round(+c.odo * 10) / 10 : null;
      const antes = c.antes != null && Number.isFinite(+c.antes) ? Math.max(0, Math.min(100, +c.antes)) : null;
      const v = bateria.cargas(); v.unshift({ quando: new Date().toISOString(), odo, antes, unidade: c.unidade || 'barras', n: c.n || null });
      return gravJ(CHCG, v.slice(0, 200));
    },
    // v35 (Bruno 12/12): "Registrar bateria" a qualquer hora, sem GPS: {quando, odo, carregou:'nao'|'cheia'|'parcial'|'inicio', antes (% antes de carregar, opcional), pct (nível agora)}.
    // Uma carga medida = de um registro de carga até o último nível conhecido antes da carga seguinte. O ODO conta tudo o que rodou, com ou sem o app.
    registros() {
      let v = lerJ(CHRG, null);
      if (!Array.isArray(v)) {   // migra as cargas antigas (cada uma = "carreguei até encher")
        v = bateria.cargas().map(c => ({ quando: c.quando, odo: c.odo, carregou: 'cheia', antes: c.antes, pct: 100, unidade: c.unidade, n: c.n, ignorar: !!c.ignorar }));
        gravJ(CHRG, v);
      }
      return v.filter(x => x && x.quando);
    },
    ultimoOdo() { const r = bateria.registros().find(x => x.odo != null); return r ? r.odo : null; },
    registrar(r = {}) {
      bateria._pg = null;
      const odo = Number.isFinite(+r.odo) && +r.odo > 0 ? Math.round(+r.odo * 10) / 10 : null;
      const lim = x => x == null || !Number.isFinite(+x) ? null : Math.max(0, Math.min(100, +x));
      const carregou = ['cheia', 'parcial'].includes(r.carregou) ? r.carregou : 'nao';
      const pct = carregou === 'cheia' ? 100 : lim(r.pct);
      const v = bateria.registros(); v.unshift(Object.assign({ quando: new Date().toISOString(), odo, carregou, antes: carregou === 'nao' ? null : lim(r.antes), pct, unidade: r.unidade || 'barras', n: r.n || null }, r.semReg ? { semReg: true } : null, r.odoOk ? { odoOk: true } : null));
      if (pct != null) bateria.salvarLeitura(pct, { unidade: r.unidade || 'barras', n: r.n, cheia: carregou === 'cheia' });
      const ok = gravJ(CHRG, v.slice(0, 400)); bateria._est = null; return ok;   // v68: o número e a barra andam na hora
    },
    // ---------- v54 (Bruno 20/12): autonomia por FAIXAS, com incerteza ----------
    // Cada leitura é uma FAIXA, não um número: 4 de 5 barrinhas = entre 60% e 80%. Cada carga (registro de carga até a seguinte) guarda
    // TODAS as leituras com ODO que aconteceram nela, não só a última. A autonomia sai da conta de verossimilhança abaixo.
    // faixa(pct, unidade, n): pct guardado (meio da faixa, ou 90/95 pra "todas acesas") -> {lo, hi}. 100 só vem de "Carreguei até encher".
    faixa(pct, unidade, n) {
      pct = Math.max(0, Math.min(100, +pct));
      if (pct >= 99.5) return { lo: 97, hi: 100 };
      if (unidade === 'barras' && n >= 2) {
        const w = 100 / n; if (pct <= 0.01) return { lo: 0, hi: w / 2 };
        const k = bateria.barrasDePct(pct, n);
        return { lo: (k - 1) * w, hi: k >= n ? 100 : k * w };
      }
      return { lo: Math.max(0, pct - 2.5), hi: Math.min(100, pct + 2.5) };
    },
    _faixaDe(r, pct) {   // registros antigos podem não ter unidade/n: cai no painel do perfil
      const pn = bateria.painel(), un = r.unidade || (r.n ? 'barras' : pn.usaPct ? 'pct' : 'barras'), n = [4, 5, 6, 8, 10].includes(+r.n) ? +r.n : pn.n;
      return Object.assign(bateria.faixa(pct, un, n), { larg: un === 'barras' ? 100 / n : 5 });
    },
    // v57 (Bruno 21/12): km que o app gravou entre dois registros (serve pra desconfiar de ODO repetido)
    // op (v69): {garupa: só as com garupa, fora: grupo da corrida em andamento, extra: corrida livre ainda aberta, parte: corrida que já tinha começado conta só o pedaço depois de `de`}
    kmApp(de, ate, op = {}) {
      const a = Date.parse(de), b = ate ? Date.parse(ate) : Infinity; let km = 0;
      for (const x of juntarH(lerH()).filter(x => !(op.fora && x && x.grupo === op.fora)).concat(op.extra || [])) {
        const t = x && !x.simulada ? Date.parse(x.quando) : NaN, d = (+(x && x.segundos) || 0) * 1000; if (!(t < b) || (op.garupa && !x.garupa)) continue;
        if (t >= a) km += +x.kmAndado || 0; else if (op.parte && d > 0 && t + d > a) km += (+x.kmAndado || 0) * (t + d - a) / d;
      }
      return Math.round(km * 10) / 10;
    },
    // ODO repetido = {km gravados pelo app, km que o ODO andou}, ou null se o número faz sentido
    odoEstranho(odo) {
      const u = bateria.registros().find(x => x.odo != null); if (!u || odo == null) return null;
      const km = bateria.kmApp(u.quando), dif = Math.round((odo - u.odo) * 10) / 10;
      return km >= 1.5 && dif < km * 0.7 ? { km, dif } : null;
    },
    // v66 (Bruno 24/12: "simplificar os registros"): a pessoa só diz as barrinhas e o ODO; o app descobre se carregou.
    // Subiu = carregou (todas acesas = encheu). Todas acesas de novo depois de rodar mais de 1/3 da autonomia = encheu no meio.
    // Uma barrinha a mais em até 1 h, sem rodar e sem encher = o painel se recuperou parado, não é carga.
    deduzir(pct, odo) {
      const pn = bateria.painel(), u = bateria.registros().find(x => x.pct != null); if (!u || pct == null) return 'nao';
      const nivel = x => pn.usaPct ? +x : bateria.barrasDePct(x, pn.n), a = nivel(u.pct), b = nivel(pct), cheio = pn.usaPct ? b >= 98 : b >= pn.n;
      const km = odo != null && u.odo != null ? odo - u.odo : 0, passo = pn.usaPct ? 5 : 0;
      if (b > a + passo) {
        if (!cheio && !pn.usaPct && b === a + 1 && km < 1 && Date.now() - Date.parse(u.quando) < 36e5) return 'nao';
        return cheio ? 'cheia' : 'parcial';
      }
      return cheio && km > bateria.estimativa().solo.autonomia / 3 ? 'cheia' : 'nao';
    },
    // v69 (Bruno 25/12: andando marca 2, parada marca 4): o painel subiu, mas pode ser só oscilação? Só dispensa a pergunta "Você carregou?"
    // quando encheu tudo, subiu mais de 1 barrinha (ou 20%) e deu tempo de carregar (30 min por barrinha). Devolve {de, para, min} ou null.
    subiuSemCerteza(pct) {
      const pn = bateria.painel(), u = bateria.registros().find(x => x.pct != null); if (!u || pct == null) return null;
      const nivel = x => pn.usaPct ? Math.round(+x) : bateria.barrasDePct(x, pn.n), de = nivel(u.pct), para = nivel(pct), min = (Date.now() - Date.parse(u.quando)) / 6e4;
      const sobe = (para - de) / (pn.usaPct ? 20 : 1), cheio = pn.usaPct ? para >= 98 : para >= pn.n;
      return para > de && !(cheio && sobe > 1 && min >= 30 * sobe) ? { de, para, min: Math.max(1, Math.round(min)) } : null;
    },
    // gastou MUITO menos que o normal (ou a bateria subiu sem carga anotada) = provável carga sem registro. r = o registro que vai entrar.
    gastoEstranho(r) {
      const nivel = r.carregou === 'nao' ? r.pct : r.antes; if (nivel == null || r.odo == null) return false;
      const e = bateria.estimativa(), v = bateria.registros(), f = bateria._faixaDe(r, nivel);
      const u = v.find(x => x.pct != null); if (!u) return false;
      if (f.lo > (u.carregou === 'cheia' ? 100 : bateria._faixaDe(u, u.pct).hi) + 5) return true;
      const md = bateria.medicao([Object.assign({}, r, { quando: new Date().toISOString() })].concat(v)), c = r.carregou === 'nao' ? md.aberto : md.ciclos[md.ciclos.length - 1];
      if (!c || !e.usados.length || c.km < 8) return false;      // sem carga medida ainda, ou trecho curto: não dá pra desconfiar
      const fim = c.obs[c.obs.length - 1]; if (fim.odo !== r.odo) return false;
      const maxGasto = c.ini.hi - fim.lo;                          // o máximo que pode ter gasto, dentro das barrinhas
      return maxGasto <= 0 || c.km / maxGasto * 100 > e.solo.hi * 1.2;
    },
    // cargas medidas (fechadas) + a que está em andamento. Cada uma leva a lista de leituras (obs) com ODO, em ordem.
    medicao(lista) {
      const v = (lista || bateria.registros()).slice().reverse(), out = [];   // do mais velho pro mais novo
      // v62 (Bruno 23/12): ODO repetido (o app gravou corrida no meio, ou a bateria caiu mais de uma barrinha) = não dá pra saber quantos km
      // foram de cada carga. Antes completava com os km do app e a carga seguinte inflava (39 km com 50% = 79 km). Agora as duas ficam de fora.
      for (let i = 1; i < v.length; i++) {
        const a = v[i - 1], r = v[i], nv = r.carregou === 'nao' ? r.pct : r.antes; if (r.odo == null || r.odoOk || r.odo !== a.odo) continue;
        if (bateria.kmApp(a.quando, r.quando) >= 1.5 || (a.pct != null && nv != null && bateria._faixaDe(a, a.pct).lo > bateria._faixaDe(r, nv).hi + 1)) v[i] = Object.assign({}, r, { _rep: true });
      }
      let ini = null, obs = [];
      const ponto = (r, pct, tipo) => { const f = bateria._faixaDe(r, pct); if (tipo === 'cheia') { f.lo = 97; f.hi = 100; } return Object.assign({ odo: r.odo, quando: r.quando, pct: +pct, tipo }, f); };
      const monta = (prox) => {
        if (!ini || ini.odo == null) return null;
        const o = obs.slice(); if (prox && prox.antes != null && prox.odo != null) o.push(ponto(prox, prox.antes, 'antes'));
        const ok = []; let ult = ini.odo;
        for (const x of o) { if (x.odo == null || x.odo < ult - 0.05) continue; ok.push(x); ult = Math.max(ult, x.odo); }   // ODO que volta atrás = digitado errado: ignora a leitura
        if (!ok.length) return null;
        const fim = ok[ok.length - 1], km = fim.odo - ini.odo, gasto = ini.pct - fim.pct;
        if (km < 1 || km > 400) return null;
        return { km, gasto, de: ini.quando, quando: prox ? prox.quando : fim.quando, aberto: !prox, ini, obs: ok,
          autonomia: km >= 3 && gasto >= 15 ? Math.round(km / gasto * 100) : null };   // ciclo curto: sem número solto, só ajuda a faixa
      };
      for (const r of v) {
        if (r._rep) {                                              // fecha no último nível confiável; a próxima carga recomeça do zero
          if (r.carregou === 'nao') continue;
          const c = ini && !r.ignorar ? monta({ quando: r.quando }) : null; if (c) out.push(c);
          ini = null; obs = []; continue;
        }
        if (r.semReg && ini) {                                     // v57: carregou sem registrar no meio: fecha no último nível confiável e recomeça daqui
          const c = r.ignorar ? null : monta({ quando: r.quando }); if (c) out.push(c);
          ini = r.pct != null ? ponto(r, r.pct, r.carregou === 'nao' ? 'leitura' : r.carregou) : null; obs = []; continue;
        }
        if (r.carregou === 'cheia' || r.carregou === 'parcial' || r.carregou === 'inicio') {
          if (ini && !r.ignorar) { const c = monta(r); if (c) out.push(c); }
          ini = r.pct != null ? ponto(r, r.pct, r.carregou) : null; obs = [];
        } else if (r.pct == null) continue;
        else if (!ini) { ini = ponto(r, r.pct, 'leitura'); obs = []; }
        else if (r.odo != null) obs.push(ponto(r, r.pct, 'nao'));
      }
      const ab = ini ? monta(null) : null;
      // v62: nem no melhor caso das barrinhas a carga pode render mais que 1,75x o modelo: foi carga sem registro no meio (16 a 20/12: 32 km com 30%)
      const teto = bateria.modelo((bateria.perfil() || {}).modelo).km * 1.75, cabe = c => { const g = c.ini.hi - c.obs[c.obs.length - 1].lo; return c.km < 8 || (g > 0 && c.km / g * 100 <= teto); };
      return { ciclos: out.filter(cabe), atual: ab ? { km: ab.km, gasto: ab.gasto, de: ab.de } : null, aberto: ab };
    },
    ignorarCiclo(quando) { const v = bateria.registros(), c = v.find(x => x.quando === quando); if (!c) return false; c.ignorar = true; bateria._pg = null; bateria._est = null; return gravJ(CHRG, v); },
    recomecar() { const u = bateria.registros()[0]; bateria._pg = null; bateria._est = null; gravJ(CHRG, u ? [Object.assign({}, u, { carregou: 'inicio', antes: null, ignorar: false })] : []); gravJ(CHBA, []); return true; },
    // v54: a conta. Janela das últimas 20 cargas (a aberta conta), peso 0,95^posição (a mais nova vale 1, a 15ª vale ~0,3).
    // Por carga: o nível de partida é uma faixa (carga cheia = ~100%; carga PARCIAL = a leitura, mas com folga de uma barrinha pra baixo,
    // porque o painel mostra "cheio" com a carga de superfície e cai nos primeiros km). Cada leitura depois é uma faixa; o gasto previsto
    // (100 × km ÷ autonomia) tem que cair dentro dela. Leitura logo depois da carga (< 2,5 km) pesa metade. Cada carga pode ter autonomia
    // um pouco diferente (10%: vento, subida, temperatura), e a autonomia da pessoa é a média delas. O resultado é uma distribuição:
    // mediana = "29 km", meia-largura (16%–84%) = "±6". Zero cargas = estimativa do modelo, com ± largo. Quanto mais dado, mais estreito.
    // Confiança % = 100 × (1 − (±/autonomia) / 30%). Enquanto < 70% (±9% da autonomia), conta 10% a menos por segurança.
    _calc(cics, rides, inicial, guarda) {   // guarda (v68): o que já foi calculado de cada carga, pra _devagar não refazer tudo a cada passo
      const J = JANELA, usados = cics.slice(-J), n = usados.length, A = AGRID, nA = A.length, S = 3, EPS = 0.03;
      const phi = z => 0.5 * (1 + erf(z / Math.SQRT2));
      const peff = (l, lo, hi) => (1 - EPS) * Math.max(0, phi((hi - l) / S) - phi((lo - l) / S)) + EPS * 0.2;
      // 1. trechos de cada carga (km pelo ODO e fração de garupa de cada trecho, pelas corridas do histórico)
      for (const c of usados) {
        const pts = [c.ini].concat(c.obs); c.pts = pts; c.seg = [];
        for (let i = 1; i < pts.length; i++) {
          const dodo = Math.max(0, pts[i].odo - pts[i - 1].odo), t0 = Date.parse(pts[i - 1].quando), t1 = Date.parse(pts[i].quando);
          let kg = 0; for (const x of rides) { const t = Date.parse(x.quando); if (x.garupa && t >= t0 && t < t1) kg += +x.kmAndado || 0; }
          c.seg.push({ dodo, fG: dodo > 0 ? Math.max(0, Math.min(1, kg / dodo)) : 0 });
        }
        const kt = c.seg.reduce((t, s) => t + s.dodo, 0); c.fG = kt > 0 ? c.seg.reduce((t, s) => t + s.dodo * s.fG, 0) / kt : 0;
        // nível de partida: faixa da leitura (+ folga pra baixo se a carga foi parcial, metade do peso)
        const ini = c.ini, ext = ini.tipo === 'parcial' ? ini.larg : 0, s0 = ini.tipo === 'cheia' ? 1.5 : S;
        c.l0 = L0G.map(l => Math.max(0, phi((ini.hi - l) / s0) - phi((ini.lo - l) / s0)) + (ext ? 0.5 * Math.max(0, phi((ini.lo - l) / s0) - phi((ini.lo - ext - l) / s0)) : 0));
        const sm = c.l0.reduce((t, x) => t + x, 0) || 1; c.l0 = c.l0.map(x => x / sm);
        c.peso = Math.pow(DECAI, n - 1 - usados.indexOf(c));
      }
      // 2. verossimilhança da carga em função da autonomia dela (e do fator de garupa f)
      const memo = guarda || new Map(), convs = memo.convs || (memo.convs = new Map());   // carga sem garupa não depende de f: calcula uma vez; com garupa, uma vez por f
      const lik = (c, f) => { const k = c.fG > 0.001 ? f : 0; let m = memo.get(c); if (!m) memo.set(c, m = new Map()); let r = m.get(k); if (!r) m.set(k, r = lik0(c, f)); return r; };
      const lik0 = (c, f) => {
        const d = [0]; for (let i = 1; i < c.pts.length; i++) d.push(d[i - 1] + c.seg[i - 1].dodo * (1 + (f - 1) * c.seg[i - 1].fG));
        const pe = c.pts.map((p, i) => i && (p.tipo === 'nao' && d[i] < 2.5 && c.ini.tipo !== 'leitura' && c.ini.tipo !== 'inicio') ? 0.5 : 1);   // 1ª leitura logo após a carga: peso 1/2
        const out = new Float64Array(nA);
        for (let a = 0; a < nA; a++) {
          let acc = 0;
          for (let k = 0; k < L0G.length; k++) {
            const w0 = c.l0[k]; if (w0 < 2e-3) continue;
            let s = 0; for (let i = 1; i < c.pts.length; i++) s += pe[i] * Math.log(peff(L0G[k] - 100 * d[i] / A[a], c.pts[i].lo, c.pts[i].hi));
            acc += w0 * Math.exp(s);
          }
          out[a] = acc;
        }
        return out;
      };
      // 3. garupa: só dá pra medir com 3+ cargas, algumas com garupa e outras sem. Senão f = 40/35 (o chute do Bruno) com incerteza.
      const comG = usados.filter(c => c.fG >= 0.3).length, semG = usados.filter(c => c.fG < 0.3).length, medir = n >= 3 && comG > 0 && semG > 0;
      const FG = medir ? FGRID : [GARUPA], pf = FG.map(f => medir ? Math.exp(-0.5 * Math.pow((f - GARUPA) / 0.12, 2)) : 1);
      const prA = A.map(a => Math.exp(-0.5 * Math.pow((Math.log(a) - Math.log(inicial)) / 0.35, 2)) / a);
      const lp = FG.map((f, fi) => {
        const base = A.map((a, i) => Math.log(prA[i] + 1e-300));
        for (const c of usados) {
          const l = lik(c, f); let cv = convs.get(l);
          if (!cv) { cv = new Float64Array(nA); for (let a = 0; a < nA; a++) { let s = 0; for (let b = 0; b < nA; b++) s += KCONV[a][b] * l[b]; cv[a] = Math.log(s + 1e-300); } convs.set(l, cv); }
          for (let a = 0; a < nA; a++) base[a] += c.peso * cv[a];
        }
        return base;
      });
      let mx = -Infinity; for (const r of lp) for (const x of r) if (x > mx) mx = x;
      const post = lp.map((r, fi) => r.map(x => Math.exp(x - mx) * pf[fi])), tot = post.reduce((t, r) => t + r.reduce((u, x) => u + x, 0), 0) || 1;
      // 4. números finais: solo = mediana e ± da autonomia; garupa = A ÷ f (f medido, ou o chute com folga de 0,08 quando não dá pra medir)
      const quant = (par) => {   // 16%, 50% e 84% da distribuição, interpolando entre os pontos da grade
        par.sort((x, y) => x[0] - y[0]); const r = []; let c = 0, ant = null;
        const qs = [0.16, 0.5, 0.84]; let i = 0;
        for (const [v, p] of par) {
          const meio = c + p / 2;
          while (i < 3 && meio >= qs[i]) { r.push(ant ? ant[0] + (v - ant[0]) * (qs[i] - ant[1]) / Math.max(1e-12, meio - ant[1]) : v); i++; }
          c += p; ant = [v, meio];
        }
        while (r.length < 3) r.push(par[par.length - 1][0]); return r;
      };
      const solo = [], gar = []; let fMed = 0;
      for (let fi = 0; fi < FG.length; fi++) for (let a = 0; a < nA; a++) { const p = post[fi][a] / tot; solo.push([A[a], p]); fMed += FG[fi] * p; }
      if (medir) for (let fi = 0; fi < FG.length; fi++) for (let a = 0; a < nA; a++) gar.push([A[a] / FG[fi], post[fi][a] / tot]);
      else { const pA = A.map((a, i) => post[0][i] / tot); for (let gi = 0; gi < FGRID.length; gi++) { const pg = Math.exp(-0.5 * Math.pow((FGRID[gi] - GARUPA) / 0.12, 2)); for (let a = 0; a < nA; a++) gar.push([A[a] / FGRID[gi], pA[a] * pg]); } const sg = gar.reduce((t, x) => t + x[1], 0); for (const x of gar) x[1] /= sg; }
      let so = quant(solo), ga = quant(gar);
      // cargas que não combinam entre si (uma com 60 km e outra com 40) alargam o ±: razão Q/(k-1) das autonomias de cada carga contra a média
      let infl = 1;
      {
        const ms = [], f0 = medir ? fMed : GARUPA;
        for (const c of usados) {
          const l = lik(c, f0), sl = l.reduce((t, x) => t + x, 0); if (!(sl > 0)) continue;
          const m = l.reduce((t, x, a) => t + x * A[a], 0) / sl, sd = Math.sqrt(l.reduce((t, x, a) => t + x * (A[a] - m) * (A[a] - m), 0) / sl);
          if (sd < 0.4 * m) ms.push({ m, v: sd * sd, w: c.peso });
        }
        if (ms.length >= 3) {
          const vr = Math.pow(VARIA * so[1], 2); let sw = 0, sm = 0; for (const x of ms) { const w = x.w / (x.v + vr); sw += w; sm += w * x.m; }
          const M = sm / sw; let Q = 0; for (const x of ms) Q += x.w * Math.pow(x.m - M, 2) / (x.v + vr);
          infl = Math.max(1, Math.min(2.5, Math.sqrt(Q / (ms.length - 1) / (ms.reduce((t, x) => t + x.w, 0) / ms.length))));
        }
      }
      const abre = q => [q[1] - (q[1] - q[0]) * infl, q[1], q[1] + (q[2] - q[1]) * infl]; so = abre(so); ga = abre(ga);
      const fechadas = usados.filter(c => !c.aberto && c.km >= 3).length;
      const lado = (q) => {
        const au = q[1], pm = Math.max(1, (q[2] - q[0]) / 2), rel = pm / au; let conf = Math.max(0, Math.min(100, Math.round(100 * (1 - rel / 0.25))));
        if (fechadas < 3) conf = Math.min(conf, 69);   // menos de 3 cargas fechadas nunca passa de 69%: a margem de 10% continua
        const m = conf < 70 ? 0.9 : 1;
        return { autonomia: Math.round(au), pm: Math.round(pm), lo: Math.round(q[0]), hi: Math.round(q[2]), conf, margem: m < 1, segura: Math.round(au * m), _au: au, _m: m, infla: Math.round(infl * 100) / 100 };
      };
      const s = lado(so), g = lado(ga);
      return { solo: s, garupa: g, fator: medir ? Math.max(1, Math.min(1.6, fMed)) : GARUPA, fatorMedido: medir, pctKmSolo: 100 / (s._au * s._m), n, usados: usados.map(c => ({ de: c.de, quando: c.quando, km: c.km, leituras: c.obs.length, aberto: !!c.aberto, autonomia: c.autonomia, fG: c.fG, peso: c.peso })) };
    },
    // v66: a autonomia anda aos poucos. Cada carga fechada muda o número no máximo 25% (a 1ª) ou 12% (as outras).
    _devagar(cics, h, inicial) {
      const us = cics.slice(-JANELA); const guarda = new Map(); let v = inicial, r = bateria._calc([], h, inicial);
      for (let i = 1; i <= us.length; i++) {
        r = bateria._calc(us.slice(0, i), h, inicial, guarda);
        const lim = i <= 1 ? 0.25 : 0.12, alvo = r.solo._au; v = Math.max(v * (1 - lim), Math.min(v * (1 + lim), alvo));
      }
      if (!us.length) return r;
      const k = v / r.solo._au; if (Math.abs(k - 1) < 1e-6) return r;
      for (const x of [r.solo, r.garupa]) { x._au *= k; x.autonomia = Math.round(x._au); x.segura = Math.round(x._au * x._m); x.lo = Math.round(x.lo * k); x.hi = Math.round(x.hi * k); x.pm = Math.max(1, Math.round(x.pm * k)); }
      r.pctKmSolo = 100 / (r.solo._au * r.solo._m); return r;
    },
    // cache: gasto() roda várias vezes por segundo na navegação, então 20 s de cache (registrar/ignorar/recomeçar limpam na hora);
    // passados os 20 s só recalcula se um registro, o histórico de corridas, o modelo ou o painel mudou
    estimativa(p) {
      const agora = Date.now(); if (!p && bateria._est && agora - bateria._est.t < 20000) return bateria._est.v;
      p = p || bateria.perfil() || {};
      bateria.registros();   // garante a migração das cargas antigas antes de ler o texto cru
      const h = juntarH(lerH()).filter(x => x && !x.simulada && x.quando);
      const chave = (localStorage.getItem(CHRG) || '') + '|' + (p.modelo || '') + '|' + (p.painel || '') + (p.barras || '') + '|' + h.length + ':' + h.reduce((t, x) => t + (x.garupa ? 1 : 0) + (+x.kmAndado || 0), 0).toFixed(2);
      if (bateria._est && bateria._est.chave === chave) { bateria._est.t = agora; return bateria._est.v; }
      const md = bateria.medicao(), inicial = bateria.modelo(p.modelo).km, cics = md.ciclos;   // v66: a carga em andamento não mexe no número, só quando fecha
      const cargas = md.ciclos.filter(c => c.km >= 3).length, r = bateria._devagar(cics, h, inicial);
      const v = Object.assign(r, { inicial, ciclos: md.ciclos.slice(-JANELA), atual: md.atual, aberto: md.aberto, cargas, validas: r.usados.filter(c => c.autonomia != null).length, janela: JANELA });
      // v68 (Bruno 25/12): a folga do "dá pra ir / não dá" segue o nível da medição, sozinho e com garupa cada um com o seu
      v.nivelSolo = bateria.nivel(v, false); v.nivelGarupa = bateria.nivel(v, true);
      for (const [x, nv] of [[v.solo, v.nivelSolo], [v.garupa, v.nivelGarupa]]) { x._m = v.solo.conf < 70 ? 0.9 : NIVEIS[nv.i][3]; x.margem = x._m < 1; x.segura = Math.round(x._au * x._m); }
      v.pctKmSolo = 100 / (v.solo._au * v.solo._m);
      bateria._est = { chave, v, t: agora }; return v;
    },
    // v33b -> v54 (12/12, Bruno: "o app tem que estar calibrado, a pessoa tem que confiar"): régua única = ODO. Agora por faixas e com ± (ver _calc).
    base(p) {
      const e = bateria.estimativa(p), s = e.solo, dados = e.usados.length;
      return { pctKm: e.pctKmSolo, autonomia: s.autonomia, pm: s.pm, lo: s.lo, hi: s.hi, segura: s.segura, inicial: e.inicial, medida: dados ? s.autonomia : null,
        cargas: e.cargas, leituras: e.usados.reduce((t, c) => t + c.leituras, 0), ciclos: e.ciclos, atual: e.atual, conf: s.conf, margem: s.margem, faltam: Math.max(0, JANELA - e.cargas), viagens: 0,
        fonte: dados >= 2 ? 'medida' : dados ? 'misturada' : 'inicial', confianca: s.conf >= 70 ? 'alta' : s.conf >= 30 ? 'média' : 'baixa', chute: !dados };
    },
    // v69 (Bruno 25/12: "teria que ser o que sobra da autonomia média"): a subida só pesa no que passa (ou falta) do normal da cidade
    _pk(garupa) { const g = bateria.porGarupa(); return 100 / (garupa ? g.garupa : g.solo)._au; },
    folga(c) { const g = bateria.porGarupa(); return (c && c.garupa ? g.garupa : g.solo)._m; },
    gasto(km, subida, c = {}) { return Math.max(0, km * Math.max(0.85, (1 + (subida == null || !(km > 0) ? SUBIDA_NORMAL : subida / km) * SUBIDA_KM) / (1 + SUBIDA_NORMAL * SUBIDA_KM)) * bateria._pk(c.garupa) * bateria.fator(Object.assign({}, c, { garupa: false }))); },
    // quanto sobra AGORA: a carga registrada menos os km rodados desde ela (ODO dos registros + corridas do app; garupa gasta mais).
    // As barrinhas só podem baixar esse número, nunca subir. Limite: com o painel em 60% ou menos, o meio da barrinha; acima disso, o teto dela.
    // Sem carga registrada, vale o meio da barrinha.
    restam(fora, extra) {
      const v = bateria.registros(), i = v.findIndex(x => x.carregou !== 'nao' && x.pct != null), a = i < 0 ? null : v[i], ps = bateria._pk(false), pg = bateria._pk(true);
      const gastou = (de, base) => { const o = { fora, extra, parte: true }, t = Math.max(base, bateria.kmApp(de, null, o)), kg = Math.min(t, bateria.kmApp(de, null, Object.assign({ garupa: true }, o))); return { km: t, pct: (t - kg) * ps + kg * pg }; };
      let conta = null, km = 0;
      if (a) {
        const u = v.slice(0, i).find(x => x.odo != null), od = u && a.odo != null ? Math.max(0, u.odo - a.odo) + bateria.kmApp(u.quando, null, { fora, extra, parte: true }) : 0, g = gastou(a.quando, od);
        km = g.km; conta = Math.max(0, a.pct - g.pct);
      }
      const l = bateria.leitura(); let topo = null, f = null, meio = null;
      if (l && (!a || Date.parse(l.quando) >= Date.parse(a.quando) - 2000)) { const g = gastou(l.quando, 0).pct; f = l.cheia ? { lo: 97, hi: 100 } : bateria._faixaDe(l, l.pct); meio = Math.max(0, l.pct - g); topo = l.cheia || f.hi > 60.5 && f.larg > 5 ? Math.max(0, f.hi - g) : meio; f = { lo: f.lo - g }; }
      if (conta == null) return meio == null ? null : { pct: meio, km: 0, fonte: 'barras', mais: false, ini: 100 };
      return { pct: topo != null && topo < conta ? topo : conta, km, ini: a.pct, fonte: topo != null && topo < conta - 0.5 ? 'barras' : 'km', mais: f != null && f.lo > conta + 10 };
    },
    // v51 (Bruno 17/12): autonomia SOZINHO e COM GARUPA. v54: a mesma conta por faixas; cada trecho entre duas leituras sabe quanto foi com garupa
    // (as corridas do app dizem). Km sem o app contam como "sozinho". Com 3+ cargas e mistura diferente entre elas, mede quanto a garupa gasta a mais
    // (preso entre 1,0 e 1,6, puxado de leve pro seu chute 40/35); antes disso usa 40/35.
    fatorGarupa() { return bateria.porGarupa().fator; },
    // v68: nível da medição pelo número de cargas que valem (3 km+ e 15%+ de gasto): 15+ = Excelente, barra cheia com 20.
    // Desce se as cargas não combinam entre si. Com garupa, Ótima pede 3 cargas com e 3 sem garupa, e Excelente pede 5 e 5.
    nivel(e, garupa) {
      const n = Math.min(JANELA, e.validas), us = e.usados.filter(c => !c.aberto && c.autonomia != null); let i = NIVEIS.findIndex(x => n <= x[1]);
      const varia = n >= 3 && i > 0 ? (e.solo.infla >= INFLA2 ? 2 : e.solo.infla >= INFLA1 ? 1 : 0) : 0; i = Math.max(0, i - varia);
      const com = us.filter(c => c.fG >= 0.3).length, k = Math.min(com, us.length - com), teto = k >= 5 ? 3 : k >= 3 ? 2 : 1, falta = !!garupa && i > teto; if (falta) i = teto;
      return { n, total: JANELA, i, nome: NIVEIS[i][2], barra: Math.round(100 * n / JANELA), varia: varia > 0, faltaGarupa: falta };
    },
    porGarupa() { const e = bateria.estimativa(); return { nivelSolo: e.nivelSolo, nivelGarupa: e.nivelGarupa, solo: e.solo, garupa: e.garupa, fator: e.fator, fatorMedido: e.fatorMedido, pctKmSolo: e.pctKmSolo, inicial: e.inicial }; },
    // previsão pra uma rota: ida (r.m, r.ganho) e volta (mesmos km; a subida é a descida da ida). Tudo em % e em km "da sua média".
    // status: a folga do nível da medição entra só aqui, pra decidir; os km mostrados são a conta limpa
    previsao(r, pct, c = {}) {
      if (!r || pct == null) return null;
      const km = (r.m || 0) / 1000, sem = !r.ganho && !r.perda, ida = bateria.gasto(km, sem ? null : r.ganho || 0, c), volta = bateria.gasto(km, sem ? null : r.perda != null ? r.perda : (r.ganho || 0), c), m = bateria.folga(c), k = 1 / bateria._pk(c.garupa);
      return { ida, volta, km, chega: pct - ida, sobra: pct - ida - volta, kmTem: pct * k, kmIda: ida * k, kmTudo: (ida + volta) * k,
        naoVai: pct - ida / m < 2, status: bateria.status(pct - (ida + volta) / m) };
    },
    status: s => s < 2 ? 'vermelho' : s < 15 ? 'amarelo' : 'verde',
    // amostra de uma viagem real com leitura no começo e no fim: {km, ganho, garupa, temp, chuva, kmh, ini, fim, unidade, n}
    registrarAmostra(a) {
      if (!a || !(a.km >= 2) || !(a.ini > a.fim)) return false;
      const p = bateria.perfil() || {}, v = bateria.amostras();
      v.unshift(Object.assign({ quando: new Date().toISOString(), modelo: p.modelo || 'outro', nomeModelo: bateria.nomeModelo(p) }, a));
      return gravJ(CHBA, v.slice(0, 300));
    },
    // estatísticas do perfil (histórico real, nunca o simulado)
    estatisticas() {
      const h = juntarH(lerH()).filter(x => x && !x.simulada), km = h.reduce((t, x) => t + (+x.kmAndado || 0), 0), seg = h.reduce((t, x) => t + (+x.segundos || 0), 0);
      const cont = {}; for (const x of h) if (x.destino) cont[x.destino] = (cont[x.destino] || 0) + 1;
      const top = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0] || '';
      return { km, corridas: h.length, kmh: seg > 60 && km > 0 ? km / (seg / 3600) : null, lugar: top, lugarN: top ? cont[top] : 0, base: bateria.base() };
    },
  };

  // v55: quadra(p) = pontas da quadra mais perto (até 25 m) e o meio dela, pro "interditado" marcar a quadra e não um ponto solto
  function quadra(p) {
    let m = 25, q = null;
    for (const t of G.trechos) for (let j = 1; j < t.g.length; j++) { const d = Rotas.distSeg(p, t.g[j - 1], t.g[j]); if (d < m) { m = d; q = t; } }
    return q ? { a: q.g[0].slice(0, 2), b: q.g[q.g.length - 1].slice(0, 2), rua: q.nome || '' } : null;
  }

  self.Nucleo = { PARTIDA_DEMO: { nome: 'Bauru Shopping', p: [-22.34249, -49.04955] }, LIMITES: [[lo0, la0], [lo1, la1]], CENTRO: [-22.3249, -49.0700],
    cidadeNome, estou, buscar, buscarOnline, relatos, rotas, simular, seguir, localizar, favoritos, historico, horaDePico, estilo, coresAreas, linha, km, falar, narrador, zoomDe, azim,
    cofre, tempo, tempoUltimo, tempoServico, planoChuva, ruaPerto, bairroPerto, endereco, quadra, liberar() { ruasCache = null; },
    pontoEm, rumoEm, manobraEm, perigosRota, falaPerigo, rampasGeo, PERIGO_TXT: PER_TXT, perigoAcao, bateria };
})();
