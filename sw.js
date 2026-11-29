// guarda o app inteiro no celular: abre sem internet
// v32: o motor do mapa (MapLibre) e as letras dos nomes de rua vêm de fora; ficam guardados em 'pantera-ext' na primeira vez,
// pra o mapa novo abrir sem internet também (sem eles o app cai sozinho no motor antigo)
const C='pantera-v36', X='pantera-ext', F=['./','index.html','dados.js','cadeado.js','cadeado.js','rotas.js','manifest.webmanifest','icone.svg','icone.png'];
const FORA=/^https:\/\/(unpkg\.com\/maplibre-gl@|fonts\.openmaptiles\.org\/)/;
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==C&&n!==X).map(n=>caches.delete(n))))));
self.addEventListener('fetch',e=>{
  if(e.request.method==='GET'&&FORA.test(e.request.url)){
    // de fora: guardado primeiro (não muda, a versão é fixa), internet se faltar
    e.respondWith(caches.open(X).then(c=>c.match(e.request).then(r=>r||fetch(e.request).then(n=>{if(n.ok)c.put(e.request,n.clone());return n;}))));
    return;
  }
  e.respondWith(fetch(e.request).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
