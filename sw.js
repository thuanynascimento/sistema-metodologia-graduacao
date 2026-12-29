// Service worker: deixa o app abrir rápido e funcionar sem internet.
// Os dados (Firestore) têm cache próprio; aqui guardamos só os arquivos do app.
const CACHE = 'wisebjj-v17';
const ARQUIVOS = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/store.js',
  'js/belts.js',
  'js/firebase-config.js',
  'js/cloudinary-config.js',
  'assets/logo-wise-bjj.png',
  'icons/icon-192.png',
  'icons/apple-touch-icon.png',
  'icons/favicon.png',
  'manifest.webmanifest',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Rede primeiro (para pegar atualizações do app); se estiver sem internet, usa o cache.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // cache: 'no-cache' faz o celular conferir com o servidor se há versão nova
  // (sem isso, o GitHub deixa o arquivo antigo guardado por até 10 minutos).
  const pedido = e.request.mode === 'navigate'
    ? new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })
    : new Request(e.request, { cache: 'no-cache' });
  e.respondWith(
    fetch(pedido)
      .then((res) => {
        const copia = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
